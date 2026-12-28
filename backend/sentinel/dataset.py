"""Builds what the API returns. Sample mode serves the files in sample/. Live mode is computed
from what has been collected, and leaves a field empty when there is nothing to put in it."""
import json
from datetime import timedelta
from pathlib import Path

from . import scoring
from .collectors import ALL
from .network import build_network, domains
from .regions import REGIONS
from .status import sources

SAMPLE = Path(__file__).resolve().parent / "sample"
HOUR = timedelta(hours=1)
DAY = timedelta(days=1)
NETWORK_ARTICLES = 40000  # the newest ones; keeps the network quick to build on a small server
FAMILIES = {"news": ("gdelt_news", "News"), "heat": ("firms", "Heat"), "flights": ("opensky", "Flights"), "internet": ("radar", "Internet")}
EVENTS = {"quake": "Earthquakes", "disaster": "Disasters", "report": "Reports", "conflict": "Conflict", "outage": "Outages"}
# ACLED's licence allows publishing only what cannot be turned back into its records, and restricts
# AI use: its events are counted, never listed or put in a prompt
UNLISTED = {"acled"}
LEVEL_COLORS = {"CRITICAL": "#c47866", "ELEVATED": "#9ab4ce", "GUARDED": "#7a8595", "NORMAL": "#7c92a8", "UNKNOWN": "#5e6773"}


def sample(name):
    return json.loads((SAMPLE / f"{name}.json").read_text())


def _hour(moment):
    return moment.replace(minute=0, second=0, microsecond=0)


def _series(store, region_id, now):
    """Hourly values per family, and the latest hour that has news (or this hour)."""
    since = now - timedelta(days=121)
    found = {family: dict(store.counts(source, region_id, since)) for family, (source, _) in FAMILIES.items()}
    latest = max((h for h in found["news"] if h < _hour(now)), default=None)  # the current hour is not finished
    at = latest if latest and now - latest < timedelta(hours=7) else _hour(now) - HOUR
    return {family: values for family, values in found.items() if values}, at


