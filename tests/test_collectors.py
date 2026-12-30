"""The replies below are written by hand to each service's documented format.
None was captured from the service, so a live run may need small fixes."""
import io
import json
from pathlib import Path
import zipfile
from datetime import datetime, timedelta, timezone

import pytest

from sentinel.collectors import acled, firms, gdacs, gdelt_news, opensky, radar, reliefweb, usgs
from sentinel.collectors.base import Context
from sentinel.regions import REGIONS
from sentinel.settings import Settings

NOW = datetime(2026, 12, 26, 12, 30, tzinfo=timezone.utc)
RED_SEA = next(r for r in REGIONS if r.id == "red-sea")


def context(fake_http, replies, env=None, store=None):
    return Context(settings=Settings.from_env(dict({"NEWS_FROM": "api"}, **(env or {}))), http=fake_http(replies), now=NOW, store=store, backfill_days=0)


def test_the_five_regions_match_the_sample_hotspots():
    assert [r.id for r in REGIONS] == ["taiwan-strait", "south-china-sea", "ukraine", "red-sea", "arctic-zone"]
    for region in REGIONS:
        west, south, east, north = region.bbox
        assert west < east and south < north and region.contains(region.lat, region.lng)


def test_gdelt_counts_articles_by_hour_and_keeps_them_once(fake_http, store):
    def reply(url, params=None, **kwargs):
        if params["mode"] == "timelinevolraw":
            return {"timeline": [{"data": [{"date": "20261226T101500Z", "value": 3}, {"date": "20261226T104500Z", "value": 2}, {"date": "20261226T110000Z", "value": 4}]}]}
        story = {"url": "https://a.example/1", "title": "Ships rerouted", "seendate": "20261226T110000Z", "domain": "a.example"}
        copy = dict(story, url="https://b.example/2", domain="b.example")
        return {"articles": [story, copy]}

    result = gdelt_news.COLLECTOR.fetch(context(fake_http, {"api.gdeltproject.org": reply}, store=store))
    red = [(hour.hour, value) for region, hour, value in result.counts if region == "red-sea"]
    assert red == [(10, 5.0), (11, 4.0)]
    titles = [i["title"] for i in result.items if i["region"] == "red-sea"]
    assert titles == ["Ships rerouted"]  # the same headline from two outlets is one story


def test_gdelt_refuses_daily_figures_rather_than_treating_them_as_hourly(fake_http, store):
    reply = {"timeline": [{"data": [{"date": "20261224T000000Z", "value": 100}, {"date": "20261225T000000Z", "value": 90}]}]}
    with pytest.raises(ValueError):
        gdelt_news.COLLECTOR.fetch(context(fake_http, {"api.gdeltproject.org": reply}, store=store))


def test_usgs_keeps_quakes_inside_a_region(fake_http):
    feature = lambda i, lon, lat: {"id": i, "properties": {"mag": 4.6, "title": "M 4.6", "time": int(NOW.timestamp() * 1000), "url": "https://u/1"}, "geometry": {"coordinates": [lon, lat, 10]}}
    result = usgs.COLLECTOR.fetch(context(fake_http, {"earthquake.usgs.gov": {"features": [feature("in", 39.0, 18.0), feature("out", -120.0, 36.0)]}}))
    assert [(i["external_id"], i["region"], i["value"]) for i in result.items] == [("in", "red-sea", 4.6)]


def test_gdacs_reads_alerts(fake_http):
    reply = {"features": [{"geometry": {"coordinates": [39.0, 18.0]}, "properties": {"eventtype": "TC", "eventid": 7, "name": "Cyclone", "alertlevel": "Orange", "fromdate": "2026-12-25T00:00:00", "url": {"report": "https://g/7"}}}]}
    result = gdacs.COLLECTOR.fetch(context(fake_http, {"gdacs.org": reply}))
    assert [(i["external_id"], i["region"], i["url"]) for i in result.items] == [("TC-7", "red-sea", "https://g/7")]


def one_satellite(table):
    """NOAA-20 reports the rows; NOAA-21 reports only the header."""
    return lambda url, **kwargs: table if "NOAA20" in url else table.splitlines()[0] + "\n"


def test_firms_counts_detections_per_hour(fake_http):
    csv = "latitude,longitude,bright_ti4,acq_date,acq_time,confidence,frp\n18.0,39.0,330,2026-12-26,1015,n,4.2\n18.1,39.1,340,2026-12-26,1040,h,9.0\n"
    result = firms.COLLECTOR.fetch(context(fake_http, {"firms.modaps.eosdis.nasa.gov": one_satellite(csv)}, env={"FIRMS_MAP_KEY": "k"}))
    assert ("red-sea", 10, 2.0) in [(r, h.hour, v) for r, h, v in result.counts]


