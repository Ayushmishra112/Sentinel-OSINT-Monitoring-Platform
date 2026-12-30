import { GRAPH_NODES_DENSE as NODES, GRAPH_LINKS_DENSE as LINKS, DOMAINS } from '../data/networkGraphDense';
import { buildUniverse, turnUniverse, fitCamera, toScreen, toWorld, zoomAt, pickStar } from './universe';

const universe = buildUniverse(NODES, LINKS, DOMAINS);
const galaxy = Object.fromEntries(universe.galaxies.map((g) => [g.id, g]));
const apart = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

describe('the star map layout', () => {
  it('places every signal once, the same way every time', () => {
    expect(universe.stars).toHaveLength(NODES.length);
    expect(new Set(universe.stars.map((s) => s.id)).size).toBe(NODES.length);
    universe.stars.forEach((s) => expect(Number.isFinite(s.x + s.y)).toBe(true));
    expect(buildUniverse(NODES, LINKS, DOMAINS).stars[700]).toEqual(universe.stars[700]);
  });

  it('gathers each domain into its own cluster', () => {
    const home = universe.stars.filter((s) => universe.galaxies.every((g) => g.id === s.domain || apart(s, galaxy[s.domain]) <= apart(s, g)));
    expect(home.length / universe.stars.length).toBeGreaterThan(0.85);
  });

  it('has big and small clusters, and big and small stars', () => {
    expect(galaxy.cyber.radius).toBeGreaterThan(galaxy.diplomat.radius * 1.3);
    const size = (hub) => { const list = universe.stars.filter((s) => s.hub === hub); return list.reduce((t, s) => t + s.size, 0) / list.length; };
    expect(size(true)).toBeGreaterThan(size(false) * 2);
  });

  it('lets a few stars drift between clusters', () => {
    const drifters = universe.stars.filter((s) => apart(s, galaxy[s.domain]) > galaxy[s.domain].radius * 1.25);
    expect(drifters.length).toBeGreaterThan(30);
    expect(drifters.length).toBeLessThan(universe.stars.length * 0.15);
  });

  it('keeps clusters apart, with closely linked ones nearer than the rest', () => {
    const list = universe.galaxies;
    list.forEach((a, i) => list.slice(i + 1).forEach((b) => expect(apart(a, b)).toBeGreaterThan((a.radius + b.radius) * 0.85)));
    const all = [];
    DOMAINS.forEach((a, i) => DOMAINS.slice(i + 1).forEach((b) => all.push(apart(galaxy[a.id], galaxy[b.id]))));
    const mean = all.reduce((t, d) => t + d, 0) / all.length;
    expect(apart(galaxy.critinf, galaxy.economic)).toBeLessThan(mean * 0.7);
    expect(apart(galaxy.infowar, galaxy.military)).toBeLessThan(mean * 0.7);
  });
});

describe('turning the map for tall screens', () => {
  it('swaps across and down, keeping links attached', () => {
    const tall = turnUniverse(universe);
    expect([tall.stars[5].x, tall.stars[5].y]).toEqual([universe.stars[5].y, universe.stars[5].x]);
    expect(tall.byId.get(tall.stars[5].id)).toBe(tall.stars[5]);
    expect(tall.links[0].a).toBe(tall.byId.get(universe.links[0].a.id));
    expect(tall.galaxies[0].x).toBe(universe.galaxies[0].y);
  });
});

describe('the camera', () => {
  it('fits everything into the view', () => {
    const camera = fitCamera(universe.stars, 900, 600, 20);
    universe.stars.forEach((s) => {
      const p = toScreen(camera, s, 900, 600);
      expect(p.x).toBeGreaterThanOrEqual(19);
      expect(p.x).toBeLessThanOrEqual(881);
      expect(p.y).toBeGreaterThanOrEqual(19);
      expect(p.y).toBeLessThanOrEqual(581);
    });
  });

  it('zooms around the pointer, within limits', () => {
    const camera = { x: 10, y: -20, k: 1 };
    const before = toWorld(camera, { x: 700, y: 100 }, 900, 600);
    const after = zoomAt(camera, { x: 700, y: 100 }, 2, 900, 600);
    expect(after.k).toBe(2);
    expect(toWorld(after, { x: 700, y: 100 }, 900, 600).x).toBeCloseTo(before.x);
    expect(toWorld(after, { x: 700, y: 100 }, 900, 600).y).toBeCloseTo(before.y);
    expect(zoomAt(camera, { x: 0, y: 0 }, 1000, 900, 600).k).toBe(12);
    expect(zoomAt(camera, { x: 0, y: 0 }, 0.001, 900, 600).k).toBe(0.15);
  });

  it('picks the star under the pointer, or none', () => {
    const star = universe.stars[42];
    const camera = { x: star.x, y: star.y, k: 8 };
    expect(pickStar(universe, camera, { x: 450, y: 300 }, 900, 600).id).toBe(star.id);
    expect(pickStar(universe, { x: 99999, y: 99999, k: 1 }, { x: 450, y: 300 }, 900, 600)).toBeNull();
  });
});

describe('a small live network', () => {
  const domains = [
    { id: 'alpha', label: 'Alpha' },
    { id: 'beta', label: 'Beta' },
    { id: 'empty', label: 'Empty' },
  ];
  const nodes = [
    { id: 'a', name: 'a', domain: 'alpha', isAnchor: true, val: 11 },
    { id: 'b', name: 'b', domain: 'alpha', isAnchor: false, val: 2 },
    { id: 'c', name: 'c', domain: 'beta', isAnchor: true, val: 11 },
  ];

  it('is laid out from the domains it comes with', () => {
    const small = buildUniverse(nodes, [{ source: 'a', target: 'b' }, { source: 'b', target: 'c' }], domains);
    expect(small.galaxies.map((g) => g.id).sort()).toEqual(['alpha', 'beta']);
    small.stars.forEach((s) => expect(Number.isFinite(s.x + s.y)).toBe(true));
  });
});

describe('a few hundred signals or fewer', () => {
  const domains = ['a', 'b', 'c', 'd', 'e', 'f'].map((id) => ({ id, label: id }));
  const nodes = domains.flatMap((d) => Array.from({ length: 16 }, (_, i) => ({ id: `${d.id}${i}`, name: `${d.id}${i}`, domain: d.id, isAnchor: i < 2, val: 3 })));
  // everything linked to everything in the next domain round
  const links = nodes.flatMap((n, i) => nodes.slice(i + 1).filter((m, j) => (i + j) % 5 === 0).map((m) => ({ source: n.id, target: m.id })));

  it('keeps the clusters apart instead of piling them up', () => {
    const { galaxies } = buildUniverse(nodes, links, domains);
    galaxies.forEach((a, i) => galaxies.slice(i + 1).forEach((b) => expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(120)));
  });
});

describe('a network with very many links, as real news gives', () => {
  const domains = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map((id) => ({ id, label: id }));
  const nodes = domains.flatMap((d) => Array.from({ length: 120 }, (_, i) => ({ id: `${d.id}${i}`, name: `${d.id}${i}`, domain: d.id, isAnchor: i < 8, val: 3 })));
  // about 150 links between every pair of clusters
  const links = nodes.flatMap((n, i) => [97, 131, 253, 389].map((step) => ({ source: n.id, target: nodes[(i + step) % nodes.length].id })));

  it('still keeps the clusters apart', () => {
    const { galaxies } = buildUniverse(nodes, links, domains);
    galaxies.forEach((a, i) => galaxies.slice(i + 1).forEach((b) => expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan((a.radius + b.radius) * 0.9)));
  });
});
