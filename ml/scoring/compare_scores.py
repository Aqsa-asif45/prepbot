"""Compares the AI scores with human scores (Step 7).

    python ml/scoring/compare_scores.py score    asks the AI, 3 times for each answer in human_scores.csv
    python ml/scoring/compare_scores.py report   prints how close the AI is to the human

"score" can be stopped and run again: it only asks for what is still missing or was unavailable.
It sends each answer's text to the AI providers, the same way the app does.
"""

import csv
import io
import logging
import statistics
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "backend"))

HUMAN = ROOT / "ml" / "scoring" / "data" / "human_scores.csv"
AI = ROOT / "ml" / "scoring" / "data" / "ai_scores.csv"
TRANSCRIPTS = ROOT / "ml" / "filler" / "data" / "transcripts.csv"

CRITERIA = ("accuracy", "clarity", "completeness")
AI_COLUMNS = ("clip", "run", "status", "on_topic", *CRITERIA, "fell_back")
RUNS = 3
WAIT_S = 8  # the free Groq plan allows about 10 requests a minute


def read_rows(path: Path) -> list[dict]:
    """Reads a CSV file, also after Excel has saved it."""
    if not path.exists():
        raise SystemExit(f"{path.name} is missing: {path}")
    raw = path.read_bytes()
    try:
        text = raw.decode("utf-8-sig")
    except UnicodeDecodeError:
        text = raw.decode("cp1252", errors="replace")
    header = text.split("\n", 1)[0]
    delimiter = ";" if header.count(";") > header.count(",") else ","
    return list(csv.DictReader(io.StringIO(text, newline=""), delimiter=delimiter))


def read_human(path: Path) -> dict[str, dict]:
    """clip -> {"accuracy": int, "clarity": int, "completeness": int, "on_topic": bool}."""
    scores, problems = {}, []
    for number, row in enumerate(read_rows(path), start=2):
        clip = (row.get("clip") or "").strip()
        if not clip:
            continue
        marks = {}
        for name in CRITERIA:
            value = (row.get(name) or "").strip()
            if value in {"1", "2", "3", "4", "5"}:
                marks[name] = int(value)
            else:
                problems.append(f"row {number} ({clip}): {name} must be 1, 2, 3, 4 or 5")
        on_topic = (row.get("on_topic") or "").strip().lower()
        if on_topic in {"yes", "no"}:
            marks["on_topic"] = on_topic == "yes"
        else:
            problems.append(f"row {number} ({clip}): on_topic must be yes or no")
        if clip in scores:
            problems.append(f"row {number}: {clip} is listed twice")
        scores[clip] = marks
    if problems:
        raise SystemExit("Fill in your own marks first:\n  " + "\n  ".join(problems))
    if not scores:
        raise SystemExit(f"{path.name} has no clips.")
    return scores


def read_ai(path: Path) -> dict[tuple[str, int], dict]:
    if not path.exists():
        return {}
    return {(row["clip"], int(row["run"])): row for row in read_rows(path)}


def write_ai(path: Path, results: dict) -> None:
    temporary = path.with_suffix(".tmp")
    with temporary.open("w", encoding="utf-8", newline="") as file:
        writer = csv.DictWriter(file, AI_COLUMNS)
        writer.writeheader()
        writer.writerows(results[key] for key in sorted(results))
    try:
        temporary.replace(path)
    except PermissionError:
        raise SystemExit(f"Close {path.name} (in Excel?) and run the command again.")


def find_question(question_id: str, presets) -> tuple:
    """The question and the rubric of the first role that has it."""
    for role in presets:
        for question in role.questions:
            if question.id == question_id:
                return question, role.rubric
    raise SystemExit(f"No question has the id {question_id}.")


class _Fallbacks(logging.Handler):
    """Counts the failed Groq calls, to know when Gemini answered instead."""

    def __init__(self) -> None:
        super().__init__()
        self.failed = 0

    def emit(self, record: logging.LogRecord) -> None:
        if "groq" in record.getMessage():
            self.failed += 1


def run_score(human_path=HUMAN, ai_path=AI, transcripts_path=TRANSCRIPTS, presets=None, scorer=None, wait=time.sleep):
    clips = list(read_human(human_path))  # stops here until every mark is filled in
    transcripts = {row["clip"]: row for row in read_rows(transcripts_path)}
    missing = [clip for clip in clips if clip not in transcripts]
    if missing:
        raise SystemExit("Not in transcripts.csv: " + ", ".join(missing))
    if presets is None:
        from app.roles.loader import load_presets

        presets = load_presets()
    if scorer is None:
        from dotenv import load_dotenv

        load_dotenv(ROOT / "backend" / ".env")
        from app.nlp.scorer import score_answer as scorer

    found = {clip: find_question(transcripts[clip]["question"], presets) for clip in clips}
    results = read_ai(ai_path)
    todo = [
        (clip, run)
        for clip in clips
        for run in range(1, RUNS + 1)
        if results.get((clip, run), {}).get("status") != "ok"
    ]
    print(f"{len(todo)} AI calls to make.")
    fallbacks = _Fallbacks()
    llm_log = logging.getLogger("app.nlp.llm")
    llm_log.addHandler(fallbacks)
    try:
        for number, (clip, run) in enumerate(todo, start=1):
            if number > 1:
                wait(WAIT_S)
            question, rubric = found[clip]
            before = fallbacks.failed
            content = scorer(question, rubric, transcripts[clip]["text"])
            ok = content.status == "ok"
            results[(clip, run)] = {
                "clip": clip,
                "run": run,
                "status": content.status,
                "on_topic": ("yes" if content.on_topic else "no") if ok else "",
                **{name: content.scores.get(name, "") if ok else "" for name in CRITERIA},
                "fell_back": "yes" if ok and fallbacks.failed - before >= 2 else "no",
            }
            write_ai(ai_path, results)  # saved at once, so a stopped run can go on
            print(f"  {number}/{len(todo)} {clip} run {run}: {content.status}")
    finally:
        llm_log.removeHandler(fallbacks)
    left = sum(results.get((clip, run), {}).get("status") != "ok" for clip in clips for run in range(1, RUNS + 1))
    if left:
        print(f"{left} calls are still unavailable. Wait a few minutes and run 'score' again.")
    else:
        print("All done. Now run: report")


