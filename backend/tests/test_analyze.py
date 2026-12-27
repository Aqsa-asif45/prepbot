"""Voice analysis (FR-11 to FR-13, NFR-04, NFR-06). Whisper is replaced by a fake; ffmpeg and pitch are real."""

import io
import json
import tempfile
import wave
from pathlib import Path

import numpy as np
import pytest
from fastapi.testclient import TestClient

from app.audio import analyzer, metrics
from app.main import MAX_UPLOAD_BYTES, app
from app.roles.loader import load_presets
from app.schemas import Transcript, Word

client = TestClient(app)


@pytest.fixture(autouse=True)
def fakes(ai, monkeypatch):
    """The fake AI fails unless a test gives it replies. All sound counts as speech, because tones are not a voice."""
    monkeypatch.setattr(metrics, "find_speech", lambda samples: [{"start": 0, "end": len(samples)}])


ROLE = load_presets()[0].model_dump_json()
QUESTION_ID = load_presets()[0].questions[0].id
RATE = 16000


def tone(*notes, seconds=1.0):
    """A sound that plays each frequency in turn."""
    t = np.arange(int(RATE * seconds)) / RATE
    return np.concatenate([0.4 * np.sin(2 * np.pi * hz * t) for hz in notes]).astype(np.float32)


def wav(samples):
    file = io.BytesIO()
    with wave.open(file, "wb") as out:
        out.setnchannels(1)
        out.setsampwidth(2)
        out.setframerate(RATE)
        out.writeframes((samples * 32767).astype("<i2").tobytes())
    return file.getvalue()


def words(*texts, each=0.5):
    return [
        Word(w=text, start=i * each, end=(i + 1) * each, filler=metrics.is_filler(text))
        for i, text in enumerate(texts)
    ]


def fake_transcript(monkeypatch, heard):
    monkeypatch.setattr(analyzer.transcribe, "transcribe", lambda samples: Transcript(text="heard", words=heard))


def post(audio=None, **fields):
    data = {"question_id": QUESTION_ID, "role": ROLE, **fields}
    return client.post("/api/analyze", data=data, files={"audio": ("answer.webm", audio or wav(tone(150, 200)))})


def test_full_answer(monkeypatch):
    fake_transcript(monkeypatch, words("Um", "a", "process", "has", "uh", "memory"))
    body = post().json()
    assert body["question_id"] == QUESTION_ID
    assert body["delivery"]["filler_count"] == 2
    assert body["delivery"]["fillers_per_min"] == 40  # 2 fillers in 3 seconds
    assert body["delivery"]["wpm"] == 80  # 4 real words in 3 seconds
    assert body["delivery"]["long_pauses"] == 0
    assert body["delivery"]["pitch_variation_st"] > 0
    assert body["delivery"]["eye_contact_pct"] is None
    assert body["content"]["status"] == "unavailable"
    assert body["errors"] == []


def test_skip_content_and_accept_vision(monkeypatch):
    fake_transcript(monkeypatch, words("a"))
    vision = json.dumps({"fps": 15, "duration_s": 1, "frames": [{"t": 0, "gaze": "camera"}]})
    body = post(score_content="false", vision=vision).json()
    assert body["content"]["status"] == "skipped"
    assert body["delivery"]["wpm"] is None  # too few words


def test_no_speech(monkeypatch):
    fake_transcript(monkeypatch, [])
    body = post().json()
    assert body["errors"] == ["No speech was heard in this answer."]
    assert all(value is None for value in body["delivery"].values())


def test_transcript_failure_keeps_the_rest(monkeypatch):
    def broken(samples):
        raise RuntimeError("model missing")

    monkeypatch.setattr(analyzer.transcribe, "transcribe", broken)
    body = post().json()
    assert body["errors"] == ["Transcript is unavailable for this answer."]
    assert body["delivery"]["pitch_variation_st"] is not None


def test_pitch_failure_keeps_the_rest(monkeypatch):
    def broken(samples):
        raise RuntimeError

    fake_transcript(monkeypatch, words("one", "two", "three", "four", "five"))
    monkeypatch.setattr(metrics, "pitch_variation", broken)
    body = post().json()
    assert body["errors"] == ["Pitch is unavailable for this answer."]
    assert body["delivery"]["wpm"] == 120


@pytest.mark.parametrize("bad", [b"this is not audio", b"\x00" * 5000])
def test_unreadable_recording(bad):
    assert post(audio=bad).status_code == 422


def test_other_bad_input():
    assert post(question_id="q9").status_code == 422
    assert post(role="{}").status_code == 422
    assert post(role="not json").status_code == 422
    assert post(audio=b"\x00" * (MAX_UPLOAD_BYTES + 1)).status_code == 413


def test_recording_is_deleted(monkeypatch, tmp_path):
    monkeypatch.setattr(tempfile, "tempdir", str(tmp_path))
    fake_transcript(monkeypatch, words("a"))
    assert post().status_code == 200
    assert post(audio=b"broken").status_code == 422
    assert list(Path(tmp_path).glob("prepbot-*")) == []


@pytest.mark.parametrize("word", ["um", "Umm", "uh", "uhh", "uhm", "erm", "Hmm"])
def test_fillers(word):
    assert metrics.is_filler(word)


@pytest.mark.parametrize("word", ["umbrella", "so", "like", "her", "a", "human"])
def test_not_fillers(word):
    assert not metrics.is_filler(word)


def test_silences_are_left_out_of_the_pitch(monkeypatch):
    voice, hum = tone(150, seconds=2), tone(300, seconds=3)
    spans = [{"start": 0, "end": 2 * RATE}, {"start": 5 * RATE, "end": 7 * RATE}]
    monkeypatch.setattr(metrics, "find_speech", lambda samples: spans)
    sound = np.concatenate([voice, hum, voice])
    assert metrics.pitch_variation(sound) > 3
    assert metrics.pitch_variation(metrics.speech_only(sound)) < 0.5
    assert metrics.long_pauses(sound) == [metrics.Pause(start=2, end=5)]


def test_deep_voice_is_measured():
    """A buzzing 75 Hz sound with some noise, like a low male voice."""
    t = np.arange(RATE * 3) / RATE
    buzz = sum(np.sin(2 * np.pi * 75 * n * t) / n for n in range(1, 12))
    noise = np.random.default_rng(0).normal(0, 0.65, len(t))
    assert metrics.pitch_variation((0.1 * (buzz + noise)).astype(np.float32)) is not None


def test_pitch_variation():
    assert metrics.pitch_variation(tone(200, seconds=3)) < 0.3
    # Two notes 4 semitones apart, equally long, spread 2 semitones around their middle.
    assert metrics.pitch_variation(tone(200, 200 * 2 ** (4 / 12), seconds=2)) == pytest.approx(2, abs=0.4)
    assert metrics.pitch_variation(np.zeros(RATE * 2, dtype=np.float32)) is None
