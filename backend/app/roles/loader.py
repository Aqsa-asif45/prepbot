"""Loads the preset roles (FR-01) from presets/*.json."""

import json
from functools import lru_cache
from pathlib import Path

from app.schemas import RoleConfig

PRESET_DIR = Path(__file__).parent / "presets"
# Order shown to the user.
PRESET_FILES = ("software-engineering.json", "ui-ux-design.json", "business.json")


@lru_cache
def load_presets() -> tuple[RoleConfig, ...]:
    """Returns every preset. Raises if a file is missing or does not match RoleConfig."""
    return tuple(
        RoleConfig.model_validate(json.loads((PRESET_DIR / name).read_text(encoding="utf-8")))
        for name in PRESET_FILES
    )
