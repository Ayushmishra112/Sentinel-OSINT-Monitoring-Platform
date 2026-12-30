"""Tells you once when a source stops working, and once when it recovers.
Nothing is sent unless ALERT_WEBHOOK_URL is filled in (a Slack-style incoming webhook)."""
import logging
from datetime import timedelta

logger = logging.getLogger("sentinel.alerts")


def source_state(store, collector_name, every_minutes, now):
    """'ok', 'failed', 'stale' or 'waiting' for a configured source."""
    last = store.last_run(collector_name)
    if not last or last["status"] == "not_configured":
        return "waiting"
    if last["status"] == "failed":
        return "failed"
    return "stale" if now - last["at"] > timedelta(minutes=every_minutes * 3) else "ok"


def _post(url, text):
    import requests

    requests.post(url, json={"text": text}, timeout=10).raise_for_status()


def check_sources(store, settings, now, send=_post):
    if not settings.alert_webhook_url:
        return
    from .collect import missing
    from .collectors import ALL

    for collector in ALL:
        if missing(collector, settings):
            continue
        state = source_state(store, collector.name, collector.every_minutes, now)
        key = f"alert:{collector.name}"
        bad = store.get_state(key, False)
        if state in ("failed", "stale") and not bad:
            text = f"Sentinel: {collector.label} has {'failed' if state == 'failed' else 'stopped updating'}."
        elif state == "ok" and bad:
            text = f"Sentinel: {collector.label} has recovered."
        else:
            continue
        try:
            send(settings.alert_webhook_url, text)
        except Exception as error:  # try again on the next pass
            logger.error("alert not sent: %s", type(error).__name__)
            continue
        store.set_state(key, state != "ok")
