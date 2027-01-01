from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_health():
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    assert response.json()["data"]["status"] == "ok"


def test_create_and_update_task():
    created = client.post("/api/v1/tasks", json={"title": "Review CAT marks", "priority": "high"})
    assert created.status_code == 201
    task_id = created.json()["data"]["id"]

    updated = client.patch(f"/api/v1/tasks/{task_id}", json={"status": "completed"})
    assert updated.status_code == 200
    assert updated.json()["data"]["status"] == "completed"
