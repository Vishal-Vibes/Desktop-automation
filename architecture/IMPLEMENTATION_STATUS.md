# Implementation status

## Repository baseline
- Existing React + Vite frontend is in the repository root.
- Existing navigation/screens include dashboard, tasks, email, docs, chat, settings, and profile.
- Existing UI uses local React state and sample data in places; do not move the frontend into a new `frontend/` directory.

## Backend foundation in this branch
- FastAPI app with CORS allowlist.
- SQLite schema initialization for emails and tasks.
- Health, email read/create, task read/create/update endpoints.
- Input validation and duplicate email conflict handling.
- Explicit 501 response for AI analysis until a real provider is configured.

## Not yet production complete
- Gmail OAuth and secure token storage.
- Real Gmail sync and incremental/deduplicated sync tests.
- AI provider adapter, prompt-injection-resistant processing, and evidence-backed task extraction.
- Calendar proposal/approval workflow.
- Frontend API integration and error/loading states.
- Authentication/authorization, audit log, backup/restore, packaging, and release testing.

## Safety requirements
- No outbound email or email deletion in MVP.
- Do not store OAuth tokens in frontend, SQLite, or Git.
- Treat email bodies and attachments as untrusted data.
- Require faculty confirmation before creating tasks from extracted suggestions.
- Calendar writes require a separate explicit approval action.
