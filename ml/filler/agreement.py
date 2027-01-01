"""Compares the labels of two people for the filler word model (FR-16). Step 3.

Private files, all in data/ (never on GitHub):
    sentences.csv        id, person, clip, sentence, target, start
    labels_member1.csv   id, label    (Member 1, all sentences)
    labels_member3.csv   id, label    (Member 3, about 100 of them)

    python agreement.py            compare the two and write data/disagreements.csv
    python agreement.py --combine  after filling the "final" column, write data/labels_final.csv

A label is 1 (filler), 0 (not a filler) or ? (not sure). An empty label means "not labelled yet".

How "?" is counted: a sentence where either person wrote "?" is left out of the percent and of kappa,
because "not sure" is not an answer. It still goes into disagreements.csv so a final answer can be chosen.

Cohen's kappa in simple English: two people will agree sometimes just by luck, above all when most
answers are 1. Kappa shows how much they agree beyond that luck. 1 means they always agree, 0 means no
better than guessing. About 0.6 or more is usually called good.

This script never prints the sentences, only ids and numbers.
"""

import argparse
from pathlib import Path

import pandas as pd
from sklearn.metrics import cohen_kappa_score

DATA = Path(__file__).parent / "data"
TARGETS = ("like", "so", "actually", "basically")
LABELS = {"0": "0", "0.0": "0", "1": "1", "1.0": "1", "?": "?", "": ""}


def read_csv(path: Path) -> pd.DataFrame:
    """Reads every value as text. utf-8-sig also accepts files saved by Excel."""
    if not path.exists():
        raise SystemExit(f"Missing file: {path}")
    return pd.read_csv(path, dtype=str, keep_default_na=False, encoding="utf-8-sig", encoding_errors="replace")


def read_labels(path: Path, column: str = "label") -> pd.Series:
    """One label per id, only the ids that have one."""
    data = read_csv(path)
    if not {"id", column} <= set(data.columns):
        raise SystemExit(f"{path.name} needs the columns id and {column}.")
    if data["id"].duplicated().any():
        raise SystemExit(f"{path.name}: some ids appear more than once.")
    labels = data.set_index("id")[column].str.strip().map(LABELS)
    if labels.isna().any():
        raise SystemExit(f"{path.name}: {column} must be 0, 1, ? or empty. Check ids {list(labels[labels.isna()].index)}")
    return labels[labels != ""]


def agreement(pairs: pd.DataFrame) -> dict:
    """Percent of equal labels and Cohen's kappa. The rows must not contain "?"."""
    if pairs.empty:
        return {"compared": 0, "equal %": float("nan"), "kappa": float("nan")}
    equal = (pairs["member1"] == pairs["member3"]).mean()
    # Kappa cannot be calculated when both people gave one and the same label to everything.
    one_label = len(set(pairs["member1"]) | set(pairs["member3"])) == 1
    kappa = float("nan") if one_label else cohen_kappa_score(pairs["member1"], pairs["member3"])
    return {"compared": len(pairs), "equal %": 100 * equal, "kappa": kappa}


def compare() -> None:
    sentences = read_csv(DATA / "sentences.csv").set_index("id")
    member1 = read_labels(DATA / "labels_member1.csv")
    member3 = read_labels(DATA / "labels_member3.csv")
    pairs = pd.concat({"member1": member1, "member3": member3}, axis=1, join="inner")
    if pairs.empty:
        raise SystemExit("The two label files have no labelled id in common.")
    unknown = [i for i in pairs.index if i not in sentences.index]
    if unknown:
        raise SystemExit(f"These ids are not in sentences.csv: {unknown}")
    pairs = pairs.join(sentences[["sentence", "target", "start"]])

    unsure = (pairs["member1"] == "?") | (pairs["member3"] == "?")
    sure = pairs[~unsure]
    print(f"Ids labelled by both: {len(pairs)}. Left out because of '?': {unsure.sum()}.")
    rows = {"TOTAL": agreement(sure)}
    for word in TARGETS:
        rows[word] = agreement(sure[sure["target"] == word])
    table = pd.DataFrame.from_dict(rows, orient="index")
    print(table.to_string(float_format="{:.2f}".format, na_rep="-"))

    output = DATA / "disagreements.csv"
    wrong = pairs[unsure | (pairs["member1"] != pairs["member3"])].copy()
    # Mark the word to judge, because it can appear twice in one sentence.
    marked = []
    for row in wrong.itertuples():
        start = int(row.start)
        end = start + len(row.target)
        marked.append(f"{row.sentence[:start]}>>> {row.sentence[start:end]} <<<{row.sentence[end:]}")
    wrong["sentence"] = marked
    wrong["final"] = ""
    # Running the script again must not erase choices that are already filled in.
    if output.exists():
        old = read_labels(output, "final")
        wrong.update(old.rename("final"))
    wrong[["sentence", "target", "member1", "member3", "final"]].to_csv(output, index_label="id", encoding="utf-8-sig")
    print(f"\n{len(wrong)} sentences to decide are in {output}. Fill the column final, then run with --combine.")


def combine(force: bool) -> None:
    sentences = read_csv(DATA / "sentences.csv").set_index("id")
    labels = read_labels(DATA / "labels_member1.csv")
    final = read_labels(DATA / "disagreements.csv", "final")
    labels = final.combine_first(labels)

    unsure = labels == "?"
    labels = labels[~unsure]
    unknown = [i for i in labels.index if i not in sentences.index]
    if unknown:
        raise SystemExit(f"These ids are not in sentences.csv: {unknown}")

    output = DATA / "labels_final.csv"
    if output.exists() and not force:
        lost = set(read_labels(output).index) - set(labels.index)
        if lost:
            raise SystemExit(
                f"Stopped: the existing labels_final.csv has {len(lost)} ids that the new one would not have. "
                "Rename it first, or add --force to replace it."
            )
    labels.rename("label").to_csv(output, index_label="id")

    only_member3 = set(read_labels(DATA / "labels_member3.csv").index) - set(labels.index) - set(unsure[unsure].index)
    print(f"Wrote {len(labels)} labels to {output}.")
    print(f"Left out because still '?': {unsure.sum()}.")
    if only_member3:
        print(f"Not included because Member 1 has no label for them: {len(only_member3)}.")
    counts = pd.crosstab(sentences.loc[labels.index, "target"], labels.map({"1": "fillers", "0": "non-fillers"}).values)
    print()
    print(counts.reindex(index=TARGETS, columns=["fillers", "non-fillers"], fill_value=0).to_string())


def main() -> None:
    parser = argparse.ArgumentParser(description="Compare the labels of Member 1 and Member 3.")
    parser.add_argument("--combine", action="store_true", help="write labels_final.csv")
    parser.add_argument("--force", action="store_true", help="with --combine: replace a larger labels_final.csv")
    args = parser.parse_args()
    if args.combine:
        combine(args.force)
    else:
        compare()


if __name__ == "__main__":
    main()
