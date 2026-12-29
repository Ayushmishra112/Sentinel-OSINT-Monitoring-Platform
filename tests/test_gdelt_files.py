"""News volume and headlines read from GDELT's 15-minute files."""
import io
import zipfile
from datetime import datetime, timedelta, timezone
from pathlib import Path

import pytest
import requests

from sentinel.collect import run_due
from sentinel.collectors import gdelt_gkg, gdelt_news
from sentinel.collectors.base import Context
from sentinel.regions import region_by_id
from sentinel.settings import Settings

NOW = datetime(2026, 12, 26, 12, 30, tzinfo=timezone.utc)
MIRROR = "https://storage.googleapis.com/data.gdeltproject.org/gdeltv2/"
LATEST = "1 a http://data.gdeltproject.org/gdeltv2/20261226114500.gkg.csv.zip\n"  # hour 11 is complete


def row(url, title, place="Red Sea", outlet="a.example"):
    cells = [""] * 27
    cells[1], cells[3], cells[4] = "20261226110000", outlet, url
    cells[10] = f"4#{place}#XX#XX01##20.0#38.0#id#1"
    cells[26] = f"<PAGE_TITLE>{title}</PAGE_TITLE>"
    return "\t".join(cells)


def zipped(*rows):
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w") as archive:
        archive.writestr("x.gkg.csv", "\n".join(rows))
    return buffer.getvalue()


def not_found():
    response = requests.Response()
    response.status_code = 404
    return requests.HTTPError(response=response)


def run(fake_http, store, files=None, backfill_days=1, latest=LATEST):
    asked = []

    def reply(url, **kwargs):
        asked.append(url)
        answer = (files or (lambda stamp: zipped(row("https://a.example/x", "Quiet day", place="Ohio"))))(url.split("/")[-1][:14])
        if isinstance(answer, Exception):
            raise answer
        return answer

    http = fake_http({"lastupdate.txt": latest, "gkg.csv.zip": reply})
    ctx = Context(settings=Settings.from_env({}), http=http, now=NOW, store=store, backfill_days=backfill_days)
    gdelt_news.COLLECTOR.fetch(ctx)
    return asked, http


def hourly(store, region="red-sea"):
    return {hour: value for hour, value in store.counts("gdelt_news", region, since=NOW - timedelta(days=200))}


def test_news_comes_from_the_files_by_default():
    assert Settings.from_env({}).news_from == "files"


def test_counts_each_headline_once_and_keeps_it(fake_http, store):
    def files(stamp):
        if not stamp.startswith("2026122611"):
            return zipped(row("https://o.example/1", "Elsewhere", place="Ohio"))
        return zipped(row("https://a.example/1", "Ships rerouted &amp; delayed"),
                      row("https://b.example/2", "Ships rerouted &amp; delayed", outlet="b.example"),
                      row(f"https://a.example/{stamp}", f"Update {stamp[8:12]}"))

    run(fake_http, store, files)
    at = NOW.replace(hour=11, minute=0)
    assert hourly(store)[at] == 5  # one shared story and four updates
    assert hourly(store)[at - timedelta(hours=1)] == 0  # read, and nothing there
    assert NOW.replace(minute=0) not in hourly(store)  # this hour is not finished
    items = store.items(region="red-sea", source="gdelt_news")
    story = next(i for i in items if i["title"] == "Ships rerouted & delayed")
    assert story["url"] == "https://a.example/1" and story["meta"]["outlet"] == "a.example" and story["kind"] == "news"


def test_hours_already_counted_are_not_downloaded_again(fake_http, store):
    first, _ = run(fake_http, store)
    second, _ = run(fake_http, store, backfill_days=None)
    assert len(first) >= 24 * 4 and second == []


def test_the_first_run_fetches_enough_days_to_score(fake_http, store):
    asked, _ = run(fake_http, store, backfill_days=None)
    assert 8 * 96 < len(asked) <= 9 * 96


def test_a_long_pause_is_filled_in(fake_http, store):
    store.save_counts("gdelt_news", [(r, NOW - timedelta(days=20), 1) for r in ("taiwan-strait", "south-china-sea", "ukraine", "red-sea", "arctic-zone")])
    asked, _ = run(fake_http, store, backfill_days=None)
    assert len(asked) > 19 * 96


def test_files_that_were_never_published_are_skipped(fake_http, store):
    def files(stamp):
        if stamp.startswith("2026122611") and stamp[10:12] != "00":
            return not_found()
        if stamp.startswith("2026122610"):
            return not_found()
        if stamp.startswith("2026122611"):
            return zipped(row("https://a.example/1", "One story"))
        return zipped(row("https://o.example/1", "Elsewhere", place="Ohio"))

    run(fake_http, store, files)
    at = NOW.replace(hour=11, minute=0)
    assert hourly(store)[at] == 1
    assert at - timedelta(hours=1) not in hourly(store)  # nothing was read, so it is not a zero


