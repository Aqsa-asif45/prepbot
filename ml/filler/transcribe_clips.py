"""Turns voice recordings into sentences for labelling (FR-16).

    cd backend
    .venv\\Scripts\\Activate.ps1
    python ..\\ml\\filler\\transcribe_clips.py

Reads ml/filler/data/voice/ and writes transcripts.csv and sentences.csv next to it. Those files hold what
people said, so they stay in data/, which Git ignores. Nothing that was said is printed.

Clips already in transcripts.csv are skipped, so you can add people later and run it again. To redo a clip,
delete its rows in both files, and also in every labels file: the new sentences get the same ids.
"""

import csv
import io
import os
import re
import shutil
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "backend"))  # this script is outside the backend

from dotenv import load_dotenv  # noqa: E402

from app.audio.decode import MAX_SECONDS, SAMPLE_RATE, decode  # noqa: E402
from app.audio.transcribe import get_model, transcribe  # noqa: E402
from app.nlp.sentences import TARGETS, find_targets  # noqa: E402
from app.roles.loader import load_presets  # noqa: E402

DATA = ROOT / "ml" / "filler" / "data"
VOICE = DATA / "voice"
TRANSCRIPTS = DATA / "transcripts.csv"
SENTENCES = DATA / "sentences.csv"
AUDIO = {".m4a", ".mp3", ".mp4", ".wav", ".webm", ".ogg", ".aac", ".flac", ".3gp"}
TRANSCRIPT_COLUMNS = ["clip", "person", "question", "off_topic", "text"]
SENTENCE_COLUMNS = ["id", "person", "clip", "sentence", "target", "start"]


class Stop(Exception):
    """A problem the user can fix. The message is printed without a traceback."""


def read_rows(path: Path, columns: list[str]) -> list[dict]:
    if not path.exists():
        return []
    try:
        with path.open(encoding="utf-8-sig", newline="") as file:
            content = file.read()
    except PermissionError:
        raise Stop(f"{path.name} cannot be opened. Close it in Excel and run again.") from None
    except UnicodeDecodeError:
        raise Stop(f'{path.name} is not UTF-8. In Excel, save it again as "CSV UTF-8". Nothing was changed.') from None
    for delimiter in (",", ";"):  # Excel in some countries saves with ";"
        reader = csv.DictReader(io.StringIO(content, newline=""), delimiter=delimiter)
        header = reader.fieldnames or []
        if set(columns) <= set(header):
            # Saving would delete anything typed in a column that has no heading, such as labels.
            for cells in csv.reader(io.StringIO(content, newline=""), delimiter=delimiter):
                if any(cell.strip() and (i >= len(header) or not header[i].strip()) for i, cell in enumerate(cells)):
                    raise Stop(f"{path.name} has a column without a heading. Give it a name and run again. "
                               "Nothing was changed.")
            return list(reader)
    raise Stop(f"{path.name} must have the columns: {', '.join(columns)}. Nothing was changed.")


def save(path: Path, rows: list[dict], columns: list[str]) -> None:
    """Writes to a second file first, so a stopped run never leaves half a file. Extra columns are kept."""
    extra = [name for name in dict.fromkeys(key for row in rows for key in row) if name and name not in columns]
    temp = path.with_suffix(".tmp")
    with temp.open("w", encoding="utf-8-sig", newline="") as file:
        writer = csv.DictWriter(file, columns + extra, restval="", extrasaction="ignore")
        writer.writeheader()
        writer.writerows(rows)
    try:
        os.replace(temp, path)
    except PermissionError:
        raise Stop(f"{path.name} is open in another program. Close it and run again.") from None


def check_writable(path: Path) -> None:
    """Better to find an open Excel file now than after minutes of work."""
    if path.exists():
        try:
            path.open("r+b").close()
        except PermissionError:
            raise Stop(f"{path.name} is open in another program. Close it and run again.") from None


def parse_name(stem: str) -> tuple[str, str, bool]:
    """p01_business-knowledge-01_offtopic -> ("p01", "business-knowledge-01", True)"""
    off_topic = stem.lower().endswith("_offtopic")
    name = stem[: -len("_offtopic")] if off_topic else stem
    person, _, question_id = name.partition("_")
    return person.lower(), question_id, off_topic  # "P01" and "p01" are one person


