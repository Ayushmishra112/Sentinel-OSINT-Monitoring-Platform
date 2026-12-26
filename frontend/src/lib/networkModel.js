// Facts about the signal graph that the Signal Network view needs.
import { GRAPH_NODES_DENSE } from '../data/networkGraphDense';

// Two domains with at least this many links between them count as closely tied.
export const STRONG_LINKS = 7;

export function pairCounts(nodes, links) {
  const domain = new Map(nodes.map((n) => [n.id, n.domain]));
  const counts = new Map();
  links.forEach((l) => {
    const [a, b] = [domain.get(l.source), domain.get(l.target)].sort();
    if (a === b) return;
    const key = `${a}~${b}`;
    counts.set(key, (counts.get(key) || 0) + 1);
  });
  return [...counts]
    .map(([key, count]) => { const [a, b] = key.split('~'); return { a, b, count }; })
    .sort((p, q) => q.count - p.count || `${p.a}${p.b}`.localeCompare(`${q.a}${q.b}`));
}

export function chordCrossings(order, pairs) {
  const ends = pairs.map((p) => [order.indexOf(p.a), order.indexOf(p.b)].sort((x, y) => x - y));
  let crossings = 0;
  ends.forEach(([a, b], i) => ends.slice(i + 1).forEach(([c, d]) => {
    if ((a < c && c < b && b < d) || (c < a && a < d && d < b)) crossings += 1;
  }));
  return crossings;
}

// Swaps places around the ring until linked domains neither cross nor sit far apart.
export function ringOrder(ids, pairs) {
  const size = ids.length;
  const cost = (order) => chordCrossings(order, pairs) * 1000 + pairs.reduce((total, p) => {
    const apart = Math.abs(order.indexOf(p.a) - order.indexOf(p.b));
    return total + p.count * Math.min(apart, size - apart) ** 2;
  }, 0);
  let order = [...ids];
  let best = cost(order);
  for (let improved = true; improved;) {
    improved = false;
    for (let i = 0; i < size; i += 1) {
      for (let j = i + 1; j < size; j += 1) {
        const next = [...order];
        [next[i], next[j]] = [next[j], next[i]];
        const value = cost(next);
        if (value < best) { order = next; best = value; improved = true; }
      }
    }
  }
  return order;
}

export function neighbours(links, id) {
  const near = new Set();
  links.forEach((l) => {
    if (l.source === id) near.add(l.target);
    if (l.target === id) near.add(l.source);
  });
  near.delete(id);
  return near;
}

export function outsideLinks(pairs, domain) {
  return pairs
    .filter((p) => p.a === domain || p.b === domain)
    .map((p) => ({ domain: p.a === domain ? p.b : p.a, count: p.count }));
}

export function searchSignals(nodes, query, limit) {
  const wanted = query.trim().toLowerCase();
  if (!wanted) return [];
  const found = nodes.filter((n) => n.name.toLowerCase().includes(wanted));
  return found.sort((a, b) => Number(b.isAnchor) - Number(a.isAnchor)).slice(0, limit);
}

// Many signals share a name, so those are numbered.
const NUMBERED = (() => {
  const byName = new Map();
  GRAPH_NODES_DENSE.forEach((n) => byName.set(n.name, [...(byName.get(n.name) || []), n.id]));
  const labels = new Map();
  byName.forEach((ids, name) => {
    if (ids.length > 1) ids.forEach((id, i) => labels.set(id, `${name} · ${i + 1}`));
  });
  return labels;
})();

export const signalName = (node) => NUMBERED.get(node.id) || node.name;
