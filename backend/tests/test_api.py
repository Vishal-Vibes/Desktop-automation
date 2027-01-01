from fastapi.testclient import TestClient

from app import main as api


def authenticated_client():
    client = TestClient(api.app)
    response = client.post("/api/v1/auth/setup", json={"password": "test-owner-password-2027"})
    assert response.status_code == 201
    client.headers.update({"Authorization": f"Bearer {response.json()['data']['access_token']}"})
    return client


def test_local_auth_setup_login_and_logout(tmp_path, monkeypatch):
    monkeypatch.setattr(api, "DB_PATH", tmp_path / "auth.sqlite3")
    api.init_db()
    client = TestClient(api.app)

    assert client.get("/api/v1/auth/status").json()["data"]["configured"] is False
    assert client.get("/api/v1/tasks").status_code == 401
    assert client.get("/api/v1/health").status_code == 200

    setup = client.post("/api/v1/auth/setup", json={"password": "owner-password-2027-secure"})
    assert setup.status_code == 201
    assert setup.json()["data"]["token_type"] == "bearer"
    assert client.post("/api/v1/auth/setup", json={"password": "another-owner-password"}).status_code == 409

    client.headers.update({"Authorization": f"Bearer {setup.json()['data']['access_token']}"})
    assert client.get("/api/v1/tasks").status_code == 200
    assert client.post("/api/v1/auth/logout").status_code == 200
    assert client.get("/api/v1/tasks").status_code == 401

    login = client.post("/api/v1/auth/login", json={"password": "owner-password-2027-secure"})
    assert login.status_code == 200
    client.headers.update({"Authorization": f"Bearer {login.json()['data']['access_token']}"})
    assert client.get("/api/v1/tasks").status_code == 200


def test_health_and_task_persistence(tmp_path, monkeypatch):
    monkeypatch.setattr(api, "DB_PATH", tmp_path / "test.sqlite3")
    api.init_db()
    client = authenticated_client()
    health = client.get("/api/v1/health")
    assert health.status_code == 200
    assert health.json()["data"]["database"] == "connected"

    created = client.post("/api/v1/tasks", json={"title": "Review internal marks", "priority": "high"})
    assert created.status_code == 201
    task_id = created.json()["data"]["id"]
    updated = client.patch(f"/api/v1/tasks/{task_id}", json={"status": "completed"})
    assert updated.status_code == 200
    assert updated.json()["data"]["status"] == "completed"
    assert client.get("/api/v1/tasks").json()["data"]["items"][0]["id"] == task_id


def test_email_analysis_creates_reviewable_suggestions_not_tasks(tmp_path, monkeypatch):
    monkeypatch.setattr(api, "DB_PATH", tmp_path / "analysis.sqlite3")
    api.init_db()
    from app.services import ai
    monkeypatch.setattr(ai, "analyze_email_content", lambda email: {
        "category": "action_required",
        "priority": "high",
        "summary": "Submit a report by the stated date.",
        "suggested_tasks": [{
            "title": "Submit report",
            "description": "Prepare and submit the report.",
            "due_at": None,
            "priority": "high",
            "evidence": "Please submit the report.",
        }],
    })
    client = authenticated_client()
    email = client.post("/api/v1/emails", json={
        "sender": "Dean <dean@example.edu>",
        "subject": "Department report",
        "body_text": "Please submit the report.",
    })
    assert email.status_code == 201
    email_id = email.json()["data"]["id"]

    analyzed = client.post(f"/api/v1/emails/{email_id}/analyze")
    assert analyzed.status_code == 200
    suggestion = analyzed.json()["data"]["suggested_tasks"][0]
    assert client.get("/api/v1/tasks").json()["data"]["items"] == []

    accepted = client.post(f"/api/v1/suggestions/{suggestion['id']}/accept")
    assert accepted.status_code == 201
    assert accepted.json()["data"]["title"] == "Submit report"
    assert len(client.get("/api/v1/tasks").json()["data"]["items"]) == 1
    assert client.post(f"/api/v1/suggestions/{suggestion['id']}/accept").status_code == 409


def test_analysis_discards_unsubstantiated_task_evidence(tmp_path, monkeypatch):
    monkeypatch.setattr(api, "DB_PATH", tmp_path / "evidence.sqlite3")
    api.init_db()
    from app.services import ai
    monkeypatch.setattr(ai, "analyze_email_content", lambda email: {
        "category": "action_required",
        "priority": "medium",
        "summary": "A message without a supported task quote.",
        "suggested_tasks": [{
            "title": "Invented task",
            "description": "",
            "due_at": "2027-01-20",
            "priority": "medium",
            "evidence": "This sentence is not in the email.",
        }],
    })
    client = authenticated_client()
    email = client.post("/api/v1/emails", json={
        "sender": "Dean",
        "subject": "Notice",
        "body_text": "Please read the notice.",
    })
    email_id = email.json()["data"]["id"]
    result = client.post(f"/api/v1/emails/{email_id}/analyze")
    assert result.status_code == 200
    assert result.json()["data"]["suggested_tasks"] == []


