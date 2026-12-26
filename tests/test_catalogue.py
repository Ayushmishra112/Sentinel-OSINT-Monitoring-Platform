"""The app shows the list of sources even without a backend; it must match the collectors."""
import json
from pathlib import Path

from sentinel.collectors import ALL

CATALOGUE = Path(__file__).resolve().parents[1] / "frontend" / "src" / "data" / "sourceCatalogue.json"


def test_the_apps_list_of_sources_matches_the_collectors():
    listed = json.loads(CATALOGUE.read_text())
    expected = [{"id": c.name, "label": c.label, "credit": c.credit, "url": c.url, "licence": c.licence, "needs": [n.upper() for n in c.requires]} for c in ALL]
    assert listed == expected
