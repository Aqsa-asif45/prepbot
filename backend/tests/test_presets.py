from collections import Counter

from fastapi.testclient import TestClient

from app.main import app
from app.roles.loader import PRESET_DIR, PRESET_FILES

client = TestClient(app)


def test_presets_endpoint_returns_every_role():
    res = client.get("/api/roles/presets")
    assert res.status_code == 200
    assert [role["title"] for role in res.json()] == [
        "Software Engineering", "Data Analyst", "UI/UX Design", "Business", "Project Management",
        "Marketing", "Sales", "Customer Support", "Human Resources", "Accounting and Finance",
    ]


def test_each_preset_is_complete():
    roles = client.get("/api/roles/presets").json()
    assert len({role["role_id"] for role in roles}) == len(roles)
    for role in roles:
        assert role["source"] == "preset"
        kinds = Counter(q["kind"] for q in role["questions"])
        assert kinds["knowledge"] >= 20 and kinds["situation"] >= 10
        assert kinds["opening"] >= 6 and kinds["behaviour"] >= 20
        for field in ("id", "text"):
            assert len({q[field] for q in role["questions"]}) == len(role["questions"])
        assert all(q["text"] and q["key_points"] for q in role["questions"])
        assert [r["criterion"] for r in role["rubric"]] == ["accuracy", "clarity", "completeness"]


def test_every_preset_file_is_listed():
    assert {path.name for path in PRESET_DIR.glob("*.json")} == set(PRESET_FILES)
