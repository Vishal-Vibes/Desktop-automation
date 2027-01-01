"""Canonical ASGI entry point; run with: uvicorn main:app --host 127.0.0.1 --port 8000."""
from app.main import app

__all__ = ["app"]
