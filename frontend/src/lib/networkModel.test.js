import { GRAPH_NODES_DENSE as NODES, GRAPH_LINKS_DENSE as LINKS, DOMAINS } from '../data/networkGraphDense';
import {
  pairCounts, ringOrder, chordCrossings, neighbours,
  outsideLinks, searchSignals, signalName, labelSignals, STRONG_LINKS,
} from './networkModel';

const pairs = pairCounts(NODES, LINKS);
const strong = pairs.filter((p) => p.count >= STRONG_LINKS);
const ids = DOMAINS.map((d) => d.id);

describe('pairCounts', () => {
  it('counts only links between different domains, strongest first', () => {
    expect(pairs.reduce((t, p) => t + p.count, 0)).toBe(268);
    expect(pairs).toHaveLength(65);
    expect(pairs[0]).toEqual({ a: 'critinf', b: 'economic', count: 13 });
    expect(strong).toHaveLength(8);
  });
});

describe('ringOrder', () => {
  it('keeps every domain once and orders them so the strong links do not cross', () => {
    const order = ringOrder(ids, strong);
    expect([...order].sort()).toEqual([...ids].sort());
    expect(chordCrossings(order, strong)).toBe(0);
  });
});

describe('links of one signal', () => {
  const hub = NODES.find((n) => n.name === 'GPS Spoofing Block-A' && n.domain === 'critinf' && n.isAnchor);

  it('lists each linked signal once', () => {
    const near = neighbours(LINKS, hub.id);
    expect(near.size).toBe(45); // 46 links, but one signal is linked twice
    expect(near.has(hub.id)).toBe(false);
  });

  it('counts where a domain links out to', () => {
    expect(outsideLinks(pairs, 'critinf')[0]).toEqual({ domain: 'economic', count: 13 });
  });
});

describe('search', () => {
  it('finds signals by part of the name, ignoring case', () => {
    const found = searchSignals(NODES, 'gps spoof', 5);
    expect(found).toHaveLength(5);
    found.forEach((n) => expect(n.name.toLowerCase()).toContain('gps spoof'));
    expect(searchSignals(NODES, '  ', 5)).toEqual([]);
  });

  it('tells apart signals that share a name', () => {
    const labels = labelSignals(NODES).map((n) => signalName(n));
    expect(new Set(labels).size).toBe(NODES.length);
  });
});
