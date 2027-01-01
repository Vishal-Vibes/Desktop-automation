from __future__ import annotations

import json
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

APP_DIR = Path(__file__).resolve().parent.parent
DB_PATH = Path(os.getenv("DATABASE_PATH", str(APP_DIR / "data" / "faculty_assistant.sqlite3")))
CORS_ORIGINS = [x.strip() for x in os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",") if x.strip()]

app = FastAPI(title="Faculty Desktop Assistant API", version="0.1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization"],
)


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def connect() -> sqlite3.Connection:
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    db = sqlite3.connect(DB_PATH)
    db.row_factory = sqlite3.Row
    db.execute("PRAGMA foreign_keys = ON")
    return db


def init_db() -> None:
    with closing(connect()) as db:
        db.executescript("""
        CREATE TABLE IF NOT EXISTS emails (
            id TEXT PRIMARY KEY,
            provider TEXT NOT NULL DEFAULT 'local',
            provider_message_id TEXT,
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
        CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(status);
        CREATE INDEX IF NOT EXISTS idx_emails_received_at ON emails(received_at);
        """)
        db.commit()


@app.on_event("startup")
def startup() -> None:
    init_db()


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


def row_dict(row: sqlite3.Row) -> dict:
    return dict(row)


@app.get("/api/v1/health")
def health() -> dict:
    with closing(connect()) as db:
        db.execute("SELECT 1").fetchone()
    return {"success": True, "data": {"status": "ok", "database": "connected", "time": now_iso()}}


@app.get("/api/v1/emails")
def list_emails(limit: int = Query(default=50, ge=1, le=200), offset: int = Query(default=0, ge=0)) -> dict:
    with closing(connect()) as db:
        rows = db.execute("SELECT * FROM emails ORDER BY received_at DESC, created_at DESC LIMIT ? OFFSET ?", (limit, offset)).fetchall()
    return {"success": True, "data": {"items": [row_dict(r) for r in rows], "limit": limit, "offset": offset}}


@app.post("/api/v1/emails", status_code=201)
def add_email(payload: EmailIn) -> dict:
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
        row = db.execute("SELECT * FROM emails WHERE id = ?", (email_id,)).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="Email not found.")
    # Deliberately do not fabricate AI analysis. A configured provider adapter will own this operation.
    raise HTTPException(status_code=501, detail="AI analysis provider is not configured. Email content has not been analyzed.")


@app.get("/api/v1/tasks")
def list_tasks(status: str | None = None) -> dict:
    with closing(connect()) as db:
        if status:
            rows = db.execute("SELECT * FROM tasks WHERE status = ? ORDER BY created_at DESC", (status,)).fetchall()
        else:
            rows = db.execute("SELECT * FROM tasks ORDER BY created_at DESC").fetchall()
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
        db.commit()
        row = db.execute("SELECT * FROM tasks WHERE id = ?", (task_id,)).fetchone()
    return {"success": True, "data": row_dict(row)}
