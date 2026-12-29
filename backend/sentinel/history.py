"""A region's hourly figures and the scores made from them. The API computes these when
asked; the collector also saves them, so there is a record of what was shown at the time."""
from datetime import timedelta

from . import scoring
from .regions import REGIONS

HOUR = timedelta(hours=1)
FAMILIES = {"news": ("gdelt_news", "News"), "heat": ("firms", "Heat"), "flights": ("opensky", "Flights"), "internet": ("radar", "Internet")}


def hour_of(moment):
    return moment.replace(minute=0, second=0, microsecond=0)


def series(store, region_id, now):
    """Hourly values per family, and the latest hour that has news (or this hour)."""
    since = now - timedelta(days=121)
    found = {family: dict(store.counts(source, region_id, since)) for family, (source, _) in FAMILIES.items()}
    latest = max((h for h in found["news"] if h < hour_of(now)), default=None)  # the current hour is not finished
    at = latest if latest and now - latest < timedelta(hours=7) else hour_of(now) - HOUR
    return {family: values for family, values in found.items() if values}, at


def figures(by_family, at):
    """The numbers shown for a region: attention, change over 24 hours, corroboration and level."""
    news = by_family.get("news", {})
    score = scoring.attention_score(news, at)
    agreed = scoring.corroboration(by_family, at)
    return {"attention": score, "change": scoring.change_24h(news, at), "corroboration": agreed, "level": scoring.level(score, agreed)}


def record_scores(store, now):
    rows = []
    for region in REGIONS:
        by_family, at = series(store, region.id, now)
        if by_family:
            rows.append(dict(figures(by_family, at), region=region.id, hour=at))
    store.save_scores(rows)
