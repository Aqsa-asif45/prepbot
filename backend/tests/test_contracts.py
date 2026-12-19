"""Keeps the frontend mock JSON in step with the backend schemas."""

import json
from pathlib import Path

from app.schemas import AnswerResult, RoleConfig

MOCK_DIR = Path(__file__).resolve().parents[2] / "frontend" / "src" / "api" / "mock"


def test_mock_role_config_matches_schema():
    RoleConfig.model_validate(json.loads((MOCK_DIR / "roleConfig.json").read_text(encoding="utf-8")))


def test_mock_answer_result_matches_schema():
    AnswerResult.model_validate(json.loads((MOCK_DIR / "answerResult.json").read_text(encoding="utf-8")))
