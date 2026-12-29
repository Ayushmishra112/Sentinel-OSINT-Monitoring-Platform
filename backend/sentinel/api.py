"""The HTTP API. Nothing here accepts figures from the browser."""
import threading
import time
from collections import defaultdict, deque
from datetime import datetime, timedelta, timezone
from typing import Literal, Optional

from fastapi import APIRouter, FastAPI, HTTPException, Query, Request
from fastapi.responses import JSONResponse
from starlette.middleware.cors import CORSMiddleware

from . import dataset, summaries
from .regions import REGIONS, region_by_id
from .status import sources

NETWORK_CACHE_SECONDS = 300


def create_app(settings, store, llm=None) -> FastAPI:
    app = FastAPI(title="Sentinel")
    api = APIRouter(prefix="/api")
    call = llm or (lambda prompt: summaries.call_gemini(settings, prompt))
    recent = defaultdict(deque)  # caller -> times of their requests in the last minute
    built = {"at": 0.0, "graph": None}
    building = threading.Lock()  # a build is heavy: one at a time, and the rest use its result

    def now():
        return datetime.now(timezone.utc)

    def graph():
        with building:
            if built["graph"] is None or time.monotonic() - built["at"] > NETWORK_CACHE_SECONDS:
                built.update(at=time.monotonic(), graph=dataset.graph(store, settings, now()))
            return built["graph"]

    @app.middleware("http")
    async def rate_limit(request: Request, next_step):
        if request.method != "OPTIONS" and request.url.path.startswith("/api"):
            seen = recent[request.client.host if request.client else "?"]
            moment = time.monotonic()
            while seen and moment - seen[0] > 60:
                seen.popleft()
            if len(seen) >= settings.rate_limit_per_minute:
                return JSONResponse({"detail": "Too many requests. Try again in a minute."}, status_code=429)
            seen.append(moment)
            if len(recent) > 10000:  # forget idle callers
                for caller in [c for c, times in recent.items() if not times or moment - times[-1] > 60]:
                    del recent[caller]
        return await next_step(request)

    @api.get("/")
    def root():
        return {"message": "Sentinel API", "mode": "live" if settings.live else "sample"}

    @api.get("/dashboard")
    def dashboard():
        return dataset.dashboard(store, settings, now())

    def find_region(name):
        found = next((r for r in REGIONS if name in (r.id, r.name)), None)
        if not found:
            raise HTTPException(404, "unknown region")
        return found

    @api.get("/hotspots")
    def hotspots():
        found = dataset.dashboard(store, settings, now())
        return {"mode": found["mode"], "hotspots": found["hotspots"]}

    @api.get("/alerts")
    def alerts():
        found = dataset.dashboard(store, settings, now())
        return {"mode": found["mode"], "alerts": found["alerts"]}

    @api.get("/temporal")
    def temporal(span: Optional[Literal["24h", "7d", "30d"]] = Query(None, alias="range"), region: Optional[str] = None):
        found = find_region(region) if region else None
        if found and not settings.live:
            raise HTTPException(422, "sample data has no figures for one region")
        return dataset.temporal(store, settings, now(), span, found)

    @api.get("/network")
    def network():
        g = graph()
        return {"domains": g.get("domains") or dataset.domains(), "nodes": g["nodes"], "links": g["links"]}

    @api.get("/network/link")
    def link(a: str, b: str):
        source, target = sorted((a, b))
        return {"articles": graph().get("evidence", {}).get(f"{source}|{target}", [])}

    @api.get("/articles")
    def articles(region: str, start: datetime, hours: int = Query(1, ge=1, le=24)):
        found = find_region(region)
        if not 2000 <= start.year <= 2100:
            raise HTTPException(422, "start is out of range")
        if start.tzinfo is None:
            start = start.replace(tzinfo=timezone.utc)
        return {"articles": dataset.articles(store, found, start, hours), "outlets": store.outlet_count(found.id, start, start + timedelta(hours=hours))}

    @api.get("/status")
    def status():
        return {"mode": "live" if settings.live else "sample", "sources": sources(store, settings, now())}

    @api.post("/regions/{region_id}/summary")
    def summary(region_id: str):
        region = region_by_id(region_id)
        if not region:
            raise HTTPException(404, "unknown region")
        items = dataset.evidence(store, settings, region, now())
        written, reason = summaries.summarise(store, settings, region, items, call, now())
        return {"summary": written, "reason": reason, "evidence": written["items"] if written else items}

    app.include_router(api)
    app.add_middleware(
        CORSMiddleware,
        allow_credentials=False,  # no cookies or auth headers are used
        allow_origins=settings.allowed_origins(),
        allow_methods=["*"],
        allow_headers=["*"],
    )
    return app
