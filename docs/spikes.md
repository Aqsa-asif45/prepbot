# Phase 0 spike results

Fill in one row per laptop or run. Keep bad results too: they decide our fallbacks.
Phase 0 gate: every spike has worked at least once and its numbers are written here.

## Laptops

| Member | Laptop / CPU | RAM | OS |
| --- | --- | --- | --- |
| A | | | |
| B | Dell Latitude 5400, i5-8365U | 8 GB | Windows |
| C | | | |
| D | | | |

## C: Whisper speed (faster-whisper small, int8, CPU)

Script: `backend/spikes/spike_whisper.py`

| Laptop | Clip length | Seconds to transcribe | Notes |
| --- | --- | --- | --- |
| HP EliteBook, i5-8250U, 8 GB, Windows 11 | 28 s | 11.2 (12.6 with filler prompt) | |
| same | 62 s | 31.9 (35.8 with filler prompt) | SRS limit is 45 s for the whole result of a 60 s answer |
| same | 122 s | 57.7 (64.9 with filler prompt) | |

`beam_size=1` was tried with the filler prompt and is not worth it: no faster (62 s clip took 37.3 s), and it
found only 2 fillers in the 28 s clip instead of 4.

## C: Whisper filler retention

| Clip | Fillers actually said (hand count) | Whisper count, no prompt | Whisper count, with filler prompt |
| --- | --- | --- | --- |
| clip30 (read from a script) | 6 | 0 | 4 |
| clip60 (free speech) | 9 | 0 | 9 |
| clip120 (free speech) | 21 | 0 | 12 |
| clean30 (no fillers on purpose) | 0 | 0 | 0 |

In clip30 the 4 fillers found were all in the script; the 2 missed were both "uh" in the middle of a sentence.
Total with the prompt: 25 of 36 (69%), from 57% (clip120) to 100% (clip60), so the app must call its count an estimate.
These are totals only: fillers in clip60 and clip120 were not matched one by one.
In clean30 (29 s) the prompt did not add any fillers. One clip only. It took about 16 s, slower than clip30, so speed varies between runs.

Decision (2026-12-21): use the filler prompt? ☑ yes ☐ no. Use `FILLER_PROMPT` from `spike_whisper.py`, with the default beam size.

## B: MediaPipe Face Landmarker frame rate

Page: `/spike/face` in the frontend. Target: 15 FPS on the weakest team laptop.

| Laptop | Browser | FPS | Face detected reliably? | Notes (lighting, glasses) |
| --- | --- | --- | --- | --- |
| HP EliteBook, i5-8250U, 8 GB | Chrome | GPU: 15.6 average, 12.1 lowest | yes, 100% of frames | 60.1 ms per frame, camera alone 30 FPS |
| same | Chrome | CPU: 13.3 average, 8.5 lowest | yes, 100% of frames | 72.6 ms per frame, camera alone 30 FPS |
| same, second GPU run | Chrome | GPU: 27.0 average, 21.3 lowest | yes, 100% of frames | 21.1 ms per frame, camera alone 30.5 FPS |
| Dell Latitude 5400, i5-8365U, 8 GB | Chrome | GPU: 15.0 average, 14.3 lowest | yes, 100% of frames | 22.8 ms per frame, camera alone 15 FPS, mic on |

GPU passed both times (15.6 and 27.0) and CPU was below the target in its one run, so use GPU first and CPU as a fallback.
The same laptop varied a lot between runs; the cause is not known. The page ran face tracking alone, without recording audio at the same time as a real session will.

## D: LLM returns valid RoleConfig JSON

Script: `backend/spikes/spike_llm.py gemini` and `... groq`

| Provider | Model | Valid / 10 | Errors seen |
| --- | --- | --- | --- |
| Gemini | gemini-3.5-flash-lite | 8 / 10 | 2 network errors (SSL `ConnectError`, runs 3 and 7); all 8 replies received were valid |
| Groq | openai/gpt-oss-120b | 10 / 10 | none |
| Groq | openai/gpt-oss-20b | 10 / 10 | none |

Extra check with a full job description (Gemini, same model): first reply was malformed JSON, second was valid
with 5 questions in 2.4 s. So the backend must validate every reply and retry, on bad JSON and on network errors.

Decision (2026-12-21): main provider ☐ Gemini ☑ Groq (`openai/gpt-oss-120b`), with Gemini as the backup. Based on question generation only;
answer scoring still has to be compared.

## A: Browser audio upload

| Browser | Recorded MIME type | Bytes received by backend | Works? |
| --- | --- | --- | --- |
| Chrome | audio/webm;codecs=opus | 170312 (all bytes sent) | yes |
| Edge | audio/webm;codecs=opus | 176108 (all bytes sent) | yes |
