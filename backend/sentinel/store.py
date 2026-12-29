"""Storage. SQLite by default; set DATABASE_URL to a postgresql+psycopg:// address for Postgres.
Every write is an upsert, so running a collector twice changes nothing."""
from datetime import datetime, timedelta, timezone
from pathlib import Path

from sqlalchemy import JSON, Column, DateTime, Float, Integer, MetaData, String, Table, Text, create_engine, func, select
from sqlalchemy.pool import StaticPool

metadata = MetaData()

items_table = Table(
    "items", metadata,
    Column("source", String(40), primary_key=True), Column("external_id", String(200), primary_key=True),
    Column("region", String(40), index=True), Column("kind", String(20)), Column("title", Text), Column("url", Text),
    Column("occurred_at", DateTime, index=True), Column("value", Float), Column("meta", JSON),
)
counts_table = Table(
    "counts", metadata,
    Column("source", String(40), primary_key=True), Column("region", String(40), primary_key=True),
    Column("hour", DateTime, primary_key=True), Column("value", Float, nullable=False),
)
outlets_table = Table(  # who reported: the distinct outlets in each region's hour of news
    "outlets", metadata,
    Column("region", String(40), primary_key=True), Column("hour", DateTime, primary_key=True), Column("names", JSON),
)
scores_table = Table(  # what the screens showed for each region, hour by hour
    "scores", metadata,
    Column("region", String(40), primary_key=True), Column("hour", DateTime, primary_key=True),
    Column("attention", Float), Column("change", Float), Column("corroboration", Float), Column("level", String(12)),
)
runs_table = Table(
    "runs", metadata,
    Column("id", Integer, primary_key=True, autoincrement=True), Column("source", String(40), index=True),
    Column("at", DateTime), Column("status", String(20)), Column("message", Text), Column("items", Integer),
)
mentions_table = Table("mentions", metadata, Column("url", Text, primary_key=True), Column("at", DateTime, index=True), Column("entities", JSON))
state_table = Table("state", metadata, Column("key", String(200), primary_key=True), Column("value", JSON))


# how long rows are kept: a little more than anything on screen looks back
KEEP_DAYS = {"items": 120, "counts": 130, "outlets": 130, "mentions": 14, "runs": 30, "scores": 400}


def _web_address(url):
    """Feeds are outside input: only http(s) addresses are ever stored or shown."""
    return url if isinstance(url, str) and url.lower().startswith(("http://", "https://")) else None


def _naive(moment):
    return moment.astimezone(timezone.utc).replace(tzinfo=None) if moment and moment.tzinfo else moment


def _aware(moment):
    return moment.replace(tzinfo=timezone.utc) if moment else moment


