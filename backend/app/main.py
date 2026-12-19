"""PrepBot backend. Endpoints and contracts are defined in SRS section 6."""

from fastapi import FastAPI, File, UploadFile
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(title="PrepBot API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health():
    # Phase 1: also report which models are loaded (Whisper, filler detector).
    return {"status": "ok", "models_loaded": []}


@app.post("/api/spike/upload")
async def spike_upload(audio: UploadFile = File(...)):
    """Phase 0 spike (member A): confirms browser audio reaches the backend.

    Nothing is saved to disk. Remove this endpoint once /api/analyze exists.
    """
    data = await audio.read()
    return {"filename": audio.filename, "content_type": audio.content_type, "bytes": len(data)}
