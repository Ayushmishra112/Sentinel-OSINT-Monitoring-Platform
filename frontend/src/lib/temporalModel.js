// The figures behind the Temporal Analysis view.

// A point is a spike when it is this many times the usual swing above its baseline.
export const SPIKE_AT = 1.4;

const SOURCES = { satellite: 'Satellite', naval: 'Naval', aircraft: 'Aircraft', media: 'Media', cyber: 'Cyber' };

const mean = (values) => values.reduce((a, b) => a + b, 0) / values.length;
const oneDecimal = (v) => Math.round(v * 10) / 10 + 0; // + 0 turns -0 into 0
const percent = (now, before) => Math.round((now / before - 1) * 100) + 0;
// the second half of the period compared with the first
const change = (values) => percent(mean(values.slice(Math.ceil(values.length / 2))), mean(values.slice(0, Math.floor(values.length / 2))));
const highest = (items, by) => items.reduce((best, item) => (by(item) > by(best) ? item : best));

// With a region name, the score is that region's attention and the baseline its own average.
export function analyse(range, regionName) {
  const region = range.regions.find((r) => r.name === regionName);
  const usual = region && mean(region.values);
  const points = range.series.map((p, i) => ({
    label: p.label,
    score: region ? region.values[i] : p.score,
    baseline: region ? usual : p.baseline,
    confidence: p.confidence,
  }));

  const gaps = points.map((p) => p.score - p.baseline);
  const swing = Math.sqrt(mean(gaps.map((g) => (g - mean(gaps)) ** 2))) || 1;
  const series = points.map((p) => ({
    ...p,
    range: [oneDecimal(Math.max(0, p.baseline - SPIKE_AT * swing)), oneDecimal(p.baseline + SPIKE_AT * swing)],
  }));

  const sourceKeys = Object.keys(SOURCES);
  const sourceValues = Object.fromEntries(sourceKeys.map((k) => [k, range.sources.map((row) => row[k])]));
  const above = (i) => (series[i].score - series[i].baseline) / swing;
  const spikes = series
    .map((p, i) => i)
    .filter((i) => above(i) > SPIKE_AT)
    // of two neighbouring high points, only the higher one is the spike
    .filter((i) => [i - 1, i + 1].every((j) => !series[j] || above(j) <= SPIKE_AT || series[j].score <= series[i].score))
    .map((i) => {
      const raised = region || highest(range.regions, (r) => r.values[i] - mean(r.values));
      const source = highest(sourceKeys, (k) => sourceValues[k][i] / mean(sourceValues[k]));
      return {
        index: i,
        at: series[i].label,
        score: series[i].score,
        swing: oneDecimal(above(i)),
        confidence: series[i].confidence,
        region: raised.name,
        source: SOURCES[source],
        sourceRise: percent(sourceValues[source][i], mean(sourceValues[source])),
      };
    });

  const top = highest(series, (p) => p.score);
  const total = sourceKeys.reduce((t, k) => t + sourceValues[k].reduce((a, b) => a + b, 0), 0);
  return {
    series,
    spikes,
    summary: {
      peak: top.score,
      peakAt: top.label,
      average: oneDecimal(mean(series.map((p) => p.score))),
      overBaseline: oneDecimal((mean(series.map((p) => p.score)) / mean(series.map((p) => p.baseline)) - 1) * 100),
      confidence: Math.round(mean(series.map((p) => p.confidence))),
    },
    regions: range.regions.map((r) => {
      const peak = Math.max(...r.values);
      return {
        name: r.name,
        values: r.values,
        average: Math.round(mean(r.values)),
        peak,
        peakAt: series[r.values.indexOf(peak)].label,
        change: change(r.values),
      };
    }),
    sources: sourceKeys.map((k) => ({
      name: SOURCES[k],
      values: sourceValues[k],
      share: Math.round((sourceValues[k].reduce((a, b) => a + b, 0) / total) * 100),
      change: change(sourceValues[k]),
    })),
  };
}