def test_firms_rejects_a_reply_that_is_not_its_table(fake_http):
    with pytest.raises(ValueError):
        firms.COLLECTOR.fetch(context(fake_http, {"firms.modaps": "Invalid MAP_KEY."}, env={"FIRMS_MAP_KEY": "k"}))


def test_radar_reads_outages_for_a_regions_countries(fake_http):
    code = RED_SEA.countries[0][0]
    reply = {"result": {"annotations": [{"id": "1", "startDate": "2026-12-26T09:00:00Z", "locations": [code], "description": "Outage", "linkedUrl": "https://r/1"}]}}
    result = radar.COLLECTOR.fetch(context(fake_http, {"api.cloudflare.com": reply}, env={"CLOUDFLARE_API_TOKEN": "t"}))
    assert [(i["region"], i["title"]) for i in result.items] == [("red-sea", "Outage")]


def test_reliefweb_reads_reports(fake_http):
    reply = {"data": [{"id": "9", "fields": {"title": "Situation report", "url": "https://rw/9", "date": {"created": "2026-12-26T08:00:00+00:00"}, "source": [{"name": "OCHA"}]}}]}
    result = reliefweb.COLLECTOR.fetch(context(fake_http, {"api.reliefweb.int": reply}, env={"RELIEFWEB_APPNAME": "a"}))
    assert {i["region"] for i in result.items} <= {r.id for r in REGIONS}
    assert result.items[0]["title"] == "Situation report"


def test_acled_logs_in_then_reads_events(fake_http):
    events = {"data": [{"event_id_cnty": "E1", "event_date": "2026-12-25", "event_type": "Battles", "latitude": "18.0", "longitude": "39.0", "notes": "n", "source": "s"}]}
    ctx = context(fake_http, {"oauth/token": {"access_token": "tok"}, "api/acled/read": events}, env={"ACLED_EMAIL": "e@example.org", "ACLED_PASSWORD": "p"})
    result = acled.COLLECTOR.fetch(ctx)
    assert ("red-sea", "E1") in [(i["region"], i["external_id"]) for i in result.items]
    read = next(c for c in ctx.http.calls if "acled/read" in c[1])
    assert read[2]["headers"]["Authorization"] == "Bearer tok"


def test_opensky_counts_aircraft_over_each_region(fake_http):
    ctx = context(fake_http, {"openid-connect/token": {"access_token": "tok"}, "states/all": {"states": [["a"], ["b"]]}}, env={"OPENSKY_CLIENT_ID": "i", "OPENSKY_CLIENT_SECRET": "s"})
    result = opensky.COLLECTOR.fetch(ctx)
    assert {v for _, _, v in result.counts} == {2.0}
    assert len(result.counts) == len(REGIONS)


@pytest.mark.parametrize("module, needed", [
    (firms, ("firms_map_key",)),
    (radar, ("cloudflare_api_token",)),
    (reliefweb, ("reliefweb_appname",)),
    (acled, ("acled_email", "acled_password")),
    (opensky, ("opensky_client_id", "opensky_client_secret")),
])
def test_sources_that_need_an_account_say_so(module, needed):
    assert module.COLLECTOR.requires == needed
    settings = Settings.from_env({})
    assert all(getattr(settings, name) == "" for name in needed)


def _gdelt_windows(fake_http, store):
    asked = []

    def reply(url, params=None, **kwargs):
        if params["mode"] == "timelinevolraw":
            asked.append((params["query"], params["startdatetime"]))
            return {"timeline": [{"data": [{"date": "20261226T100000Z", "value": 1}, {"date": "20261226T101500Z", "value": 1}]}]}
        return {"articles": []}

    ctx = context(fake_http, {"api.gdeltproject.org": reply}, store=store)
    ctx.backfill_days = None
    gdelt_news.COLLECTOR.fetch(ctx)
    return [start for query, start in asked if query == RED_SEA.news_query]


def test_gdelt_fills_the_gap_after_an_outage(fake_http, store):
    store.save_counts("gdelt_news", [(RED_SEA.id, NOW - timedelta(days=10), 4)])
    assert min(_gdelt_windows(fake_http, store)) <= f"{NOW - timedelta(days=10):%Y%m%d%H%M%S}"


def test_gdelt_only_asks_for_recent_days_when_up_to_date(fake_http, store):
    store.save_counts("gdelt_news", [(RED_SEA.id, NOW - timedelta(hours=1), 4)])
    assert _gdelt_windows(fake_http, store) == [f"{NOW - timedelta(days=2):%Y%m%d%H%M%S}"]


def test_firms_records_quiet_hours_as_zero(fake_http):
    csv = "latitude,longitude,acq_date,acq_time\n18.0,39.0,2026-12-26,1015\n"
    result = firms.COLLECTOR.fetch(context(fake_http, {"firms.modaps": one_satellite(csv)}, env={"FIRMS_MAP_KEY": "k"}))
    red = {hour: value for region, hour, value in result.counts if region == "red-sea"}
    assert len(red) >= 24 and sorted(red.values())[-1] == 1 and sum(red.values()) == 1


