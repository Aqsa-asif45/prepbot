"""Scores a filler word detector (FR-16). Step 1: the baseline that every later model must beat.

The task: a sentence and one target word go in. The answer is 1 (filler) or 0 (not a filler).

    python evaluate.py           test run on example.csv (made-up sentences, never report these numbers)
    python evaluate.py --real    our real data in data/ (sentences.csv and labels_final.csv)

What the numbers mean, for "It was, like, hard" (filler) and "I like design" (not a filler):
- Precision: of the words we called fillers, how many really were?
  If we call both of these fillers, only 1 of 2 is right, so precision is 0.50.
- Recall: of all the real fillers, how many did we find?
  There is 1 real filler here and we found it, so recall is 1.00.
- F1: one number for both. It is only high when precision and recall are both high.
  Here it is 2 * 0.50 * 1.00 / (0.50 + 1.00) = 0.67.
"""

import argparse
from pathlib import Path

import pandas as pd
from sklearn.metrics import precision_recall_fscore_support

HERE = Path(__file__).parent
TARGETS = ("like", "so", "actually", "basically")


def baseline(sentences: pd.DataFrame) -> list[int]:
    """The simplest detector: every target word is always a filler."""
    return [1] * len(sentences)


def evaluate(true_labels, predicted_labels, targets) -> pd.DataFrame:
    """Precision, recall and F1 for the filler class (1), in total and for each target word.

    The three lists must be in the same order: item 1 of each one is about the same sentence.
    A score is 0 when it cannot be calculated, for example recall for a word with no real fillers.
    """
    true, predicted, words = list(true_labels), list(predicted_labels), list(targets)
    if not len(true) == len(predicted) == len(words):
        raise ValueError("True labels, predicted labels and target words must have the same length.")
    if not true:
        raise ValueError("There are no sentences to evaluate.")
    if not set(true) | set(predicted) <= {0, 1}:
        raise ValueError("Labels must be 1 (filler) or 0 (not a filler).")

    data = pd.DataFrame({"true": true, "predicted": predicted, "word": words})
    groups = [("TOTAL", data)] + [(word, data[data["word"] == word]) for word in TARGETS]
    rows = []
    for name, group in groups:
        if group.empty:
            continue
        precision, recall, f1, _ = precision_recall_fscore_support(
            group["true"], group["predicted"], average="binary", pos_label=1, zero_division=0
        )
        rows.append(
            {
                "word": name,
                "sentences": len(group),
                "real fillers": int(group["true"].sum()),
                "precision": precision,
                "recall": recall,
                "F1": f1,
            }
        )
    return pd.DataFrame(rows).set_index("word")


def check_sentences(data: pd.DataFrame) -> None:
    """Stops on mistakes in the file that would give wrong scores. Prints ids only, never the sentences."""
    if data["id"].duplicated().any():
        raise ValueError("Some ids appear more than once.")
    wrong = [
        row.id
        for row in data.itertuples()
        if row.target not in TARGETS
        or row.sentence[row.start : row.start + len(row.target)].lower() != row.target
    ]
    if wrong:
        raise ValueError(f"The target word is not at its start position for these ids: {wrong}")


def load(real: bool) -> pd.DataFrame:
    if not real:
        data = pd.read_csv(HERE / "example.csv")
    else:
        sentences = pd.read_csv(HERE / "data" / "sentences.csv")
        labels = pd.read_csv(HERE / "data" / "labels_final.csv")
        # Sentences without a final label (still "?") are left out.
        data = sentences.merge(labels[["id", "label"]], on="id", validate="one_to_one")
        print(f"{len(sentences) - len(data)} of {len(sentences)} sentences have no final label and are left out.")
    check_sentences(data)
    return data


def main() -> None:
    parser = argparse.ArgumentParser(description="Score the always-filler baseline.")
    parser.add_argument("--real", action="store_true", help="use the private data in data/, not example.csv")
    args = parser.parse_args()

    data = load(args.real)
    print("Baseline: every target word is always a filler")
    if not args.real:
        print("MADE-UP SENTENCES: this only tests the script. Never use these numbers in our results.")
    print()
    print(evaluate(data["label"], baseline(data), data["target"]).to_string(float_format="{:.2f}".format))


if __name__ == "__main__":
    main()