def test_progress_is_kept_if_the_network_fails_part_way(fake_http, store):
    def files(stamp):
        if stamp.startswith("2026122611"):
            return requests.ConnectionError("lost")
        return zipped(row("https://a.example/1", "One story"))

    with pytest.raises(requests.ConnectionError):
        run(fake_http, store, files, backfill_days=3)
    assert len(hourly(store)) > 48


def test_only_places_named_for_the_region_count(fake_http, store):
    arctic = region_by_id("arctic-zone")
    assert arctic.named_in("Svalbard, Norway") and arctic.named_in("The Arctic thaw")
    assert not arctic.named_in("Antarctica")
    assert region_by_id("ukraine").named_in("Ukrainian forces")


@pytest.mark.parametrize("collector", [gdelt_news.COLLECTOR, gdelt_gkg.COLLECTOR])
def test_files_are_fetched_over_https_whatever_host_the_list_names(fake_http, store, collector):
    listing = "1 a http://evil.example/gdeltv2/20261226114500.gkg.csv.zip\n"
    http = fake_http({"lastupdate.txt": listing, "gkg.csv.zip": zipped(row("https://a.example/1", "t"))})
    collector.fetch(Context(settings=Settings.from_env({}), http=http, now=NOW, store=store, backfill_days=1))
    assert all(url.startswith(MIRROR) for _, url, _ in http.calls)


def test_news_and_network_share_one_download(fake_http, store):
    http = fake_http({"lastupdate.txt": LATEST, "gkg.csv.zip": zipped(row("https://a.example/1", "t"))})
    store.save_counts("gdelt_news", [(r, NOW.replace(hour=10), 1) for r in ("taiwan-strait", "south-china-sea", "ukraine", "red-sea", "arctic-zone")])
    ctx = Context(settings=Settings.from_env({}), http=http, now=NOW, store=store, backfill_days=None)
    gdelt_news.COLLECTOR.fetch(ctx)
    gdelt_gkg.COLLECTOR.fetch(ctx)
    urls = [url for _, url, _ in http.calls if url.endswith("20261226114500.gkg.csv.zip")]
    assert len(urls) == 1


def test_a_backfill_fills_the_week_the_network_looks_back_over(fake_http, store):
    for days, files in ((1, 96), (90, 7 * 96)):
        http = fake_http({"lastupdate.txt": LATEST, "gkg.csv.zip": zipped(row("https://a.example/1", "t"))})
        gdelt_gkg.COLLECTOR.fetch(Context(settings=Settings.from_env({}), http=http, now=NOW, store=store, backfill_days=days))
        assert len([u for _, u, _ in http.calls if u.endswith(".zip")]) == files


def test_headlines_that_name_the_region_are_the_ones_kept(fake_http, store):
    def files(stamp):
        if stamp != "20261226110000":
            return zipped(row("https://o.example/1", "Elsewhere", place="Ohio"))
        passing = [row(f"https://a.example/{i}", f"Unrelated story {i}") for i in range(12)]  # the place is only mentioned
        return zipped(*passing, row("https://b.example/1", "Red Sea shipping halted"))

    run(fake_http, store, files)
    assert [i["title"] for i in store.items(region="red-sea")] == ["Red Sea shipping halted"]
    assert hourly(store)[NOW.replace(hour=11, minute=0)] == 13  # all of them still count


def test_a_few_passing_mentions_are_kept_when_no_headline_names_the_region(fake_http, store):
    def files(stamp):
        if stamp != "20261226110000":
            return zipped(row("https://o.example/1", "Elsewhere", place="Ohio"))
        return zipped(*[row(f"https://a.example/{i}", f"Unrelated story {i}") for i in range(12)])

    run(fake_http, store, files)
    assert len(store.items(region="red-sea")) == 3


def test_reads_real_rows_from_gdelt(fake_http, store):
    """Rows published by GDELT on 26 December 2026, with people, quotes and authors removed."""
    real = zipped((Path(__file__).parent / "fixtures" / "gdelt_gkg_recorded.tsv").read_text(encoding="utf-8").rstrip("\n"))

    def files(stamp):
        return real if stamp == "20261226110000" else zipped(row("https://o.example/1", "Elsewhere", place="Ohio"))

    run(fake_http, store, files)
    assert hourly(store, "ukraine")[NOW.replace(hour=11, minute=0)] == 4
    titles = [i["title"] for i in store.items(region="ukraine")]
    assert "Russia resumes strikes against Ukrainian targets after ceasefire expires" in titles
    http = fake_http({"lastupdate.txt": LATEST, "gkg.csv.zip": real})
    found = gdelt_gkg.COLLECTOR.fetch(Context(settings=Settings.from_env({}), http=http, now=NOW, store=store, backfill_days=None))
    names = {e["name"] for a in found.mentions for e in a["entities"]}
    assert "Russian Defense Ministry" in names and "Poland" in names


