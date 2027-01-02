"""Decides if "like", "so", "actually" and "basically" are fillers, with our own small model (FR-16).

The model is DistilBERT, trained by us (ml/filler/train.ipynb) and made small in ONNX form.
It needs only onnxruntime and tokenizers, which faster-whisper already installs.
"um" and "uh" are still found by the simple rule in app/audio/metrics.py.
"""

import threading
from pathlib import Path

import numpy as np
import onnxruntime
from tokenizers import Tokenizer

from app.nlp.sentences import TARGETS, find_targets
from app.schemas import Transcript

MODEL_DIR = Path(__file__).parent / "filler_model"
MAX_TOKENS = 256  # the same as in training

_model = None
_lock = threading.Lock()


class FillerModel:
    def __init__(self, folder: Path):
        self.tokenizer = Tokenizer.from_file(str(folder / "tokenizer.json"))
        self.tokenizer.no_padding()
        self.tokenizer.enable_truncation(MAX_TOKENS)
        self.session = onnxruntime.InferenceSession(str(folder / "model.onnx"), providers=["CPUExecutionProvider"])

    def is_filler(self, marked: str) -> bool:
        ids = np.array([self.tokenizer.encode(marked).ids], dtype=np.int64)
        logits = self.session.run(None, {"input_ids": ids, "attention_mask": np.ones_like(ids)})[0]
        return bool(logits[0].argmax() == 1)


def load() -> FillerModel:
    """Loads the model once. Raises an error if its files are missing."""
    global _model
    with _lock:
        if _model is None:
            _model = FillerModel(MODEL_DIR)
        return _model


def mark(sentence: str, target: str, start: int) -> str:
    """Puts [T] ... [/T] around the word to judge, as in training: the same word can appear twice."""
    end = start + len(target)
    return f"{sentence[:start]}[T] {sentence[start:end]} [/T]{sentence[end:]}"


def _word_spans(transcript: Transcript) -> list[tuple[int, int]]:
    """Where each word is in the text, as (start, end). The words come in the order they are said."""
    spans, position = [], 0
    for word in transcript.words:
        start = transcript.text.find(word.w, position)
        if start < 0:
            spans.append((-1, -1))
            continue
        position = start + len(word.w)
        spans.append((start, position))
    return spans


def mark_fillers(transcript: Transcript) -> None:
    """Sets filler=True on the target words that the model calls fillers. Other words are not changed."""
    targets = find_targets(transcript.text)
    if not targets:
        return
    model = load()
    spans = _word_spans(transcript)
    fillers, sentence_start, at = [], 0, -1
    for item in targets:
        # Each target comes after the one before it. This also works when a sentence is said twice.
        found = transcript.text.find(item.sentence, sentence_start)
        while found >= 0 and found + item.start <= at:
            found = transcript.text.find(item.sentence, found + 1)
        if found < 0:
            continue
        sentence_start, at = found, found + item.start
        index = next((i for i, (start, end) in enumerate(spans) if start <= at < end), None)
        if index is not None and model.is_filler(mark(item.sentence, item.target, item.start)):
            fillers.append(transcript.words[index])
    # Set only now, so a failure half way leaves the transcript as the simple rule made it.
    for word in fillers:
        word.filler = True
