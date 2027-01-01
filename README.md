# Faculty Desktop Assistant

A local-first faculty productivity assistant with email intelligence, a reviewable task list and approval-gated calendar actions.

## Current implementation
- React + Vite interface (existing root-level `src/` is retained).
- FastAPI backend with a local SQLite store.
- Read-only Gmail OAuth integration and duplicate-safe recent-message sync.
- AI email classification, summaries and evidence-backed task suggestions (requires a local AI API key).
- Faculty review before suggested tasks become saved tasks.
- AI reply drafts only; the product does not send email.
- Calendar proposals remain pending until the faculty member explicitly approves them.
- Audit records for important approvals and synchronization actions.

## Run locally (Windows PowerShell)
```powershell
cd backend
py -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
uvicorn main:app --host 127.0.0.1 --port 8000 --reload
```

In a second terminal, from the repository root:
```powershell
pnpm install
pnpm dev
```

The API is available at http://127.0.0.1:8000 and its interactive docs at http://127.0.0.1:8000/docs. Keep the backend bound to loopback; do not expose this local service to the public internet.

## Google integration setup
1. Create a Google OAuth Desktop application client in Google Cloud.
2. Enable Gmail API and Google Calendar API for that project.
3. Place the downloaded OAuth client JSON at `backend/credentials.json` (or configure the local file path in `.env`).
4. Start the backend and use **Connect Gmail** in the Email screen.
5. The Gmail permission requested by this MVP is read-only (`gmail.readonly`). Calendar events are written only after an explicit approval action.

OAuth tokens are stored through the operating-system credential manager using Python keyring. If the credential store is unavailable, integration setup fails rather than writing a token to the frontend or repository.

## AI setup
Set `OPENAI_API_KEY` in `backend/.env`. The key remains on the backend machine and is never returned to the frontend. Change `OPENAI_MODEL` to a model available to your account. Without a configured provider, AI actions return a clear configuration error; they do not display fabricated results.

## Data and safety
- The SQLite database is local under `backend/data/` by default.
- Email bodies are treated as untrusted input by the AI analysis and drafting prompts.
- Suggested task evidence must be an exact quote from the source email; unsupported suggestions are discarded.
- Relative or ambiguous deadlines are not converted into dates.
- No automatic task creation, outbound email sending, email deletion, or calendar event creation.
- Calendar proposal creation does not write to Google Calendar; only the explicit approval endpoint does.
- Never commit `.env`, `credentials.json`, OAuth tokens, local database files, or real faculty email data.

## Test
```powershell
cd backend
pytest -q
```

## Release status
This is an active implementation branch, not a production release. Before rollout, complete the remaining authentication and authorization design, frontend integration verification, backup/restore, packaging, secure logging review and real-account end-to-end tests.
