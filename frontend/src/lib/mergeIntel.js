// What the detail panel shows: model output if there is any, else the prewritten text.
export function mergeIntel(staticIntel, llmIntel) {
  if (!llmIntel) {
    return {
      headline: staticIntel?.headline || '',
      body: staticIntel?.body || [],
      rationale: staticIntel?.rationale || [],
      extended_rationale: [],
      model: 'static',
      source: 'static',
    };
  }
  // Nothing is borrowed from the prewritten text: it would appear under the model's name.
  return {
    headline: llmIntel.headline,
    body: llmIntel.body || [],
    rationale: llmIntel.rationale || [],
    extended_rationale: llmIntel.extended_rationale || [],
    model: llmIntel.model,
    source: 'llm',
  };
}