def _ago(moment, now):
    minutes = max(0, int((now - moment).total_seconds() // 60))
    return f"T-{minutes // 60:02d}:{minutes % 60:02d}"


def _hotspot(store, region, now):
    series, at = _series(store, region.id, now)
    news = series.get("news", {})
    score = scoring.attention_score(news, at)
    agreed = scoring.corroboration(series, at)
    level = scoring.level(score, agreed)
    found = store.items(region=region.id, since=now - timedelta(days=3), without_kind="news")
    events = [e for e in found if e["source"] not in UNLISTED][:4]
    headlines = store.items(region=region.id, source="gdelt_news", since=now - timedelta(days=1), limit=8 - len(events))
    timeline = sorted(events + headlines, key=lambda i: i["occurred_at"], reverse=True)
    readings = [(FAMILIES[f][1], scoring.attention_score(v, at)) for f, v in series.items()]
    return {
        "id": region.id, "name": region.name, "region": region.descriptor, "lat": region.lat, "lng": region.lng,
        "color": LEVEL_COLORS[level], "attentionScore": score, "delta": scoring.change_24h(news, at), "confidence": agreed,
        "threatTier": level, "tags": sorted({EVENTS[e["kind"]] for e in found}),
        "sources": [{"name": name, "value": value, "unit": "%", "accent": "#9ab4ce"} for name, value in readings if value is not None],
        "trend": [news.get(at - HOUR * i, 0) for i in range(15, -1, -1)] if news else [],
        "timeline": [{"t": _ago(i["occurred_at"], now), "label": i["title"], "tag": i["kind"].upper(), "url": i["url"]} for i in timeline],
        "summary": None,
    }


def _alerts(hotspots, store, now):
    alerts = [
        {"id": f"level-{h['id']}", "tier": h["threatTier"], "text": f"{h['name']}: news attention score {h['attentionScore']:.0f} of 100.", "url": None}
        for h in hotspots if h["threatTier"] in ("CRITICAL", "ELEVATED")
    ]
    for item in store.items(since=now - DAY, without_kind="news"):
        strong_quake = item["kind"] == "quake" and (item["value"] or 0) >= 5.5
        red = item["kind"] == "disaster" and str((item["meta"] or {}).get("alert")).lower() in ("orange", "red")
        if strong_quake or red:
            alerts.append({"id": f"{item['source']}-{item['external_id']}", "tier": "ELEVATED", "text": item["title"], "url": item["url"]})
    return alerts[:8]


def dashboard(store, settings, now):
    if not settings.live:
        return sample("dashboard")
    hotspots = [_hotspot(store, r, now) for r in REGIONS]
    scores = [h["attentionScore"] for h in hotspots if h["attentionScore"] is not None]
    index = round(sum(scores) / len(scores), 1) if scores else None
    listed = sources(store, settings, now)
    successes = [s["lastSuccess"] for s in listed if s["lastSuccess"]]
    return {
        "mode": "live", "updatedAt": max(successes, default=None), "stale": any(s["state"] in ("stale", "failed") for s in listed),
        "overview": {"index": index, "level": scoring.level(index, 0)},
        "hotspots": hotspots, "arcs": [], "alerts": _alerts(hotspots, store, now), "sources": listed,
    }


def _rank(values, at, step):
    """Where this hour or day sits against the same one on earlier days, 0 to 100."""
    earlier = [values[at - step * d] for d in range(1, scoring.BASELINE_DAYS + 1) if at - step * d in values]
    if not earlier or at not in values:
        return 0
    return round(100 * (sum(v < values[at] for v in earlier) + 0.5 * sum(v == values[at] for v in earlier)) / len(earlier))


def _daily(values):
    totals = {}
    for hour, value in values.items():
        day = hour.replace(hour=0)
        totals[day] = totals.get(day, 0) + value
    return totals


def temporal(store, settings, now):
    if not settings.live:
        return sample("temporal")
    hourly = {r.id: _series(store, r.id, now)[0] for r in REGIONS}
    events = store.items(since=now - timedelta(days=31), without_kind="news")
    latest = max((h for s in hourly.values() for h in s.get("news", {}) if h < _hour(now)), default=None)

    def build(label, count, step, key, stamp):
        if latest is None:
            return {"label": label, "series": [], "regions": [], "sources": [], "sourceNames": {}, "spikeAt": scoring.SPIKE_AT}
        end = latest
        if step == DAY:  # only days that are over: a part day would look like a fall
            end = latest.replace(hour=0) - (timedelta(0) if latest.hour == 23 else DAY)
        points = [end - step * i for i in range(count - 1, -1, -1)]
        by_region = {rid: {f: (v if step == HOUR else _daily(v)) for f, v in series.items()} for rid, series in hourly.items()}
        total = {}
        for series in by_region.values():
            for when, value in series.get("news", {}).items():
                total[when] = total.get(when, 0) + value

        def raised(when):
            """The region furthest above its own usual level, if any is above it."""
            best, most = None, 0
            for r in REGIONS:
                values = by_region[r.id].get("news", {})
                usual, spread = scoring.baseline(values, when)
                if usual is not None and (values.get(when, 0) - usual) / spread > most:
                    best, most = r.name, (values.get(when, 0) - usual) / spread
            return best

        series_points = []
        for when in points:
            usual, spread = scoring.baseline(total, when)
            series_points.append({"at": when.isoformat(), "label": stamp(when), "score": total.get(when, 0), "baseline": usual, "spread": spread, "confidence": None, "region": raised(when)})

        found = {}
        for family, (_, name) in FAMILIES.items():
            if any(family in s for s in by_region.values()):
                found[family] = (name, [sum(s.get(family, {}).get(when, 0) for s in by_region.values()) for when in points])
        for kind, name in EVENTS.items():
            row = [sum(1 for e in events if e["kind"] == kind and when <= e["occurred_at"] < when + step) for when in points]
            if any(row):
                found[kind] = (name, row)

        return {
            "label": label, "spikeAt": scoring.SPIKE_AT, "unit": "articles", "stepHours": int(step / HOUR), "series": series_points,
            "regions": [{"name": r.name, "values": [_rank(by_region[r.id].get("news", {}), when, DAY) for when in points]} for r in REGIONS],
            "sources": [dict({"label": stamp(when)}, **{key: row[i] for key, (_, row) in found.items()}) for i, when in enumerate(points)],
            "sourceNames": {key: name for key, (name, _) in found.items()},
        }

    return {"ranges": {
        "24h": build("24 hours", 24, HOUR, "hour", lambda t: f"{t:%H:00}"),
        "7d": build("7 days", 7, DAY, "day", lambda t: f"{t:%d %b}"),
        "30d": build("30 days", 30, DAY, "day", lambda t: f"{t:%d %b}"),
    }}


def articles(store, region, start, hours):
    """The headlines kept from one stretch of time, to check what was behind a spike."""
    found = store.items(region=region.id, source="gdelt_news", since=start, before=start + timedelta(hours=hours), limit=10)
    return [{"title": i["title"], "url": i["url"], "outlet": (i["meta"] or {}).get("outlet")} for i in found]


def graph(store, settings, now):
    """The signal network with its evidence. The evidence is served link by link."""
    if not settings.live:
        return dict(sample("network"), evidence={})
    return build_network(store.mentions(since=now - timedelta(days=7), limit=NETWORK_ARTICLES))


def network(store, settings, now):
    built = graph(store, settings, now)
    return {"domains": built.get("domains") or domains(), "nodes": built["nodes"], "links": built["links"]}


LABELS = {c.name: c.label for c in ALL}


def evidence(store, settings, region, now):
    """Numbered items a summary may cite."""
    if not settings.live:
        hotspot = next(h for h in sample("dashboard")["hotspots"] if h["id"] == region.id)
        rows = [(e["label"], None, "Sample data", e["t"]) for e in hotspot["timeline"]]
    else:
        items = [i for i in store.items(region=region.id, since=now - timedelta(days=3), limit=80) if i["source"] not in UNLISTED]
        # the outlet for an article, otherwise the service the item came from
        rows = [(i["title"], i["url"], (i["meta"] or {}).get("outlet") or LABELS.get(i["source"], i["source"]), _ago(i["occurred_at"], now)) for i in items[:20]]
    return [{"n": n, "title": title, "url": url, "source": source, "at": at} for n, (title, url, source, at) in enumerate(rows, 1)]
