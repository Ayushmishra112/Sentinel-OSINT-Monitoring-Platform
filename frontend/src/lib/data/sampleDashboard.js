// The sample dashboard, in the same shape as GET /api/dashboard.
import { HOTSPOTS, ATTENTION_ARCS } from '../../data/hotspots';
import { INTEL_SUMMARIES, SYSTEM_ALERTS } from '../../data/intelSummaries';
import { SYSTEM_METRICS } from '../../data/systemMetrics';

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
