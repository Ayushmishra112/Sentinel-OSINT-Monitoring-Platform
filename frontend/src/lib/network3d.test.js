import { createNodePool, isLit } from './network3d';

const nodes = [
  { id: 'a', domain: 'cyber', val: 8, color: '#8a90b5' },
  { id: 'b', domain: 'cyber', val: 8, color: '#8a90b5' },
  { id: 'c', domain: 'space', val: 1, color: '#b8c2cf' },
];

describe('isLit', () => {
  it('lights everything without a focus, and only the focused neighbourhood and domain with one', () => {
    expect(nodes.map((n) => isLit(n, null, undefined))).toEqual([true, true, true]);
    expect(nodes.map((n) => isLit(n, new Set(['a', 'c']), 'cyber'))).toEqual([true, false, false]);
  });
});

describe('createNodePool', () => {
  it('shares geometry and material between nodes that look the same', () => {
    const pool = createNodePool();
    const [a, b, c] = nodes.map((n) => pool.create(n, true));
    expect(a.geometry).toBe(b.geometry);
    expect(a.material).toBe(b.material);
    expect(c.geometry).not.toBe(a.geometry);
  });

  it('dims and restores a node without new geometry', () => {
    const pool = createNodePool();
    const mesh = pool.create(nodes[0], true);
    const { geometry, material } = mesh;

    pool.restyle(mesh, nodes[0], false);
    expect(mesh.material.opacity).toBeCloseTo(0.32);
    expect(mesh.geometry).toBe(geometry);

    pool.restyle(mesh, nodes[0], true);
    expect(mesh.material).toBe(material);
  });
});
