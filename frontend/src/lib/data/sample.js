// The sample dataset, in the same shape the backend's API returns. This is also
// the source of backend/sentinel/sample/*.json (see sample.test.js).
import { HOTSPOTS, ATTENTION_ARCS } from '../../data/hotspots';
import { INTEL_SUMMARIES, SYSTEM_ALERTS } from '../../data/intelSummaries';
import { SYSTEM_METRICS } from '../../data/systemMetrics';
import { RANGES } from '../../data/temporalData';
import { DOMAINS, GRAPH_NODES_DENSE, GRAPH_LINKS_DENSE } from '../../data/networkGraphDense';

export const SOURCE_NAMES = { satellite: 'Satellite', naval: 'Naval', aircraft: 'Aircraft', media: 'Media', cyber: 'Cyber' };

export const sampleDashboard = {
  mode: 'sample',
  updatedAt: null,
  stale: false,
  overview: { index: SYSTEM_METRICS.attentionIndex, level: 'ELEVATED' },
  hotspots: HOTSPOTS.map((h) => ({ ...h, summary: INTEL_SUMMARIES[h.id] })),
  arcs: ATTENTION_ARCS,
  alerts: SYSTEM_ALERTS,
  sources: [],
};

export const sampleTemporal = {
  ranges: Object.fromEntries(Object.entries(RANGES).map(([id, range]) => [id, { ...range, sourceNames: SOURCE_NAMES }])),
};

export const sampleNetwork = {
  domains: DOMAINS,
  nodes: GRAPH_NODES_DENSE,
  links: GRAPH_LINKS_DENSE,
};
