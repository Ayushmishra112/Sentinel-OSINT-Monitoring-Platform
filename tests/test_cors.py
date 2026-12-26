import asyncio
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))
# Test the default even if backend/.env sets origins: load_dotenv does not override.
os.environ["CORS_ORIGINS"] = ""

import server  # noqa: E402


def preflight(origin):
    """Send a CORS preflight straight to the ASGI app and return the response headers."""
    scope = {
        "type": "http",
        "method": "OPTIONS",
        "path": "/api/intel/generate",
        "raw_path": b"/api/intel/generate",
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

    asyncio.run(server.app(scope, receive, send))
    start = next(m for m in sent if m["type"] == "http.response.start")
    return {k.decode(): v.decode() for k, v in start["headers"]}


def test_local_frontend_is_allowed_without_credentials():
    headers = preflight("http://localhost:3000")
    assert headers["access-control-allow-origin"] == "http://localhost:3000"
    assert "access-control-allow-credentials" not in headers


def test_other_origins_are_refused():
    assert "access-control-allow-origin" not in preflight("https://evil.example")


def test_cors_origins_setting_replaces_the_default(monkeypatch):
    monkeypatch.delenv("CORS_ORIGINS", raising=False)
    assert server.cors_origins() == ["http://localhost:3000", "http://127.0.0.1:3000"]

    monkeypatch.setenv("CORS_ORIGINS", " https://a.example , https://b.example/,")
    assert server.cors_origins() == ["https://a.example", "https://b.example"]
