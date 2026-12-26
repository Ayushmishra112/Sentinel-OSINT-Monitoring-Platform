"""Internet outages from Cloudflare Radar. Needs CLOUDFLARE_API_TOKEN (free)."""
from datetime import datetime, timedelta

from ..regions import REGIONS
from .base import BadReply, Collector, Result

URL = "https://api.cloudflare.com/client/v4/radar/annotations/outages"


def fetch(ctx):
    reply = ctx.http.get_json(URL, params={"dateRange": "7d", "format": "json"}, headers={"Authorization": f"Bearer {ctx.settings.cloudflare_api_token}"})
    try:
        annotations = reply["result"]["annotations"]
    except (KeyError, TypeError):
        raise BadReply("Cloudflare Radar reply was not in the expected form")
    result = Result()
    # one reading per region and hour for the week asked about, zero when nothing started
    first = (ctx.now - timedelta(days=7)).replace(minute=0, second=0, microsecond=0)
    hours = {(r.id, first + timedelta(hours=h)): 0 for r in REGIONS for h in range(7 * 24 + 1)}
    for note in annotations:
        started = note.get("startDate") or note.get("start_date")
        if not started:
            continue
        when = datetime.fromisoformat(started.replace("Z", "+00:00"))
        places = set(note.get("locations") or [])
        for region in REGIONS:
            if not places & {code for code, _, _ in region.countries}:
                continue
            result.items.append({"external_id": f"{region.id}:{note.get('id')}", "region": region.id, "kind": "outage",
                                 "title": note.get("description") or "Internet outage", "url": note.get("linkedUrl"),
                                 "occurred_at": when, "value": None, "meta": {}})
            key = (region.id, when.replace(minute=0, second=0, microsecond=0))
            hours[key] = hours.get(key, 0) + 1
    result.counts = [(region_id, hour, value) for (region_id, hour), value in hours.items()]
    return result


COLLECTOR = Collector(
    name="radar", label="Cloudflare Radar outages", family="internet", requires=("cloudflare_api_token",), every_minutes=60,
    credit="Cloudflare Radar", url="https://radar.cloudflare.com/", licence="CC BY-NC 4.0: non-commercial use", fetch=fetch,
)
