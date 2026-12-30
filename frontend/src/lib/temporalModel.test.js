import { RANGES } from '../data/temporalData';
import { analyse, SPIKE_AT } from './temporalModel';

const day = RANGES['24h'];

describe('the temporal data', () => {
  it.each(Object.keys(RANGES))('covers every region and source for every point of %s', (id) => {
    const range = RANGES[id];
    expect(range.regions).toHaveLength(5);
    range.regions.forEach((r) => {
      expect(r.values).toHaveLength(range.series.length);
      r.values.forEach((v) => { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(100); });
    });
    expect(range.sources).toHaveLength(range.series.length);
  });
});

describe('analyse', () => {
  it('summarises the whole period', () => {
    const result = analyse(day);
    expect(result.summary).toEqual({ peak: 75, peakAt: '22:00', average: 44.4, overBaseline: 23.3, confidence: 63 });
  });

  it('finds the spikes and what rose with each one', () => {
    const { spikes } = analyse(day);
    expect(spikes.map((s) => s.at)).toEqual(['14:00', '19:00', '22:00']);
    expect(spikes[2]).toEqual(expect.objectContaining({ score: 75, region: 'Taiwan Strait', source: 'Satellite', sourceRise: 23, confidence: 55 }));
    spikes.forEach((s) => expect(s.swing).toBeGreaterThan(SPIKE_AT));
  });

  it('describes each region and source', () => {
    const { regions, sources } = analyse(day);
    expect(regions.map((r) => r.name)).toContain('Ukraine Corridor');
    const taiwan = regions.find((r) => r.name === 'Taiwan Strait');
    expect(taiwan).toEqual(expect.objectContaining({ average: 67, peak: 92, peakAt: '22:00', change: -7 }));
    expect(sources.reduce((t, s) => t + s.share, 0)).toBeGreaterThanOrEqual(98);
    expect(sources).toHaveLength(5);
  });

  it('can look at one region against its own average', () => {
    const result = analyse(day, 'Ukraine Corridor');
    expect(result.summary.peakAt).toBe('16:00');
    expect(result.summary.peak).toBe(100);
    expect(result.summary.overBaseline).toBe(0);
    expect(new Set(result.series.map((p) => p.baseline)).size).toBe(1);
    result.spikes.forEach((s) => expect(s.region).toBe('Ukraine Corridor'));
  });

  it('gives a band around the baseline for the chart', () => {
    analyse(day).series.forEach((p) => {
      expect(p.range[0]).toBeLessThanOrEqual(p.baseline);
      expect(p.range[1]).toBeGreaterThanOrEqual(p.baseline);
    });
  });
});

describe('analyse with live figures', () => {
  const live = {
    label: '24 hours',
    spikeAt: 3,
    series: Array.from({ length: 8 }, (_, i) => ({ label: `${i}:00`, score: i === 5 ? 100 : 10, baseline: 10, spread: 5, confidence: null })),
    regions: [{ name: 'Red Sea', values: [50, 50, 50, 50, 50, 99, 50, 50] }],
    sources: Array.from({ length: 8 }, (_, i) => ({ label: `${i}:00`, news: i === 5 ? 100 : 10 })),
    sourceNames: { news: 'News' },
  };

  it('uses the spread and threshold that come with the data', () => {
    const result = analyse(live);
    expect(result.spikeAt).toBe(3);
    expect(result.series[0].range).toEqual([0, 25]);
    expect(result.spikes.map((s) => [s.at, s.swing, s.source])).toEqual([['5:00', 18, 'News']]);
    expect(result.summary.confidence).toBeNull();
    expect(result.sources.map((s) => s.name)).toEqual(['News']);
  });

  it('copes with hours that have no history and with no sources at all', () => {
    const bare = { ...live, series: live.series.map((p) => ({ ...p, baseline: null, spread: null })), sources: live.series.map((p) => ({ label: p.label })), sourceNames: {} };
    const result = analyse(bare);
    expect(result.spikes).toEqual([]);
    expect(result.sources).toEqual([]);
    expect(result.summary.overBaseline).toBeNull();
    expect(JSON.stringify(result)).not.toMatch(/NaN|Infinity/);
  });

  it('gives nothing for an empty period', () => {
    expect(analyse({ label: '24 hours', series: [], regions: [], sources: [] })).toBeNull();
  });
});

it('takes the raised region from the data when the data names it', () => {
  const range = {
    label: '24 hours', spikeAt: 3,
    series: Array.from({ length: 6 }, (_, i) => ({ label: `${i}`, score: i === 3 ? 100 : 10, baseline: 10, spread: 5, region: i === 3 ? 'Red Sea' : null })),
    regions: [{ name: 'Arctic Zone', values: [10, 10, 10, 90, 10, 10] }, { name: 'Red Sea', values: [100, 100, 100, 100, 100, 100] }],
    sources: [], sourceNames: {},
  };
  expect(analyse(range).spikes.map((s) => s.region)).toEqual(['Red Sea']);
});

it('says when each spike starts, so its articles can be looked up', () => {
  const range = {
    label: '24 hours', spikeAt: 3,
    series: Array.from({ length: 6 }, (_, i) => ({ label: `${i}`, at: `2026-12-25T0${i}:00:00+00:00`, score: i === 3 ? 100 : 10, baseline: 10, spread: 5, region: 'Red Sea' })),
    regions: [], sources: [], sourceNames: {},
  };
  expect(analyse(range).spikes.map((s) => s.start)).toEqual(['2026-12-25T03:00:00+00:00']);
});
