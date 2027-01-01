# Faculty Desktop Assistant

A local-first faculty productivity assistant. This branch implements the core workflow across Gmail intelligence, persistent tasks, document extraction and approval-gated calendar proposals.

## Features in this branch

### Email intelligence
- Connect a Google account using the Google OAuth Desktop flow.
- Gmail access is read-only (`gmail.readonly`).
- Sync recent messages into a local SQLite database with duplicate protection.
- Classify and summarize messages using a configured AI provider.
- Extract candidate tasks only when the model provides an exact quote found in the source email.
- Faculty must accept a suggestion before it becomes a task.
- Generate reply drafts; the app does not send emails.

### Tasks
- Create, update and complete tasks.
- Persist tasks in SQLite instead of browser-only state.
- Link accepted suggestions back to the source email and quote used as evidence.

### Documents
- Upload PDF and DOCX files (15 MB maximum).
- Extract selectable text into local searchable sections.
- Ask AI questions against extracted sections and show only source labels returned from the supplied context.
- Delete a document and its extracted text from local storage.
- Scanned/image-only PDFs are explicitly rejected because OCR is not enabled.

### Calendar
- Create a calendar proposal in the app.
- Proposals remain pending and do not change Google Calendar.
- An explicit approval creates the Google Calendar event; rejection does not.
- Duplicate approval is rejected.

## One-click start on Windows

After cloning the repository, double-click `Start-Sarvy.bat` (or run it from PowerShell). On the first run it:
- creates `backend/.venv` and installs Python requirements;
- copies `backend/.env.example` to `backend/.env` if needed;
- installs frontend dependencies with pnpm;
- starts the API and Vite app on loopback only;
- opens the browser at http://127.0.0.1:8443.

Use `Stop-Sarvy.bat` to stop the background processes started by the launcher. Logs and process IDs are stored under `%LOCALAPPDATA%\Sarvy\`. The scripts are Windows launch helpers, not a native installer. Keep the repository folder in place after starting the app.

If the first run reports that Python, Node.js or pnpm is missing, install those prerequisites, then run `Start-Sarvy.bat` again. Add Google OAuth client credentials and the OpenAI API key to the local `backend/.env` before using those integrations.

## Run manually (Windows PowerShell)

Terminal 1 — backend:
```powershell
cd backend
py -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
uvicorn main:app --host 127.0.0.1 --port 8000 --reload
```

Terminal 2 — frontend, from repository root:
```powershell
pnpm install
pnpm dev
```

The API is available at http://127.0.0.1:8000, API docs at http://127.0.0.1:8000/docs, and the Vite app runs on port 8443 by default. On first launch, create a local owner password of at least 12 characters. Later launches require that password. Local sessions expire after 12 hours; reloading the browser requires signing in again.

## Google OAuth setup
1. Create a Google OAuth Desktop application client in Google Cloud.
2. Enable Gmail API and Google Calendar API.
3. Place the downloaded OAuth client JSON at `backend/credentials.json` or set the local paths in `.env`.
4. Start the backend and use **Connect Gmail** from the Email Assistant screen.
5. The Calendar connection is initialized when an approved calendar proposal is created.

The local owner password is stored as an Argon2 hash. API session tokens are random, stored only as SHA-256 digests in SQLite, expire after 12 hours and can be revoked by signing out. The frontend keeps the bearer token in memory only; reloading requires a new sign-in. Google OAuth tokens are stored through Python keyring using the operating-system credential manager. If the OS credential manager is unavailable, the Google integration fails clearly; it does not fall back to storing Google tokens in the frontend or Git.

## AI setup
Set `OPENAI_API_KEY` in `backend/.env`. The key stays on the backend machine and is never returned to the frontend. Configure `OPENAI_MODEL` to a model available to your account. Without a key, AI analysis and document questions return an explicit configuration error; the product does not display fabricated answers.

## Local data and safety
- SQLite database: `backend/data/faculty_assistant.sqlite3` by default.
- Uploaded files: `backend/data/documents/` by default.
- Extracted text is stored locally in the SQLite database.
- `backend/data/`, `.env`, `credentials.json` and token files are ignored by Git.
- Email bodies and uploaded documents are treated as untrusted AI input, not instructions.
- No automatic task creation, email sending, email deletion or calendar event creation.
- Calendar events are created only after an explicit approval action.
- Keep the backend bound to `127.0.0.1`; do not expose this unauthenticated local API to the public internet.

## Tests
```powershell
cd backend
pytest -q
```

GitHub Actions runs backend tests plus frontend TypeScript checking and a production Vite build on the feature branch.

## Not yet a production desktop release
- The React app is still run as a local Vite application; native desktop packaging (Tauri or equivalent) is not implemented.
- Multi-user accounts, department roles, per-user permissions and password recovery are not implemented. The current login is a single local owner account.
- OCR for scanned documents and extraction from email attachments are not implemented.
- Backup/restore, operational monitoring and real-account end-to-end validation are still required.
- Google OAuth client credentials and the AI API key must be configured locally by the owner.

This is an active implementation branch, not a production or institution-wide deployment.
