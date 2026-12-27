"""The interviewer's replies. Whisper and the AI are replaced by fakes."""

import json

import pytest
from fastapi.testclient import TestClient

from app.audio import transcribe
from app.main import app
from app.schemas import Question
from tests.test_analyze import tone, wav

client = TestClient(app)
QUESTION = Question(id="q1", text="How do you test a design?", key_points=["real tasks"])


def reply(monkeypatch, heard="I test with five people.", audio=None, **fields):
    monkeypatch.setattr(transcribe, "quick_text", lambda samples: heard)
    data = {"question": QUESTION.model_dump_json(), "role_title": "UI/UX Design", **fields}
    return client.post("/api/reply", data=data, files={"audio": ("a.webm", audio or wav(tone(150)))})


def says(action, **fields):
    return json.dumps({"action": action, "say": "You test with five people.", **fields})


def test_follow_up(ai, monkeypatch):
    ai.groq = [says("follow_up", question="Why five?", key_points=["enough to find problems"])]
    body = reply(monkeypatch, can_follow_up=True).json()
    assert body["action"] == "follow_up"
    assert body["question"]["text"] == "Why five?"
    assert body["question"]["kind"] == "follow_up"
    assert body["question"]["id"].startswith("follow-")
    sent = json.loads(ai.calls[0][2])
    assert sent["answer"] == "I test with five people." and sent["can_follow_up"] is True


def test_repeat_keeps_the_question_id_and_key_points(ai, monkeypatch):
    ai.groq = [says("repeat", question="How do you check that a design works?")]
    question = reply(monkeypatch, can_repeat=True).json()["question"]
    assert question == {**QUESTION.model_dump(), "text": "How do you check that a design works?"}


@pytest.mark.parametrize("action", ["follow_up", "repeat"])
def test_only_allowed_actions_are_used(ai, monkeypatch, action):
    ai.groq = [says(action, question="Another one?")]
    assert reply(monkeypatch).json() == {"action": "next", "say": "You test with five people.", "question": None}


@pytest.mark.parametrize("bad", ["{broken", says("follow_up"), says("dance"), RuntimeError("offline")])
def test_interview_goes_on_without_ai(ai, monkeypatch, bad):
    ai.groq = [bad]
    assert reply(monkeypatch, can_follow_up=True).json() == {"action": "next", "say": "", "question": None}
    assert len(ai.calls) == 1  # the user is waiting, so there is no second try


def test_silence_is_asked_again_without_ai(ai, monkeypatch):
    body = reply(monkeypatch, heard="", can_repeat=True).json()
    assert body["action"] == "repeat" and body["question"]["text"] == QUESTION.text
    assert reply(monkeypatch, heard="").json()["action"] == "next"
    assert ai.calls == []


def test_bad_recording_is_rejected(ai, monkeypatch):
    assert reply(monkeypatch, audio=b"not audio").status_code == 422
