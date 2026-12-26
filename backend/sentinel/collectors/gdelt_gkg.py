"""Who and what each article mentions, from GDELT's 15-minute Global Knowledge Graph files.
Only organisations, places and themes are read. People are never stored."""
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone

from ..network import domain_of_theme, theme_name
from ..regions import region_at
from . import gdelt_files as files
from .base import Collector, Result

CATCH_UP = 8  # files: two hours; anything older is not worth a long first pass
WEEK = 7  # days the network looks back over, and so the most a backfill reads
PER_ARTICLE = 20
# GDELT records the word used ("Russian"), so a country and its people would be two signals
COUNTRY = {
    "America": "United States", "American": "United States", "Americans": "United States", "Australian": "Australia",
    "Belarusian": "Belarus", "British": "United Kingdom", "Canadian": "Canada", "Chinese": "China", "Danish": "Denmark",
    "Djiboutian": "Djibouti", "Egyptian": "Egypt", "Eritrean": "Eritrea", "Filipino": "Philippines", "Finnish": "Finland",
    "French": "France", "German": "Germany", "Greek": "Greece", "Indian": "India", "Indonesian": "Indonesia",
    "Iranian": "Iran", "Iraqi": "Iraq", "Israeli": "Israel", "Italian": "Italy", "Japanese": "Japan", "Korean": "Korea",
    "Lebanese": "Lebanon", "Malaysian": "Malaysia", "Mexican": "Mexico", "Norwegian": "Norway", "Pakistani": "Pakistan",
    "Philippine": "Philippines", "Polish": "Poland", "Romanian": "Romania", "Russian": "Russia", "Russians": "Russia",
    "Saudi": "Saudi Arabia", "Spanish": "Spain", "Sudanese": "Sudan", "Swedish": "Sweden", "Syrian": "Syria",
    "Taiwanese": "Taiwan", "Thai": "Thailand", "Turkish": "Turkey", "Ukrainian": "Ukraine", "Ukrainians": "Ukraine",
    "Vietnamese": "Vietnam", "Yemeni": "Yemen",
}


def _names(cell):
    return [part.rsplit(",", 1)[0].strip() for part in cell.split(";") if part.strip()]


def _article(cells):
    places = [(name.split(",")[0].strip(), lat, lng) for name, lat, lng in files.places(cells[files.PLACES])]
    if not any(region_at(lat, lng) for _, lat, lng in places):
        return None
    entities = {}
    for theme in _names(cells[files.THEMES]):
        domain = domain_of_theme(theme)
        if domain:
            entities[("theme", theme_name(theme))] = domain
    for name in _names(cells[files.ORGANISATIONS]):
        entities[("organisation", name)] = None
    for name, _, _ in places:
        entities[("place", COUNTRY.get(name, name))] = None
    listed = [{"type": kind, "name": name, "domain": domain} for (kind, name), domain in entities.items() if name]
    return {"url": cells[files.LINK], "at": files.when(cells), "entities": listed[:PER_ARTICLE]}


def fetch(ctx):
    latest = files.newest(ctx)
    result = Result()
    stored = ctx.store.get_state("gkg_read")
    last = datetime.fromisoformat(stored) if stored else latest - files.STEP
    limit = CATCH_UP
    if ctx.backfill_days:
        days = min(ctx.backfill_days, WEEK)
        last, limit = latest - timedelta(days=days), days * 96
    if latest <= last:
        return result
    moments, moment = [], latest
    while moment > last and len(moments) < limit:
        moments.append(moment)
        moment -= files.STEP

    def articles(moment):
        data = files.download(ctx, moment)
        return [] if data is None else files.read(data, _article)  # GDELT skips a file now and then

    with ThreadPoolExecutor(max_workers=8) as pool:
        for found in pool.map(articles, reversed(moments)):
            result.mentions.extend(found)
    ctx.store.set_state("gkg_read", latest.astimezone(timezone.utc).isoformat())
    return result


COLLECTOR = Collector(
    name="gdelt_gkg", label="GDELT knowledge graph", family="mentions", requires=(), every_minutes=15,
    credit="The GDELT Project", url="https://www.gdeltproject.org/",
    licence="Free to use with credit to GDELT", fetch=fetch,
)
