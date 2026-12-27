"""Data contracts from SRS section 6.

DRAFT: review and freeze these at the Phase 0 contract meeting. After the freeze,
any change needs agreement from the whole team, and the frontend mock JSON in
frontend/src/api/mock/ must be updated to match (tests/test_contracts.py checks this).
"""

from typing import Annotated, Literal, Optional

from pydantic import BaseModel, Field


# ---------- RoleConfig ----------

class Question(BaseModel):
    id: str
    text: str
    key_points: list[str] = []
    # Where it fits in an interview. The Setup page mixes the kinds.
    kind: Literal["opening", "knowledge", "situation", "behaviour", "follow_up"] = "knowledge"


class RubricCriterion(BaseModel):
    criterion: str
    description: str


class RoleConfig(BaseModel):
    role_id: str
    title: str
    source: Literal["preset", "custom", "job_description"]
    questions: list[Question] = Field(min_length=1)
    rubric: list[RubricCriterion] = Field(min_length=1)


class GenerateRoleRequest(BaseModel):
    title: str = Field(min_length=1, max_length=120)
    job_description: Optional[str] = Field(default=None, max_length=4000)


class FreshQuestionsRequest(BaseModel):
    count: int = Field(default=1, ge=1, le=2)
    # New questions this user already had, so the AI does not write them again.
    avoid: list[Annotated[str, Field(max_length=400)]] = Field(default=[], max_length=30)


# ---------- InterviewerReply (backend -> browser) ----------

class InterviewerReply(BaseModel):
    action: Literal["next", "follow_up", "repeat"]
    say: str = ""  # empty when the AI is unavailable
    # follow_up: a new question. repeat: the same question, maybe in simpler words.
    question: Optional[Question] = None


# ---------- Vision payload (browser -> backend) ----------

class VisionFrame(BaseModel):
    t: float
    # None when a face was seen but the user skipped calibration.
    gaze: Optional[Literal["camera", "screen", "away", "untracked"]] = None
    yaw: Optional[float] = None
    pitch: Optional[float] = None
    roll: Optional[float] = None


class Calibration(BaseModel):
    camera: list[float]
    screen: list[float]


class VisionPayload(BaseModel):
    fps: float
    duration_s: float
    calibration: Optional[Calibration] = None
    frames: list[VisionFrame] = []


# ---------- AnswerResult (backend -> browser) ----------

class Word(BaseModel):
    w: str
    start: float
    end: float
    filler: bool = False


class Pause(BaseModel):
    start: float
    end: float


class Transcript(BaseModel):
    text: str
    words: list[Word] = []


class Delivery(BaseModel):
    wpm: Optional[float] = None
    fillers_per_min: Optional[float] = None
    filler_count: Optional[int] = None
    long_pauses: Optional[int] = None
    pitch_variation_st: Optional[float] = None
    eye_contact_pct: Optional[float] = None
    tracked_pct: Optional[float] = None
    head_stability: Optional[float] = None


class ContentComment(BaseModel):
    criterion: str
    comment: str
    evidence: str


class Content(BaseModel):
    status: Literal["ok", "skipped", "unavailable"]
    on_topic: bool = True  # False when the answer has nothing to do with the question
    scores: dict[str, int] = {}
    comments: list[ContentComment] = []


class AnswerResult(BaseModel):
    question_id: str
    transcript: Transcript
    delivery: Delivery
    pauses: list[Pause] = []  # where the long pauses are, for the timeline
    content: Content
    errors: list[str] = []
