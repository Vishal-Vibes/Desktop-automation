from __future__ import annotations

import os
import sqlite3
from contextlib import closing
from datetime import datetime, timezone
from pathlib import Path
from typing import Literal
from uuid import uuid4

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from dotenv import load_dotenv

APP_DIR = Path(__file__).resolve().parent.parent
load_dotenv(APP_DIR / ".env")
DB_PATH = Path(os.getenv("DATABASE_PATH", str(APP_DIR / "data" / "faculty_assistant.sqlite3")))
CORS_ORIGINS = [x.strip() for x in os.getenv("CORS_ORIGINS", "http://localhost:8443,http://127.0.0.1:8443,http://localhost:5173,http://127.0.0.1:5173").split(",") if x.strip()]

app = FastAPI(title="Faculty Desktop Assistant API", version="0.2.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=False,
    allow_methods=["GET", "POST", "PATCH", "OPTIONS"],
    allow_headers=["Content-Type"],
)


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def connect() -> sqlite3.Connection:
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    db = sqlite3.connect(DB_PATH, timeout=15)
    db.row_factory = sqlite3.Row
    db.execute("PRAGMA foreign_keys = ON")
    db.execute("PRAGMA busy_timeout = 15000")
    return db


def init_db() -> None:
    with closing(connect()) as db:
        db.executescript("""
        PRAGMA journal_mode = WAL;
        CREATE TABLE IF NOT EXISTS emails (
            id TEXT PRIMARY KEY,
            provider TEXT NOT NULL DEFAULT 'local',
            provider_message_id TEXT,
            thread_id TEXT,
            sender TEXT NOT NULL,
            subject TEXT NOT NULL,
            received_at TEXT,
            snippet TEXT NOT NULL DEFAULT '',
            body_text TEXT NOT NULL DEFAULT '',
            category TEXT NOT NULL DEFAULT 'unclassified',
            priority TEXT NOT NULL DEFAULT 'medium',
            summary TEXT,
            analysis_status TEXT NOT NULL DEFAULT 'pending',
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL,
            UNIQUE(provider, provider_message_id)
        );
        CREATE TABLE IF NOT EXISTS tasks (
            id TEXT PRIMARY KEY,
            title TEXT NOT NULL,
            description TEXT NOT NULL DEFAULT '',
            source_email_id TEXT REFERENCES emails(id) ON DELETE SET NULL,
            due_at TEXT,
            priority TEXT NOT NULL DEFAULT 'medium',
            status TEXT NOT NULL DEFAULT 'open',
            extraction_evidence TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS task_suggestions (
            id TEXT PRIMARY KEY,
            email_id TEXT NOT NULL REFERENCES emails(id) ON DELETE CASCADE,
            title TEXT NOT NULL,
            description TEXT NOT NULL DEFAULT '',
            due_at TEXT,
            priority TEXT NOT NULL DEFAULT 'medium',
            evidence TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'pending',
            task_id TEXT REFERENCES tasks(id) ON DELETE SET NULL,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS calendar_proposals (
            id TEXT PRIMARY KEY,
            title TEXT NOT NULL,
            description TEXT NOT NULL DEFAULT '',
            start_at TEXT NOT NULL,
            end_at TEXT NOT NULL,
            timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
            status TEXT NOT NULL DEFAULT 'pending_approval',
            provider_event_id TEXT,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS sync_runs (
            id TEXT PRIMARY KEY,
            provider TEXT NOT NULL,
            status TEXT NOT NULL,
            started_at TEXT NOT NULL,
            finished_at TEXT,
            fetched_count INTEGER NOT NULL DEFAULT 0,
            inserted_count INTEGER NOT NULL DEFAULT 0,
            error_code TEXT
        );
        CREATE TABLE IF NOT EXISTS audit_logs (
            id TEXT PRIMARY KEY,
            action TEXT NOT NULL,
            entity_type TEXT NOT NULL,
            entity_id TEXT,
            detail TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(status);
        CREATE INDEX IF NOT EXISTS idx_emails_received_at ON emails(received_at);
        CREATE INDEX IF NOT EXISTS idx_suggestions_status ON task_suggestions(status);
        CREATE INDEX IF NOT EXISTS idx_calendar_status ON calendar_proposals(status);
        """)
        db.commit()


