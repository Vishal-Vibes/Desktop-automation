# Implementation status

## Repository baseline
- Existing React + Vite frontend remains in the repository root.
- Existing screens include Dashboard, Tasks, Email, Docs, Chat, Settings, Profile and Calendar.
- Existing browser sample records and fake upload/AI flows were removed from the active screens.

## Implemented in this branch

### Backend and data
- Single local owner account with first-run password setup, Argon2 password hashing, random bearer sessions, 12-hour expiry and server-side logout revocation.
- Protected API routes; only health and login/setup/status endpoints are public.
- FastAPI canonical entry point at `backend/main.py`.
- SQLite persistence for emails, tasks, task suggestions, calendar proposals, documents, sync runs and audit logs.
- Health, task, email, document, Gmail, AI and calendar proposal endpoints.
- Local data directory ignored by Git.

### Email and tasks
- Gmail OAuth read-only integration.
- Recent message synchronization with provider-message deduplication.
- AI email classification, summary and evidence-checked candidate task extraction.
- Candidate tasks remain pending until faculty accepts or rejects them.
- Tasks persist in SQLite and are shared by the dashboard and task screen.
- Reply generation creates a draft only; no send endpoint exists.

### Documents
- PDF and DOCX upload, content extraction and local storage.
- 15 MB upload size limit, extension/content checks and duplicate-file protection.
- Document questions use an AI service with source labels from extracted content.
- Local document deletion removes extracted text and the stored file.
- Scanned/image-only PDFs are rejected; OCR is not included.

### Calendar
- Calendar proposals are persisted in SQLite.
- Proposal creation does not call Google Calendar.
- Explicit approve action creates the event.
- Reject action creates no event.
- Duplicate review/approval attempts are rejected.
- Tests mock the calendar provider to verify the approval gate.

### Local Windows launch
- Added `Start-Sarvy.bat` and `Stop-Sarvy.bat` with PowerShell scripts under `scripts/`.
- Launcher bootstraps the Python venv, backend dependencies, local environment template and frontend dependencies when missing.
- Starts FastAPI and Vite bound to loopback, checks readiness and opens the browser; writes logs/PIDs under the current Windows user's LocalAppData.
- This is a local browser launch helper, not a native desktop installer. Actual execution on the owner's Windows machine has not been verified from this environment.

### Frontend
- Email UI uses live backend API calls for inbox, Gmail sync, analysis, suggestion review and draft replies.
- Task UI persists task changes.
- Calendar screen supports proposal creation, review and approval/rejection.
- Document screen uploads actual local files and asks questions against extracted text.
- Chat uses the configured AI API.
- Dashboard reads tasks and emails from the backend.
- Demo password and fake document/password/storage actions were removed.

## Verified checks
- Earlier pre-auth baseline: GitHub Actions passed for branch commit `77b010aad4d8335664dc1796c35cc63ded7882ae` (frontend typecheck/build and 8 backend tests).
- Current branch adds local owner authentication and tests; rerun the latest GitHub Actions workflow before treating the updated branch as green.
- Test coverage includes task persistence, email suggestion acceptance, evidence filtering, calendar approval boundaries, DOCX upload, duplicate prevention, document Q&A wiring, deletion and local authentication.

## Remaining before production rollout
- Real Google OAuth setup and end-to-end testing with the owner's Gmail/Calendar account.
- Real AI provider setup and live quality/security validation.
- Native desktop packaging and controlled backend lifecycle.
- User authentication, role-based authorization and local API request protection.
- OCR and email attachment extraction, if required.
- Backup/restore, structured operational logs and security review.
- Confirm data retention, deletion and recovery behavior with the department.
