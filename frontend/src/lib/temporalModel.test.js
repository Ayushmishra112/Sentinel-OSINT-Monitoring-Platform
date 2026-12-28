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
