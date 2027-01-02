"""Runs every voice check on one answer. If one fails, the others still count (NFR-06)."""

import logging
import threading

import numpy as np

from app.audio import metrics, transcribe
from app.audio.decode import SAMPLE_RATE
from app.nlp import filler
from app.schemas import Delivery, Pause, Transcript

logger = logging.getLogger(__name__)
# One answer at a time: two at once would make both too slow on a laptop.
_busy = threading.Lock()
_pitch_ready = False


def warm_up() -> None:
    """Loads the slow parts before the first answer arrives. Safe to fail: they load on first use instead."""
    global _pitch_ready
    try:
        metrics.pitch_variation(np.zeros(SAMPLE_RATE, dtype=np.float32))
        _pitch_ready = True
        transcribe.get_quick_model()
        transcribe.get_model()
        filler.load()
    except Exception as err:
        logger.warning("Warm-up failed: %s", type(err).__name__)


def models_loaded() -> list[str]:
    return [name for name, ready in (("pitch", _pitch_ready), ("whisper", transcribe.is_loaded())) if ready]


def analyze_voice(samples: np.ndarray) -> tuple[Transcript, Delivery, list[Pause], list[str]]:
    transcript, numbers, errors = Transcript(text=""), {}, []

    def attempt(label, check):
        try:
            return check()
        except Exception as err:
            logger.warning("%s failed: %s", label, type(err).__name__)
            errors.append(f"{label} is unavailable for this answer.")
            return None

    with _busy:
        heard = attempt("Transcript", lambda: transcribe.transcribe(samples))
        if heard is not None:
            transcript = heard
            attempt("Filler model", lambda: filler.mark_fillers(heard))
            numbers |= metrics.speech_rates(heard.words)
            if not heard.words:
                # Nothing was said, so pauses and pitch would only describe background noise.
                return transcript, Delivery(), [], ["No speech was heard in this answer."]
        pauses = attempt("Pause count", lambda: metrics.long_pauses(samples))
        if pauses is not None:
            numbers["long_pauses"] = len(pauses)
        numbers["pitch_variation_st"] = attempt("Pitch", lambda: metrics.pitch_variation(metrics.speech_only(samples)))
    return transcript, Delivery(**numbers), pauses or [], errors
