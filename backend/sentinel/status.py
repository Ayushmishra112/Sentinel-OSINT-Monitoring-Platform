"""The state of each source, for the status endpoint and the "Sources and method" page."""
from .alerts import source_state
from .collect import missing
from .collectors import ALL


def sources(store, settings, now):
    listed = []
    for c in ALL:
        needs = [name.upper() for name in missing(c, settings)]
        last = store.last_run(c.name, status="ok")
        listed.append({
            "id": c.name, "label": c.label, "credit": c.credit, "url": c.url, "licence": c.licence, "everyMinutes": c.every_minutes,
            "needs": needs, "state": "not_configured" if needs else source_state(store, c.name, c.every_minutes, now),
            "lastSuccess": last["at"].isoformat() if last else None,
        })
    return listed
