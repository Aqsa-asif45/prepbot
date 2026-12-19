from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_health_ok():
    res = client.get("/api/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"


def test_spike_upload_returns_size():
    res = client.post("/api/spike/upload", files={"audio": ("answer.webm", b"\x00" * 10, "audio/webm")})
    assert res.status_code == 200
    assert res.json()["bytes"] == 10
