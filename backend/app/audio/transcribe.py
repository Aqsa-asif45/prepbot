"""Speech to text with word times (FR-11). Settings come from docs/spikes.md."""

import threading

import numpy as np
from faster_whisper import WhisperModel

from app.audio.metrics import is_filler
from app.schemas import Transcript, Word

# Without this hint Whisper drops every "um" and "uh". With it, it kept 25 of 36 in our test.
FILLER_PROMPT = "Umm, so, uh, I think, like, you know, I mean, hmm."

_model: WhisperModel | None = None
_lock = threading.Lock()
_quick_model: WhisperModel | None = None
_quick_lock = threading.Lock()


def get_model() -> WhisperModel:
    """Loads the model once. The first run on a laptop downloads it (about 500 MB)."""
    global _model
    with _lock:
        if _model is None:
            _model = WhisperModel("small", device="cpu", compute_type="int8")
        return _model


def get_quick_model() -> WhisperModel:
    """A tiny model, good enough for the interviewer to react to an answer (about 75 MB)."""
    global _quick_model
    with _quick_lock:
        if _quick_model is None:
            _quick_model = WhisperModel("tiny.en", device="cpu", compute_type="int8")
        return _quick_model


def quick_text(samples: np.ndarray) -> str:
    """Only the text, about 2 seconds for a 40-second answer. Results always use transcribe()."""
    segments, _ = get_quick_model().transcribe(
        samples, language="en", beam_size=1, vad_filter=True, condition_on_previous_text=False
    )
    return " ".join(segment.text.strip() for segment in segments).strip()


def is_loaded() -> bool:
    return _model is not None


def transcribe(samples: np.ndarray) -> Transcript:
    segments, _ = get_model().transcribe(
        samples, language="en", vad_filter=True, word_timestamps=True, initial_prompt=FILLER_PROMPT
    )
    segments = list(segments)
    words = []
    for segment in segments:
        for word in segment.words or []:
            text = word.word.strip(" ,.?!;:\"")
            if text:
                words.append(
                    Word(w=text, start=round(word.start, 2), end=round(word.end, 2), filler=is_filler(text))
                )
    return Transcript(text=" ".join(segment.text.strip() for segment in segments), words=words)