def _hours(by_stamp):
    """Files by 'DDHHMM'; every other file holds nothing for any region."""
    return lambda stamp: zipped(*by_stamp.get(stamp[6:12], [row("https://o.example/1", "Elsewhere", place="Ohio")]))


def test_a_syndicated_story_with_each_papers_name_on_it_counts_once(fake_http, store):
    copies = [row(f"https://{i}.example/1", f"Inside the Red Sea village that never sleeps | {paper}", outlet=f"{i}.example")
              for i, paper in enumerate(["Katherine Times", "Bendigo Advertiser", "Oberon Review"])]
    run(fake_http, store, _hours({"260900": copies[:2], "261100": copies[2:]}))
    assert sum(hourly(store).values()) == 1  # two hours apart, still one story


def test_the_same_story_counts_again_a_day_later(fake_http, store):
    story = [row("https://a.example/1", "Red Sea shipping halted after attack")]
    run(fake_http, store, _hours({"250900": story, "261000": story}), backfill_days=2)
    assert sum(hourly(store).values()) == 2


def test_counted_stories_are_remembered_between_runs(fake_http, store):
    story = [row("https://a.example/1", "Red Sea shipping halted after attack")]
    run(fake_http, store, _hours({"260900": story}), latest="1 a http://x/gdeltv2/20261226094500.gkg.csv.zip\n")
    run(fake_http, store, _hours({"261100": story}), backfill_days=None)
    assert sum(hourly(store).values()) == 1


def test_different_stories_with_dashes_stay_apart(fake_http, store):
    run(fake_http, store, _hours({"261100": [row("https://a.example/1", "Red Sea - Saudi talks"), row("https://a.example/2", "Red Sea - Egypt talks")]}))
    assert sum(hourly(store).values()) == 2


def test_a_band_is_not_the_arctic():
    assert not region_by_id("arctic-zone").named_in("Arctic Monkeys announce a tour")
    assert region_by_id("arctic-zone").named_in("Arctic Monkeys play Svalbard")


def test_headlines_garbled_by_a_publisher_are_repaired(fake_http, store):
    garbled = "Red Sea carriers weigh China\u00e2\u20ac\u2122s offer"  # UTF-8 read as Windows-1252
    fine = "Red Sea: le d\u00e9troit r\u00e9ouvre \u00e0 la navigation"
    run(fake_http, store, _hours({"261100": [row("https://a.example/1", garbled), row("https://a.example/2", fine)]}))
    assert sorted(i["title"] for i in store.items(region="red-sea")) == sorted(["Red Sea carriers weigh China\u2019s offer", fine])


def test_a_dash_that_lost_its_last_byte_is_put_back(fake_http, store):
    run(fake_http, store, _hours({"261100": [row("https://a.example/1", 'Red Sea patrols grow \u00e2\u20ac" survey')]}))
    assert [i["title"] for i in store.items(region="red-sea")] == ["Red Sea patrols grow \u2013 survey"]


def test_the_run_record_says_how_much_was_saved(fake_http, store):
    def files(url, **kwargs):
        if url.split("/")[-1].startswith("20261226110000"):
            return zipped(row("https://a.example/1", "Red Sea shipping halted"))
        return zipped(row("https://o.example/1", "Elsewhere", place="Ohio"))

    http = fake_http({"lastupdate.txt": LATEST, "gkg.csv.zip": files})
    run_due(store, Settings.from_env({}), http, [gdelt_news.COLLECTOR], now=NOW, backfill_days=1)
    last = store.last_run("gdelt_news")
    assert last["status"] == "ok"
    assert last["items"] == 24 * 5 + 1  # a day of hourly totals for five regions, and one headline


def test_counts_the_distinct_outlets_behind_each_hour(fake_http, store):
    def files(stamp):
        if stamp == "20261226110000":
            return zipped(row("https://a.example/1", "Red Sea shipping halted", outlet="a.example"),
                          row("https://b.example/1", "Red Sea shipping halted", outlet="b.example"),  # a copy of the story
                          row("https://a.example/2", "Red Sea warning issued", outlet="a.example"))
        if stamp == "20261226100000":
            return zipped(row("https://b.example/2", "Red Sea convoy sails", outlet="b.example"),
                          row("https://c.example/1", "Red Sea port reopens", outlet="c.example"))
        return zipped(row("https://o.example/1", "Elsewhere", place="Ohio"))

    run(fake_http, store, files)
    at = NOW.replace(hour=11, minute=0)
    assert store.outlet_count("red-sea", at, at + timedelta(hours=1)) == 2
    assert store.outlet_count("red-sea", at - timedelta(hours=1), at + timedelta(hours=1)) == 3  # b.example counts once
    assert store.outlet_count("red-sea", at - timedelta(hours=2), at - timedelta(hours=1)) == 0  # read, and nothing there
    assert store.outlet_count("red-sea", NOW - timedelta(days=30), NOW - timedelta(days=29)) is None  # never read
