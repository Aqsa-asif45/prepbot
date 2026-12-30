"""Review the interview questions in Excel.

    python ml/scoring/question_sheet.py export    # JSON files -> ml/scoring/data/questions.csv
    python ml/scoring/question_sheet.py apply     # your changes in the CSV -> JSON files

Run from the project folder. Only the Python standard library is used.
"""

import csv
import io
import json
import re
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
ROLES_DIR = ROOT / "backend" / "app" / "roles"
CSV_PATH = ROOT / "ml" / "scoring" / "data" / "questions.csv"

COLUMNS = ["file", "id", "kind", "text", "key_points", "ok", "new_text", "new_key_points", "source", "note"]
NEEDED = COLUMNS[:8]  # apply does not read source and note
# These are used in the recordings, so they are reviewed first.
FIRST = ["common.json", "software-engineering.json", "ui-ux-design.json", "business.json"]
MIN_POINTS, MAX_POINTS = 2, 5


class Stop(Exception):
    """A problem the user can fix. The message is printed without a traceback."""


def question_files() -> list[Path]:
    files = [ROLES_DIR / "common.json", *sorted((ROLES_DIR / "presets").glob("*.json"))]
    return sorted(files, key=lambda path: FIRST.index(path.name) if path.name in FIRST else len(FIRST))


def load_files() -> dict[str, tuple[Path, dict]]:
    return {path.name: (path, json.loads(path.read_text(encoding="utf-8"))) for path in question_files()}


def export() -> None:
    rows = [
        {
            "file": name,
            "id": question["id"],
            "kind": question["kind"],
            "text": question["text"],
            "key_points": "; ".join(question["key_points"]),
        }
        for name, (_, data) in load_files().items()
        for question in data["questions"]
    ]
    CSV_PATH.parent.mkdir(parents=True, exist_ok=True)
    try:
        # "x" fails if the file exists, so your work is never overwritten.
        with CSV_PATH.open("x", encoding="utf-8-sig", newline="") as file:
            writer = csv.DictWriter(file, COLUMNS, restval="")
            writer.writeheader()
            writer.writerows(rows)
    except FileExistsError:
        raise Stop(f"{CSV_PATH} already exists. Nothing was changed, so your work is safe.") from None
    print(f"Wrote {len(rows)} questions to {CSV_PATH}")


def read_sheet() -> list[dict[str, str]]:
    try:
        with CSV_PATH.open(encoding="utf-8-sig", newline="") as file:
            content = file.read()
    except FileNotFoundError:
        raise Stop(f"{CSV_PATH} does not exist. Run the export command first.") from None
    except PermissionError:
        raise Stop("The CSV file cannot be opened. Close it in Excel and run the command again.") from None
    except UnicodeDecodeError:
        raise Stop('The CSV is not UTF-8. In Excel use "Save As" and choose "CSV UTF-8 (Comma delimited)".') from None

    # Excel in some countries saves with ";" between the columns.
    for delimiter in (",", ";"):
        header = next(csv.reader(io.StringIO(content, newline=""), delimiter=delimiter), [])
        if set(NEEDED) <= set(header):
            break
    else:
        raise Stop(f"The first row of the CSV must have these columns: {', '.join(NEEDED)}")

    rows = []
    for row in csv.DictReader(io.StringIO(content, newline=""), delimiter=delimiter, restval=""):
        clean = {column: (row.get(column) or "").strip() for column in COLUMNS}
        if any(clean.values()):  # Excel can leave empty rows at the end
            rows.append(clean)
    return rows


def split_points(cell: str) -> list[str]:
    """Points are separated by ";". A new line inside the cell (Alt+Enter) separates them too."""
    return [point.strip() for point in re.split(r"[;\r\n]+", cell) if point.strip()]


def same_text(text: str) -> str:
    """Capitals and extra spaces do not make two questions different."""
    return " ".join(text.split()).lower()


def write_json(path: Path, data: dict) -> None:
    """Keeps the file's format: 2 spaces, UTF-8, the same line endings and order."""
    old = path.read_bytes()
    new = json.dumps(data, indent=2, ensure_ascii=False)
    if old.endswith(b"\n"):
        new += "\n"
    if b"\r\n" in old:
        new = new.replace("\n", "\r\n")
    path.write_bytes(new.encode("utf-8"))


