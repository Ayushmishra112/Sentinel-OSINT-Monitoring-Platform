// The figures behind the Temporal Analysis view.

// A point is a spike when it is this many times the usual swing above its baseline,
// unless the data brings its own threshold.
export const SPIKE_AT = 1.4;

const SOURCES = { satellite: 'Satellite', naval: 'Naval', aircraft: 'Aircraft', media: 'Media', cyber: 'Cyber' };

const mean = (values) => values.reduce((a, b) => a + b, 0) / values.length;
const oneDecimal = (v) => Math.round(v * 10) / 10 + 0; // + 0 turns -0 into 0
const percent = (now, before) => (before ? Math.round((now / before - 1) * 100) + 0 : 0);
// the second half of the period compared with the first
const change = (values) => (values.length < 2 ? 0 : percent(mean(values.slice(Math.ceil(values.length / 2))), mean(values.slice(0, Math.floor(values.length / 2)))));
const highest = (items, by) => items.reduce((best, item) => (by(item) > by(best) ? item : best));

const known = (v) => v !== null && v !== undefined;
const total = (values) => values.reduce((a, b) => a + b, 0);

// With a region name, the score is that region's attention and the baseline its own average.
// Returns null for a period with nothing in it. Live data may lack a baseline, a
// confidence figure or sources for some or all points.
export function analyse(range, regionName) {
  if (!range.series.length) return null;
  const spikeAt = range.spikeAt ?? SPIKE_AT;
  const region = range.regions.find((r) => r.name === regionName);
  const usual = region && mean(region.values);
  const points = range.series.map((p, i) => ({
    label: p.label,
    score: region ? region.values[i] : p.score,
    baseline: region ? usual : p.baseline,
    spread: region ? null : p.spread,
    raised: p.region,
    start: p.at,
    confidence: p.confidence,
  }));

  const gaps = points.filter((p) => known(p.baseline)).map((p) => p.score - p.baseline);
  const swing = (gaps.length && Math.sqrt(mean(gaps.map((g) => (g - mean(gaps)) ** 2)))) || 1;
  const spreadOf = (p) => p.spread || swing;
  const series = points.map((p) => ({
    ...p,
    range: known(p.baseline)
      ? [oneDecimal(Math.max(0, p.baseline - spikeAt * spreadOf(p))), oneDecimal(p.baseline + spikeAt * spreadOf(p))]
      : null,
  }));

  const names = range.sourceNames || SOURCES;
  const sourceKeys = Object.keys(names);
  const sourceValues = Object.fromEntries(sourceKeys.map((k) => [k, range.sources.map((row) => row[k] || 0)]));
  const above = (i) => (known(series[i].baseline) ? (series[i].score - series[i].baseline) / spreadOf(series[i]) : 0);
  const spikes = series
    .map((p, i) => i)
    .filter((i) => above(i) > spikeAt)
    // of two neighbouring high points, only the higher one is the spike
    .filter((i) => [i - 1, i + 1].every((j) => !series[j] || above(j) <= spikeAt || series[j].score <= series[i].score))
    .map((i) => {
      // live data says which region rose; the sample works it out from its own figures
      const named = series[i].raised !== undefined ? series[i].raised && { name: series[i].raised } : null;
      const derived = series[i].raised === undefined && range.regions.length ? highest(range.regions, (r) => r.values[i] - mean(r.values)) : null;
      const raised = region || named || derived;
      const source = sourceKeys.length ? highest(sourceKeys, (k) => sourceValues[k][i] / (mean(sourceValues[k]) || 1)) : null;
      return {
        index: i,
        at: series[i].label,
        start: series[i].start,
        score: series[i].score,
        swing: oneDecimal(above(i)),
        confidence: series[i].confidence,
        region: raised && raised.name,
        source: source && names[source],
        sourceRise: source && percent(sourceValues[source][i], mean(sourceValues[source])),
      };
    });

  const top = highest(series, (p) => p.score);
  const all = total(sourceKeys.map((k) => total(sourceValues[k])));
  const compared = series.filter((p) => known(p.baseline));
  const normal = compared.length ? mean(compared.map((p) => p.baseline)) : 0;
  const confidences = series.map((p) => p.confidence).filter(known);
  return {
    spikeAt,
    series,
    spikes,
    summary: {
      peak: top.score,
      peakAt: top.label,
      average: oneDecimal(mean(series.map((p) => p.score))),
      overBaseline: normal ? oneDecimal((mean(compared.map((p) => p.score)) / normal - 1) * 100) : null,
      confidence: confidences.length ? Math.round(mean(confidences)) : null,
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
      name: names[k],
      values: sourceValues[k],
      share: Math.round((total(sourceValues[k]) / (all || 1)) * 100),
      change: change(sourceValues[k]),
    })),
  };
}
