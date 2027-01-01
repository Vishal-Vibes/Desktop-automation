from __future__ import annotations

import base64
import json
import os
from datetime import datetime, timezone
from email.utils import parseaddr
from html.parser import HTMLParser
from pathlib import Path

import keyring
from google.auth.transport.requests import Request
from google.oauth2.credentials import Credentials
from google_auth_oauthlib.flow import InstalledAppFlow
from googleapiclient.discovery import build

SCOPES = ["https://www.googleapis.com/auth/gmail.readonly"]
SERVICE_NAME = "FacultyDesktopAssistant"
TOKEN_KEY = "gmail-oauth-token"
BACKEND_DIR = Path(__file__).resolve().parents[2]
CLIENT_FILE = Path(os.getenv("GOOGLE_OAUTH_CLIENT_FILE", str(BACKEND_DIR / "credentials.json")))
if not CLIENT_FILE.is_absolute():
    CLIENT_FILE = (BACKEND_DIR / CLIENT_FILE).resolve()


class _TextExtractor(HTMLParser):
    def __init__(self):
        super().__init__()
        self.parts = []

    def handle_data(self, data):
        if data.strip():
            self.parts.append(data.strip())


def _decode(data: str) -> str:
    try:
        return base64.urlsafe_b64decode(data + "=" * (-len(data) % 4)).decode("utf-8", errors="replace")
    except Exception:
        return ""


def _find_body(payload: dict) -> str:
    mime = payload.get("mimeType", "")
    data = payload.get("body", {}).get("data")
    if data and mime == "text/plain":
        return _decode(data)
    if data and mime == "text/html":
        parser = _TextExtractor()
        parser.feed(_decode(data))
        return "\n".join(parser.parts)
    for part in payload.get("parts", []) or []:
        body = _find_body(part)
        if body:
            return body
    return ""


def _credentials(interactive: bool = False):
    stored = keyring.get_password(SERVICE_NAME, TOKEN_KEY)
    creds = Credentials.from_authorized_user_info(json.loads(stored), SCOPES) if stored else None
    if creds and creds.expired and creds.refresh_token:
        creds.refresh(Request())
        keyring.set_password(SERVICE_NAME, TOKEN_KEY, creds.to_json())
    if creds and creds.valid:
        return creds
    if not interactive:
        return None
    if not CLIENT_FILE.exists():
        raise RuntimeError(f"Google OAuth client file not found: {CLIENT_FILE}. Add your downloaded credentials.json locally; do not commit it.")
    flow = InstalledAppFlow.from_client_secrets_file(str(CLIENT_FILE), SCOPES)
    creds = flow.run_local_server(port=0, open_browser=True)
    keyring.set_password(SERVICE_NAME, TOKEN_KEY, creds.to_json())
    return creds


def gmail_connection_status() -> dict:
    try:
        creds = _credentials(interactive=False)
        return {"connected": bool(creds), "credentials_file_present": CLIENT_FILE.exists(), "scopes": SCOPES}
    except Exception:
        return {"connected": False, "credentials_file_present": CLIENT_FILE.exists(), "scopes": SCOPES, "warning": "OS credential store is unavailable or the saved token could not be read."}


def connect_gmail() -> str:
    creds = _credentials(interactive=True)
    service = build("gmail", "v1", credentials=creds, cache_discovery=False)
    profile = service.users().getProfile(userId="me").execute()
    return str(profile.get("emailAddress", "Connected Gmail account"))


def fetch_recent_messages(max_results: int = 50) -> list[dict]:
    creds = _credentials(interactive=False)
    if not creds:
        raise RuntimeError("Gmail is not connected. Add credentials.json locally, then use Connect Gmail.")
    service = build("gmail", "v1", credentials=creds, cache_discovery=False)
    result = service.users().messages().list(userId="me", maxResults=max_results, q="newer_than:90d").execute()
    messages = []
    for item in result.get("messages", []):
        msg = service.users().messages().get(userId="me", id=item["id"], format="full").execute()
        headers = {h.get("name", "").lower(): h.get("value", "") for h in msg.get("payload", {}).get("headers", [])}
        sender_name, sender_email = parseaddr(headers.get("from", ""))
        sender = f"{sender_name} <{sender_email}>" if sender_name and sender_email else headers.get("from", "Unknown sender")
        internal_ms = msg.get("internalDate")
        received = datetime.fromtimestamp(int(internal_ms) / 1000, tz=timezone.utc).isoformat() if internal_ms else None
        messages.append({
            "id": msg["id"],
            "thread_id": msg.get("threadId"),
            "sender": sender,
            "subject": headers.get("subject", "(No subject)"),
            "received_at": received,
            "snippet": msg.get("snippet", ""),
            "body_text": _find_body(msg.get("payload", {}))[:50000],
        })
    return messages
