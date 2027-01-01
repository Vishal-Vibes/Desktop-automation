from __future__ import annotations

import json
import os
from pathlib import Path

import keyring
from google.auth.transport.requests import Request
from google.oauth2.credentials import Credentials
from google_auth_oauthlib.flow import InstalledAppFlow

SCOPES = ["https://www.googleapis.com/auth/calendar.events"]
SERVICE_NAME = "FacultyDesktopAssistant"
TOKEN_KEY = "calendar-oauth-token"
BACKEND_DIR = Path(__file__).resolve().parents[1]
CREDENTIALS_FILE = Path(os.getenv("GOOGLE_CALENDAR_CLIENT_FILE", os.getenv("GOOGLE_OAUTH_CLIENT_FILE", str(BACKEND_DIR / "credentials.json"))))
if not CREDENTIALS_FILE.is_absolute():
    CREDENTIALS_FILE = (BACKEND_DIR / CREDENTIALS_FILE).resolve()
LEGACY_TOKEN_FILE = BACKEND_DIR / "token.json"


def get_google_credentials():
    """Load Calendar OAuth credentials from the OS credential store.

    A legacy ignored token.json is migrated into the credential store on first use.
    """
    stored = keyring.get_password(SERVICE_NAME, TOKEN_KEY)
    if stored:
        credentials = Credentials.from_authorized_user_info(json.loads(stored), SCOPES)
    elif LEGACY_TOKEN_FILE.exists():
        credentials = Credentials.from_authorized_user_file(str(LEGACY_TOKEN_FILE), SCOPES)
        keyring.set_password(SERVICE_NAME, TOKEN_KEY, credentials.to_json())
        LEGACY_TOKEN_FILE.unlink(missing_ok=True)
    else:
        credentials = None

    if credentials and credentials.expired and credentials.refresh_token:
        credentials.refresh(Request())
        keyring.set_password(SERVICE_NAME, TOKEN_KEY, credentials.to_json())

    if credentials and credentials.valid:
        return credentials

    if not CREDENTIALS_FILE.exists():
        raise RuntimeError(f"Google OAuth client file not found: {CREDENTIALS_FILE}")

    flow = InstalledAppFlow.from_client_secrets_file(str(CREDENTIALS_FILE), SCOPES)
    credentials = flow.run_local_server(port=0, open_browser=True)
    keyring.set_password(SERVICE_NAME, TOKEN_KEY, credentials.to_json())
    return credentials