@app.on_event("startup")
def startup() -> None:
    init_db()


def row_dict(row: sqlite3.Row) -> dict:
    return dict(row)


def audit(db: sqlite3.Connection, action: str, entity_type: str, entity_id: str | None, detail: str = "") -> None:
    db.execute(
        "INSERT INTO audit_logs (id, action, entity_type, entity_id, detail, created_at) VALUES (?, ?, ?, ?, ?, ?)",
        (str(uuid4()), action, entity_type, entity_id, detail[:1000], now_iso()),
    )


class TaskCreate(BaseModel):
    title: str = Field(min_length=1, max_length=240)
    description: str = Field(default="", max_length=5000)
    source_email_id: str | None = None
    due_at: str | None = None
    priority: Literal["low", "medium", "high"] = "medium"
    extraction_evidence: str = Field(default="", max_length=2000)


class TaskPatch(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=240)
    description: str | None = Field(default=None, max_length=5000)
    due_at: str | None = None
    priority: Literal["low", "medium", "high"] | None = None
    status: Literal["open", "in_progress", "completed", "cancelled"] | None = None


class EmailIn(BaseModel):
    provider: str = "local"
    provider_message_id: str | None = None
    sender: str = Field(min_length=1, max_length=320)
    subject: str = Field(min_length=1, max_length=500)
    received_at: str | None = None
    snippet: str = Field(default="", max_length=2000)
    body_text: str = Field(default="", max_length=50000)


class CalendarProposalIn(BaseModel):
    title: str = Field(min_length=1, max_length=240)
    description: str = Field(default="", max_length=5000)
    start_at: str
    end_at: str
    timezone: str = "Asia/Kolkata"


class DraftRequest(BaseModel):
    tone: Literal["formal", "friendly", "brief"] = "formal"
    instructions: str = Field(default="", max_length=1000)


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=6000)


@app.get("/")
def home() -> dict:
    return {"name": "Faculty Desktop Assistant API", "version": "0.2.0", "docs": "/docs"}


@app.get("/api/v1/health")
def health() -> dict:
    with closing(connect()) as db:
        db.execute("SELECT 1").fetchone()
    return {"success": True, "data": {"status": "ok", "database": "connected", "time": now_iso()}}


@app.get("/api/v1/emails")
def list_emails(limit: int = Query(default=50, ge=1, le=200), offset: int = Query(default=0, ge=0)) -> dict:
    with closing(connect()) as db:
        rows = db.execute(
            "SELECT * FROM emails ORDER BY COALESCE(received_at, created_at) DESC LIMIT ? OFFSET ?",
            (limit, offset),
        ).fetchall()
    return {"success": True, "data": {"items": [row_dict(r) for r in rows], "limit": limit, "offset": offset}}


