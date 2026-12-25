# PrepBot

AI interview practice coach: feedback on **how** you answer (pace, fillers, pauses, eye contact)
and **what** you answer (rubric scores with quoted evidence). Semester project, AI course.

The full requirements, phases and build checklist live in the team's **PrepBot SRS and Build Blueprint** doc.

## Repo layout

```
frontend/   React + Vite + Tailwind 3 (pages, session flow, MediaPipe vision)
backend/    Python FastAPI (Whisper, librosa, LLM scoring)
  app/          main.py (routes), schemas.py (contracts), audio/, nlp/, roles/
  spikes/       Phase 0 test scripts
  tests/        pytest
ml/         gaze/ and filler/ model training (data stays private, never committed)
docs/       spike results, evaluation, report
```

## One-time setup (every member)

Install (Windows, PowerShell):

```powershell
winget install Git.Git
winget install OpenJS.NodeJS.LTS
winget install Python.Python.3.11
winget install Gyan.FFmpeg
```

Reopen the terminal, then clone the repo with GitHub Desktop.

**Frontend**

```powershell
cd frontend
npm install
copy .env.example .env
npm run dev
```

Opens at http://localhost:5173. If `npm install` fails with `ECONNRESET`, retry with
`npm install --fetch-retries=5 --fetch-retry-maxtimeout=120000`.

**Backend** (in a second terminal)

```powershell
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env
uvicorn app.main:app --reload
```

Check http://localhost:8000/api/health shows `{"status":"ok",...}`.
If PowerShell blocks activation, run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` once.
Put your own free keys in `backend/.env`. **Never commit `.env`.**

**Tests**

```powershell
cd backend
.venv\Scripts\Activate.ps1
pytest
```

The gaze maths has its own tests: run `npm test` in `frontend`.

## Team rules

- `main` must always run. Work on a branch (`fe/results-page`, `be/whisper`) and merge through a pull request reviewed by one other member.
- Commit and push as soon as something works. Work that is only on your laptop can be lost.
- Name the requirement in commits and PRs: `FR-12: add pause detection`.
- Zero cost: no credit card, billing or paid plan on any account.
- Recordings and datasets never go in Git (`.gitignore` blocks common audio formats).

## Phase 0 spikes

| Owner | Spike | How |
| --- | --- | --- |
| C | Whisper speed and filler retention | `python spikes/spike_whisper.py <clips>` (clips in `backend/spike_clips/`, ignored by Git) |
| B | MediaPipe FPS on the weakest laptop | Open `/spike/face` in the running frontend |
| D | LLM returns valid RoleConfig JSON | `python spikes/spike_llm.py gemini` and `groq` |
| A | Browser audio reaches the backend | Record with MediaRecorder, POST to `/api/spike/upload` |

Write results in `docs/spikes.md`. Freeze `backend/app/schemas.py` and `frontend/src/api/mock/` together at the end of the week.
