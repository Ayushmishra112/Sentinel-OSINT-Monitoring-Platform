import io
import zipfile
from datetime import datetime, timezone

import pytest

from sentinel.collectors import gdelt_gkg
from sentinel.collectors.base import Context
from sentinel.network import build_network, domain_of_theme
from sentinel.settings import Settings

NOW = datetime(2026, 12, 26, 12, 30, tzinfo=timezone.utc)


def row(url, themes, organisations, locations, persons="John Smith,5"):
    cells = [""] * 27
    cells[0], cells[1], cells[4] = url[-1], "20261226113000", url
    cells[8] = ";".join(f"{t},1" for t in themes)
    cells[10] = ";".join(f"4#{name}#XX#XX01#ADM2#{lat}#{lon}#id#1" for name, lat, lon in locations)
    cells[12] = persons
    cells[14] = ";".join(f"{o},1" for o in organisations)
    return "\t".join(cells)


def zipped(text):
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w") as archive:
        archive.writestr("x.gkg.csv", text)
    return buffer.getvalue()


RED_SEA_PLACE = ("Bab el Mandeb", 12.6, 43.3)


def fetch(fake_http, store, rows):
    listing = "1 a http://data.gdeltproject.org/gdeltv2/20261226113000.export.CSV.zip\n2 b http://data.gdeltproject.org/gdeltv2/20261226113000.gkg.csv.zip\n"
    http = fake_http({"lastupdate.txt": listing, "gkg.csv.zip": zipped("\n".join(rows))})
    return gdelt_gkg.COLLECTOR.fetch(Context(settings=Settings.from_env({}), http=http, now=NOW, store=store, backfill_days=0))


def test_reads_entities_but_never_people(fake_http, store):
    result = fetch(fake_http, store, [row("https://a.example/1", ["MARITIME_INCIDENT"], ["Maersk"], [RED_SEA_PLACE])])
    [article] = result.mentions
    names = {e["name"] for e in article["entities"]}
    assert "Maersk" in names and "Bab el Mandeb" in names
    assert not any("Smith" in n for n in names)


def test_articles_about_elsewhere_are_left_out(fake_http, store):
    result = fetch(fake_http, store, [row("https://a.example/2", ["MILITARY"], ["Org"], [("Ohio", 40.0, -83.0)])])
    assert result.mentions == []


def test_an_unreadable_file_is_an_error_not_an_empty_result(fake_http, store):
    with pytest.raises(ValueError):
        fetch(fake_http, store, ["not\ta\tgkg\trow"] * 5)


def test_themes_map_to_the_twelve_domains():
    assert domain_of_theme("CYBER_ATTACK") == "cyber"
    assert domain_of_theme("MARITIME_INCIDENT") == "maritime"
    assert domain_of_theme("ENV_OIL") == "energy"
    assert domain_of_theme("SOMETHING_ELSE") is None


def article(url, *names_types):
    return {"url": url, "entities": [{"name": n, "type": t, "domain": d} for n, t, d in names_types]}


def test_links_need_two_articles_and_carry_their_evidence():
    a = ("Maersk", "organisation", None)
    b = ("Maritime incident", "theme", "maritime")
    c = ("Aden", "place", None)
    articles = [article("https://x/1", a, b, c), article("https://x/2", a, b)]
    graph = build_network(articles)
    ids = {n["name"]: n["id"] for n in graph["nodes"]}
    assert set(ids) == {"Maersk", "Maritime incident"}  # Aden shares only one article
    [link] = graph["links"]
    assert {link["source"], link["target"]} == {ids["Maersk"], ids["Maritime incident"]}
    assert graph["evidence"][f"{link['source']}|{link['target']}"] == ["https://x/1", "https://x/2"]
    assert all(n["domain"] == "maritime" for n in graph["nodes"])  # Maersk takes the theme it appears with
    assert any(n["isAnchor"] for n in graph["nodes"])


def test_the_graph_is_capped():
    themes = [(f"T{i}", "theme", "cyber") for i in range(40)]
    graph = build_network([article("https://x/1", *themes), article("https://x/2", *themes)], limit=10)
    assert len(graph["nodes"]) == 10
    ids = {n["id"] for n in graph["nodes"]}
    assert all(l["source"] in ids and l["target"] in ids for l in graph["links"])


def test_nothing_to_link_gives_an_empty_graph():
    assert build_network([])["nodes"] == []


def test_links_are_capped_to_the_strongest():
    themes = [(f"T{i}", "theme", "cyber") for i in range(30)]
    strong = article("https://x/s", ("Maersk", "organisation", None), ("T0", "theme", "cyber"))
    graph = build_network([article("https://x/1", *themes), article("https://x/2", *themes), strong, strong, strong], link_limit=20)
    ids = {n["name"]: n["id"] for n in graph["nodes"]}
    assert len(graph["links"]) == 20
    assert any({l["source"], l["target"]} == {ids["Maersk"], ids["T0"]} for l in graph["links"])


