import axios from 'axios';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL || (process.env.NODE_ENV === 'development' ? 'http://localhost:8000' : window.location.origin);
const API = `${BACKEND_URL}/api`;

// Model output is kept per hotspot until the page is reloaded. Failures are not.
const results = new Map(); // hotspot id -> summary
const pending = new Map(); // hotspot id -> promise

export const cachedIntel = (hotspotId) => results.get(hotspotId);

// Generate an LLM-powered intelligence summary for a hotspot.
// Returns server response shape: { headline, body[], rationale[], extended_rationale[], historical_analogs[], model, generated_at }
// Returns null when the server had no model output (no API key, or the model call failed):
// its generic fallback text is not live, and the local summaries are better.
export function generateIntelSummary(hotspot, recentEvents = []) {
  const { id } = hotspot;
  if (results.has(id)) return Promise.resolve(results.get(id));
  if (!pending.has(id)) {
    const request = requestSummary(hotspot, recentEvents)
      .then((data) => {
        if (data) results.set(id, data);
        return data;
      })
      .finally(() => pending.delete(id));
    pending.set(id, request);
  }
  return pending.get(id);
}

async function requestSummary(hotspot, recentEvents) {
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
  // Anything without a headline and a model name (say, an HTML page from a static
  // host with no backend) is not a summary either.
  const isSummary = Boolean(data?.headline && data?.model) && data.model !== 'static-fallback';
  return isSummary ? data : null;
}
