"""The filler word model (FR-16). The model is replaced by a fake, so these tests are fast."""

import numpy as np
import pytest

from app.audio import analyzer, metrics
from app.nlp import filler
from app.schemas import Transcript, Word


def heard(text):
    """A transcript as transcribe() makes it: punctuation is stripped from each word."""
    words = [part.strip(" ,.?!;:\"") for part in text.split()]
    return Transcript(
        text=text,
        words=[Word(w=w, start=i, end=i + 1, filler=metrics.is_filler(w)) for i, w in enumerate(words) if w],
    )


class FakeModel:
    """Calls a target a filler when the marked text contains one of the given pieces."""

    def __init__(self, *pieces):
        self.pieces, self.seen = pieces, []

    def is_filler(self, marked):
        self.seen.append(marked)
        return any(piece in marked for piece in self.pieces)


@pytest.fixture
def model(monkeypatch):
    def use(*pieces):
        fake = FakeModel(*pieces)
        monkeypatch.setattr(filler, "load", lambda: fake)
        return fake

    return use


def fillers(transcript):
    return [i for i, word in enumerate(transcript.words) if word.filler]


def test_the_right_word_is_marked_when_it_appears_twice(model):
    fake = model("[T] So [/T]", "was, [T] like [/T]")
    transcript = heard("So, um, I like design. It was, like, really hard.")
    filler.mark_fillers(transcript)
    assert [transcript.words[i].w for i in fillers(transcript)] == ["So", "um", "like"]
    assert fillers(transcript) == [0, 1, 7]
    assert fake.seen == [
        "[T] So [/T], um, I like design.",
        "So, um, I [T] like [/T] design.",
        "It was, [T] like [/T], really hard.",
    ]


def test_same_sentence_said_twice(model):
    model("I [T] like [/T] it")
    transcript = heard("I like it. I like it.")
    filler.mark_fillers(transcript)
    assert fillers(transcript) == [1, 4]


def test_words_that_only_contain_a_target(model):
    model("[T]")
    transcript = heard("Also the so-called likes were so so.")
    filler.mark_fillers(transcript)
    assert fillers(transcript) == [5, 6]


def test_nothing_to_judge_does_not_load_the_model(monkeypatch):
    monkeypatch.setattr(filler, "load", lambda: pytest.fail("loaded"))
    filler.mark_fillers(heard("Um, hello."))


def test_new_fillers_are_counted(model, monkeypatch):
    model("[T] like [/T]")
    monkeypatch.setattr(analyzer.transcribe, "transcribe", lambda samples: heard("It was like really hard."))
    transcript, delivery, _, errors = analyzer.analyze_voice(np.zeros(16000 * 3, dtype=np.float32))
    assert delivery.filler_count == 1
    assert "Filler model is unavailable for this answer." not in errors


def test_missing_model_keeps_the_old_rule(monkeypatch, tmp_path):
    monkeypatch.setattr(filler, "MODEL_DIR", tmp_path)
    monkeypatch.setattr(filler, "_model", None)
    monkeypatch.setattr(analyzer.transcribe, "transcribe", lambda samples: heard("Um, it was like hard."))
    transcript, delivery, _, errors = analyzer.analyze_voice(np.zeros(16000 * 3, dtype=np.float32))
    assert "Filler model is unavailable for this answer." in errors
    assert fillers(transcript) == [0]
    assert delivery.filler_count == 1
