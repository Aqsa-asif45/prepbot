# Filler word model (FR-16)

The app already found "um" and "uh" with a simple rule. The words **like, so, actually, basically** are harder:
in "It was, like, hard" the word is a filler, but in "I like design" it is not. We trained a small model that reads
the sentence and decides.

## My work, step by step

| Step | What was done | Where |
| --- | --- | --- |
| 1. Baseline | A detector that calls every target word a filler, and a script to score any detector | `ml/filler/evaluate.py` |
| 2. Data | Recorded answers (two rounds), turned them into sentences, labelled each target word | private, not on GitHub |
| 3. Agreement | A script that compares two people's labels | `ml/filler/agreement.py` |
| 4. Training | Fine-tuned DistilBERT in Google Colab | `ml/filler/train.ipynb` |
| 5. App | Made the model small and added it to the backend | `backend/app/nlp/filler.py` |

No recordings, sentences or labels are on GitHub.

## Data

358 sentences from 4 people (called p01 to p04; I am p02). 1 means filler, 0 means not a filler.

| Word | Filler | Not a filler | Total |
| --- | --- | --- | --- |
| like | 81 | 39 | 120 |
| so | 76 | 42 | 118 |
| actually | 49 | 1 | 50 |
| basically | 70 | 0 | 70 |
| **All** | **276** | **82** | **358** |

| Person | Sentences | Filler | Not a filler |
| --- | --- | --- | --- |
| p01 | 118 | 94 | 24 |
| p02 | 108 | 77 | 31 |
| p03 | 104 | 80 | 24 |
| p04 | 28 | 25 | 3 |

## How much two people agree (Cohen's kappa)

Kappa shows how much two people agree beyond luck. 1 is full agreement and about 0.6 or more is usually called good.

| Labels compared | Sentences | Kappa |
| --- | --- | --- |
| First comparison | 166 | 0.64 |
| After 9 of my labels were changed | 166 | 0.80 |

The 9 changes were suggested by an AI tool. I checked and accepted them, so 0.64 is the number for two people
working on their own. Kappa covers only the first round of sentences (169). I labelled the 189 sentences of the
second round alone, so nobody has checked them.

## Training

- Model: `distilbert-base-uncased`, fine-tuned for 3 passes over the data (batch 16, learning rate 2e-5, seed 42).
- The word to judge is marked in the sentence, for example `It was, [T] like [/T], hard.`
- We have many more fillers than non-fillers, so a mistake on a non-filler counts more (class weights).
- **Leave one person out:** the model is trained on three people and tested on the fourth, whom it has never seen.
  This is repeated for all four.

## Results

Precision: of the words called fillers, how many really were. Recall: of the real fillers, how many were found.
F1: one number for both.

| Detector | Precision | Recall | F1 | Correct of 358 |
| --- | --- | --- | --- | --- |
| Baseline (always "filler") | 0.77 | 1.00 | 0.87 | 276 |
| DistilBERT | 0.89 | 0.87 | 0.88 | 293 |

The goal (precision and recall of 0.8 or more) was reached. The model is only a little better than the baseline
on F1. Its real advantage is precision: it calls fewer normal words fillers.

### Things that did not work

An earlier round used only the first 169 sentences, where the baseline had F1 0.87.

| Training data | F1 |
| --- | --- |
| Real sentences only | 0.84 |
| Plus 100 AI-written "not a filler" sentences | 0.77 |
| Plus 100 AI-written mixed sentences | 0.76 |

The AI-written sentences made the model worse, so the final model does not use them. Collecting more real
sentences is what helped.

## Where it fails

We checked the final app model on made-up sentences:

| Made-up sentence | Right answer | Model said |
| --- | --- | --- |
| I **basically** built the whole backend. | not a filler | filler |
| The two designs are **basically** the same. | not a filler | filler |
| It was **actually** built by another team, not by us. | not a filler | filler |
| I sketch a lot, **so**, uh, at work I do the same. | filler | not a filler |

The main reason is the data: we had only 1 "actually" and no "basically" that was not a filler. The model has had
almost no chance to learn the normal meaning of these two words, so treat its answers for them as unreliable.

## In the app

- The model was converted to ONNX and shrunk to 68 MB, because GitHub allows at most 100 MB per file.
- The small model gives a different answer from the full model on 13 of 358 sentences. The scores above are for
  the full-size method; the small model was not tested on unseen people.
- Judging 20 sentences took 2.3 seconds on a free Colab processor, about 0.1 seconds for each target word.
- If the model is missing or fails, the app still works with the old "um" and "uh" rule.
- The model only affects the results page. The interviewer's quick replies do not use it.

## Limits

- Only 4 people were tested, all from our group, and one of them has only 28 sentences. The numbers could change a
  lot with new speakers.
- The words come from speech recognition, so a wrong transcript gives a wrong answer.
- English only.
