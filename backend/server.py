from fastapi import FastAPI, APIRouter, HTTPException
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
import os
import logging
from pathlib import Path
from pydantic import BaseModel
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

# LLM key
GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY", "")


# Google retires model names, so this one can be changed without editing code.
def gemini_model() -> str:
    return os.environ.get("GEMINI_MODEL", "").strip() or "gemini-3.5-flash-lite"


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


@api_router.get("/")
async def root():
    return {"message": "Hello World"}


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
    model: str
    generated_at: datetime


SENTINEL_SYSTEM_PROMPT = """You are SENTINEL, a tool that summarises attention signals for analysts. You DO NOT predict wars, conflicts, or specific actor intent. You only describe what the given signals show.

The input is sample data made up for a prototype. State only what the input says. Do not invent statistics, past events, comparisons, time windows or sources that are not in the input. If the input does not support a statement, leave it out.

Tone: concise and plain. Never alarmist.

Output a strict JSON object with these keys:
- headline: 1 sentence (<=180 chars), opens with the strongest signal in the input.
- body: 3 short strings (max ~30 words each), each about one signal or a combination of them.
- rationale: 3 short strings (max ~14 words each) on what in the input supports the confidence figure.
- extended_rationale: up to 4 strings (max ~22 words each) on which inputs agree, which disagree and what is missing.

Return ONLY the JSON. No commentary."""


def _build_user_prompt(req: IntelGenerateRequest) -> str:
    source_lines = "\n".join(
        f"  - {s.name}: {int(s.value)}{s.unit or ''}" for s in req.sources
    )
    events_lines = "\n".join(f"  - {e}" for e in req.recent_events) if req.recent_events else "  (none provided)"
    return f"""Region: {req.region} ({req.region_descriptor or 'n/a'})
Composite attention score: {req.attention_score:.1f}/100
24h delta: {req.delta_pct:+.1f}%
Confidence: {int(req.confidence * 100)}%
Threat tier (analyst-assigned): {req.threat_tier}
Tags: {', '.join(req.tags) if req.tags else '(none)'}

Active signal sources:
{source_lines or '  (none provided)'}

Recent observable events (analyst log):
{events_lines}

Produce the JSON summary now."""


def _fallback_summary(req: IntelGenerateRequest) -> IntelGenerateResponse:
    """Fixed text for when no model is available. It repeats the input and claims nothing else."""
    strongest = max(req.sources, key=lambda s: s.value, default=None)
    return IntelGenerateResponse(
        hotspot_id=req.hotspot_id,
        headline=(
            f"Attention score for {req.region} is {req.attention_score:.1f} "
            f"({req.delta_pct:+.1f}% over 24h), from sample data."
        ),
        body=[
            f"Signal sources listed for this region: {len(req.sources)}.",
            f"Highest reading: {strongest.name} at {int(strongest.value)}{strongest.unit or ''}."
            if strongest
            else "No source readings were given.",
            f"Tags: {', '.join(req.tags)}." if req.tags else "No tags were given.",
        ],
        rationale=[
            f"Confidence is {int(req.confidence * 100)}%, as supplied with the sample data",
            "Written from a fixed template, not by a model",
            "Not checked against any live source",
        ],
        extended_rationale=[
            "This text is a fixed template filled in with the sample figures.",
            "No past record is available, so no comparison is made.",
            "Treat it as a layout example, not as an assessment.",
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

        model = gemini_model()
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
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

        def _lines(key: str) -> List[str]:
            value = parsed.get(key)
            return [str(x).strip() for x in value if str(x).strip()] if isinstance(value, list) else []

        headline = str(parsed.get("headline", "")).strip()
        if not headline:
            raise ValueError("model reply had no headline")

        # Parts the model left out stay empty: template text must not appear as model output.
        return IntelGenerateResponse(
            hotspot_id=req.hotspot_id,
            headline=headline,
            body=_lines("body"),
            rationale=_lines("rationale"),
            extended_rationale=_lines("extended_rationale"),
            model=model,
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
