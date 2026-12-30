"""Runs the collectors that are due. Safe to run as often as you like.

    python -m sentinel.collect                 one pass
    python -m sentinel.collect --every 300     keep running, checking every 5 minutes
    python -m sentinel.collect --backfill 90   fetch 90 days of news history
"""
import argparse
import logging
import os
import time
from datetime import datetime, timedelta, timezone

from .collectors.base import BadReply, Context

logger = logging.getLogger("sentinel.collect")


def missing(collector, settings):
    return [name for name in collector.requires if not getattr(settings, name, "")]


def run_due(store, settings, http, collectors, now=None, force=False, backfill_days=None):
    now = now or datetime.now(timezone.utc)
    for collector in collectors:
        last = store.last_run(collector.name)
        if missing(collector, settings):
            if not last or last["status"] != "not_configured":
                store.record_run(collector.name, now, "not_configured", "", 0)
            continue
        due = not last or last["status"] == "not_configured" or now - last["at"] >= timedelta(minutes=collector.every_minutes)
        if not (due or force):
            continue
        try:
            result = collector.fetch(Context(settings=settings, http=http, now=now, store=store, backfill_days=backfill_days))
            store.save_items(collector.name, result.items)
            store.save_counts(collector.name, result.counts)
            store.save_mentions(result.mentions)
            store.record_run(collector.name, now, "ok", "", result.saved + len(result.items) + len(result.counts) + len(result.mentions))
        except Exception as error:  # one source failing must not stop the others
            # Never store the exception text: it can contain keys that were in the address.
            status = getattr(getattr(error, "response", None), "status_code", None)
            message = str(error) if isinstance(error, BadReply) else type(error).__name__ + (f" (HTTP {status})" if status else "")
            logger.error("%s failed: %s", collector.name, message)
            store.record_run(collector.name, now, "failed", message, 0)


def main(argv=None):
    from dotenv import load_dotenv
    from pathlib import Path

    from .alerts import check_sources
    from .collectors import ALL
    from .collectors.base import Http
    from .history import record_scores
    from .settings import Settings
    from .store import Store

    parser = argparse.ArgumentParser(description="Collect data for Sentinel")
    parser.add_argument("--every", type=int, help="keep running, checking every N seconds")
    parser.add_argument("--only", help="only these collectors (names separated by commas)")
    parser.add_argument("--backfill", type=int, help="days of news history to fetch")
    args = parser.parse_args(argv)

    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(name)s %(levelname)s %(message)s")
    load_dotenv(Path(__file__).resolve().parents[1] / ".env")
    settings = Settings.from_env(os.environ)
    store, http = Store(settings.database_url), Http()
    names = args.only.split(",") if args.only else [c.name for c in ALL]
    unknown = sorted(set(names) - {c.name for c in ALL})
    if unknown:
        parser.error(f"no collector called {', '.join(unknown)}")
    chosen = [c for c in ALL if c.name in names]
    while True:
        now = datetime.now(timezone.utc)
        # asking for one run of named collectors forces it; a repeating run keeps to each one's interval
        force = bool((args.only and not args.every) or args.backfill)
        run_due(store, settings, http, chosen, now=now, force=force, backfill_days=args.backfill)
        record_scores(store, datetime.now(timezone.utc))
        check_sources(store, settings, datetime.now(timezone.utc))
        store.prune(datetime.now(timezone.utc))
        for c in chosen:
            last = store.last_run(c.name)
            logger.info("%-12s %s %s", c.name, last["status"] if last else "-", (last or {}).get("message") or "")
        if not args.every:
            return
        args.backfill = None
        time.sleep(args.every)


if __name__ == "__main__":
    main()
