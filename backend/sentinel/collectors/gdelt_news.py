"""News volume and headlines per region from GDELT. No key needed.

By default they are read from GDELT's 15-minute files (English-language news). With
NEWS_FROM=api they come from the DOC 2.0 search API instead, which is rate limited."""
import hashlib
import html
import re
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from math import ceil

from ..regions import REGIONS
from . import gdelt_files as files
from .base import BadReply, Collector, Result

URL = "https://api.gdeltproject.org/api/v2/doc/doc"
BACKFILL_DAYS = 90
CHUNK_DAYS = 7  # longer windows come back as daily figures, which are no use here
HOUR = timedelta(hours=1)
FIRST_DAYS = 9  # enough history for a score; `--backfill 90` fetches the full three months
HEADLINES = 10  # kept per region and hour
PASSING = 3  # kept when no headline names the region, only the article's text does
TITLE = re.compile(r"<PAGE_TITLE>(.*?)</PAGE_TITLE>", re.S)
# one check that rules out most articles before each region is tried in turn
ANY_REGION = re.compile(r"(?<![A-Za-z])(?:" + "|".join(re.escape(w) for r in REGIONS for w in r.keywords) + ")", re.IGNORECASE)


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


def _repaired(title):
    """Some pages are UTF-8 read as Windows-1252 ("China\u00e2\u20ac\u2122s"). Undo it where it works cleanly."""
    if "\u00e2\u20ac" not in title and "\u00c3" not in title:
        return title
    title = title.replace('\u00e2\u20ac"', "\u2013")  # a dash whose last byte was turned into a plain quote
    if "\u00e2\u20ac" not in title and "\u00c3" not in title:
        return title
    try:
        return title.encode("cp1252").decode("utf-8")
    except UnicodeError:
        return title


def _key(text):
    """The same for copies of a story: papers often add their own name after a bar or dash."""
    parts = re.split(r"\s+[|\-\u2013\u2014]\s+", text)
    if len(parts) > 1 and len(parts[-1].split()) <= 5 and len(" ".join(parts[:-1]).split()) >= 5:
        text = " ".join(parts[:-1])
    return re.sub(r"\W+", "", text).lower()


def _mark(key):
    return hashlib.sha1(key.encode()).hexdigest()[:12]


def _story(region, key, title, link, outlet, at):
    return {
        "external_id": f"{region.id}:{hashlib.sha1(key.encode()).hexdigest()[:16]}", "region": region.id, "kind": "news",
        "title": title, "url": link, "occurred_at": at, "value": None, "meta": {"outlet": outlet},
    }


def _matched(cells):
    """An article and the regions it names, in its places or its headline."""
    found = TITLE.search(cells[files.EXTRAS])
    title = _repaired(html.unescape(found.group(1)).strip())[:300] if found else ""
    text = f"{title} | {cells[files.PLACES]}"  # the places cell holds their full names
    named = [r for r in REGIONS if r.named_in(text)] if ANY_REGION.search(text) else []
    return (named, title, cells[files.LINK], cells[files.OUTLET], files.when(cells)) if named else None


def _hour(ctx, hour):
    """(hour, stories by region, outlets by region), with None for both if GDELT published nothing."""
    stories, outlets, read_any = {r.id: {} for r in REGIONS}, {r.id: set() for r in REGIONS}, False
    for quarter in range(4):
        data = files.download(ctx, hour + quarter * files.STEP)
        if data is None:
            continue
        read_any = True
        for named, title, link, outlet, at in files.read(data, _matched):
            key = _key(title) or link  # one story repeated by many outlets counts once
            for region in named:
                stories[region.id].setdefault(key, _story(region, key, title, link, outlet, at))
                if outlet:
                    outlets[region.id].add(outlet)
    return (hour, stories, outlets) if read_any else (hour, None, None)


def _wanted(ctx):
    """The finished hours that have not been counted yet."""
    newest = files.newest(ctx)
    last = (newest - 3 * files.STEP).replace(minute=0, second=0, microsecond=0)  # its :45 file is out
    since = ctx.now - timedelta(days=BACKFILL_DAYS)
    have = set.intersection(*({hour for hour, _ in ctx.store.counts("gdelt_news", r.id, since)} for r in REGIONS))
    if ctx.backfill_days:
        start = ctx.now - timedelta(days=ctx.backfill_days)
    elif have:
        # carry on from the last hour, however long ago, and retry holes from the last two days
        start = min(max(have) + HOUR, max(min(have), ctx.now - timedelta(days=2)))
    else:
        start = ctx.now - timedelta(days=FIRST_DAYS)
    hour = max(start, since).replace(minute=0, second=0, microsecond=0)
    wanted = []
    while hour <= last:
        if hour not in have:
            wanted.append(hour)
        hour += HOUR
    return wanted


def _headlines(region, stories):
    titled = [s for s in stories if s["title"]]
    about = [s for s in titled if region.named_in(s["title"])]
    return about[:HEADLINES] if about else titled[:PASSING]


def _from_files(ctx):
    # what has been counted in the last day, so that a story spread over hours counts once
    seen = ctx.store.get_state("news_seen") or {r.id: {} for r in REGIONS}
    result = Result()

    def save(done):
        counts, items, reported = [], [], []
        for hour, stories, outlets in done:
            stamp = int(hour.timestamp() // 3600)
            for region in REGIONS:
                before = seen.setdefault(region.id, {})
                new = {}
                for key, story in stories[region.id].items():
                    mark = _mark(key)
                    if not 0 <= stamp - before.get(mark, -999) < 24:
                        new[key] = story
                    before[mark] = stamp
                counts.append((region.id, hour, len(new)))
                reported.append((region.id, hour, outlets[region.id]))
                items.extend(_headlines(region, new.values()))
        if done:
            newest = int(done[-1][0].timestamp() // 3600)
            for marks in seen.values():
                for mark in [m for m, stamp in marks.items() if newest - stamp >= 24]:
                    del marks[mark]
        ctx.store.save_outlets(reported)  # first, so that a counted hour never lacks them
        ctx.store.save_counts("gdelt_news", counts)
        ctx.store.save_items("gdelt_news", items)
        ctx.store.set_state("news_seen", seen)
        result.saved += len(counts) + len(items)

    wanted = _wanted(ctx)
    with ThreadPoolExecutor(max_workers=8) as pool:
        # a day at a time, so that a long backfill keeps what it has if it is interrupted
        for first in range(0, len(wanted), 24):
            done = []
            try:
                for hour, stories, outlets in pool.map(lambda h: _hour(ctx, h), wanted[first:first + 24]):
                    if stories is not None:
                        done.append((hour, stories, outlets))
            finally:
                save(done)
    return result


def fetch(ctx):
    if ctx.settings.news_from != "api":
        return _from_files(ctx)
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
            key = _key(title)
            if not title or not link.startswith("http") or key in seen:  # one story repeated by many outlets counts once
                continue
            seen.add(key)
            seen_at = _time(article.get("seendate") or ctx.now.strftime("%Y%m%d%H%M%S"))
            result.items.append(_story(region, key, title, link, article.get("domain"), seen_at))
    return result


COLLECTOR = Collector(
    name="gdelt_news", label="GDELT news", family="news", requires=(), every_minutes=30,
    credit="The GDELT Project", url="https://www.gdeltproject.org/",
    licence="Free to use with credit to GDELT; articles belong to their publishers", fetch=fetch,
)
