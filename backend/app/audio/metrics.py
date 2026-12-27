"""Delivery numbers from the words and the sound (FR-12, FR-13)."""

import re

import numpy as np

from app.audio.decode import SAMPLE_RATE
from app.schemas import Pause, Word

LONG_PAUSE_S = 2.0
MIN_WORDS = 5  # fewer words than this give meaningless rates
MIN_VOICED_FRAMES = 30  # about 1 second of voiced sound

# um, umm, uhm, uh, uhh, erm, hmm. Words like "so" and "like" need the trained detector (FR-16).
FILLER_PATTERN = r"(?:uh*m+|uh+|erm+|hm+)"
_FILLER = re.compile(FILLER_PATTERN, re.IGNORECASE)


def is_filler(word: str) -> bool:
    return _FILLER.fullmatch(word) is not None


def speech_rates(words: list[Word]) -> dict:
    """WPM leaves fillers out. Time runs from the first word to the last, so waiting to start is not counted."""
    fillers = sum(word.filler for word in words)
    if not words:
        return {}
    minutes = (words[-1].end - words[0].start) / 60
    if len(words) < MIN_WORDS or minutes <= 0:
        return {"filler_count": fillers}
    return {
        "filler_count": fillers,
        "fillers_per_min": round(fillers / minutes, 1),
        "wpm": round((len(words) - fillers) / minutes),
    }


def find_speech(samples: np.ndarray) -> list[dict]:
    """The start and end of each stretch of speech, split wherever there is half a second of silence."""
    from faster_whisper.vad import VadOptions, get_speech_timestamps

    options = VadOptions(min_silence_duration_ms=500, speech_pad_ms=0)
    return get_speech_timestamps(samples, options)


def long_pauses(samples: np.ndarray) -> list[Pause]:
    """Silences over 2 seconds between speech, in seconds from the start of the recording. Uses the sound, because Whisper's word times can hide pauses."""
    speech = find_speech(samples)
    gaps = ((before["end"] / SAMPLE_RATE, after["start"] / SAMPLE_RATE) for before, after in zip(speech, speech[1:]))
    return [Pause(start=round(start, 2), end=round(end, 2)) for start, end in gaps if end - start > LONG_PAUSE_S]


def speech_only(samples: np.ndarray) -> np.ndarray:
    """Cuts out the silences. Otherwise a quiet fan or mains hum in a pause is measured as if it were the voice."""
    parts = [samples[part["start"] : part["end"]] for part in find_speech(samples)]
    return np.concatenate(parts) if parts else samples[:0]


def pitch_variation(samples: np.ndarray) -> float | None:
    """Spread of pitch in semitones around the speaker's own median, or None if there is too little voice."""
    import librosa

    if len(samples) < SAMPLE_RATE:
        return None

    # 2048 samples (128 ms) hold enough waves of a deep voice. With 1024, a voice at 89 Hz was not measured.
    pitch, _, _ = librosa.pyin(
        samples, fmin=65, fmax=400, sr=SAMPLE_RATE, frame_length=2048, hop_length=512, resolution=0.2
    )
    pitch = pitch[~np.isnan(pitch)]
    if len(pitch) < MIN_VOICED_FRAMES:
        return None
    semitones = 12 * np.log2(pitch / np.median(pitch))
    # Jumps of over an octave are nearly always detection mistakes.
    return round(float(np.std(semitones[np.abs(semitones) <= 12])), 1)
