"""Finds the words that may be fillers in a transcript (FR-16). Standard library only."""

import re
from typing import NamedTuple

TARGETS = ("like", "so", "actually", "basically")

# A sentence ends at ". ", "! " or "? ". Not at "...", which is a hesitation inside a sentence.
_SENTENCE_END = re.compile(r"(?<=[.!?])(?<!\.\.\.)\s+|\n+")
# Whole words only: not "also", "likes" or "so-called".
_TARGET = re.compile(rf"(?<!\w)(?<!\w['’-])(?:{'|'.join(TARGETS)})(?!\w)(?!['’-]\w)", re.IGNORECASE)


class Target(NamedTuple):
    sentence: str
    target: str  # in lower case
    start: int  # where the word starts in the sentence


def find_targets(text: str) -> list[Target]:
    """One item for each target word, in the order they are said."""
    found = []
    for part in _SENTENCE_END.split(text):
        # Excel reads a cell that starts with one of these as a formula.
        sentence = part.strip().lstrip("=+-@ ")
        found += [Target(sentence, word.group().lower(), word.start()) for word in _TARGET.finditer(sentence)]
    return found