def apply() -> None:
    rows = read_sheet()
    files = load_files()
    questions = {(name, q["id"]): q for name, (_, data) in files.items() for q in data["questions"]}

    # Check everything first. Files are written only if there is no error at all.
    errors, warnings, changes, seen = [], [], {}, set()
    for row in rows:
        key = (row["file"], row["id"])
        where = f"{row['file']} {row['id']}"
        question = questions.get(key)
        if question is None:
            errors.append(f"{where}: no such question. Do not change the file or id columns.")
            continue
        if key in seen:
            errors.append(f"{where}: this question is in the sheet twice.")
            continue
        seen.add(key)
        if row["kind"] != question["kind"]:
            errors.append(f"{where}: kind must stay '{question['kind']}'.")

        change = {}
        if row["new_text"]:
            change["text"] = " ".join(row["new_text"].split())  # no line breaks inside a question
        if row["new_key_points"]:
            change["key_points"] = split_points(row["new_key_points"])
        # Excel shows these when a cell starts with "=", "+" or "-".
        if any(value.startswith(("#NAME?", "#VALUE!", "#REF!")) for value in (row["new_text"], row["new_key_points"])):
            errors.append(f"{where}: Excel put an error like #NAME? in a cell. Type it again without '=', '+' or '-' first.")
        changes[key] = change

        # 'text' and 'key_points' must still show what the app has, or what you already applied.
        # If not, you typed in the wrong column, or sorting mixed up the rows.
        old = {"text": same_text(row["text"]), "key_points": split_points(row["key_points"])}
        now = {"text": same_text(question["text"]), "key_points": question["key_points"]}
        for field in old:
            applied = field in change and (same_text(change[field]) if field == "text" else change[field]) == now[field]
            if old[field] == now[field] or applied:
                continue
            if field in change:
                warnings.append(
                    f"{where}: '{field}' in this row is not what the app has. Your new_{field} is still used. "
                    "Check that sorting did not mix up the rows."
                )
            else:
                warnings.append(f"{where}: you edited '{field}'. It is ignored: write your change in 'new_{field}'.")

    final = {key: {**question, **changes.get(key, {})} for key, question in questions.items()}
    texts = {}
    for (name, question_id), question in final.items():
        count = len(question["key_points"])
        if not MIN_POINTS <= count <= MAX_POINTS:
            errors.append(f"{name} {question_id}: has {count} key points, it needs {MIN_POINTS} to {MAX_POINTS}.")
        texts.setdefault(same_text(question["text"]), []).append(f"{name} {question_id}")
    errors += [f"Same question text in: {' and '.join(places)}" for places in texts.values() if len(places) > 1]

    for warning in warnings:
        print("WARNING:", warning)
    if errors:
        raise Stop("Nothing was changed. Fix these and run apply again:\n  " + "\n  ".join(errors))

    changed = Counter()
    for key, change in changes.items():
        question = questions[key]
        if any(question[field] != value for field, value in change.items()):
            question.update(change)  # changes only values, so id, kind and order stay
            changed[key[0]] += 1
    for name in changed:
        write_json(*files[name])

    in_sheet = Counter(name for (name, _), change in changes.items() if change)
    print("\nQuestions changed now (and all changes in your sheet):")
    for name in files:
        print(f"  {name:28} {changed[name]:3}  ({in_sheet[name]})")
    print(f"\nRows with an empty 'ok': {sum(not row['ok'] for row in rows)}")
    print(f"Rows with no 'ok' and no change: {sum(not row['ok'] and not changes.get((row['file'], row['id'])) for row in rows)}")
    if missing := len(questions) - len(seen):
        print(f"WARNING: {missing} questions are not in your sheet. They were not checked or changed.")


def main() -> None:
    commands = {"export": export, "apply": apply}
    if len(sys.argv) != 2 or sys.argv[1] not in commands:
        sys.exit("Use: python ml/scoring/question_sheet.py export|apply")
    try:
        commands[sys.argv[1]]()
    except Stop as problem:
        sys.exit(str(problem))


if __name__ == "__main__":
    main()
