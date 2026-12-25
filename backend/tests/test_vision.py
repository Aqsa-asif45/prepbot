"""Eye contact and head stability (FR-14, FR-15)."""

import json

import pytest

from app.schemas import VisionPayload
from app.vision.metrics import vision_metrics
from tests.test_analyze import fake_transcript, fakes, post, words  # noqa: F401  (fakes is a fixture)

CALIBRATION = {"camera": [0, 0], "screen": [0, -10]}


def payload(*gazes, yaw=lambda i: 0, calibration=CALIBRATION, seconds=4):
    """An answer at 15 FPS that spends the same time on each gaze in turn."""
    count = 15 * seconds
    frames = []
    for i in range(count):
        gaze = gazes[i * len(gazes) // count]
        angles = {} if gaze == "untracked" else {"yaw": yaw(i), "pitch": 0, "roll": 0}
        frames.append({"t": i / 15, "gaze": gaze, **angles})
    return {"fps": 15, "duration_s": seconds, "calibration": calibration, "frames": frames}


def measure(*args, **kwargs):
    return vision_metrics(VisionPayload.model_validate(payload(*args, **kwargs)))


def test_eye_contact_counts_only_tracked_time():
    numbers, messages = measure("camera", "camera", "screen", "untracked", seconds=8)
    assert numbers["tracked_pct"] == 75
    assert numbers["eye_contact_pct"] == 67
    assert messages == []


def test_head_stability():
    assert measure("camera")[0]["head_stability"] == 1
    small = measure("camera", yaw=lambda i: 2 * (-1) ** i)[0]["head_stability"]
    large = measure("camera", yaw=lambda i: 8 * (-1) ** i)[0]["head_stability"]
    assert small == pytest.approx(0.87)  # a spread of 2 degrees out of 15
    assert large == pytest.approx(0.47)
    assert measure("camera", yaw=lambda i: 40 * (-1) ** i)[0]["head_stability"] == 0


def test_without_calibration_only_the_head_is_measured():
    numbers, _ = measure(None, calibration=None)
    assert "eye_contact_pct" not in numbers
    assert numbers["head_stability"] == 1


def test_face_barely_seen():
    numbers, messages = measure("camera", "untracked", "untracked", "untracked")
    assert numbers == {"tracked_pct": 25}
    assert messages == ["Your face was not seen long enough to measure eye contact and head movement."]


def test_no_frames():
    assert vision_metrics(VisionPayload(fps=0, duration_s=0)) == ({}, [])


def test_full_answer_includes_vision(monkeypatch):
    fake_transcript(monkeypatch, words("one", "two", "three", "four", "five"))
    body = post(vision=json.dumps(payload("camera", "screen"))).json()
    assert body["delivery"]["eye_contact_pct"] == 50
    assert body["delivery"]["wpm"] == 120


def test_vision_failure_keeps_the_rest(monkeypatch):
    def broken(vision):
        raise RuntimeError

    fake_transcript(monkeypatch, words("one", "two", "three", "four", "five"))
    monkeypatch.setattr("app.main.vision_metrics", broken)
    body = post(vision=json.dumps(payload("camera"))).json()
    assert body["delivery"]["wpm"] == 120
    assert body["errors"] == ["Eye contact is unavailable for this answer."]
