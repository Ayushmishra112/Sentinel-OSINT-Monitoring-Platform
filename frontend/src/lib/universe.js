// The Signal Network drawn as a universe: each domain is a star cluster, each hub
// a bright knot inside it, with stray stars drifting between clusters. The layout is
// computed once and is the same on every visit, so there is nothing to wait for.
import { pairCounts, ringOrder, STRONG_LINKS } from './networkModel';

export const MIN_ZOOM = 0.15;
export const MAX_ZOOM = 12;
const GOLDEN_ANGLE = 2.39996;
const MIN_RADIUS = 65; // a cluster of a few signals still needs room around it
const SAMPLE_TIE = 13; // the most links between two clusters that the pull was tuned for

function random(seed) {
  let state = seed;
  return () => {
    state += 0x6d2b79f5;
    let t = Math.imul(state ^ (state >>> 15), state | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Clusters start around an ellipse, then pull toward the ones they link to most.
function placeGalaxies(nodes, links, domains) {
  const pairs = pairCounts(nodes, links);
  const used = new Set(nodes.map((n) => n.domain));
  const order = ringOrder(domains.map((d) => d.id).filter((id) => used.has(id)), pairs.filter((p) => p.count >= STRONG_LINKS));
  const galaxies = order.map((id, i) => {
    const angle = (i / order.length) * Math.PI * 2;
    const count = nodes.filter((n) => n.domain === id).length;
    const wobble = 0.45 + 0.95 * ((i * 7) % 5) / 4; // so the clusters do not form a neat ring
    return { id, count, radius: Math.max(MIN_RADIUS, 6 + 0.011 * count ** 1.9), x: Math.cos(angle) * 700 * wobble, y: Math.sin(angle) * 420 * wobble };
  });
  const byId = new Map(galaxies.map((g) => [g.id, g]));
  // real news links clusters hundreds of times over: keep the ties' proportions, not their size
  const strength = 0.0017 * Math.min(1, SAMPLE_TIE / Math.max(1, ...pairs.map((p) => p.count)));
  // pushes overlapping clusters apart
  const spaceOut = () => galaxies.forEach((a, i) => galaxies.slice(i + 1).forEach((b) => {
    const d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const room = (a.radius + b.radius) * 1.02;
    if (d >= room) return;
    const push = ((room - d) / d) * 0.5;
    a.x -= (b.x - a.x) * push;
    a.y -= (b.y - a.y) * push;
    b.x += (b.x - a.x) * push;
    b.y += (b.y - a.y) * push;
  }));
  for (let step = 0; step < 600; step += 1) {
    pairs.filter((p) => p.count * strength >= 0.0017 * 6).forEach((p) => {
      const a = byId.get(p.a);
      const b = byId.get(p.b);
      const d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const pull = ((d - (a.radius + b.radius) * 0.98) / d) * strength * p.count;
      a.x += (b.x - a.x) * pull;
      a.y += (b.y - a.y) * pull;
      b.x -= (b.x - a.x) * pull;
      b.y -= (b.y - a.y) * pull;
    });
    spaceOut();
    galaxies.forEach((g) => { g.x *= 0.9995; g.y *= 0.998; });
  }
  // in a small network the links can outweigh the spacing, so give spacing the last word
  if (galaxies.some((g) => g.radius === MIN_RADIUS)) for (let step = 0; step < 100; step += 1) spaceOut();
  return { galaxies, pairs };
}

export function buildUniverse(nodes, links, domains) {
  const next = random(0x51a7);
  const gauss = () => Math.sqrt(-2 * Math.log(next() || 1e-9)) * Math.cos(2 * Math.PI * next());
  const { galaxies, pairs } = placeGalaxies(nodes, links, domains);
  const galaxy = new Map(galaxies.map((g) => [g.id, g]));
  const domainOf = new Map(nodes.map((n) => [n.id, n.domain]));

  const degree = new Map();
  const hubOf = new Map();
  const awayLink = new Map(); // first link each signal has into another domain
  const anchors = new Set(nodes.filter((n) => n.isAnchor).map((n) => n.id));
  links.forEach((l) => {
    [[l.source, l.target], [l.target, l.source]].forEach(([from, to]) => {
      degree.set(from, (degree.get(from) || 0) + 1);
      if (domainOf.get(from) !== domainOf.get(to)) {
        if (!awayLink.has(from)) awayLink.set(from, domainOf.get(to));
      } else if (anchors.has(to) && !hubOf.has(from)) hubOf.set(from, to);
    });
  });

  const placed = new Map();
  galaxies.forEach((g, gi) => {
    const here = nodes.filter((n) => n.domain === g.id);
    const marked = here.filter((n) => n.isAnchor);
    const hubs = marked.length ? marked : here.slice(0, 1); // the rest need a knot to gather round
    const members = here.filter((n) => !hubs.includes(n));
    const knots = new Map(hubs.map((h, i) => {
      const angle = i * GOLDEN_ANGLE + gi;
      const out = g.radius * (0.7 * Math.sqrt((i + 0.35) / hubs.length) + 0.08 * next());
      const count = members.filter((m) => hubOf.get(m.id) === h.id).length;
      return [h.id, {
        x: g.x + Math.cos(angle) * out,
        y: g.y + Math.sin(angle) * out * 0.82,
        spread: 2 + 2.6 * Math.sqrt(count) * (0.35 + 1.5 * next() ** 2), // some knots tight, some loose
        tilt: next() * Math.PI,
      }];
    }));
    knots.forEach((k, id) => placed.set(id, { x: k.x, y: k.y }));
    const knotList = [...knots.values()];

    members.forEach((n) => {
      const knot = knots.get(hubOf.get(n.id)) || knotList[0];
      const away = awayLink.get(n.id);
      let x;
      let y;
      if (away && next() < 0.6) {
        // drifts part of the way toward the cluster it links to
        const to = galaxy.get(away);
        const t = 0.2 + 0.6 * next();
        x = g.x + (to.x - g.x) * t + gauss() * 22;
        y = g.y + (to.y - g.y) * t + gauss() * 22;
      } else if ((degree.get(n.id) || 0) <= 2 && next() < 0.13) {
        // a nomad, off on its own
        const angle = next() * Math.PI * 2;
        const out = g.radius * (1.35 + 1.5 * next() ** 2);
        x = g.x + Math.cos(angle) * out;
        y = g.y + Math.sin(angle) * out * 0.8;
      } else {
        const along = gauss() * knot.spread * 1.25;
        const across = gauss() * knot.spread * 0.55;
        x = knot.x + Math.cos(knot.tilt) * along - Math.sin(knot.tilt) * across;
        y = knot.y + Math.sin(knot.tilt) * along + Math.cos(knot.tilt) * across;
        if (next() < 0.12) {
          // a thread of stars toward a neighbouring knot
          const other = knotList[Math.floor(next() * knotList.length)];
          const t = next() * 0.7;
          x += (other.x - x) * t;
          y += (other.y - y) * t;
        }
        const d = Math.hypot(x - g.x, y - g.y);
        if (d > g.radius * 1.15) {
          x = g.x + ((x - g.x) / d) * g.radius * 1.15;
          y = g.y + ((y - g.y) / d) * g.radius * 1.15;
        }
      }
      placed.set(n.id, { x, y });
    });
  });

  const stars = nodes.map((n) => ({
    id: n.id,
    domain: n.domain,
    hub: n.isAnchor,
    // many faint stars and a few bright ones
    size: n.isAnchor ? 2.4 + n.val * 0.3 : (0.6 + n.val * 0.4) * (0.55 + 1.3 * next() ** 3),
    ...placed.get(n.id),
  }));
  const byId = new Map(stars.map((s) => [s.id, s]));
  return { stars, byId, galaxies, pairs, links: links.map((l) => ({ a: byId.get(l.source), b: byId.get(l.target) })) };
}

// The map is wider than it is tall; on a tall screen it is shown turned.
export function turnUniverse({ stars, galaxies, pairs, links }) {
  const turn = (p) => ({ ...p, x: p.y, y: p.x });
  const turned = stars.map(turn);
  const byId = new Map(turned.map((s) => [s.id, s]));
  return {
    stars: turned,
    byId,
    galaxies: galaxies.map(turn),
    pairs,
    links: links.map(({ a, b }) => ({ a: byId.get(a.id), b: byId.get(b.id) })),
  };
}

const clamp = (k) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, k));

// A camera is the world point at the centre of the view, and a zoom.
export const toScreen = (camera, point, width, height) => ({
  x: (point.x - camera.x) * camera.k + width / 2,
  y: (point.y - camera.y) * camera.k + height / 2,
});

export const toWorld = (camera, point, width, height) => ({
  x: (point.x - width / 2) / camera.k + camera.x,
  y: (point.y - height / 2) / camera.k + camera.y,
});

export function fitCamera(points, width, height, padding) {
  let left = Infinity;
  let right = -Infinity;
  let top = Infinity;
  let bottom = -Infinity;
  points.forEach((p) => {
    left = Math.min(left, p.x);
    right = Math.max(right, p.x);
    top = Math.min(top, p.y);
    bottom = Math.max(bottom, p.y);
  });
  const k = clamp(Math.min((width - padding * 2) / (right - left || 1), (height - padding * 2) / (bottom - top || 1)));
  return { x: (left + right) / 2, y: (top + bottom) / 2, k };
}

export function zoomAt(camera, point, factor, width, height) {
  const k = clamp(camera.k * factor);
  const under = toWorld(camera, point, width, height);
  return { k, x: under.x - (point.x - width / 2) / k, y: under.y - (point.y - height / 2) / k };
}

export function pickStar(universe, camera, point, width, height, reach = 12) {
  let best = null;
  let bestDistance = Infinity;
  universe.stars.forEach((s) => {
    const p = toScreen(camera, s, width, height);
    // hubs are bigger targets
    const d = Math.hypot(p.x - point.x, p.y - point.y) - (s.hub ? 4 : 0);
    if (d < bestDistance) { best = s; bestDistance = d; }
  });
  return bestDistance <= reach ? best : null;
}
