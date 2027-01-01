# Implementation status

## Repository baseline
- Existing React + Vite frontend remains in the repository root.
- Existing screens include Dashboard, Tasks, Email, Docs, Chat, Settings, Profile and Calendar.
- Existing browser sample records and fake upload/AI flows were removed from the active screens.

## Implemented in this branch

### Backend and data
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

### Frontend
- Email UI uses live backend API calls for inbox, Gmail sync, analysis, suggestion review and draft replies.
- Task UI persists task changes.
- Calendar screen supports proposal creation, review and approval/rejection.
- Document screen uploads actual local files and asks questions against extracted text.
- Chat uses the configured AI API.
- Dashboard reads tasks and emails from the backend.
- Demo password and fake document/password/storage actions were removed.

## Verified checks
- Frontend TypeScript check and Vite production build passed in GitHub Actions for commit `df860d99b5f87fcbe4a26f513e0d99c76beeed34`.
- Backend test suite passed in GitHub Actions for commit `6b5eb8ccfbc25cda396c377f492721e66a38727a`.
- Document ingestion tests are being added; verify the newest workflow run before calling this branch green.

## Remaining before production rollout
- Real Google OAuth setup and end-to-end testing with the owner's Gmail/Calendar account.
- Real AI provider setup and live quality/security validation.
- Native desktop packaging and controlled backend lifecycle.
- User authentication, role-based authorization and local API request protection.
- OCR and email attachment extraction, if required.
- Backup/restore, structured operational logs and security review.
- Confirm data retention, deletion and recovery behavior with the department.
