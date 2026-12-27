"""PrepBot backend. Endpoints and contracts are defined in SRS section 6."""

import logging
import threading
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Annotated

from dotenv import load_dotenv
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import Json

from app.audio import analyzer, transcribe
from app.audio.decode import BadAudio, decode
from app.audio.metrics import MIN_WORDS
from app.nlp import llm
from app.nlp.interviewer import reply_to
from app.nlp.scorer import score_answer
from app.roles.generator import fresh_questions, generate_role
from app.roles.loader import load_presets
from app.schemas import (
    AnswerResult,
    Content,
    FreshQuestionsRequest,
    GenerateRoleRequest,
    InterviewerReply,
    Question,
    RoleConfig,
    VisionPayload,
)
from app.vision.metrics import vision_metrics

load_dotenv(Path(__file__).resolve().parents[1] / ".env")

logger = logging.getLogger(__name__)
MAX_UPLOAD_BYTES = 10 * 1024 * 1024  # a 2-minute answer is about 2 MB


def warm_up() -> None:
    try:
        llm.groq_client()  # the first reply in an interview should not wait for this
    except Exception as err:  # no key, for example: the app also works without AI
        logger.warning("AI is not ready: %s", type(err).__name__)
    analyzer.warm_up()


@asynccontextmanager
async def lifespan(_: FastAPI):
    # In the background, so /api/health answers while the models load.
    threading.Thread(target=warm_up, daemon=True).start()
    yield


app = FastAPI(title="PrepBot API", version="0.1.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health():
    return {"status": "ok", "models_loaded": analyzer.models_loaded()}


@app.get("/api/roles/presets", response_model=list[RoleConfig])
def role_presets():
    return load_presets()


@app.post("/api/roles/generate", response_model=RoleConfig)
def role_generate(request: GenerateRoleRequest):
    return generate_role(request)


@app.post("/api/roles/{role_id}/fresh", response_model=list[Question])
def role_fresh_questions(role_id: str, request: FreshQuestionsRequest):
    """New questions for a preset, so a session is never only the bank. Empty when the AI is unavailable."""
    role = next((preset for preset in load_presets() if preset.role_id == role_id), None)
    if role is None:
        raise HTTPException(404, "Unknown role.")
    return fresh_questions(role, request.count, request.avoid)


def read_audio(audio: UploadFile):
    data = audio.file.read(MAX_UPLOAD_BYTES + 1)
    if len(data) > MAX_UPLOAD_BYTES:
        raise HTTPException(413, "The recording is too large.")
    try:
        return decode(data)
    except BadAudio:
        raise HTTPException(422, "The recording could not be read.") from None


@app.post("/api/reply", response_model=InterviewerReply)
def interviewer_reply(
    audio: Annotated[UploadFile, File()],
    question: Annotated[Json[Question], Form()],
    role_title: Annotated[str, Form(max_length=120)],
    can_follow_up: Annotated[bool, Form()] = False,
    can_repeat: Annotated[bool, Form()] = False,
):
    """What the interviewer says to an answer. Quick and rough; /api/analyze measures the answer properly."""
    text = transcribe.quick_text(read_audio(audio))
    return reply_to(question, role_title, text, can_follow_up, can_repeat)


@app.post("/api/analyze", response_model=AnswerResult)
def analyze(
    audio: Annotated[UploadFile, File()],
    question_id: Annotated[str, Form()],
    role: Annotated[Json[RoleConfig], Form()],
    vision: Annotated[Json[VisionPayload] | None, Form()] = None,
    score_content: Annotated[bool, Form()] = True,
):
    question = next((item for item in role.questions if item.id == question_id), None)
    if question is None:
        raise HTTPException(422, "This question is not part of the role.")
    samples = read_audio(audio)
    transcript, delivery, pauses, errors = analyzer.analyze_voice(samples)
    if vision:
        try:
            numbers, messages = vision_metrics(vision)
            delivery = delivery.model_copy(update=numbers)
            errors += messages
        except Exception as err:  # one failed check must not lose the others (NFR-06)
            logger.warning("Vision failed: %s", type(err).__name__)
            errors.append("Eye contact is unavailable for this answer.")
    if not score_content:
        content = Content(status="skipped")  # nothing is sent to the AI (FR-19)
    elif not transcript.words:
        content = Content(status="unavailable")
    else:
        content = score_answer(question, role.rubric, transcript.text)
        # A few words are enough to see that an answer is off topic, but not to score it.
        if len(transcript.words) < MIN_WORDS and content.on_topic:
            content = Content(status="unavailable")
            errors.append("This answer is too short to score.")
    return AnswerResult(
        question_id=question_id,
        transcript=transcript,
        delivery=delivery,
        pauses=pauses,
        content=content,
        errors=errors,
    )


@app.post("/api/spike/upload")
async def spike_upload(audio: UploadFile = File(...)):
    """Phase 0 spike (member A): confirms browser audio reaches the backend.

    Nothing is saved to disk. Remove this endpoint once /api/analyze exists.
    """
    data = await audio.read()
    return {"filename": audio.filename, "content_type": audio.content_type, "bytes": len(data)}
