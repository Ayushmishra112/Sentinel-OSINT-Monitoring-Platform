"""The collector command as you would run it, over a stand-in network."""
import io
import time
import zipfile
from datetime import datetime, timedelta, timezone

import pytest

from sentinel import collect, dataset
from sentinel.collectors import ALL, base
from sentinel.settings import Settings
from sentinel.store import Store
from tests.conftest import FakeHttp

KEYS = {
    "FIRMS_MAP_KEY": "k", "CLOUDFLARE_API_TOKEN": "t", "RELIEFWEB_APPNAME": "a", "ACLED_EMAIL": "e@example.org",
    "ACLED_PASSWORD": "p", "OPENSKY_CLIENT_ID": "i", "OPENSKY_CLIENT_SECRET": "s",
}


def replies():
    """One plausible reply per service, all about the Red Sea, dated just now."""
    now = datetime.now(timezone.utc)
    recent = now - timedelta(hours=2)
    stamp = recent.strftime("%Y%m%dT%H%M%SZ")
    row = [""] * 27
    row[1], row[4] = recent.strftime("%Y%m%d%H%M%S"), "https://a.example/story"
    row[8], row[14] = "MARITIME_INCIDENT,1", "Maersk,1"
    row[10] = "4#Bab el Mandeb#YM#YM01#1#12.6#43.3#id#1"
    row[26] = "<PAGE_TITLE>Ships rerouted</PAGE_TITLE>"
    packed = io.BytesIO()
    with zipfile.ZipFile(packed, "w") as archive:
        archive.writestr("x.gkg.csv", "\t".join(row))

    def gdelt(url, params=None, **kwargs):
        if params["mode"] == "timelinevolraw":
            return {"timeline": [{"data": [{"date": stamp, "value": 3}]}]}
        return {"articles": [{"url": "https://a.example/1", "title": "Ships rerouted", "seendate": stamp, "domain": "a.example"}]}

    return {
        "api.gdeltproject.org": gdelt,
        "lastupdate.txt": f"1 a http://data.gdeltproject.org/gdeltv2/{recent:%Y%m%d%H}0000.gkg.csv.zip\n",
        "gkg.csv.zip": packed.getvalue(),
        "earthquake.usgs.gov": {"features": [{"id": "q", "properties": {"mag": 5.9, "title": "M 5.9", "time": int(recent.timestamp() * 1000), "url": "https://u/q"}, "geometry": {"coordinates": [39, 18, 1]}}]},
        "gdacs.org": {"features": [{"geometry": {"coordinates": [39, 18]}, "properties": {"eventtype": "TC", "eventid": 1, "name": "Cyclone", "alertlevel": "Red", "fromdate": recent.strftime("%Y-%m-%dT%H:%M:%S"), "url": {"report": "https://g/1"}}}]},
        "firms.modaps": f"latitude,longitude,acq_date,acq_time\n18.0,39.0,{recent:%Y-%m-%d},{recent:%H%M}\n",
        "api.cloudflare.com": {"result": {"annotations": [{"id": "1", "startDate": recent.strftime("%Y-%m-%dT%H:%M:%SZ"), "locations": ["YE"], "description": "Outage"}]}},
        "api.reliefweb.int": {"data": [{"id": "9", "fields": {"title": "Situation report", "url": "https://rw/9", "date": {"created": recent.isoformat()}, "source": [{"name": "OCHA"}]}}]},
        "oauth/token": {"access_token": "tok"},
        "api/acled/read": {"data": [{"event_id_cnty": "E1", "event_date": recent.strftime("%Y-%m-%d"), "event_type": "Battles", "latitude": "18", "longitude": "39", "notes": "n", "source": "s"}]},
        "openid-connect/token": {"access_token": "tok"},
        "states/all": {"states": [["a"]]},
    }


@pytest.fixture
def run(monkeypatch, tmp_path):
    url = f"sqlite:///{tmp_path}/s.db"
    for name, value in dict(KEYS, DATABASE_URL=url).items():
        monkeypatch.setenv(name, value)
    monkeypatch.setattr(time, "sleep", lambda s: None)

    def go(answers, *args):
        monkeypatch.setattr(base, "Http", lambda: FakeHttp(answers))
        collect.main(list(args))
        return Store(url)

    return go


def test_every_source_runs_and_reaches_the_screens(run):
    store = run(replies())
    assert {c.name: store.last_run(c.name)["status"] for c in ALL} == {c.name: "ok" for c in ALL}
    settings, now = Settings.from_env(dict(KEYS, DATA_MODE="live")), datetime.now(timezone.utc)
    dashboard = dataset.dashboard(store, settings, now)
    red = next(h for h in dashboard["hotspots"] if h["id"] == "red-sea")
    assert {"news", "quake", "disaster", "report", "conflict", "outage"} == {i["kind"] for i in store.items(region="red-sea")}
    assert any(a["text"] == "M 5.9" for a in dashboard["alerts"])
    assert dataset.temporal(store, settings, now)["ranges"]["24h"]["sources"]
    assert not dashboard["stale"]


def test_with_the_network_down_every_source_is_marked_failing_and_nothing_crashes(run):
    down = {"": ConnectionError("no route")}
    store = run(down)
    assert {store.last_run(c.name)["status"] for c in ALL} == {"failed"}


def test_an_unknown_source_name_is_refused(run):
    with pytest.raises(SystemExit):
        run(replies(), "--only", "nonsense")


def test_a_scheduled_run_can_be_limited_to_some_sources_without_forcing_them(run, monkeypatch):
    passes = []

    def stop_after_two(seconds):
        passes.append(seconds)
        if len(passes) == 2:
            raise KeyboardInterrupt

    monkeypatch.setattr(collect.time, "sleep", stop_after_two)
    with pytest.raises(KeyboardInterrupt):
        run(replies(), "--only", "usgs,gdacs", "--every", "300")
    store = Store(__import__("os").environ["DATABASE_URL"])
    assert store.run_count("usgs") == 1 and store.run_count("gdacs") == 1 and store.run_count("firms") == 0


def test_each_pass_keeps_the_scores_it_showed(run):
    store = run(replies())
    run(replies(), "--only", "usgs")  # running again must not add a second row for the same hour
    rows = store.scores("red-sea", since=datetime.now(timezone.utc) - timedelta(days=2))
    assert len(rows) == 1
    settings, now = Settings.from_env(dict(KEYS, DATA_MODE="live")), datetime.now(timezone.utc)
    shown = next(h for h in dataset.dashboard(store, settings, now)["hotspots"] if h["id"] == "red-sea")
    assert (rows[0]["attention"], rows[0]["change"], rows[0]["corroboration"], rows[0]["level"]) == (
        shown["attentionScore"], shown["delta"], shown["confidence"], shown["threatTier"])
    assert store.scores("arctic-zone", since=now - timedelta(days=2))  # read, and nothing there