def test_radar_adds_up_outages_that_start_in_the_same_hour(fake_http):
    code = RED_SEA.countries[0][0]
    note = lambda i: {"id": i, "startDate": "2026-12-26T09:00:00Z", "locations": [code]}
    result = radar.COLLECTOR.fetch(context(fake_http, {"api.cloudflare.com": {"result": {"annotations": [note("1"), note("2")]}}}, env={"CLOUDFLARE_API_TOKEN": "t"}))
    red = [value for region, hour, value in result.counts if region == "red-sea" and hour.hour == 9 and hour.day == 26]
    assert red == [2]


def test_a_rate_limited_request_is_retried_after_a_pause(monkeypatch):
    import requests

    from sentinel.collectors import base

    statuses, pauses = [429, 429, 200], []

    def answer(method, url, **kwargs):
        response = requests.Response()
        response.status_code = statuses.pop(0)
        response._content = b"{}"
        return response

    monkeypatch.setattr(base.time, "sleep", pauses.append)
    http = base.Http()
    monkeypatch.setattr(http.session, "request", answer)
    assert http.get_json("https://example.org/x") == {}
    assert len(pauses) == 2 and pauses[1] > pauses[0]


def test_usgs_reads_a_recorded_reply(fake_http):
    recorded = json.loads((Path(__file__).parent / "fixtures" / "usgs_recorded.json").read_text())
    result = usgs.COLLECTOR.fetch(context(fake_http, {"earthquake.usgs.gov": recorded}))
    [quake] = result.items  # the two Californian ones are outside every region
    assert quake["region"] == "red-sea" and quake["value"] == 6.2
    assert quake["title"].endswith("Axum, Ethiopia") and quake["url"].startswith("https://earthquake.usgs.gov/")


def _answers(monkeypatch, *outcomes):
    import requests

    from sentinel.collectors import base

    outcomes, pauses, asked = list(outcomes), [], []

    def answer(method, url, **kwargs):
        asked.append(method)
        outcome = outcomes.pop(0)
        if isinstance(outcome, Exception):
            raise outcome
        response = requests.Response()
        response.status_code = outcome
        response._content = b"data"
        return response

    monkeypatch.setattr(base.time, "sleep", pauses.append)
    http = base.Http()
    monkeypatch.setattr(http.session, "request", answer)
    return http, asked, pauses


def test_a_download_that_is_cut_off_is_tried_again(monkeypatch):
    import requests

    http, asked, pauses = _answers(monkeypatch, requests.exceptions.ChunkedEncodingError("cut"), 503, 200)
    assert http.get_bytes("https://example.org/f.zip") == b"data"
    assert len(asked) == 3 and len(pauses) == 2


def test_it_gives_up_after_a_few_tries(monkeypatch):
    import requests

    http, asked, _ = _answers(monkeypatch, *[requests.ConnectionError("down")] * 9)
    with pytest.raises(requests.ConnectionError):
        http.get_bytes("https://example.org/f.zip")
    assert len(asked) == 4


def test_a_refusal_or_a_missing_file_is_not_asked_for_twice(monkeypatch):
    import requests

    for status in (401, 404):
        http, asked, _ = _answers(monkeypatch, status, 200)
        with pytest.raises(requests.HTTPError):
            http.get_bytes("https://example.org/f.zip")
        assert len(asked) == 1


def test_firms_asks_for_the_satellites_that_still_report(fake_http):
    header = "latitude,longitude,acq_date,acq_time\n"

    def reply(url, **kwargs):
        return header + ("18.0,39.0,2026-12-26,1015\n" if "NOAA20" in url else "18.1,39.1,2026-12-26,1040\n")

    ctx = context(fake_http, {"firms.modaps": reply}, env={"FIRMS_MAP_KEY": "k"})
    result = firms.COLLECTOR.fetch(ctx)
    urls = [url for _, url, _ in ctx.http.calls]
    assert not any("SNPP" in url for url in urls)  # Suomi NPP stopped delivering in November 2026
    assert {url.split("/")[-3] for url in urls} == {"VIIRS_NOAA20_NRT", "VIIRS_NOAA21_NRT"}
    assert ("red-sea", 10, 2) in [(r, h.hour, v) for r, h, v in result.counts if h.day == 26]


FIXTURES = Path(__file__).parent / "fixtures"


