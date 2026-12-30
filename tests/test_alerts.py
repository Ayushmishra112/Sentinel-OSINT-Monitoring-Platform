from datetime import datetime, timedelta, timezone

from sentinel.alerts import check_sources
from sentinel.settings import Settings

NOW = datetime(2026, 12, 26, 12, 0, tzinfo=timezone.utc)


def test_a_problem_is_reported_once_and_recovery_is_reported(store):
    sent = []
    settings = Settings.from_env({"ALERT_WEBHOOK_URL": "https://hooks.example/x"})
    store.record_run("usgs", NOW, "failed", "ConnectionError", 0)
    for _ in range(3):
        check_sources(store, settings, NOW, send=lambda url, text: sent.append(text))
    store.record_run("usgs", NOW + timedelta(minutes=30), "ok", "", 1)
    check_sources(store, settings, NOW + timedelta(minutes=31), send=lambda url, text: sent.append(text))
    assert len(sent) == 2
    assert "USGS" in sent[0] and "failed" in sent[0]
    assert "recovered" in sent[1]


def test_no_webhook_means_nothing_is_sent(store):
    store.record_run("usgs", NOW, "failed", "x", 0)
    check_sources(store, Settings.from_env({}), NOW, send=lambda *a: (_ for _ in ()).throw(AssertionError("sent")))