def test_small_groups_get_few_hubs():
    themes = [(f"T{i}", "theme", "cyber") for i in range(16)]
    graph = build_network([article("https://x/1", *themes), article("https://x/2", *themes)])
    assert sum(n["isAnchor"] for n in graph["nodes"]) == 2


def _gkg_run(fake_http, store, missing=()):
    """Latest file is 11:30; the last one read was 10:30."""
    store.set_state("gkg_read", "2026-12-26T10:30:00+00:00")
    asked = []

    def reply(url, **kwargs):
        asked.append(url[-28:-12])
        if any(stamp in url for stamp in missing):
            import requests

            response = requests.Response()
            response.status_code = 404
            raise requests.HTTPError(response=response)
        return zipped(row(f"https://a.example/{len(asked)}", ["MILITARY"], ["Org"], [RED_SEA_PLACE]))

    listing = "1 a http://data.gdeltproject.org/gdeltv2/20261226113000.gkg.csv.zip\n"
    http = fake_http({"lastupdate.txt": listing, "gkg.csv.zip": reply})
    result = gdelt_gkg.COLLECTOR.fetch(Context(settings=Settings.from_env({}), http=http, now=NOW, store=store, backfill_days=0))
    return result, asked


def test_files_published_since_the_last_run_are_all_read(fake_http, store):
    result, asked = _gkg_run(fake_http, store)
    assert sorted(a[-14:] for a in asked) == ["20261226104500", "20261226110000", "20261226111500", "20261226113000"]
    assert len(result.mentions) == 4
    assert store.get_state("gkg_read") == "2026-12-26T11:30:00+00:00"


def test_a_file_gdelt_never_published_is_skipped(fake_http, store):
    result, asked = _gkg_run(fake_http, store, missing=("20261226110000",))
    assert len(asked) == 4 and len(result.mentions) == 3


def test_theme_codes_are_matched_by_whole_words():
    assert domain_of_theme("POLITICAL_TURMOIL") == "political"  # not energy for the "oil" in turmoil
    assert domain_of_theme("WB_470_BUSINESS_CLIMATE") == "economic"
    assert domain_of_theme("ENV_NATURALGAS") == "energy"
    assert domain_of_theme("ECON_OILPRICE") == "energy"


@pytest.mark.parametrize("code", ["TAX_FNCACT_LEADER", "TAX_MILITARY_TITLE_OFFICER", "CRISISLEX_C03_WELLBEING_HEALTH", "EPU_POLICY_GOVERNMENT", "MEDIA_MSM", "LEADER", "GENERAL_GOVERNMENT", "TAX_ETHNICITY_RUSSIAN"])
def test_tags_that_are_not_topics_are_left_out(code):
    assert domain_of_theme(code) is None


def test_theme_names_read_as_words():
    from sentinel.network import theme_name

    assert theme_name("WB_135_TRANSPORT") == "Transport"
    assert theme_name("ENV_OIL") == "Oil"
    assert theme_name("TAX_WEAPONS_ARTILLERY") == "Artillery"
    assert theme_name("MARITIME_INCIDENT_SELF_IDENTIFIED") == "Maritime incident"
    assert theme_name("MEDIA_SOCIAL") == "Social media"
    assert theme_name("ENV_CLIMATECHANGE") == "Climate change"


def test_a_country_and_the_word_for_its_people_are_one_signal(fake_http, store):
    result = fetch(fake_http, store, [row("https://a.example/1", ["MILITARY"], ["Org"], [RED_SEA_PLACE, ("Russian", 60.0, 100.0), ("Russia", 60.0, 100.0), ("American", 39.0, -98.0)])])
    places = [e["name"] for e in result.mentions[0]["entities"] if e["type"] == "place"]
    assert places.count("Russia") == 1 and "United States" in places and "Russian" not in places


def test_a_signal_takes_the_domain_it_is_unusually_linked_to():
    common = ("Election", "theme", "political")
    rare = ("Maritime incident", "theme", "maritime")
    org = ("Port Authority", "organisation", None)
    background = [article(f"https://b/{i}", common) for i in range(40)]
    together = [article(f"https://t/{i}", org, common, rare) for i in range(3)]
    elsewhere = [article(f"https://e/{i}", org, common) for i in range(2)]
    graph = build_network(background + together + elsewhere)
    domain = {n["name"]: n["domain"] for n in graph["nodes"]}
    assert domain["Port Authority"] == "maritime"  # political tags are everywhere; maritime ones are not
