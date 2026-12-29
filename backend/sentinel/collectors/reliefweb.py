"""Humanitarian reports from ReliefWeb. Needs RELIEFWEB_APPNAME, approved by ReliefWeb."""
from datetime import datetime

from ..regions import REGIONS
from .base import BadReply, Collector, Result

URL = "https://api.reliefweb.int/v2/reports"


def fetch(ctx):
    result = Result()
    for region in REGIONS:
        reply = ctx.http.get_json(URL, params={
            "appname": ctx.settings.reliefweb_appname, "filter[field]": "country.iso3",
            "filter[value][]": [iso3.lower() for _, iso3, _ in region.countries],
            "sort[]": "date.created:desc", "limit": 20, "fields[include][]": ["title", "url_alias", "url", "date.created", "source.name"],
        })
        if not isinstance(reply, dict) or "data" not in reply:
            raise BadReply("ReliefWeb reply was not in the expected form")
        for report in reply["data"]:
            fields = report.get("fields") or {}
            created = (fields.get("date") or {}).get("created")
            if not created or not fields.get("title"):
                continue
            result.items.append({"external_id": f"{region.id}:{report.get('id')}", "region": region.id, "kind": "report", "title": fields["title"],
                                 "url": fields.get("url_alias") or fields.get("url") or f"https://reliefweb.int/node/{report.get('id')}", "occurred_at": datetime.fromisoformat(created), "value": None,
                                 "meta": {"source": [s.get("name") for s in fields.get("source") or []]}})
    return result


COLLECTOR = Collector(
    name="reliefweb", label="ReliefWeb reports", family="humanitarian", requires=("reliefweb_appname",), every_minutes=180,
    credit="ReliefWeb (UN OCHA)", url="https://reliefweb.int/", licence="Personal, non-commercial use only; ask ReliefWeb before publishing", fetch=fetch,
)
