"""Conflict events from ACLED. Needs ACLED_EMAIL and ACLED_PASSWORD (a myACLED account).
Read ACLED's licence first: commercial use is paid, and use with AI is restricted."""
from datetime import datetime, timedelta, timezone

from ..regions import REGIONS
from .base import BadReply, Collector, Result

TOKEN_URL = "https://acleddata.com/oauth/token"
READ_URL = "https://acleddata.com/api/acled/read"


def fetch(ctx):
    login = ctx.http.post_form(TOKEN_URL, data={"username": ctx.settings.acled_email, "password": ctx.settings.acled_password, "grant_type": "password", "client_id": "acled"})
    if not login.get("access_token"):
        raise BadReply("ACLED did not return a token (check the account)")
    headers = {"Authorization": f"Bearer {login['access_token']}"}
    result = Result()
    window = f"{(ctx.now - timedelta(days=30)):%Y-%m-%d}|{ctx.now:%Y-%m-%d}"
    for region in REGIONS:
        reply = ctx.http.get_json(READ_URL, headers=headers, params={
            "_format": "json", "country": "|".join(name for _, _, name in region.countries),
            "event_date": window, "event_date_where": "BETWEEN", "limit": 500,
        })
        if not isinstance(reply, dict) or "data" not in reply:
            raise BadReply("ACLED reply was not in the expected form")
        for event in reply["data"]:
            try:
                lat, lng = float(event["latitude"]), float(event["longitude"])
                when = datetime.strptime(event["event_date"], "%Y-%m-%d").replace(tzinfo=timezone.utc)
            except (KeyError, TypeError, ValueError):
                continue
            if not region.contains(lat, lng):
                continue
            result.items.append({"external_id": str(event.get("event_id_cnty")), "region": region.id, "kind": "conflict",
                                 "title": f"{event.get('event_type')}: {event.get('notes') or ''}"[:200], "url": None,
                                 "occurred_at": when, "value": None, "meta": {"source": event.get("source")}})
    return result


# ACLED events are counted but never listed or put in an AI prompt (see dataset.UNLISTED).
COLLECTOR = Collector(
    name="acled", label="ACLED conflict events", family="conflict", requires=("acled_email", "acled_password"), every_minutes=720,
    credit="ACLED", url="https://acleddata.com/", licence="Licensed; commercial use needs a paid licence", fetch=fetch,
)
