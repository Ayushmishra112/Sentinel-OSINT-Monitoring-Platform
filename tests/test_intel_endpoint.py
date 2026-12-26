import asyncio
import json as _json
import logging
import re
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


def accepted_post(calls, text='{"headline": "h", "body": ["b"], "rationale": ["r"], "extended_rationale": ["e"]}'):
    def post(url, headers=None, json=None, **kwargs):
        calls.append((url, json))
        response = requests.Response()
        response.status_code = 200
        response._content = _json.dumps({"candidates": [{"content": {"parts": [{"text": text}]}}]}).encode()
        return response

    return post


def generate(monkeypatch, **fields):
    calls = []
    monkeypatch.setattr(server, "GEMINI_API_KEY", FAKE_KEY)
    monkeypatch.setattr(requests, "post", accepted_post(calls))
    result = asyncio.run(server.generate_intel_summary(make_request(**fields)))
    return result, calls


def test_uses_a_current_model_by_default(monkeypatch):
    monkeypatch.delenv("GEMINI_MODEL", raising=False)
    result, calls = generate(monkeypatch)
    assert "/models/gemini-3.5-flash-lite:generateContent" in calls[0][0]
    assert result.model == "gemini-3.5-flash-lite"


def test_model_can_be_changed_without_editing_code(monkeypatch):
    monkeypatch.setenv("GEMINI_MODEL", "gemini-test-model")
    result, calls = generate(monkeypatch)
    assert "/models/gemini-test-model:generateContent" in calls[0][0]
    assert result.model == "gemini-test-model"


def test_no_historical_analogs_are_asked_for_or_returned(monkeypatch):
    result, calls = generate(monkeypatch)
    assert "historical_analogs" not in _json.dumps(calls[0][1])
    assert "historical_analogs" not in result.model_dump()


def test_the_model_is_told_the_data_is_sample_data(monkeypatch):
    _, calls = generate(monkeypatch)
    instructions = calls[0][1]["systemInstruction"]["parts"][0]["text"]
    assert "sample data" in instructions
    assert "Do not invent" in instructions


def test_fallback_states_only_numbers_it_was_given():
    request = make_request(
        attention_score=92.4,
        delta_pct=18.2,
        confidence=0.87,
        sources=[{"name": "A", "value": 61}, {"name": "B", "value": 74}],
        tags=["Comms Surge"],
    )
    summary = server._fallback_summary(request)
    text = " ".join([summary.headline, *summary.body, *summary.rationale, *summary.extended_rationale])
    given = {"92.4", "18.2", "87", "61", "74", "2", "24"}
    assert set(re.findall(r"\d+(?:\.\d+)?", text)) <= given
    for claim in ["σ", "analog", "episodes", "historical", "baseline"]:
        assert claim not in text.lower()


def test_a_reply_without_a_headline_is_not_passed_off_as_model_output(monkeypatch):
    monkeypatch.setattr(server, "GEMINI_API_KEY", FAKE_KEY)
    monkeypatch.setattr(requests, "post", accepted_post([], text="{}"))
    result = asyncio.run(server.generate_intel_summary(make_request()))
    assert result.model == "static-fallback"