@app.post("/api/v1/emails", status_code=201)
def add_email(payload: EmailIn) -> dict:
    if os.getenv("APP_ENV", "development").lower() == "production":
        raise HTTPException(status_code=403, detail="Manual email ingestion is disabled in production.")
    stamp, email_id = now_iso(), str(uuid4())
    try:
        with closing(connect()) as db:
            db.execute(
                """INSERT INTO emails (id, provider, provider_message_id, sender, subject, received_at, snippet, body_text, created_at, updated_at)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                (email_id, payload.provider, payload.provider_message_id, payload.sender, payload.subject, payload.received_at, payload.snippet, payload.body_text, stamp, stamp),
            )
            db.commit()
            row = db.execute("SELECT * FROM emails WHERE id = ?", (email_id,)).fetchone()
    except sqlite3.IntegrityError as exc:
        raise HTTPException(status_code=409, detail="Email already exists or violates a data constraint.") from exc
    return {"success": True, "data": row_dict(row)}


@app.get("/api/v1/emails/{email_id}")
def get_email(email_id: str) -> dict:
    with closing(connect()) as db:
        row = db.execute("SELECT * FROM emails WHERE id = ?", (email_id,)).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="Email not found.")
    return {"success": True, "data": row_dict(row)}


@app.post("/api/v1/emails/{email_id}/analyze")
def analyze_email(email_id: str) -> dict:
    with closing(connect()) as db:
        email = db.execute("SELECT * FROM emails WHERE id = ?", (email_id,)).fetchone()
    if email is None:
        raise HTTPException(status_code=404, detail="Email not found.")
    try:
        from app.services.ai import analyze_email_content
        analysis = analyze_email_content(dict(email))
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    stamp = now_iso()
    suggestions = []
    with closing(connect()) as db:
        db.execute(
            "UPDATE emails SET category = ?, priority = ?, summary = ?, analysis_status = 'completed', updated_at = ? WHERE id = ?",
            (analysis["category"], analysis["priority"], analysis["summary"], stamp, email_id),
        )
        db.execute("UPDATE task_suggestions SET status = 'superseded', updated_at = ? WHERE email_id = ? AND status = 'pending'", (stamp, email_id))
        for item in analysis["suggested_tasks"]:
            # The evidence must be an exact quote from the source message. Unsupported claims are discarded.
            evidence = item["evidence"].strip()
            if not evidence or evidence not in (email["body_text"] or ""):
                continue
            suggestion_id = str(uuid4())
            db.execute(
                """INSERT INTO task_suggestions (id, email_id, title, description, due_at, priority, evidence, created_at, updated_at)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                (suggestion_id, email_id, item["title"], item.get("description", ""), item.get("due_at"), item["priority"], evidence, stamp, stamp),
            )
            suggestions.append({"id": suggestion_id, **item, "evidence": evidence, "status": "pending"})
        audit(db, "email.analyzed", "email", email_id, "AI analysis completed; suggestions await faculty review.")
        db.commit()
    return {"success": True, "data": {"email_id": email_id, "category": analysis["category"], "priority": analysis["priority"], "summary": analysis["summary"], "suggested_tasks": suggestions}}


@app.get("/api/v1/emails/{email_id}/suggestions")
def list_suggestions(email_id: str) -> dict:
    with closing(connect()) as db:
        if not db.execute("SELECT 1 FROM emails WHERE id = ?", (email_id,)).fetchone():
            raise HTTPException(status_code=404, detail="Email not found.")
        rows = db.execute("SELECT * FROM task_suggestions WHERE email_id = ? ORDER BY created_at DESC", (email_id,)).fetchall()
    return {"success": True, "data": {"items": [row_dict(r) for r in rows]}}


@app.post("/api/v1/suggestions/{suggestion_id}/accept", status_code=201)
def accept_suggestion(suggestion_id: str) -> dict:
    stamp, task_id = now_iso(), str(uuid4())
    with closing(connect()) as db:
        db.execute("BEGIN IMMEDIATE")
        suggestion = db.execute("SELECT * FROM task_suggestions WHERE id = ?", (suggestion_id,)).fetchone()
        if suggestion is None:
            raise HTTPException(status_code=404, detail="Task suggestion not found.")
        if suggestion["status"] != "pending":
            raise HTTPException(status_code=409, detail="This suggestion has already been reviewed.")
        db.execute(
            """INSERT INTO tasks (id, title, description, source_email_id, due_at, priority, status, extraction_evidence, created_at, updated_at)
               VALUES (?, ?, ?, ?, ?, ?, 'open', ?, ?, ?)""",
            (task_id, suggestion["title"], suggestion["description"], suggestion["email_id"], suggestion["due_at"], suggestion["priority"], suggestion["evidence"], stamp, stamp),
        )
        db.execute("UPDATE task_suggestions SET status = 'accepted', task_id = ?, updated_at = ? WHERE id = ?", (task_id, stamp, suggestion_id))
        audit(db, "task_suggestion.accepted", "task_suggestion", suggestion_id, "Faculty accepted extracted task.")
        db.commit()
        row = db.execute("SELECT * FROM tasks WHERE id = ?", (task_id,)).fetchone()
    return {"success": True, "data": row_dict(row)}


