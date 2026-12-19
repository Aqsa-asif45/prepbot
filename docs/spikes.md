# Phase 0 spike results

Fill in one row per laptop or run. Keep bad results too: they decide our fallbacks.
Phase 0 gate: every spike has worked at least once and its numbers are written here.

## Laptops

| Member | Laptop / CPU | RAM | OS |
| --- | --- | --- | --- |
| A | | | |
| B | | | |
| C | | | |
| D | | | |

## C: Whisper speed (faster-whisper small, int8, CPU)

Script: `backend/spikes/spike_whisper.py`

| Laptop | Clip length | Seconds to transcribe | Notes |
| --- | --- | --- | --- |
| | 30 s | | |
| | 60 s | | |
| | 120 s | | |

## C: Whisper filler retention

| Clip | Fillers actually said (hand count) | Whisper count, no prompt | Whisper count, with filler prompt |
| --- | --- | --- | --- |
| | | | |

Decision: use the filler prompt? ☐ yes ☐ no

## B: MediaPipe Face Landmarker frame rate

| Laptop | Browser | FPS | Face detected reliably? | Notes (lighting, glasses) |
| --- | --- | --- | --- | --- |
| | | | | |

## D: LLM returns valid RoleConfig JSON

Script: `backend/spikes/spike_llm.py gemini` and `... groq`

| Provider | Model | Valid / 10 | Errors seen |
| --- | --- | --- | --- |
| Gemini | | | |
| Groq | | | |

Decision: main provider ☐ Gemini ☐ Groq

## A: Browser audio upload

| Browser | Recorded MIME type | Bytes received by backend | Works? |
| --- | --- | --- | --- |
| Chrome | | | |
| Edge | | | |
