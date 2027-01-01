# Faculty Desktop Assistant

A faculty productivity desktop assistant. The current implementation target is a reliable, local-first MVP focused on email intelligence and a reviewable task list.

## MVP boundaries
- Local API and SQLite persistence.
- Email records can be synced from a provider adapter or loaded from fixtures for development.
- AI analysis is an explicit service boundary; no fake model calls or invented conclusions.
- Suggested tasks require faculty confirmation before being saved.
- Calendar creation and outbound email are not enabled in this MVP.

## Development
```bash
cd backend
python -m venv .venv
# Windows PowerShell: .venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload
```

API docs: http://127.0.0.1:8000/docs

## Configuration
Copy `.env.example` to `.env` and set values as needed. Never commit credentials, OAuth tokens, real faculty email data, or production database files.

## Current status
This branch establishes the backend foundation and documented safety boundaries. Gmail OAuth, a production AI provider, desktop packaging, and end-to-end integration tests must be completed and validated before release.