@app.post("/api/v1/suggestions/{suggestion_id}/reject")
def reject_suggestion(suggestion_id: str) -> dict:
    with closing(connect()) as db:
        cur = db.execute("UPDATE task_suggestions SET status = 'rejected', updated_at = ? WHERE id = ? AND status = 'pending'", (now_iso(), suggestion_id))
        if cur.rowcount == 0:
            exists = db.execute("SELECT 1 FROM task_suggestions WHERE id = ?", (suggestion_id,)).fetchone()
            if not exists:
                raise HTTPException(status_code=404, detail="Task suggestion not found.")
            raise HTTPException(status_code=409, detail="This suggestion has already been reviewed.")
        audit(db, "task_suggestion.rejected", "task_suggestion", suggestion_id)
        db.commit()
    return {"success": True, "data": {"id": suggestion_id, "status": "rejected"}}


@app.post("/api/v1/emails/{email_id}/draft")
def draft_reply(email_id: str, payload: DraftRequest) -> dict:
    with closing(connect()) as db:
        email = db.execute("SELECT * FROM emails WHERE id = ?", (email_id,)).fetchone()
    if email is None:
        raise HTTPException(status_code=404, detail="Email not found.")
    try:
        from app.services.ai import draft_email_reply
        draft = draft_email_reply(dict(email), payload.tone, payload.instructions)
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    return {"success": True, "data": {"draft": draft, "sent": False, "notice": "Draft only. Nothing has been sent."}}


@app.post("/api/v1/assistant/chat")
def assistant_chat(payload: ChatRequest) -> dict:
    try:
        from app.services.ai import chat
        answer = chat(payload.message)
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    return {"success": True, "data": {"answer": answer}}


@app.get("/api/v1/tasks")
def list_tasks(status: str | None = None) -> dict:
    with closing(connect()) as db:
        if status:
            rows = db.execute("SELECT * FROM tasks WHERE status = ? ORDER BY COALESCE(due_at, created_at), created_at DESC", (status,)).fetchall()
        else:
            rows = db.execute("SELECT * FROM tasks ORDER BY COALESCE(due_at, created_at), created_at DESC").fetchall()
    return {"success": True, "data": {"items": [row_dict(r) for r in rows]}}


@app.post("/api/v1/tasks", status_code=201)
def create_task(payload: TaskCreate) -> dict:
    stamp, task_id = now_iso(), str(uuid4())
    with closing(connect()) as db:
        if payload.source_email_id and not db.execute("SELECT 1 FROM emails WHERE id = ?", (payload.source_email_id,)).fetchone():
            raise HTTPException(status_code=404, detail="Source email not found.")
        db.execute(
            """INSERT INTO tasks (id, title, description, source_email_id, due_at, priority, status, extraction_evidence, created_at, updated_at)
               VALUES (?, ?, ?, ?, ?, ?, 'open', ?, ?, ?)""",
            (task_id, payload.title.strip(), payload.description, payload.source_email_id, payload.due_at, payload.priority, payload.extraction_evidence, stamp, stamp),
        )
        audit(db, "task.created", "task", task_id, "Task created manually.")
        db.commit()
        row = db.execute("SELECT * FROM tasks WHERE id = ?", (task_id,)).fetchone()
    return {"success": True, "data": row_dict(row)}


