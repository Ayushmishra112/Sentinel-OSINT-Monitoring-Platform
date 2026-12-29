"""Requests go through the real app; only the database and settings are swapped."""
from datetime import datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient

from tests.conftest import make_store

from sentinel.api import create_app
from sentinel.settings import Settings


def client(env=None, store=None, llm=None):
    return TestClient(create_app(Settings.from_env(env or {}), store or make_store(), llm=llm))


def test_sample_mode_serves_the_sample_data():
    body = client().get("/api/dashboard").json()
    assert body["mode"] == "sample"
    assert [h["id"] for h in body["hotspots"]][:1] == ["taiwan-strait"]
    assert set(client().get("/api/temporal").json()["ranges"]) == {"24h", "7d", "30d"}
    assert len(client().get("/api/network").json()["nodes"]) == 1500


def test_live_mode_with_nothing_collected_is_empty_not_sample():
    api = client({"DATA_MODE": "live"})
    body = api.get("/api/dashboard").json()
    assert body["mode"] == "live" and body["updatedAt"] is None
    assert len(body["hotspots"]) == 5
    assert all(h["attentionScore"] is None and h["trend"] == [] and h["timeline"] == [] for h in body["hotspots"])
    assert body["overview"]["index"] is None and body["alerts"] == [] and body["arcs"] == []
    assert api.get("/api/temporal").json()["ranges"]["24h"]["series"] == []
    assert api.get("/api/network").json()["nodes"] == []


def seeded():
    store = make_store()
    now = datetime.now(timezone.utc).replace(minute=0, second=0, microsecond=0)
    store.save_counts("gdelt_news", [("red-sea", now - timedelta(hours=i), 40.0 if i < 3 else 10.0 + i % 4) for i in range(24 * 40)])
    store.save_items("usgs", [dict(external_id="q1", region="red-sea", kind="quake", title="M 5.1 quake", url="https://u/q1", occurred_at=now - timedelta(hours=2), value=5.1, meta={})])
    store.record_run("gdelt_news", now - timedelta(minutes=10), "ok", "", 1)
    return store


def test_live_mode_computes_scores_from_what_was_collected():
    api = client({"DATA_MODE": "live"}, seeded())
    red = next(h for h in api.get("/api/dashboard").json()["hotspots"] if h["id"] == "red-sea")
    assert red["attentionScore"] > 90 and red["delta"] > 0
    assert red["timeline"][0]["url"] == "https://u/q1"
    day = api.get("/api/temporal").json()["ranges"]["24h"]
    assert len(day["series"]) == 24 and day["spikeAt"] == 3
    assert day["series"][-1]["baseline"] is not None


def test_status_names_every_source_and_what_it_needs():
    sources = {s["id"]: s for s in client({"DATA_MODE": "live"}, seeded()).get("/api/status").json()["sources"]}
    assert sources["gdelt_news"]["state"] == "ok"
    assert sources["firms"]["state"] == "not_configured" and sources["firms"]["needs"] == ["FIRMS_MAP_KEY"]
    assert sources["usgs"]["state"] == "waiting"
    assert all(s["credit"] and s["url"] and s["licence"] for s in sources.values())


def test_a_source_that_stopped_is_marked_stale():
    store = make_store()
    store.record_run("gdelt_news", datetime.now(timezone.utc) - timedelta(hours=6), "ok", "", 1)
    api = client({"DATA_MODE": "live"}, store)
    assert next(s for s in api.get("/api/status").json()["sources"] if s["id"] == "gdelt_news")["state"] == "stale"
    assert api.get("/api/dashboard").json()["stale"] is True


def test_the_old_open_endpoint_is_gone():
    assert client().post("/api/intel/generate", json={}).status_code == 404


def test_a_region_summary_without_a_key_says_so_and_sends_the_evidence():
    body = client().post("/api/regions/red-sea/summary").json()
    assert body["summary"] is None and body["reason"] == "not_configured"
    assert body["evidence"] and body["evidence"][0]["n"] == 1
    assert client().post("/api/regions/nowhere/summary").status_code == 404


