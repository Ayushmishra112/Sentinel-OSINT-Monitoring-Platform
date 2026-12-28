// Sentinel — Temporal analysis mock series
// Realistic-feeling synthetic anomaly traces over time.

const HOURS_24 = Array.from({ length: 24 }, (_, i) => i);
const DAYS_30 = Array.from({ length: 30 }, (_, i) => i);

const noise = (seed) => {
  // deterministic pseudo-noise so the demo is consistent
  return Math.abs(Math.sin(seed * 12.9898) * 43758.5453) % 1;
};

export const ANOMALY_24H = HOURS_24.map((h) => {
  const base = 38 + Math.sin(h / 3) * 6;
  const spike = h === 14 ? 22 : h === 19 ? 14 : h === 22 ? 28 : 0;
  const n = noise(h + 1) * 6;
  return {
    label: `${String(h).padStart(2, '0')}:00`,
    score: Math.round(base + spike + n),
    baseline: Math.round(36 + Math.sin(h / 4) * 3),
    confidence: Math.round(60 + Math.sin(h / 2) * 8 + noise(h + 7) * 6),
  };
});

export const ANOMALY_7D = Array.from({ length: 7 }, (_, i) => {
  const day = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][i];
  const base = 42 + i * 3 + (i === 4 ? 14 : 0) + (i === 6 ? 9 : 0);
  return {
    label: day,
    score: Math.round(base + noise(i + 11) * 4),
    baseline: 44 + i,
    confidence: 62 + i * 2,
  };
});

export const ANOMALY_30D = DAYS_30.map((d) => {
  const base = 40 + Math.sin(d / 4) * 8 + d * 0.4;
  const spike = d === 10 ? 18 : d === 18 ? 12 : d === 25 ? 22 : 0;
  return {
    label: `D-${30 - d}`,
    score: Math.round(base + spike + noise(d + 17) * 5),
    baseline: Math.round(40 + d * 0.3),
    confidence: Math.round(58 + Math.sin(d / 5) * 6 + d * 0.3),
  };
});

// Region attention heat (rows = regions, cols = hour slots 0..23)
export const REGION_HEATMAP = [
  {
    region: 'Taiwan Strait',
    cells: HOURS_24.map((h) => Math.round(50 + Math.sin(h / 3) * 18 + noise(h + 2) * 30)),
  },
  {
    region: 'South China Sea',
    cells: HOURS_24.map((h) => Math.round(40 + Math.sin(h / 4) * 14 + noise(h + 3) * 28)),
  },
  {
    region: 'Ukraine Corridor',
    cells: HOURS_24.map((h) => Math.round(60 + Math.sin(h / 2) * 20 + noise(h + 4) * 28)),
  },
  {
    region: 'Red Sea',
    cells: HOURS_24.map((h) => Math.round(45 + Math.sin(h / 5) * 16 + noise(h + 5) * 30)),
  },
  {
    region: 'Arctic Zone',
    cells: HOURS_24.map((h) => Math.round(32 + Math.sin(h / 6) * 12 + noise(h + 6) * 26)),
  },
];

// Source mix over 24h
export const SOURCE_MIX = HOURS_24.map((h) => ({
  label: `${String(h).padStart(2, '0')}:00`,
  satellite: Math.round(20 + Math.sin(h / 3) * 6 + noise(h + 9) * 8),
  naval: Math.round(18 + Math.sin(h / 4) * 5 + noise(h + 10) * 7),
  aircraft: Math.round(15 + Math.sin(h / 5) * 4 + noise(h + 11) * 6),
  media: Math.round(22 + Math.sin(h / 2) * 8 + noise(h + 12) * 6),
  cyber: Math.round(12 + Math.sin(h / 6) * 4 + noise(h + 13) * 5),
}));

// Everything the Temporal Analysis view shows, for each time range. The 7 and 30
// day region and source series are made up in the same way as the 24 hour ones.
const capped = (v) => Math.max(0, Math.min(100, Math.round(v)));

const regionsFor = (series, seed) => REGION_HEATMAP.map((row, r) => ({
  name: row.region,
  values: series.map((_, i) => capped([64, 52, 70, 60, 46][r] + Math.sin(i / 2.4 + r * 1.7) * 13 + noise(i * 7 + r + seed) * 18 - 9)),
}));

const sourcesFor = (series, seed) => series.map((point, i) => ({
  label: point.label,
  satellite: Math.round(20 + Math.sin(i / 3 + seed) * 6 + noise(i + seed + 1) * 8),
  naval: Math.round(18 + Math.sin(i / 4 + seed) * 5 + noise(i + seed + 2) * 7),
  aircraft: Math.round(15 + Math.sin(i / 5 + seed) * 4 + noise(i + seed + 3) * 6),
  media: Math.round(22 + Math.sin(i / 2 + seed) * 8 + noise(i + seed + 4) * 6),
  cyber: Math.round(12 + Math.sin(i / 6 + seed) * 4 + noise(i + seed + 5) * 5),
}));

export const RANGES = {
  '24h': {
    label: '24 hours',
    series: ANOMALY_24H,
    regions: REGION_HEATMAP.map((row) => ({ name: row.region, values: row.cells.map(capped) })),
    sources: SOURCE_MIX,
  },
  '7d': { label: '7 days', series: ANOMALY_7D, regions: regionsFor(ANOMALY_7D, 31), sources: sourcesFor(ANOMALY_7D, 41) },
  '30d': { label: '30 days', series: ANOMALY_30D, regions: regionsFor(ANOMALY_30D, 53), sources: sourcesFor(ANOMALY_30D, 67) },
};