@app.patch("/api/v1/tasks/{task_id}")
def update_task(task_id: str, payload: TaskPatch) -> dict:
    changes = payload.model_dump(exclude_unset=True)
    if not changes:
        raise HTTPException(status_code=400, detail="No task fields supplied.")
    changes["updated_at"] = now_iso()
    with closing(connect()) as db:
        if not db.execute("SELECT 1 FROM tasks WHERE id = ?", (task_id,)).fetchone():
            raise HTTPException(status_code=404, detail="Task not found.")
        columns = ", ".join(f"{key} = ?" for key in changes)
        db.execute(f"UPDATE tasks SET {columns} WHERE id = ?", (*changes.values(), task_id))
        audit(db, "task.updated", "task", task_id, ",".join(changes.keys()))
        db.commit()
        row = db.execute("SELECT * FROM tasks WHERE id = ?", (task_id,)).fetchone()
    return {"success": True, "data": row_dict(row)}


@app.get("/api/v1/integrations/gmail/status")
def gmail_status() -> dict:
    from app.integrations.gmail import gmail_connection_status
    return {"success": True, "data": gmail_connection_status()}


@app.post("/api/v1/integrations/gmail/connect")
def gmail_connect() -> dict:
    from app.integrations.gmail import connect_gmail
    try:
        account = connect_gmail()
    except Exception as exc:
        raise HTTPException(status_code=503, detail="Gmail OAuth could not be completed. Verify the local OAuth client configuration and OS credential manager.") from exc
    with closing(connect()) as db:
        audit(db, "gmail.connected", "integration", "gmail", "Read-only Gmail scope.")
        db.commit()
    return {"success": True, "data": {"connected": True, "account": account, "scopes": ["gmail.readonly"]}}


