"""Heat detections from NASA FIRMS. Needs FIRMS_MAP_KEY (free, by email)."""
import csv
import io
from datetime import datetime, timedelta, timezone

from ..regions import REGIONS
from .base import BadReply, Collector, Result

URL = "https://firms.modaps.eosdis.nasa.gov/api/area/csv/{key}/{product}/{area}/2"
# Suomi NPP stopped delivering in November 2026: these two carry the same instrument
PRODUCTS = ("VIIRS_NOAA20_NRT", "VIIRS_NOAA21_NRT")


def fetch(ctx):
    result = Result()
    for region in REGIONS:
        area = ",".join(f"{v:g}" for v in region.bbox)
        # start every hour of the two days at zero: a quiet hour is a reading, not a gap
        first = (ctx.now - timedelta(days=1)).replace(hour=0, minute=0, second=0, microsecond=0)
        hours = {first + timedelta(hours=h): 0 for h in range(int((ctx.now - first) / timedelta(hours=1)) + 1)}
        for product in PRODUCTS:
            text = ctx.http.get_text(URL.format(key=ctx.settings.firms_map_key, product=product, area=area))
            reader = csv.DictReader(io.StringIO(text))
            if not reader.fieldnames or not {"latitude", "longitude", "acq_date", "acq_time"} <= set(reader.fieldnames):
                raise BadReply("FIRMS did not return its table (check the map key)")
            for row in reader:
                clock = str(row["acq_time"]).zfill(4)
                when = datetime.strptime(f"{row['acq_date']} {clock[:2]}", "%Y-%m-%d %H").replace(tzinfo=timezone.utc)
                hours[when] = hours.get(when, 0) + 1
        result.counts.extend((region.id, when, count) for when, count in sorted(hours.items()))
    return result


COLLECTOR = Collector(
    name="firms", label="NASA FIRMS heat detections", family="heat", requires=("firms_map_key",), every_minutes=180,
    credit="NASA FIRMS", url="https://firms.modaps.eosdis.nasa.gov/", licence="NASA open data; credit NASA FIRMS", fetch=fetch,
)
