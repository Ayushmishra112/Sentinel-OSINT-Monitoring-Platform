"""Who and what each article mentions, from GDELT's 15-minute Global Knowledge Graph files.
Only organisations, places and themes are read. People are never stored."""
import io
import zipfile
import re
from datetime import datetime, timedelta, timezone

from ..network import domain_of_theme, theme_name
from ..regions import region_at
from .base import BadReply, Collector, Result

LISTING = "http://data.gdeltproject.org/gdeltv2/lastupdate.txt"
MAX_BYTES = 300 * 1024 * 1024
PER_ARTICLE = 20
CATCH_UP = 8  # files: two hours; anything older is not worth a long first pass
STEP = timedelta(minutes=15)
# column numbers in the GKG 2.1 layout
DATE, LINK, THEMES, PLACES, ORGANISATIONS = 1, 4, 8, 10, 14


def _names(cell):
    return [part.rsplit(",", 1)[0].strip() for part in cell.split(";") if part.strip()]


def _places(cell):
    for part in cell.split(";"):
        bits = part.split("#")
        try:
            yield bits[1].split(",")[0].strip(), float(bits[5]), float(bits[6])
        except (IndexError, ValueError):
            continue


def _article(cells):
    places = list(_places(cells[PLACES]))
    if not any(region_at(lat, lng) for _, lat, lng in places):
        return None
    entities = {}
    for theme in _names(cells[THEMES]):
        domain = domain_of_theme(theme)
        if domain:
            entities[("theme", theme_name(theme))] = domain
    for name in _names(cells[ORGANISATIONS]):
        entities[("organisation", name)] = None
    for name, _, _ in places:
        entities[("place", name)] = None
    listed = [{"type": kind, "name": name, "domain": domain} for (kind, name), domain in entities.items() if name]
    when = datetime.strptime(cells[DATE][:14], "%Y%m%d%H%M%S").replace(tzinfo=timezone.utc)
    return {"url": cells[LINK], "at": when, "entities": listed[:PER_ARTICLE]}


def _since(last, latest):
    """The addresses of the files published after the last one read, oldest first."""
    stamp = re.compile(r"(\d{14})\.gkg\.csv\.zip$")
    then, now = stamp.search(last or ""), stamp.search(latest)
    if not then or not now:
        return [latest]
    read = lambda match: datetime.strptime(match.group(1), "%Y%m%d%H%M%S")
    links, moment = [], read(now)
    while moment > read(then) and len(links) < CATCH_UP:
        links.append(latest.replace(now.group(1), moment.strftime("%Y%m%d%H%M%S")))
        moment -= STEP
    return links[::-1]


def _read(data):
    """The articles about the five regions in one file."""
    try:
        archive = zipfile.ZipFile(io.BytesIO(data))
        entry = archive.infolist()[0]
    except (zipfile.BadZipFile, IndexError):
        raise BadReply("GDELT file could not be opened")
    if entry.file_size > MAX_BYTES:
        raise BadReply("GDELT file was unexpectedly large")
    found, good, bad = [], 0, 0
    for line in io.TextIOWrapper(archive.open(entry), encoding="utf-8", errors="replace"):
        cells = line.rstrip("\n").split("\t")
        if len(cells) <= ORGANISATIONS or not cells[LINK].startswith("http"):
            bad += 1
            continue
        try:
            article = _article(cells)
        except ValueError:
            bad += 1
            continue
        good += 1
        if article:
            found.append(article)
    if bad > good:
        raise BadReply("GDELT file was not in the expected layout")
    return found


def fetch(ctx):
    listing = ctx.http.get_text(LISTING)
    latest = next((line.split()[-1] for line in listing.splitlines() if line.strip().endswith(".gkg.csv.zip")), None)
    if not latest or not latest.startswith(("http://data.gdeltproject.org/", "https://data.gdeltproject.org/")):
        raise BadReply("GDELT file list was not in the expected form")
    result = Result()
    last = ctx.store.get_state("gkg_last")
    if last == latest:
        return result
    for link in _since(last, latest):
        try:
            data = ctx.http.get_bytes(link)
        except Exception as error:
            # GDELT skips a file now and then; the newest one is listed, so it must be there
            if link != latest and getattr(getattr(error, "response", None), "status_code", None) == 404:
                continue
            raise
        result.mentions.extend(_read(data))
    ctx.store.set_state("gkg_last", latest)
    return result


COLLECTOR = Collector(
    name="gdelt_gkg", label="GDELT knowledge graph", family="mentions", requires=(), every_minutes=15,
    credit="The GDELT Project", url="https://www.gdeltproject.org/",
    licence="Free to use with credit to GDELT", fetch=fetch,
)
