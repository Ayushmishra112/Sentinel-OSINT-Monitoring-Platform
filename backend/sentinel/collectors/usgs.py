"""Earthquakes from the USGS GeoJSON feed. No key needed."""
from datetime import datetime, timezone

from ..regions import region_at
from .base import BadReply, Collector, Result

URL = "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson"


def fetch(ctx):
    reply = ctx.http.get_json(URL)
    if not isinstance(reply, dict) or "features" not in reply:
        raise BadReply("USGS feed was not in the expected form")
    result = Result()
    for feature in reply["features"]:
        props, coords = feature.get("properties") or {}, (feature.get("geometry") or {}).get("coordinates") or []
        if len(coords) < 2 or props.get("time") is None:
            continue
        region = region_at(coords[1], coords[0])
        if not region:
            continue
        when = datetime.fromtimestamp(props["time"] / 1000, timezone.utc)
        result.items.append({"external_id": str(feature.get("id")), "region": region.id, "kind": "quake", "title": props.get("title") or "Earthquake",
                             "url": props.get("url"), "occurred_at": when, "value": props.get("mag"), "meta": {}})
    return result


COLLECTOR = Collector(
    name="usgs", label="USGS earthquakes", family="hazard", requires=(), every_minutes=15,
    credit="U.S. Geological Survey", url="https://earthquake.usgs.gov/", licence="US government work", fetch=fetch,
)
