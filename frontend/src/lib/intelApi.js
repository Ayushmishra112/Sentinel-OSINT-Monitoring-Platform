import axios from 'axios';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL || (process.env.NODE_ENV === 'development' ? 'http://localhost:8000' : window.location.origin);
const API = `${BACKEND_URL}/api`;

// Generate an LLM-powered intelligence summary for a hotspot.
// Returns server response shape: { headline, body[], rationale[], extended_rationale[], historical_analogs[], model, generated_at }
// Returns null when the server had no model output (no API key, or the model call failed):
// its generic fallback text is not live, and the local summaries are better.
export async function generateIntelSummary(hotspot, recentEvents = []) {
  const payload = {
    hotspot_id: hotspot.id,
    region: hotspot.name,
    region_descriptor: hotspot.region,
    attention_score: hotspot.attentionScore,
    delta_pct: hotspot.delta,
    confidence: hotspot.confidence,
    threat_tier: hotspot.threatTier,
    tags: hotspot.tags || [],
    sources: (hotspot.sources || []).map((s) => ({ name: s.name, value: s.value, unit: s.unit || '' })),
    recent_events: recentEvents,
  };
  const { data } = await axios.post(`${API}/intel/generate`, payload, { timeout: 25000 });
  return data.model === 'static-fallback' ? null : data;
}
