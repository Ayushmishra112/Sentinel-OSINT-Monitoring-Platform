from . import acled, firms, gdacs, gdelt_gkg, gdelt_news, opensky, radar, reliefweb, usgs

# Order matters only for the status list.
ALL = [m.COLLECTOR for m in (gdelt_news, gdelt_gkg, usgs, gdacs, firms, radar, reliefweb, acled, opensky)]
