// What the detail panel shows: the model's summary if there is one, else the
// prewritten sample text. Each statement is { text, cites }.
const plain = (text) => ({ text, cites: [] });

export function mergeIntel(prewritten, summary) {
  if (summary) {
    // Nothing is borrowed from the prewritten text: it would appear under the model's name.
    return { source: 'llm', model: summary.model, headline: summary.headline, body: summary.body || [], rationale: summary.rationale || [] };
  }
  if (!prewritten) return { source: 'none', model: null, headline: null, body: [], rationale: [] };
  return {
    source: 'static',
    model: 'static',
    headline: prewritten.headline ? plain(prewritten.headline) : null,
    body: (prewritten.body || []).map(plain),
    rationale: (prewritten.rationale || []).map(plain),
  };
}