def ai_answer(runs: list[dict]) -> dict:
    """One AI result for a clip: the middle score of its runs, and what most runs said about on_topic."""
    result = {name: statistics.median_low([int(run[name]) for run in runs]) for name in CRITERIA}
    result["on_topic"] = sum(run["on_topic"] == "yes" for run in runs) * 2 > len(runs)
    return result


def agreement(pairs: list[tuple[int, int]]) -> dict:
    """pairs are (human, ai)."""
    differences = [ai - human for human, ai in pairs]
    return {
        "count": len(pairs),
        "within_1": sum(abs(d) <= 1 for d in differences),
        "exact": sum(d == 0 for d in differences),
        "average_difference": sum(abs(d) for d in differences) / len(pairs),
        "average_direction": sum(differences) / len(pairs),  # above 0: the AI is higher
    }


def consistency(groups: list[list[int]]) -> tuple[int, int, int]:
    """(groups where every run gave the same score, groups with 2 runs or more, biggest difference)."""
    usable = [group for group in groups if len(group) > 1]
    same = sum(len(set(group)) == 1 for group in usable)
    biggest = max((max(group) - min(group) for group in usable), default=0)
    return same, len(usable), biggest


def off_topic_counts(pairs: list[tuple[bool, bool]]) -> dict:
    """pairs are (human says on topic, AI says on topic)."""
    return {
        "off_topic": sum(not human for human, _ in pairs),
        "found": sum(not human and not ai for human, ai in pairs),
        "good": sum(human for human, _ in pairs),
        "wrongly_called_off": sum(human and not ai for human, ai in pairs),
    }


def biggest_disagreements(human: dict, ai: dict, limit: int = 5) -> list[str]:
    total = {clip: sum(abs(ai[clip][name] - human[clip][name]) for name in CRITERIA) for clip in ai}
    return sorted(total, key=lambda clip: (-total[clip], clip))[:limit]


def run_report(human_path=HUMAN, ai_path=AI) -> None:
    human = read_human(human_path)
    runs = {}
    for (clip, _), row in sorted(read_ai(ai_path).items()):
        if clip in human and row["status"] == "ok":
            runs.setdefault(clip, []).append(row)
    if not runs:
        raise SystemExit("No AI scores yet. Run 'score' first.")
    ai = {clip: ai_answer(rows) for clip, rows in runs.items()}

    print(f"Answers compared: {len(ai)} of {len(human)} (AI score = middle of its runs)")
    if len(ai) < len(human):
        print("  No AI score yet for: " + ", ".join(clip for clip in human if clip not in ai))
    print()
    print(f"{'':14}{'within 1':>10}{'exact':>8}{'avg diff':>10}  AI compared with you")
    pairs = {name: [(human[c][name], ai[c][name]) for c in ai] for name in CRITERIA}
    pairs["total"] = [pair for name in CRITERIA for pair in pairs[name]]
    for name, values in pairs.items():
        a = agreement(values)
        direction = a["average_direction"]
        word = "same on average" if direction == 0 else f"{'higher' if direction > 0 else 'lower'} by {abs(direction):.2f}"
        print(f"{name:14}{a['within_1']:>6}/{a['count']:<3}{a['exact']:>4}/{a['count']:<3}{a['average_difference']:>8.2f}  {word}")

    total = agreement(pairs["total"])
    share = 100 * total["within_1"] / total["count"]
    print(f"\nWithin 1 point: {share:.0f}% (goal 80%)")

    groups = [[int(row[name]) for row in rows] for rows in runs.values() for name in CRITERIA]
    same, usable, biggest = consistency(groups)
    print(f"Same score in every run: {same} of {usable}. Biggest difference between runs: {biggest}")

    topic = off_topic_counts([(human[c]["on_topic"], ai[c]["on_topic"]) for c in ai])
    print(f"Off-topic answers found by the AI: {topic['found']} of {topic['off_topic']}")
    print(f"Good answers called off topic by mistake: {topic['wrongly_called_off']} of {topic['good']}")
    fell_back = sum(row["fell_back"] == "yes" for rows in runs.values() for row in rows)
    print(f"Runs answered by Gemini because Groq failed: {fell_back}")
    print("Biggest disagreements: " + ", ".join(biggest_disagreements(human, ai)))


if __name__ == "__main__":
    command = sys.argv[1] if len(sys.argv) == 2 else ""
    if command == "score":
        run_score()
    elif command == "report":
        run_report()
    else:
        raise SystemExit("Use: compare_scores.py score   or   compare_scores.py report")
