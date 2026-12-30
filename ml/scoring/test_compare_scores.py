"""Tests with made-up numbers and a fake AI. Nothing is sent anywhere.

    backend\\.venv\\Scripts\\python.exe -m pytest ml\\scoring\\test_compare_scores.py
"""

import logging
from types import SimpleNamespace

import pytest

import compare_scores as cs


def test_agreement_counts():
    result = cs.agreement([(3, 3), (3, 4), (5, 2), (2, 1)])
    assert (result["within_1"], result["exact"], result["count"]) == (3, 1, 4)
    assert result["average_difference"] == pytest.approx(1.25)
    assert result["average_direction"] == pytest.approx(-0.75)


def test_consistency_ignores_single_runs():
    assert cs.consistency([[3, 3, 3], [2, 4, 3], [5]]) == (1, 2, 2)


def test_off_topic_counts():
    result = cs.off_topic_counts([(False, False), (False, True), (True, False), (True, True)])
    assert result == {"off_topic": 2, "found": 1, "good": 2, "wrongly_called_off": 1}


def test_ai_answer_takes_the_middle_score_and_the_majority():
    runs = [
        {"accuracy": "2", "clarity": "4", "completeness": "1", "on_topic": "yes"},
        {"accuracy": "5", "clarity": "4", "completeness": "1", "on_topic": "no"},
        {"accuracy": "3", "clarity": "2", "completeness": "1", "on_topic": "yes"},
    ]
    assert cs.ai_answer(runs) == {"accuracy": 3, "clarity": 4, "completeness": 1, "on_topic": True}


def test_biggest_disagreement_first():
    human = {name: dict.fromkeys(cs.CRITERIA, 3) for name in ("a", "b")}
    ai = {"a": dict.fromkeys(cs.CRITERIA, 3), "b": dict.fromkeys(cs.CRITERIA, 5)}
    assert cs.biggest_disagreements(human, ai) == ["b", "a"]


@pytest.fixture
def files(tmp_path):
    human = tmp_path / "human_scores.csv"
    human.write_text("clip,accuracy,clarity,completeness,on_topic\nc1,3,4,2,yes\nc2,1,1,1,no\n", encoding="utf-8")
    transcripts = tmp_path / "transcripts.csv"
    transcripts.write_text("clip,question,text\nc1,q1,made up one\nc2,q1,made up two\n", encoding="utf-8")
    presets = [SimpleNamespace(questions=[SimpleNamespace(id="q1")], rubric=[])]
    return human, tmp_path / "ai_scores.csv", transcripts, presets


def good():
    return SimpleNamespace(status="ok", on_topic=True, scores=dict.fromkeys(cs.CRITERIA, 3))


def test_score_runs_three_times_waits_and_resumes_only_unavailable(files, capsys):
    calls, waits = [], []

    def flaky(question, rubric, text):
        calls.append(text)
        if len(calls) == 2:
            return SimpleNamespace(status="unavailable", on_topic=True, scores={})
        return good()

    cs.run_score(*files, scorer=flaky, wait=waits.append)
    assert len(calls) == 6 and waits == [8] * 5
    saved = cs.read_ai(files[1])
    assert saved[("c1", 2)]["status"] == "unavailable" and saved[("c1", 2)]["accuracy"] == ""

    calls.clear()
    cs.run_score(*files, scorer=lambda *_: calls.append("again") or good(), wait=waits.append)
    assert len(calls) == 1
    assert all(row["status"] == "ok" for row in cs.read_ai(files[1]).values())

    cs.run_report(files[0], files[1])
    out = capsys.readouterr().out
    assert "Answers compared: 2 of 2" in out and "Off-topic answers found by the AI: 0 of 1" in out


def test_a_gemini_answer_is_noted(files):
    def fallback(*_):
        log = logging.getLogger("app.nlp.llm")
        log.warning("LLM call to %s failed: %s", "groq", "X")
        log.warning("LLM call to %s failed: %s", "groq", "X")
        return good()

    cs.run_score(*files, scorer=fallback, wait=lambda _: None)
    assert {row["fell_back"] for row in cs.read_ai(files[1]).values()} == {"yes"}


def test_blank_marks_stop_before_any_ai_call(files):
    files[0].write_text("clip,accuracy,clarity,completeness,on_topic\nc1,,,,\n", encoding="utf-8")
    calls = []
    with pytest.raises(SystemExit, match="Fill in your own marks"):
        cs.run_score(*files, scorer=lambda *_: calls.append(1), wait=lambda _: None)
    assert not calls and not files[1].exists()


def test_reads_a_sheet_that_excel_saved_with_semicolons(tmp_path):
    path = tmp_path / "h.csv"
    path.write_bytes("clip;answer;accuracy;clarity;completeness;on_topic\r\nc1;caf\u00e9;5;4;3;YES\r\n".encode("cp1252"))
    assert cs.read_human(path) == {"c1": {"accuracy": 5, "clarity": 4, "completeness": 3, "on_topic": True}}
