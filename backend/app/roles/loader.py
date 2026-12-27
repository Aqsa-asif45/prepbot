"""Loads the preset roles (FR-01) from presets/*.json, and the questions every role shares from common.json."""

import json
from functools import lru_cache
from pathlib import Path

from pydantic import TypeAdapter

from app.schemas import Question, RoleConfig

PRESET_DIR = Path(__file__).parent / "presets"
COMMON_FILE = Path(__file__).parent / "common.json"
# Order shown to the user.
PRESET_FILES = (
    "software-engineering.json",
    "data-analyst.json",
    "ui-ux-design.json",
    "business.json",
    "project-management.json",
    "marketing.json",
    "sales.json",
    "customer-support.json",
    "human-resources.json",
    "accounting-finance.json",
)


@lru_cache
def common_questions() -> tuple[Question, ...]:
    """Openings and questions about past experience, which fit any job."""
    data = json.loads(COMMON_FILE.read_text(encoding="utf-8"))
    return tuple(TypeAdapter(list[Question]).validate_python(data["questions"]))


@lru_cache
def load_presets() -> tuple[RoleConfig, ...]:
    """Returns every preset with the common questions added. Raises if a file is missing or wrong."""
    presets = []
    for name in PRESET_FILES:
        role = RoleConfig.model_validate(json.loads((PRESET_DIR / name).read_text(encoding="utf-8")))
        presets.append(role.model_copy(update={"questions": [*role.questions, *common_questions()]}))
    return tuple(presets)
