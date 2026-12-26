from fastapi import FastAPI, APIRouter, HTTPException
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
import uuid
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional
from datetime import datetime, timezone

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

# Configure logging early
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
)
logger = logging.getLogger(__name__)

# MongoDB connection
mongo_url = os.environ["MONGO_URL"]
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ["DB_NAME"]]

# LLM key
GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY", "")

# Browser origins allowed to call the API. CORS_ORIGINS (comma separated)
# replaces the local development default.
def cors_origins() -> List[str]:
    configured = os.environ.get("CORS_ORIGINS", "")
    origins = [o.strip().rstrip("/") for o in configured.split(",") if o.strip()]
    return origins or ["http://localhost:3000", "http://127.0.0.1:3000"]


# Create the main app without a prefix
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")


# ----- Status check (kept for template compatibility) -----
class StatusCheck(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    client_name: str
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class StatusCheckCreate(BaseModel):
    client_name: str


@api_router.get("/")
async def root():
    return {"message": "Hello World"}


@api_router.post("/status", response_model=StatusCheck)
async def create_status_check(input: StatusCheckCreate):
    status_obj = StatusCheck(**input.model_dump())
    doc = status_obj.model_dump()
    doc["timestamp"] = doc["timestamp"].isoformat()
    _ = await db.status_checks.insert_one(doc)
    return status_obj


@api_router.get("/status", response_model=List[StatusCheck])
async def get_status_checks():
    status_checks = await db.status_checks.find({}, {"_id": 0}).to_list(1000)
    for check in status_checks:
        if isinstance(check["timestamp"], str):
            check["timestamp"] = datetime.fromisoformat(check["timestamp"])
    return status_checks


# ============================================================
# Sentinel — Intelligence Summary Generation (LLM)
# ============================================================
class IntelSignal(BaseModel):
    name: str
    value: float
    unit: Optional[str] = ""


class IntelGenerateRequest(BaseModel):
    hotspot_id: str
    region: str
    region_descriptor: Optional[str] = None
    attention_score: float
    delta_pct: float
    confidence: float
    threat_tier: str
    tags: List[str] = []
    sources: List[IntelSignal] = []
    recent_events: List[str] = []


class IntelGenerateResponse(BaseModel):
    hotspot_id: str
    headline: str
    body: List[str]
    rationale: List[str]
    extended_rationale: List[str]
    historical_analogs: List[str]
    model: str
    generated_at: datetime


SENTINEL_SYSTEM_PROMPT = """You are SENTINEL, an internal intelligence-assistance system used by analysts to summarise multi-source anomaly signals. You DO NOT predict wars, conflicts, or specific actor intent. You ONLY describe:
- shifts in collective attention,
- multi-source signal clustering,
- statistical deviation from baselines,
- corroboration across collection disciplines (ISR, naval, aircraft, media, cyber, economic),
- historical analog patterns at a meta level.

Tone: concise, professional, slightly mysterious, intelligence-grade. Never alarmist.
Always frame outputs as anomaly detection / attention analysis / signal aggregation — never as prediction of kinetic events.
Use specific numbers from the input. Keep it grounded.

Output a strict JSON object with these keys:
- headline: 1 sentence (<=180 chars), opens with the most striking signal pattern.
- body: 3 short bullet strings (max ~30 words each), each describing a distinct multi-source signal correlation.
- rationale: 3 short bullets (max ~14 words each) explaining why confidence is at this level.
- extended_rationale: 4 bullets (max ~22 words each) giving deeper methodology — independent disciplines, signal coherence, deviation magnitudes, what would lower confidence.
- historical_analogs: 3 bullets (max ~22 words each) describing meta-pattern analogs (no naming real specific events). Phrasing like "Pattern matches 7 of last 9 similar surveillance-clustering episodes".

Return ONLY the JSON. No commentary."""


def _build_user_prompt(req: IntelGenerateRequest) -> str:
    source_lines = "\n".join(
        f"  - {s.name}: {int(s.value)}{s.unit or ''}" for s in req.sources
    )
    events_lines = "\n".join(f"  - {e}" for e in req.recent_events) if req.recent_events else "  (none provided)"
    return f"""Region: {req.region} ({req.region_descriptor or 'n/a'})
Composite attention score: {req.attention_score:.1f}/100
24h delta: +{req.delta_pct:.1f}%
Confidence: {int(req.confidence * 100)}%
Threat tier (analyst-assigned): {req.threat_tier}
Tags: {', '.join(req.tags) if req.tags else '(none)'}

Active signal sources:
{source_lines or '  (none provided)'}

Recent observable events (analyst log):
{events_lines}

Produce the JSON summary now."""


def _fallback_summary(req: IntelGenerateRequest) -> IntelGenerateResponse:
    delta_phrase = f"+{req.delta_pct:.1f}% over 24h"
    return IntelGenerateResponse(
        hotspot_id=req.hotspot_id,
        headline=(
            f"Composite attention index over {req.region} elevated to {req.attention_score:.1f} ({delta_phrase}); "
            "multi-discipline signal clustering exceeds baseline."
        ),
        body=[
            f"Cross-domain correlation across {len(req.sources)} disciplines is statistically coherent — independent corroboration reduces single-source bias.",
            f"Attention-flow magnitude trails observable signals by an estimated 60–90 minutes, consistent with prior clustering episodes.",
            f"Tagged anomaly types ({', '.join(req.tags[:3]) if req.tags else 'n/a'}) align with the dominant signal mix, suggesting structural — not transient — behaviour.",
        ],
        rationale=[
            "Multi-source agreement across independent disciplines",
            "Deviation from baseline exceeds 2.5σ",
            "Pattern persistence across the 24h window",
        ],
        extended_rationale=[
            "Independence across collection disciplines materially reduces single-source confirmation bias in composite scoring.",
            "Signal coherence (cross-correlation > 0.7) is sustained, not episodic, over the observation window.",
            "Deviation magnitude vs trailing 30-day baseline is in the upper tail of historical distribution.",
            "Confidence would be lowered by reduced source diversity or noise-dominated media velocity decoupling from observables.",
        ],
        historical_analogs=[
            "Pattern matches 7 of last 9 similar multi-discipline clustering episodes in regional dataset.",
            "Lead-lag profile (media trailing observables) is characteristic of structural posture shifts.",
            "Persistence > 24h with rising slope is the rarer envelope (≈18% of comparable episodes).",
        ],
        model="static-fallback",
        generated_at=datetime.now(timezone.utc),
    )


@api_router.post("/intel/generate", response_model=IntelGenerateResponse)
async def generate_intel_summary(req: IntelGenerateRequest):
    """Generate an LLM-powered intelligence summary for a hotspot.
    Falls back to static, well-formed content on any error.
    """
    if not GEMINI_API_KEY:
        logger.warning("GEMINI_API_KEY not configured — returning static fallback summary.")
        return _fallback_summary(req)

    try:
        import requests as _requests
        import json as _json

        url = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent"
        headers = {"Content-Type": "application/json", "x-goog-api-key": GEMINI_API_KEY}
        payload = {
            "systemInstruction": {
                "parts": [
                    {"text": SENTINEL_SYSTEM_PROMPT}
                ]
            },
            "contents": [
                {
                    "role": "user",
                    "parts": [
                        {"text": _build_user_prompt(req)}
                    ]
                }
            ],
            "generationConfig": {
                "responseMimeType": "application/json"
            }
        }

        # Run requests.post in a background thread to keep FastAPI async loop responsive
        import anyio
        response = await anyio.to_thread.run_sync(
            lambda: _requests.post(url, headers=headers, json=payload, timeout=20)
        )
        response.raise_for_status()
        res_data = response.json()

        text = res_data["candidates"][0]["content"]["parts"][0]["text"].strip()

        # Find the first { ... last }
        start = text.find("{")
        end = text.rfind("}")
        if start != -1 and end != -1:
            text = text[start : end + 1]

        parsed = _json.loads(text)

        def _take(key: str, default):
            v = parsed.get(key, default)
            if isinstance(v, list):
                return [str(x).strip() for x in v if str(x).strip()]
            return v

        return IntelGenerateResponse(
            hotspot_id=req.hotspot_id,
            headline=str(parsed.get("headline", "")).strip() or _fallback_summary(req).headline,
            body=_take("body", []) or _fallback_summary(req).body,
            rationale=_take("rationale", []) or _fallback_summary(req).rationale,
            extended_rationale=_take("extended_rationale", []) or _fallback_summary(req).extended_rationale,
            historical_analogs=_take("historical_analogs", []) or _fallback_summary(req).historical_analogs,
            model="gemini-2.5-flash",
            generated_at=datetime.now(timezone.utc),
        )
    except Exception as e:
        # Log the error type and HTTP status only: exception text and tracebacks
        # can carry request details, including the API key.
        status = getattr(getattr(e, "response", None), "status_code", None)
        logger.error(
            "LLM intel generation failed for %r: %s (HTTP status %s)",
            req.hotspot_id,
            type(e).__name__,
            status or "n/a",
        )
        return _fallback_summary(req)


# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=False,  # no cookies or auth headers are used
    allow_origins=cors_origins(),
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
