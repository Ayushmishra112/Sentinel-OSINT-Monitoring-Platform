"""GDELT's 15-minute knowledge-graph files, shared by the two collectors that read them.

The default address is GDELT's own storage bucket, which serves the same files as
data.gdeltproject.org over HTTPS."""
import io
import re
import threading
import zipfile
from collections import OrderedDict
from datetime import datetime, timedelta, timezone

from .base import BadReply

STEP = timedelta(minutes=15)
NAME = re.compile(r"(\d{14})\.gkg\.csv\.zip$")
MAX_BYTES = 300 * 1024 * 1024
KEPT = 8  # downloads remembered, so two collectors in one pass share them
COLUMNS = 27
# column numbers in the GKG 2.1 layout
DATE, OUTLET, LINK, THEMES, PLACES, ORGANISATIONS, EXTRAS = 1, 3, 4, 8, 10, 14, 26

_lock = threading.Lock()


def address(settings, moment):
    return f"{settings.gdelt_files_url.rstrip('/')}/{moment:%Y%m%d%H%M%S}.gkg.csv.zip"


def newest(ctx):
    """The time of the newest file. Only the time is taken from the list, never an address."""
    listing = ctx.http.get_text(f"{ctx.settings.gdelt_files_url.rstrip('/')}/lastupdate.txt")
    for line in listing.splitlines():
        found = NAME.search(line.strip())
        if found:
            return datetime.strptime(found.group(1), "%Y%m%d%H%M%S").replace(tzinfo=timezone.utc)
    raise BadReply("GDELT file list was not in the expected form")


def download(ctx, moment):
    """The file's bytes, or None if GDELT never published it."""
    url = address(ctx.settings, moment)
    with _lock:
        cache = ctx.http.__dict__.setdefault("gdelt_files", OrderedDict())
        if url in cache:
            return cache[url]
    try:
        data = ctx.http.get_bytes(url)
    except Exception as error:
        if getattr(getattr(error, "response", None), "status_code", None) == 404:
            return None
        raise
    with _lock:
        cache[url] = data
        while len(cache) > KEPT:
            cache.popitem(last=False)
    return data


def read(data, use):
    """What `use(cells)` returns for every article in a file, leaving out the Nones."""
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
        if len(cells) != COLUMNS or not cells[LINK].startswith("http"):
            bad += 1
            continue
        try:
            value = use(cells)
        except ValueError:
            bad += 1
            continue
        good += 1
        if value is not None:
            found.append(value)
    if bad > good:
        raise BadReply("GDELT file was not in the expected layout")
    return found


def places(cell):
    """(full name, latitude, longitude) for each place an article mentions."""
    for part in cell.split(";"):
        bits = part.split("#")
        try:
            yield bits[1].strip(), float(bits[5]), float(bits[6])
        except (IndexError, ValueError):
            continue


def when(cells):
    return datetime.strptime(cells[DATE][:14], "%Y%m%d%H%M%S").replace(tzinfo=timezone.utc)