@app.post("/api/v1/integrations/gmail/sync")
def gmail_sync(max_results: int = Query(default=50, ge=1, le=100)) -> dict:
    from app.integrations.gmail import fetch_recent_messages
    run_id, started = str(uuid4()), now_iso()
    with closing(connect()) as db:
        db.execute("INSERT INTO sync_runs (id, provider, status, started_at) VALUES (?, 'gmail', 'running', ?)", (run_id, started))
        db.commit()
    try:
        messages = fetch_recent_messages(max_results=max_results)
        inserted = 0
        with closing(connect()) as db:
            stamp = now_iso()
            for message in messages:
                cur = db.execute(
                    """INSERT OR IGNORE INTO emails (id, provider, provider_message_id, thread_id, sender, subject, received_at, snippet, body_text, created_at, updated_at)
                       VALUES (?, 'gmail', ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                    (str(uuid4()), message["id"], message.get("thread_id"), message.get("sender") or "Unknown sender", message.get("subject") or "(No subject)", message.get("received_at"), message.get("snippet") or "", message.get("body_text") or "", stamp, stamp),
                )
                inserted += cur.rowcount
            db.execute("UPDATE sync_runs SET status = 'completed', finished_at = ?, fetched_count = ?, inserted_count = ? WHERE id = ?", (stamp, len(messages), inserted, run_id))
            audit(db, "gmail.synced", "sync_run", run_id, f"fetched={len(messages)} inserted={inserted}")
            db.commit()
        return {"success": True, "data": {"run_id": run_id, "fetched": len(messages), "inserted": inserted, "duplicates_skipped": len(messages) - inserted}}
    except Exception as exc:
        with closing(connect()) as db:
            db.execute("UPDATE sync_runs SET status = 'failed', finished_at = ?, error_code = 'GMAIL_SYNC_FAILED' WHERE id = ?", (now_iso(), run_id))
            db.commit()
        raise HTTPException(status_code=503, detail="Gmail sync failed. Check the Gmail connection, API access and network, then retry.") from exc


@app.get("/api/v1/calendar/proposals")
def list_calendar_proposals() -> dict:
    with closing(connect()) as db:
        rows = db.execute("SELECT * FROM calendar_proposals ORDER BY created_at DESC").fetchall()
    return {"success": True, "data": {"items": [row_dict(r) for r in rows]}}


@app.post("/api/v1/calendar/proposals", status_code=201)
def create_calendar_proposal(payload: CalendarProposalIn) -> dict:
    try:
        start = datetime.fromisoformat(payload.start_at.replace("Z", "+00:00"))
        end = datetime.fromisoformat(payload.end_at.replace("Z", "+00:00"))
    except ValueError as exc:
        raise HTTPException(status_code=422, detail="start_at and end_at must be ISO-8601 timestamps.") from exc
    if end <= start:
        raise HTTPException(status_code=422, detail="end_at must be later than start_at.")
    stamp, proposal_id = now_iso(), str(uuid4())
    with closing(connect()) as db:
        db.execute(
            """INSERT INTO calendar_proposals (id, title, description, start_at, end_at, timezone, created_at, updated_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
            (proposal_id, payload.title.strip(), payload.description, start.isoformat(), end.isoformat(), payload.timezone, stamp, stamp),
        )
        audit(db, "calendar.proposed", "calendar_proposal", proposal_id, "Awaiting explicit faculty approval.")
        db.commit()
        row = db.execute("SELECT * FROM calendar_proposals WHERE id = ?", (proposal_id,)).fetchone()
    return {"success": True, "data": row_dict(row)}


@app.post("/api/v1/calendar/proposals/{proposal_id}/approve")
def approve_calendar_proposal(proposal_id: str) -> dict:
    with closing(connect()) as db:
        db.execute("BEGIN IMMEDIATE")
        proposal = db.execute("SELECT * FROM calendar_proposals WHERE id = ?", (proposal_id,)).fetchone()
        if proposal is None:
            raise HTTPException(status_code=404, detail="Calendar proposal not found.")
        if proposal["status"] != "pending_approval":
            raise HTTPException(status_code=409, detail="This proposal is not awaiting approval.")
        db.execute("UPDATE calendar_proposals SET status = 'processing', updated_at = ? WHERE id = ?", (now_iso(), proposal_id))
        db.commit()
    try:
        from calendar_module.calendar_service import create_calendar_event
        event = create_calendar_event(proposal["title"], proposal["description"], proposal["start_at"], proposal["end_at"])
    except Exception as exc:
        with closing(connect()) as db:
            db.execute("UPDATE calendar_proposals SET status = 'pending_approval', updated_at = ? WHERE id = ? AND status = 'processing'", (now_iso(), proposal_id))
            db.commit()
        raise HTTPException(status_code=503, detail="Calendar event was not created. Check Calendar OAuth configuration and try again.") from exc
    with closing(connect()) as db:
        db.execute("UPDATE calendar_proposals SET status = 'created', provider_event_id = ?, updated_at = ? WHERE id = ?", (event.get("id"), now_iso(), proposal_id))
        audit(db, "calendar.approved_and_created", "calendar_proposal", proposal_id, "Faculty approval recorded; event created.")
        db.commit()
        row = db.execute("SELECT * FROM calendar_proposals WHERE id = ?", (proposal_id,)).fetchone()
    return {"success": True, "data": {"proposal": row_dict(row), "event_id": event.get("id")}}


@app.post("/api/v1/calendar/proposals/{proposal_id}/reject")
def reject_calendar_proposal(proposal_id: str) -> dict:
    with closing(connect()) as db:
        cur = db.execute("UPDATE calendar_proposals SET status = 'rejected', updated_at = ? WHERE id = ? AND status = 'pending_approval'", (now_iso(), proposal_id))
        if cur.rowcount == 0:
            exists = db.execute("SELECT 1 FROM calendar_proposals WHERE id = ?", (proposal_id,)).fetchone()
            if not exists:
                raise HTTPException(status_code=404, detail="Calendar proposal not found.")
            raise HTTPException(status_code=409, detail="This proposal is not awaiting approval.")
        audit(db, "calendar.rejected", "calendar_proposal", proposal_id)
        db.commit()
    return {"success": True, "data": {"id": proposal_id, "status": "rejected"}}
