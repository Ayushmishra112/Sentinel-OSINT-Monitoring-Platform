"""News volume and headlines per region from the GDELT DOC 2.0 API. No key needed."""
import hashlib
import re
from collections import defaultdict
from datetime import datetime, timedelta, timezone
from math import ceil

from ..regions import REGIONS
from .base import BadReply, Collector, Result

URL = "https://api.gdeltproject.org/api/v2/doc/doc"
BACKFILL_DAYS = 90
CHUNK_DAYS = 7  # longer windows come back as daily figures, which are no use here


def _time(text):
    return datetime.strptime(re.sub(r"[^0-9]", "", text)[:14], "%Y%m%d%H%M%S").replace(tzinfo=timezone.utc)


def _hourly(reply):
    try:
        points = [(_time(p["date"]), float(p["value"])) for p in reply["timeline"][0]["data"]]
    except (KeyError, IndexError, TypeError, ValueError):
        raise BadReply("GDELT timeline was not in the expected form")
    gaps = sorted((b[0] - a[0]).total_seconds() for a, b in zip(points, points[1:]))
    if gaps and gaps[len(gaps) // 2] >= 20 * 3600:
        raise BadReply("GDELT returned daily figures where hourly ones were needed")
    totals = defaultdict(float)
    for when, value in points:
        totals[when.replace(minute=0, second=0, microsecond=0)] += value
    return totals


def fetch(ctx):
    result = Result()
    for region in REGIONS:
        days = ctx.backfill_days
        if days is None:
            stored = ctx.store.counts("gdelt_news", region.id, since=ctx.now - timedelta(days=BACKFILL_DAYS))
            # reach back to the last stored hour, so a stopped collector leaves no hole
            days = ceil((ctx.now - stored[-1][0]) / timedelta(days=1)) + 1 if stored else BACKFILL_DAYS
        days = min(BACKFILL_DAYS, max(2, days))
        hours = {}
        end = ctx.now
        while end > ctx.now - timedelta(days=days):
            start = max(end - timedelta(days=CHUNK_DAYS), ctx.now - timedelta(days=days))
            reply = ctx.http.get_json(URL, params={
                "query": region.news_query, "mode": "timelinevolraw", "format": "json",
                "startdatetime": start.strftime("%Y%m%d%H%M%S"), "enddatetime": end.strftime("%Y%m%d%H%M%S"),
            })
            hours.update(_hourly(reply))
            end = start
        result.counts.extend((region.id, when, value) for when, value in sorted(hours.items()))

        articles = ctx.http.get_json(URL, params={"query": region.news_query, "mode": "artlist", "format": "json", "maxrecords": 75, "sort": "datedesc", "timespan": "1d"})
        seen = set()
        for article in (articles or {}).get("articles", []):
            title, link = (article.get("title") or "").strip(), article.get("url") or ""
            key = re.sub(r"\W+", "", title).lower()
            if not title or not link.startswith("http") or key in seen:  # one story repeated by many outlets counts once
                continue
            seen.add(key)
            result.items.append({
                "external_id": f"{region.id}:{hashlib.sha1(key.encode()).hexdigest()[:16]}", "region": region.id, "kind": "news",
                "title": title, "url": link, "occurred_at": _time(article.get("seendate") or ctx.now.strftime("%Y%m%d%H%M%S")),
                "value": None, "meta": {"outlet": article.get("domain")},
            })
    return result


COLLECTOR = Collector(
    name="gdelt_news", label="GDELT news", family="news", requires=(), every_minutes=30,
    credit="The GDELT Project", url="https://www.gdeltproject.org/",
    licence="Free to use with credit to GDELT; articles belong to their publishers", fetch=fetch,
)
