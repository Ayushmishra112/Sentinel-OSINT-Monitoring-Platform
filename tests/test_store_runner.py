from datetime import datetime, timedelta, timezone

from sentinel.collect import run_due
from sentinel.collectors.base import Collector, Result

NOW = datetime(2026, 12, 26, 12, 30, tzinfo=timezone.utc)


def item(external_id, **extra):
    return dict(external_id=external_id, region="red-sea", kind="quake", title="t", url="https://x/1", occurred_at=NOW, value=1.0, meta={}, **extra)


def fake(name="fake", requires=(), fetch=None):
    return Collector(name=name, label="Fake", family="test", requires=requires, every_minutes=15, credit="c", url="u", licence="l",
                     fetch=fetch or (lambda ctx: Result(items=[item("a")], counts=[("red-sea", NOW, 3.0)])))


def test_running_twice_does_not_duplicate(store, settings, fake_http):
    collectors = [fake()]
    run_due(store, settings, fake_http(), collectors, now=NOW)
    run_due(store, settings, fake_http(), collectors, now=NOW + timedelta(hours=1))
    assert len(store.items(region="red-sea")) == 1
    assert [v for _, v in store.counts("fake", "red-sea", since=NOW - timedelta(days=1))] == [3.0]


def test_counts_are_kept_per_hour(store):
    store.save_counts("s", [("red-sea", NOW, 1.0), ("red-sea", NOW + timedelta(minutes=20), 5.0), ("red-sea", NOW + timedelta(hours=1), 2.0)])
    rows = store.counts("s", "red-sea", since=NOW - timedelta(days=1))
    assert [(hour.hour, value) for hour, value in rows] == [(12, 5.0), (13, 2.0)]


def test_a_collector_waits_for_its_interval(store, settings, fake_http):
    calls = []
    collector = fake(fetch=lambda ctx: calls.append(1) or Result())
    run_due(store, settings, fake_http(), [collector], now=NOW)
    run_due(store, settings, fake_http(), [collector], now=NOW + timedelta(minutes=5))
    run_due(store, settings, fake_http(), [collector], now=NOW + timedelta(minutes=16))
    assert len(calls) == 2


def test_missing_keys_mean_not_configured_and_no_request(store, settings, fake_http):
    called = []
    collector = fake(requires=("firms_map_key",), fetch=lambda ctx: called.append(1) or Result())
    run_due(store, settings, fake_http(), [collector], now=NOW)
    assert not called
    assert store.last_run("fake")["status"] == "not_configured"


def test_one_failing_source_does_not_stop_the_others_or_leak_its_message(store, settings, fake_http):
    def broken(ctx):
        raise RuntimeError("https://api.example/?key=SECRET-KEY")

    run_due(store, settings, fake_http(), [fake("bad", fetch=broken), fake("good")], now=NOW)
    assert store.last_run("bad")["status"] == "failed"
    assert "SECRET" not in store.last_run("bad")["message"]
    assert store.last_run("good")["status"] == "ok"


def test_links_that_are_not_web_addresses_are_dropped(store):
    store.save_items("s", [dict(item("a"), url="javascript:alert(1)"), dict(item("b"), url="https://ok.example/")])
    assert [i["url"] for i in sorted(store.items(), key=lambda i: i["external_id"])] == [None, "https://ok.example/"]


def test_old_rows_are_removed(store):
    old, recent = NOW - timedelta(days=200), NOW - timedelta(days=1)
    store.save_items("s", [dict(item("old"), occurred_at=old), dict(item("new"), occurred_at=recent)])
    store.save_counts("s", [("red-sea", old, 1), ("red-sea", recent, 1)])
    store.save_mentions([{"url": "https://a", "at": old, "entities": []}, {"url": "https://b", "at": recent, "entities": []}])
    store.record_run("s", old, "ok", "", 0)
    store.record_run("s", recent, "ok", "", 0)
    store.prune(NOW)
    assert [i["external_id"] for i in store.items()] == ["new"]
    assert len(store.counts("s", "red-sea", since=NOW - timedelta(days=400))) == 1
    assert len(store.mentions(since=NOW - timedelta(days=400))) == 1
    assert store.run_count("s") == 1


def test_only_the_newest_mentions_are_read_when_there_are_too_many(store):
    store.save_mentions([{"url": f"https://m/{i}", "at": NOW - timedelta(hours=i), "entities": []} for i in range(5)])
    rows = store.mentions(since=NOW - timedelta(days=1), limit=2)
    assert sorted(r["url"] for r in rows) == ["https://m/0", "https://m/1"]


def test_over_a_day_of_five_minute_checks_each_source_keeps_its_interval(store, settings, fake_http):
    collectors = [fake("quarterly"), Collector(name="hourly", label="h", family="test", requires=(), every_minutes=60, credit="c", url="u", licence="l", fetch=lambda ctx: Result())]
    for minute in range(0, 24 * 60, 5):
        run_due(store, settings, fake_http(), collectors, now=NOW + timedelta(minutes=minute))
    assert store.run_count("quarterly") == 96 and store.run_count("hourly") == 24