def cited_reply(prompt):
    return {"headline": {"text": "Ships rerouted [quoted]", "cites": [1]},
            "body": [{"text": "Backed", "cites": [1, 2]}, {"text": "Unbacked", "cites": []}, {"text": "Made up", "cites": [99]}],
            "rationale": [{"text": "Two items agree", "cites": [2]}]}


def test_only_statements_that_cite_real_items_survive():
    calls = []
    api = client({"GEMINI_API_KEY": "k"}, llm=lambda prompt: calls.append(prompt) or cited_reply(prompt))
    summary = api.post("/api/regions/red-sea/summary").json()["summary"]
    assert [b["text"] for b in summary["body"]] == ["Backed"]
    assert summary["headline"]["cites"] == [1]
    assert summary["model"] == "gemini-3.5-flash-lite"
    api.post("/api/regions/red-sea/summary")
    assert len(calls) == 1  # one summary per region per hour


def test_a_headline_without_a_source_means_no_summary():
    api = client({"GEMINI_API_KEY": "k"}, llm=lambda prompt: {"headline": {"text": "h", "cites": []}})
    body = api.post("/api/regions/red-sea/summary").json()
    assert body["summary"] is None and body["reason"] == "unavailable"


def test_a_failing_model_never_exposes_the_key():
    def broken(prompt):
        raise RuntimeError("key=SECRET")

    body = client({"GEMINI_API_KEY": "SECRET"}, llm=broken).post("/api/regions/red-sea/summary")
    assert body.json()["reason"] == "unavailable" and "SECRET" not in body.text


def test_the_daily_cap_stops_paid_calls():
    calls = []
    api = client({"GEMINI_API_KEY": "k", "LLM_DAILY_CAP": "1"}, llm=lambda p: calls.append(p) or cited_reply(p))
    api.post("/api/regions/red-sea/summary")
    body = api.post("/api/regions/ukraine/summary").json()
    assert body["reason"] == "daily_cap" and len(calls) == 1


def test_requests_are_rate_limited_per_caller():
    api = client({"RATE_LIMIT_PER_MINUTE": "3"})
    codes = [api.get("/api/status").status_code for _ in range(5)]
    assert codes == [200, 200, 200, 429, 429]


def test_headlines_do_not_push_events_off_the_timeline():
    store = seeded()
    now = datetime.now(timezone.utc)
    store.save_items("gdelt_news", [dict(external_id=f"n{i}", region="red-sea", kind="news", title=f"story {i}", url="https://n", occurred_at=now - timedelta(minutes=i), value=None, meta={}) for i in range(80)])
    red = next(h for h in client({"DATA_MODE": "live"}, store).get("/api/dashboard").json()["hotspots"] if h["id"] == "red-sea")
    assert "M 5.1 quake" in [e["label"] for e in red["timeline"]]


def test_an_unfinished_day_is_not_plotted_as_a_whole_one():
    store = seeded()
    now = datetime.now(timezone.utc)
    ranges = client({"DATA_MODE": "live"}, store).get("/api/temporal").json()["ranges"]
    assert ranges["7d"]["series"][-1]["label"] == f"{now - timedelta(days=1):%d %b}" or now.hour == 0
    assert ranges["24h"]["series"][-1]["label"] == f"{now - timedelta(hours=1):%H:00}"


def test_simultaneous_requests_pay_for_one_summary():
    import threading
    import time

    calls = []

    def slow(prompt):
        calls.append(1)
        time.sleep(0.2)
        return cited_reply(prompt)

    api = client({"GEMINI_API_KEY": "k"}, llm=slow)
    threads = [threading.Thread(target=lambda: api.post("/api/regions/red-sea/summary")) for _ in range(4)]
    [t.start() for t in threads]
    [t.join() for t in threads]
    assert len(calls) == 1