def new_clips(done: set[str]) -> list[Path]:
    if not VOICE.is_dir():
        raise Stop(f"The folder {VOICE} does not exist.")
    clips, seen = [], set()
    for path in sorted(VOICE.iterdir()):
        if path.suffix.lower() not in AUDIO:
            if path.name.lower() not in ("desktop.ini", ".ds_store", "thumbs.db"):
                print(f"WARNING: {path.name} is not an audio file, skipped.")
            continue
        name = path.stem.lower()
        if name in seen:
            print(f"WARNING: {path.name} has the same name as another clip, skipped.")
            continue
        seen.add(name)
        if name not in done:
            clips.append(path)
    return clips


def run() -> None:
    load_dotenv(ROOT / "backend" / ".env")  # for FFMPEG_PATH, as in the app
    transcripts = read_rows(TRANSCRIPTS, TRANSCRIPT_COLUMNS)
    sentences = read_rows(SENTENCES, SENTENCE_COLUMNS)
    done = {row["clip"].lower() for row in transcripts}
    if transcripts and not SENTENCES.exists():
        raise Stop("sentences.csv is missing. Put it back, or delete transcripts.csv too to redo every clip.")

    # A run that was stopped can leave the sentences of one clip that is not in transcripts.csv yet.
    unfinished = {row["clip"] for row in sentences if row["clip"].lower() not in done}
    if len(unfinished) > 1:
        raise Stop("sentences.csv has clips that are not in transcripts.csv. Nothing was changed. "
                   "Put transcripts.csv back, or delete those rows from sentences.csv too.")
    sentences = [row for row in sentences if row["clip"].lower() in done]

    clips = new_clips(done)
    failed = []
    if clips:
        check_writable(TRANSCRIPTS)
        check_writable(SENTENCES)
        if not shutil.which(os.environ.get("FFMPEG_PATH") or "ffmpeg"):
            raise Stop("ffmpeg was not found. Set FFMPEG_PATH in backend/.env, or restart PowerShell.")
        print(f"{len(clips)} new clips. This is slow: half a minute or more for each minute of speech.")
        try:
            get_model()
        except Exception as err:
            raise Stop(f"The speech model could not be loaded ({type(err).__name__}). Check your internet.") from None

    questions = {question.id for role in load_presets() for question in role.questions}
    for number, path in enumerate(clips, 1):
        print(f"[{number}/{len(clips)}] {path.name}", flush=True)
        try:
            samples = decode(path.read_bytes())
            text = transcribe(samples).text.strip().lstrip("=+-@ ")
        except Exception as err:  # only the type: a message could repeat what was said
            print(f"  FAILED ({type(err).__name__}). It is tried again next time.")
            failed.append(path.name)
            continue
        if not text:
            print("  WARNING: no speech was heard. It is tried again next time.")
            failed.append(path.name)
            continue

        clip = path.stem
        person, question_id, off_topic = parse_name(clip)
        if not re.fullmatch(r"p\d+", person, re.IGNORECASE):
            print(f"  WARNING: {path.name} should start with a person code like p01_")
        if question_id not in questions:
            print(f"  WARNING: unknown question id in {path.name}")
            question_id = ""
        if len(samples) >= MAX_SECONDS * SAMPLE_RATE:
            print(f"  WARNING: {path.name} is too long. Only the first {MAX_SECONDS} seconds were used.")

        sentences += [
            {"id": f"{clip}_{n:02d}", "person": person, "clip": clip, "sentence": item.sentence,
             "target": item.target, "start": item.start}
            for n, item in enumerate(find_targets(text), 1)
        ]
        transcripts.append({"clip": clip, "person": person, "question": question_id,
                            "off_topic": "yes" if off_topic else "no", "text": text})
        # Saved after every clip, sentences first. If the run stops in between, the clip is simply done again.
        save(SENTENCES, sentences, SENTENCE_COLUMNS)
        save(TRANSCRIPTS, transcripts, TRANSCRIPT_COLUMNS)

    print(f"\nClips done: {len(transcripts)}. Sentences to label: {len(sentences)}.")
    by_word = Counter(row["target"] for row in sentences)
    for word in TARGETS:
        print(f"  {word:10} {by_word[word]}")
    print("By person:")
    for person, count in sorted(Counter(row["person"] for row in sentences).items()):
        print(f"  {person:10} {count}")
    if failed:
        print(f"Not done ({len(failed)}): {', '.join(failed)}")


def main() -> None:
    sys.stdout.reconfigure(errors="replace")  # a file name with unusual letters must not stop the run
    try:
        run()
    except Stop as problem:
        sys.exit(str(problem))


if __name__ == "__main__":
    main()