def test_firms_reads_recorded_rows_and_the_recorded_refusal(fake_http):
    # rows from NASA FIRMS and its reply to a bad key, via agent-engineering-studio/firms-client (Apache-2.0)
    table = (FIXTURES / "firms_recorded.csv").read_text()
    ctx = context(fake_http, {"firms.modaps": one_satellite(table)}, env={"FIRMS_MAP_KEY": "k"})
    result = firms.COLLECTOR.fetch(ctx)
    red = [value for region, hour, value in result.counts if region == "red-sea" and (hour.year, hour.hour) == (2025, 1)]
    assert red == [6]
    refusal = (FIXTURES / "firms_invalid_key.txt").read_text()
    with pytest.raises(ValueError):
        firms.COLLECTOR.fetch(context(fake_http, {"firms.modaps": refusal}, env={"FIRMS_MAP_KEY": "bad"}))


def _recorded_gdacs(fake_http, where):
    recorded = json.loads((FIXTURES / "gdacs_recorded.json").read_text())
    for feature in recorded["features"]:
        feature["geometry"]["coordinates"] = where
    return gdacs.COLLECTOR.fetch(context(fake_http, {"gdacs.org": recorded})).items


def test_gdacs_reads_recorded_events(fake_http):
    cyclone, drought = _recorded_gdacs(fake_http, [115.0, 13.0])  # moved into a region: none was recorded in one
    assert cyclone["external_id"] == "TC-1001294" and cyclone["meta"]["alert"] == "Orange"
    assert cyclone["url"].startswith("https://www.gdacs.org/report.aspx")
    assert drought["title"].startswith("Drought in Argentina")


def test_gdacs_dates_an_event_by_when_it_was_last_active_not_when_it_began(fake_http):
    cyclone, drought = _recorded_gdacs(fake_http, [115.0, 13.0])
    assert f"{cyclone['occurred_at']:%Y-%m-%d}" == "2026-07-26"  # began on the 23rd
    assert f"{drought['occurred_at']:%Y-%m-%d}" == "2026-05-10"  # began in 2023


def test_gdacs_never_dates_an_event_in_the_future(fake_http):
    reply = {"features": [{"geometry": {"coordinates": [115, 13]}, "properties": {"eventtype": "TC", "eventid": 1, "name": "n", "fromdate": "2026-12-25T00:00:00", "todate": "2027-01-09T00:00:00", "url": {}}}]}
    [item] = gdacs.COLLECTOR.fetch(context(fake_http, {"gdacs.org": reply})).items
    assert item["occurred_at"] == NOW


@pytest.mark.parametrize("fields, link", [
    ({"url_alias": "https://reliefweb.int/report/yemen/x", "url": "https://reliefweb.int/node/9"}, "https://reliefweb.int/report/yemen/x"),
    ({"url": "https://reliefweb.int/node/9"}, "https://reliefweb.int/node/9"),
    ({}, "https://reliefweb.int/node/9"),
])
def test_a_reliefweb_report_always_links_to_its_page(fake_http, fields, link):
    reply = {"data": [{"id": "9", "fields": dict(fields, title="Report", date={"created": "2026-12-26T08:00:00+00:00"})}]}
    ctx = context(fake_http, {"api.reliefweb.int": reply}, env={"RELIEFWEB_APPNAME": "a"})
    assert reliefweb.COLLECTOR.fetch(ctx).items[0]["url"] == link
    asked = ctx.http.calls[0][2]["params"]["fields[include][]"]
    assert "url_alias" in asked


def test_gdacs_with_nothing_to_report_is_not_a_failure(monkeypatch):
    # GDACS answers a search that matches nothing with "204 No Content" and no body
    from sentinel.collectors import base

    http = base.Http()
    ctx = Context(settings=Settings.from_env({}), http=http, now=NOW, store=None, backfill_days=0)
    monkeypatch.setattr(http.session, "request", lambda *a, **k: _empty_reply())
    assert gdacs.COLLECTOR.fetch(ctx).items == []


def _empty_reply():
    import requests

    response = requests.Response()
    response.status_code, response._content = 204, b""
    return response


def test_gdacs_asks_for_orange_and_red_alerts_only(fake_http):
    ctx = context(fake_http, {"gdacs.org": {"features": []}})
    gdacs.COLLECTOR.fetch(ctx)
    assert ctx.http.calls[0][2]["params"]["alertlevel"] == "Orange;Red"


def test_gdacs_reads_a_reply_captured_from_the_service(fake_http):
    reply = json.loads((FIXTURES / "gdacs_live.json").read_text())
    items = gdacs.COLLECTOR.fetch(context(fake_http, {"gdacs.org": reply})).items
    assert len(reply["features"]) == 4
    assert [(i["external_id"], i["region"], i["meta"]["alert"]) for i in items] == [("DR-1018545", "south-china-sea", "Orange"), ("VO-1000151", "south-china-sea", "Orange")]
    assert all(i["url"].startswith("https://www.gdacs.org/report.aspx") for i in items)
