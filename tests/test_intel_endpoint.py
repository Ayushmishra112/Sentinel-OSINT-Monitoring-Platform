import asyncio
import logging
import sys
from pathlib import Path

import requests

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))

import server  # noqa: E402

FAKE_KEY = "FAKE-KEY-DO-NOT-LOG-123"


def make_request(**overrides):
    fields = dict(
        hotspot_id="x",
        region="X",
        attention_score=90,
        delta_pct=5,
        confidence=0.8,
        threat_tier="ELEVATED",
    )
    fields.update(overrides)
    return server.IntelGenerateRequest(**fields)


def rejected_post(calls):
    def post(url, headers=None, **kwargs):
        calls.append((url, headers))
        response = requests.Response()
        response.status_code = 400
        response.reason = "Bad Request"
        response.url = url
        return response

    return post


def test_failed_model_call_never_logs_the_api_key(monkeypatch, caplog):
    calls = []
    monkeypatch.setattr(server, "GEMINI_API_KEY", FAKE_KEY)
    monkeypatch.setattr(requests, "post", rejected_post(calls))

    with caplog.at_level(logging.DEBUG):
        result = asyncio.run(server.generate_intel_summary(make_request()))

    url, headers = calls[0]
    assert FAKE_KEY not in url
    assert headers["x-goog-api-key"] == FAKE_KEY
    assert FAKE_KEY not in caplog.text
    assert "400" in caplog.text
    assert result.model == "static-fallback"


def test_error_text_that_contains_the_key_is_not_logged(monkeypatch, caplog):
    def post(url, **kwargs):
        raise requests.ConnectionError(f"could not send header {FAKE_KEY}")

    monkeypatch.setattr(server, "GEMINI_API_KEY", FAKE_KEY)
    monkeypatch.setattr(requests, "post", post)

    with caplog.at_level(logging.DEBUG):
        asyncio.run(server.generate_intel_summary(make_request()))

    assert FAKE_KEY not in caplog.text
    assert "ConnectionError" in caplog.text


def test_negative_delta_has_a_single_sign():
    request = make_request(delta_pct=-5)
    for text in (server._fallback_summary(request).headline, server._build_user_prompt(request)):
        assert "-5.0%" in text
        assert "+-" not in text
