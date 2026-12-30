import asyncio
import importlib.util
import sys
from pathlib import Path

import pytest

SERVER = Path(__file__).resolve().parents[1] / "backend" / "server.py"
sys.path.insert(0, str(SERVER.parent))

from sentinel.settings import Settings  # noqa: E402


@pytest.fixture
def default_app(monkeypatch):
    """A fresh copy of the app built with no configured origins.

    The app reads CORS_ORIGINS when it is imported, possibly from backend/.env or
    by an earlier test. An empty value here wins: load_dotenv does not override.
    """
    monkeypatch.setenv("CORS_ORIGINS", "")
    monkeypatch.setenv("DATABASE_URL", "sqlite://")
    spec = importlib.util.spec_from_file_location("server_with_default_cors", SERVER)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module.app


def preflight(app, origin):
    """Send a CORS preflight straight to the ASGI app and return the response headers."""
    scope = {
        "type": "http",
        "method": "OPTIONS",
        "path": "/api/regions/red-sea/summary",
        "raw_path": b"/api/regions/red-sea/summary",
        "query_string": b"",
        "root_path": "",
        "scheme": "http",
        "server": ("localhost", 8000),
        "client": ("127.0.0.1", 50000),
        "headers": [
            (b"host", b"localhost:8000"),
            (b"origin", origin.encode()),
            (b"access-control-request-method", b"POST"),
            (b"access-control-request-headers", b"content-type"),
        ],
    }
    sent = []

    async def receive():
        return {"type": "http.request", "body": b"", "more_body": False}

    async def send(message):
        sent.append(message)

    asyncio.run(app(scope, receive, send))
    start = next(m for m in sent if m["type"] == "http.response.start")
    return {k.decode(): v.decode() for k, v in start["headers"]}


def test_local_frontend_is_allowed_without_credentials(default_app):
    headers = preflight(default_app, "http://localhost:3000")
    assert headers["access-control-allow-origin"] == "http://localhost:3000"
    assert "access-control-allow-credentials" not in headers


def test_other_origins_are_refused(default_app):
    assert "access-control-allow-origin" not in preflight(default_app, "https://evil.example")


def test_cors_origins_setting_replaces_the_default():
    assert Settings.from_env({}).allowed_origins() == ["http://localhost:3000", "http://127.0.0.1:3000"]
    configured = Settings.from_env({"CORS_ORIGINS": " https://a.example , https://b.example/,"})
    assert configured.allowed_origins() == ["https://a.example", "https://b.example"]