class Store:
    def __init__(self, url: str):
        options = {}
        if url.startswith("sqlite"):
            options["connect_args"] = {"check_same_thread": False, "timeout": 30}
            if url in ("sqlite://", "sqlite:///:memory:"):
                options["poolclass"] = StaticPool
            else:
                Path(url.split("sqlite:///", 1)[1]).parent.mkdir(parents=True, exist_ok=True)
        self.engine = create_engine(url, **options)
        metadata.create_all(self.engine)

    def _upsert(self, table, rows):
        keys = [c.name for c in table.primary_key.columns]
        unique = list({tuple(r[k] for k in keys): r for r in rows}.values())
        if not unique:
            return
        if self.engine.dialect.name == "postgresql":
            from sqlalchemy.dialects.postgresql import insert
        else:
            from sqlalchemy.dialects.sqlite import insert
        statement = insert(table)
        changes = {c.name: statement.excluded[c.name] for c in table.columns if c.name not in keys}
        statement = statement.on_conflict_do_update(index_elements=keys, set_=changes)
        with self.engine.begin() as connection:
            connection.execute(statement, unique)

    def _rows(self, statement):
        with self.engine.connect() as connection:
            return [dict(r._mapping) for r in connection.execute(statement)]

    # collected items (events, reports, articles)
    def save_items(self, source, items):
        self._upsert(items_table, [dict(i, source=source, url=_web_address(i.get("url")), occurred_at=_naive(i["occurred_at"])) for i in items])

    def items(self, region=None, source=None, since=None, limit=None, without_kind=None, before=None):
        t = items_table
        query = select(t).order_by(t.c.occurred_at.desc(), t.c.external_id)
        if region:
            query = query.where(t.c.region == region)
        if source:
            query = query.where(t.c.source == source)
        if without_kind:
            query = query.where(t.c.kind != without_kind)
        if since:
            query = query.where(t.c.occurred_at >= _naive(since))
        if before:
            query = query.where(t.c.occurred_at < _naive(before))
        if limit:
            query = query.limit(limit)
        return [dict(r, occurred_at=_aware(r["occurred_at"])) for r in self._rows(query)]

    # hourly totals per source and region
    def save_counts(self, source, counts):
        self._upsert(counts_table, [
            {"source": source, "region": region, "hour": _naive(when).replace(minute=0, second=0, microsecond=0), "value": float(value)}
            for region, when, value in counts
        ])

    def counts(self, source, region, since):
        t = counts_table
        query = select(t.c.hour, t.c.value).where(t.c.source == source, t.c.region == region, t.c.hour >= _naive(since)).order_by(t.c.hour)
        return [(_aware(r["hour"]), r["value"]) for r in self._rows(query)]

    def save_outlets(self, rows):
        self._upsert(outlets_table, [
            {"region": region, "hour": _naive(when).replace(minute=0, second=0, microsecond=0), "names": sorted(names)}
            for region, when, names in rows
        ])

    def outlet_count(self, region, start, before):
        """Distinct outlets in a stretch of news hours. None unless it is known for every counted hour."""
        kept, counted = outlets_table, counts_table
        rows = self._rows(select(kept.c.hour, kept.c.names).where(kept.c.region == region, kept.c.hour >= _naive(start), kept.c.hour < _naive(before)))
        hours = self._rows(select(counted.c.hour).where(
            counted.c.source == "gdelt_news", counted.c.region == region, counted.c.hour >= _naive(start), counted.c.hour < _naive(before)))
        if not rows or {h["hour"] for h in hours} - {r["hour"] for r in rows}:
            return None
        return len({name for r in rows for name in r["names"]})

    def save_scores(self, rows):
        self._upsert(scores_table, [dict(r, hour=_naive(r["hour"])) for r in rows])

    def scores(self, region, since):
        t = scores_table
        query = select(t).where(t.c.region == region, t.c.hour >= _naive(since)).order_by(t.c.hour)
        return [dict(r, hour=_aware(r["hour"])) for r in self._rows(query)]

    # collector runs
    def record_run(self, source, at, status, message, count):
        with self.engine.begin() as connection:
            connection.execute(runs_table.insert().values(source=source, at=_naive(at), status=status, message=message, items=count))

    def last_run(self, source, status=None):
        t = runs_table
        query = select(t).where(t.c.source == source)
        if status:
            query = query.where(t.c.status == status)
        rows = self._rows(query.order_by(t.c.at.desc(), t.c.id.desc()).limit(1))
        return dict(rows[0], at=_aware(rows[0]["at"])) if rows else None

    def run_count(self, source):
        return self._rows(select(func.count().label("n")).where(runs_table.c.source == source))[0]["n"]

    def prune(self, now):
        columns = {"items": items_table.c.occurred_at, "counts": counts_table.c.hour, "outlets": outlets_table.c.hour, "mentions": mentions_table.c.at, "runs": runs_table.c.at, "scores": scores_table.c.hour}
        with self.engine.begin() as connection:
            for name, column in columns.items():
                connection.execute(column.table.delete().where(column < _naive(now - timedelta(days=KEEP_DAYS[name]))))

    # articles and what each one mentions, for the signal network
    def save_mentions(self, mentions):
        self._upsert(mentions_table, [dict(m, at=_naive(m["at"])) for m in mentions])

    def mentions(self, since, limit=None):
        t = mentions_table
        query = select(t).where(t.c.at >= _naive(since)).order_by(t.c.at.desc(), t.c.url)
        return self._rows(query.limit(limit) if limit else query)

    # small values: cursors, alert states, daily counters, cached summaries
    def get_state(self, key, default=None):
        rows = self._rows(select(state_table).where(state_table.c.key == key))
        return rows[0]["value"] if rows else default

    def set_state(self, key, value):
        self._upsert(state_table, [{"key": key, "value": value}])
