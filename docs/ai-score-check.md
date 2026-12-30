# AI score check

Checked on 30 December 2026.

## How it was done

- **20 answers** from the team's recordings: 17 normal answers and 3 off-topic answers.
- **One person** gave the human scores. The SRS asks for two.
- The first 5 answers were scored before any AI score was seen. The other 15 were scored after the marker had
  seen the result for those 5, including that the AI was stricter on clarity.
- The AI scored each answer **3 times**. For each score, the middle of the 3 is compared with the human score.
- All 60 AI runs were answered by Groq (model `openai/gpt-oss-120b`). Gemini was not needed.
- The script is `ml/scoring/compare_scores.py`. The scoring prompt was not changed.

## Result

| Criterion       |           Within 1 point |      Exactly equal | Average difference | AI compared with the human |
| --------------- | -----------------------: | -----------------: | -----------------: | -------------------------- |
| Accuracy        |                 20 of 20 |           14 of 20 |               0.30 | 0.20 lower                 |
| Clarity         |                 18 of 20 |            7 of 20 |               0.75 | 0.75 lower                 |
| Completeness    |                 18 of 20 |           11 of 20 |               0.55 | 0.15 higher                |
| **Total** | **56 of 60 (93%)** | **32 of 60** |     **0.53** | **0.27 lower**       |

The goal was 80% within 1 point, so it was met.

- **Off-topic:** the AI found all 3 off-topic answers and called none of the 17 normal answers off topic.
- **Same score each time:** 42 of 60 scores were the same in all 3 runs. The biggest difference between runs
  was 1 point.

## Each answer

Scores are accuracy / clarity / completeness. A question appears twice when two people answered it.

| Question                                          | Human     | AI        |
| ------------------------------------------------- | --------- | --------- |
| `behaviour-01`                                  | 5 / 5 / 5 | 4 / 3 / 5 |
| `software-engineering-knowledge-02`             | 4 / 5 / 3 | 4 / 4 / 3 |
| `ui-ux-design-knowledge-03`                     | 4 / 4 / 3 | 4 / 2 / 3 |
| `ui-ux-design-knowledge-02`                     | 5 / 5 / 5 | 4 / 4 / 5 |
| `software-engineering-knowledge-01` (off-topic) | 1 / 1 / 1 | 1 / 1 / 1 |
| `business-situation-01` (off-topic)             | 1 / 1 / 1 | 1 / 1 / 1 |
| `behaviour-01` (off-topic)                      | 1 / 1 / 1 | 1 / 1 / 1 |
| `software-engineering-knowledge-03`             | 5 / 5 / 4 | 4 / 4 / 5 |
| `business-situation-02`                         | 5 / 5 / 5 | 5 / 4 / 5 |
| `behaviour-05`                                  | 3 / 3 / 3 | 3 / 2 / 4 |
| `business-knowledge-01`                         | 2 / 3 / 2 | 2 / 3 / 4 |
| `ui-ux-design-knowledge-01`                     | 5 / 5 / 5 | 5 / 5 / 4 |
| `business-situation-03`                         | 4 / 4 / 3 | 4 / 4 / 4 |
| `software-engineering-situation-01`             | 4 / 5 / 4 | 4 / 4 / 4 |
| `behaviour-04`                                  | 4 / 4 / 4 | 4 / 3 / 4 |
| `ui-ux-design-situation-01`                     | 3 / 3 / 3 | 4 / 3 / 3 |
| `ui-ux-design-situation-01`                     | 5 / 5 / 4 | 4 / 4 / 5 |
| `business-knowledge-01`                         | 5 / 5 / 5 | 4 / 4 / 3 |
| `software-engineering-knowledge-01`             | 5 / 4 / 3 | 5 / 3 / 4 |
| `behaviour-05`                                  | 4 / 4 / 4 | 4 / 3 / 3 |

## Where the AI was different

- **Clarity:** the AI was stricter. On the 17 normal answers it gave a lower clarity score 13 times, the same
  score 4 times and never a higher one.
- **Completeness:** no clear direction. On normal answers the AI was higher 6 times, lower 3 times and the
  same 8 times.
- **The 4 differences of 2 points:**
  - Clarity: `behaviour-01` and `ui-ux-design-knowledge-03`.
  - Completeness: two answers to `business-knowledge-01`, one where the AI was 2 higher and one where it was
    2 lower. The key points of this question are worth a second look.

## Limits

- 20 answers and one human marker are enough for a first check, not to prove that the AI scores fairly.
- The off-topic answers give easy matches. Without them, 47 of 51 scores (92%) are within 1 point and
  23 of 51 are exactly equal.
- The human and the AI judged a written transcript made by speech-to-text, which can contain wrong words.
