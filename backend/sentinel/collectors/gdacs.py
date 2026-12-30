"""Disaster alerts from GDACS. No key needed."""
from datetime import datetime, timedelta, timezone

from ..regions import region_at
from .base import BadReply, Collector, Result

URL = "https://www.gdacs.org/gdacsapi/api/events/geteventlist/SEARCH"


def _date(text):
    try:
        return datetime.fromisoformat(str(text)[:19]).replace(tzinfo=timezone.utc)
    except ValueError:
        return None


def fetch(ctx):
    # Green alerts run to hundreds a week; a page holds 100, far more than a week of the other two
    reply = ctx.http.get_json(URL, params={"eventlist": "EQ;TC;FL;VO;DR;WF", "alertlevel": "Orange;Red", "fromdate": (ctx.now - timedelta(days=7)).strftime("%Y-%m-%d"), "todate": ctx.now.strftime("%Y-%m-%d")})
    if reply is None:
        return Result()
    if not isinstance(reply, dict) or "features" not in reply:
        raise BadReply("GDACS reply was not in the expected form")
    result = Result()
    for feature in reply["features"]:
        props, coords = feature.get("properties") or {}, (feature.get("geometry") or {}).get("coordinates") or []
        if len(coords) < 2 or not isinstance(coords[0], (int, float)):
            continue
        region = region_at(coords[1], coords[0])
        if not region:
            continue
        # dated by when it was last active: a drought or a long storm began well before today
        when = _date(props.get("todate")) or _date(props.get("fromdate"))
        if not when:
            continue
        when = min(when, ctx.now)
        link = props.get("url")
        result.items.append({"external_id": f"{props.get('eventtype')}-{props.get('eventid')}", "region": region.id, "kind": "disaster",
                             "title": props.get("name") or props.get("htmldescription") or "Disaster alert",
                             "url": link.get("report") if isinstance(link, dict) else link, "occurred_at": when, "value": None,
                             "meta": {"alert": props.get("alertlevel")}})
    return result


COLLECTOR = Collector(
    name="gdacs", label="GDACS disaster alerts", family="hazard", requires=(), every_minutes=60,
    credit="Global Disaster Alert and Coordination System, GDACS", url="https://www.gdacs.org/", licence="EU content is CC BY 4.0: credit and note changes", fetch=fetch,
)