def test_rejecting_calendar_proposal_never_creates_provider_event(tmp_path, monkeypatch):
    monkeypatch.setattr(api, "DB_PATH", tmp_path / "calendar.sqlite3")
    api.init_db()
    client = authenticated_client()
    proposal = client.post("/api/v1/calendar/proposals", json={
        "title": "Faculty meeting",
        "start_at": "2027-01-05T10:00:00+05:30",
        "end_at": "2027-01-05T11:00:00+05:30",
    })
    assert proposal.status_code == 201
    proposal_id = proposal.json()["data"]["id"]
    rejected = client.post(f"/api/v1/calendar/proposals/{proposal_id}/reject")
    assert rejected.status_code == 200
    assert rejected.json()["data"]["status"] == "rejected"
    assert client.post(f"/api/v1/calendar/proposals/{proposal_id}/approve").status_code == 409


def test_calendar_proposal_validates_time_order(tmp_path, monkeypatch):
    monkeypatch.setattr(api, "DB_PATH", tmp_path / "invalid-calendar.sqlite3")
    api.init_db()
    client = authenticated_client()
    response = client.post("/api/v1/calendar/proposals", json={
        "title": "Invalid interval",
        "start_at": "2027-01-05T11:00:00+05:30",
        "end_at": "2027-01-05T10:00:00+05:30",
    })
    assert response.status_code == 422


def test_calendar_event_is_created_only_after_approval(tmp_path, monkeypatch):
    monkeypatch.setattr(api, "DB_PATH", tmp_path / "calendar-approval.sqlite3")
    api.init_db()
    from calendar_module import calendar_service
    calls = []
    monkeypatch.setattr(
        calendar_service,
        "create_calendar_event",
        lambda summary, description, start, end: calls.append((summary, start, end)) or {"id": "google-event-123"},
    )
    client = authenticated_client()
    proposal = client.post("/api/v1/calendar/proposals", json={
        "title": "Faculty review",
        "description": "Review academic progress",
        "start_at": "2027-01-08T10:00:00+05:30",
        "end_at": "2027-01-08T11:00:00+05:30",
    })
    assert proposal.status_code == 201
    proposal_id = proposal.json()["data"]["id"]
    assert calls == []

    approved = client.post(f"/api/v1/calendar/proposals/{proposal_id}/approve")
    assert approved.status_code == 200
    assert approved.json()["data"]["event_id"] == "google-event-123"
    assert len(calls) == 1
    assert client.post(f"/api/v1/calendar/proposals/{proposal_id}/approve").status_code == 409
    assert len(calls) == 1


def test_docx_upload_search_delete_and_duplicate_protection(tmp_path, monkeypatch):
    from io import BytesIO
    from docx import Document

    monkeypatch.setattr(api, "DB_PATH", tmp_path / "documents.sqlite3")
    monkeypatch.setattr(api, "DOCUMENT_DIR", tmp_path / "documents")
    api.init_db()

    document = Document()
    document.add_heading("Attendance Policy", level=1)
    document.add_paragraph("Students must maintain at least 75 percent attendance.")
    document.add_paragraph("Applications for condonation must be submitted to the department office.")
    buffer = BytesIO()
    document.save(buffer)
    content = buffer.getvalue()

    client = authenticated_client()
    uploaded = client.post(
        "/api/v1/documents/upload",
        files={"file": ("attendance-policy.docx", content, "application/vnd.openxmlformats-officedocument.wordprocessingml.document")},
    )
    assert uploaded.status_code == 201
    record = uploaded.json()["data"]
    assert record["extension"] == "docx"
    assert record["source_count"] == 1
    document_id = record["id"]

    duplicate = client.post(
        "/api/v1/documents/upload",
        files={"file": ("copy.docx", content, "application/vnd.openxmlformats-officedocument.wordprocessingml.document")},
    )
    assert duplicate.status_code == 409

    detail = client.get(f"/api/v1/documents/{document_id}")
    assert detail.status_code == 200
    assert "75 percent attendance" in detail.json()["data"]["preview"][0]["text"]

    from app.services import ai
    monkeypatch.setattr(ai, "answer_document_question", lambda question, sources: {
        "answer": "The document states 75 percent attendance.",
        "sources": [sources[0]["reference"]],
    })
    answer = client.post(f"/api/v1/documents/{document_id}/ask", json={"question": "What is the attendance requirement?"})
    assert answer.status_code == 200
    assert answer.json()["data"]["sources"] == ["Paragraphs 1-3"]

    removed = client.delete(f"/api/v1/documents/{document_id}")
    assert removed.status_code == 200
    assert removed.json()["data"]["deleted"] is True
    assert client.get(f"/api/v1/documents/{document_id}").status_code == 404


def test_document_upload_rejects_unsupported_and_fake_pdf(tmp_path, monkeypatch):
    monkeypatch.setattr(api, "DB_PATH", tmp_path / "invalid-documents.sqlite3")
    monkeypatch.setattr(api, "DOCUMENT_DIR", tmp_path / "documents")
    api.init_db()
    client = authenticated_client()

    unsupported = client.post("/api/v1/documents/upload", files={"file": ("notes.txt", b"not supported", "text/plain")})
    assert unsupported.status_code == 415

    fake_pdf = client.post("/api/v1/documents/upload", files={"file": ("fake.pdf", b"this is not a PDF", "application/pdf")})
    assert fake_pdf.status_code == 415
