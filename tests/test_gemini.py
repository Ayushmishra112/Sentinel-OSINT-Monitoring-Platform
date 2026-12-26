"""The one outbound call to the model."""
import json
import logging

import pytest
import requests

from sentinel import summaries
from sentinel.regions import region_by_id
from sentinel.settings import Settings
from sentinel.store import Store

FAKE_KEY = "FAKE-KEY-DO-NOT-LOG-123"


def reply(status=200, text='{"headline": {"text": "h", "cites": [1]}}'):
    def post(url, headers=None, json=None, **kwargs):
        post.calls.append((url, headers, json))
        response = requests.Response()
        response.status_code = status
        response.url = url
        response._content = __import__("json").dumps({"candidates": [{"content": {"parts": [{"text": text}]}}]}).encode()
        return response

    post.calls = []
    return post


def call(monkeypatch, env, post):
    monkeypatch.setattr(requests, "post", post)
    settings = Settings.from_env(dict({"GEMINI_API_KEY": FAKE_KEY}, **env))
    prompt = summaries.build_prompt("Red Sea", [{"n": 1, "title": "t", "source": "s", "at": "T-1"}], sample=True)
    return summaries.call_gemini(settings, prompt)


def test_uses_a_current_model_and_sends_the_key_in_a_header(monkeypatch):
    post = reply()
    call(monkeypatch, {}, post)
    url, headers, body = post.calls[0]
    assert "/models/gemini-3.5-flash-lite:generateContent" in url
    assert FAKE_KEY not in url and headers["x-goog-api-key"] == FAKE_KEY
    instructions = body["systemInstruction"]["parts"][0]["text"]
    assert "Do not invent" in instructions and "sample data" in instructions and "historical" not in instructions


def test_the_model_can_be_changed_without_editing_code(monkeypatch):
    post = reply()
    call(monkeypatch, {"GEMINI_MODEL": "gemini-test-model"}, post)
    assert "/models/gemini-test-model:generateContent" in post.calls[0][0]


def test_a_failed_call_never_logs_the_key(monkeypatch, caplog):
    monkeypatch.setattr(requests, "post", reply(status=400))
    settings = Settings.from_env({"GEMINI_API_KEY": FAKE_KEY})
    with caplog.at_level(logging.INFO):
        result = summaries.summarise(Store("sqlite://"), settings, region_by_id("red-sea"), [{"n": 1, "title": "t", "source": "s", "at": "x"}],
                                     lambda prompt: summaries.call_gemini(settings, prompt), __import__("datetime").datetime(2026, 12, 26))
    assert result == (None, "unavailable")
    assert FAKE_KEY not in caplog.text and "HTTP status 400" in caplog.text