def test_each_point_names_the_region_furthest_above_its_own_usual():
    store = make_store()
    now = datetime.now(timezone.utc).replace(minute=0, second=0, microsecond=0)
    # Ukraine always has far more news; only the Red Sea jumps, two hours ago
    store.save_counts("gdelt_news", [("ukraine", now - timedelta(hours=i), 500.0 + i % 3) for i in range(1, 24 * 10)])
    store.save_counts("gdelt_news", [("red-sea", now - timedelta(hours=i), 90.0 if i == 2 else 10.0 + i % 3) for i in range(1, 24 * 10)])
    series = client({"DATA_MODE": "live"}, store).get("/api/temporal").json()["ranges"]["24h"]["series"]
    assert series[-2]["region"] == "Red Sea"


def test_a_spike_can_be_traced_to_the_articles_from_that_time():
    store = make_store()
    at = datetime(2026, 12, 25, 10, 0, tzinfo=timezone.utc)
    story = lambda i, when, region="red-sea": dict(external_id=f"s{i}", region=region, kind="news", title=f"story {i}", url=f"https://a.example/{i}", occurred_at=when, value=None, meta={"outlet": "a.example"})
    store.save_items("gdelt_news", [story(1, at + timedelta(minutes=5)), story(2, at + timedelta(hours=1, minutes=5)), story(3, at + timedelta(minutes=9), "ukraine")])
    api = client({"DATA_MODE": "live"}, store)
    found = api.get("/api/articles", params={"region": "Red Sea", "start": at.isoformat(), "hours": 1}).json()["articles"]
    assert [a["title"] for a in found] == ["story 1"]
    assert found[0]["url"] == "https://a.example/1" and found[0]["outlet"] == "a.example"
    assert api.get("/api/articles", params={"region": "Atlantis", "start": at.isoformat()}).status_code == 404
    assert api.get("/api/articles", params={"region": "Red Sea", "start": at.isoformat(), "hours": 500}).status_code == 422


def test_time_points_say_when_they_start():
    ranges = client({"DATA_MODE": "live"}, seeded()).get("/api/temporal").json()["ranges"]
    assert ranges["24h"]["stepHours"] == 1 and ranges["7d"]["stepHours"] == 24
    assert datetime.fromisoformat(ranges["24h"]["series"][0]["at"]).minute == 0


def test_an_absurd_date_is_refused_rather_than_crashing():
    api = client({"DATA_MODE": "live"})
    for start in ("9999-12-31T23:00:00+00:00", "0001-01-01T00:00:00+05:00"):
        assert api.get("/api/articles", params={"region": "Red Sea", "start": start, "hours": 24}).status_code == 422


def test_simultaneous_requests_build_the_network_once(monkeypatch):
    import threading
    import time

    from sentinel import dataset

    builds = []

    def slow(store, settings, now):
        builds.append(1)
        time.sleep(0.2)
        return {"domains": [], "nodes": [], "links": [], "evidence": {}}

    monkeypatch.setattr(dataset, "graph", slow)
    api = client({"DATA_MODE": "live"})
    threads = [threading.Thread(target=lambda: api.get("/api/network")) for _ in range(4)]
    [t.start() for t in threads]
    [t.join() for t in threads]
    assert len(builds) == 1


def test_a_cited_item_names_its_outlet_not_the_collector():
    store = make_store()
    now = datetime.now(timezone.utc)
    store.save_items("gdelt_news", [dict(external_id="n", region="red-sea", kind="news", title="t", url="https://a.example", occurred_at=now, value=None, meta={"outlet": "a.example"})])
    store.save_items("usgs", [dict(external_id="q", region="red-sea", kind="quake", title="M 5", url="https://u", occurred_at=now - timedelta(hours=1), value=5.0, meta={})])
    evidence = client({"DATA_MODE": "live"}, store).post("/api/regions/red-sea/summary").json()["evidence"]
    assert [e["source"] for e in evidence] == ["a.example", "USGS earthquakes"]


