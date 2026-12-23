from fastapi.testclient import TestClient

from app.main import app
from app.roles.loader import PRESET_DIR, PRESET_FILES

client = TestClient(app)


def test_presets_endpoint_returns_the_three_roles():
    res = client.get("/api/roles/presets")
    assert res.status_code == 200
    assert [role["title"] for role in res.json()] == ["Software Engineering", "UI/UX Design", "Business"]


def test_each_preset_is_complete():
    roles = client.get("/api/roles/presets").json()
    assert len({role["role_id"] for role in roles}) == len(roles)
    for role in roles:
        assert role["source"] == "preset"
        # FR-04 lets the user pick up to 5 questions.
        assert [q["id"] for q in role["questions"]] == ["q1", "q2", "q3", "q4", "q5"]
        assert all(q["text"] and q["key_points"] for q in role["questions"])
        assert [r["criterion"] for r in role["rubric"]] == ["accuracy", "clarity", "completeness"]


def test_every_preset_file_is_listed():
    assert {path.name for path in PRESET_DIR.glob("*.json")} == set(PRESET_FILES)