def test_acled_records_are_counted_but_never_listed():
    # ACLED's licence (3.1, 3.3): publish only what cannot be turned back into its records
    store = seeded()
    now = datetime.now(timezone.utc).replace(minute=0, second=0, microsecond=0)
    store.save_items("acled", [dict(external_id=f"a{i}", region="red-sea", kind="conflict", title="Battles: an ACLED event description", url=None, occurred_at=now - timedelta(hours=1), value=None, meta={}) for i in range(100)])
    api = client({"DATA_MODE": "live"}, store)
    dashboard = api.get("/api/dashboard").json()
    red = next(h for h in dashboard["hotspots"] if h["id"] == "red-sea")
    assert "ACLED event description" not in api.get("/api/dashboard").text
    assert [e["url"] for e in red["timeline"]] == ["https://u/q1"]  # a flood of records must not hide the rest
    assert red["tags"] == ["Conflict", "Earthquakes"]
    temporal = api.get("/api/temporal")
    assert "ACLED event description" not in temporal.text
    assert sum(row.get("conflict", 0) for row in temporal.json()["ranges"]["24h"]["sources"]) == 100


def test_a_spike_says_how_many_outlets_were_behind_it():
    store = make_store()
    at = datetime(2026, 12, 25, 10, 0, tzinfo=timezone.utc)
    store.save_counts("gdelt_news", [("red-sea", at, 3), ("red-sea", at + timedelta(hours=1), 2), ("red-sea", at + timedelta(hours=2), 1)])
    store.save_outlets([("red-sea", at, ["a.example", "b.example"]), ("red-sea", at + timedelta(hours=1), ["b.example"])])
    api = client({"DATA_MODE": "live"}, store)
    ask = lambda hours: api.get("/api/articles", params={"region": "red-sea", "start": at.isoformat(), "hours": hours}).json()["outlets"]
    assert ask(2) == 2
    assert ask(3) is None  # the third hour was counted before outlets were kept, so a total would be too low


def test_hotspots_and_alerts_have_their_own_addresses():
    api = client({"DATA_MODE": "live"}, seeded())
    dashboard = api.get("/api/dashboard").json()
    assert api.get("/api/hotspots").json() == {"mode": "live", "hotspots": dashboard["hotspots"]}
    assert api.get("/api/alerts").json() == {"mode": "live", "alerts": dashboard["alerts"]}
    assert client().get("/api/hotspots").json()["mode"] == "sample"


def test_temporal_can_be_asked_for_one_range_and_one_region():
    store = seeded()
    now = datetime.now(timezone.utc).replace(minute=0, second=0, microsecond=0)
    store.save_counts("gdelt_news", [("ukraine", now - timedelta(hours=i), 500.0) for i in range(1, 30)])
    api = client({"DATA_MODE": "live"}, store)
    one = api.get("/api/temporal", params={"range": "24h", "region": "red-sea"}).json()["ranges"]
    assert list(one) == ["24h"]
    assert [r["name"] for r in one["24h"]["regions"]] == ["Red Sea"]
    assert max(p["score"] for p in one["24h"]["series"]) == 40  # Ukraine's 500s are not in it
    assert api.get("/api/temporal", params={"region": "Red Sea"}).json()["ranges"]["7d"]["regions"][0]["name"] == "Red Sea"
    assert api.get("/api/temporal", params={"range": "1y"}).status_code == 422
    assert api.get("/api/temporal", params={"region": "Atlantis"}).status_code == 404


def test_sample_data_can_be_cut_to_a_range_but_not_to_a_region():
    api = client()
    assert list(api.get("/api/temporal", params={"range": "7d"}).json()["ranges"]) == ["7d"]
    assert api.get("/api/temporal", params={"region": "red-sea"}).status_code == 422
