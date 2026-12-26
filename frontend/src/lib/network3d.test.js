import * as THREE from 'three';
import { createGraphBatch, createPickTargets, isLit, cameraDistance } from './network3d';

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

describe('createPickTargets', () => {
  it('gives every node an invisible mesh with shared geometry, so picking works but nothing is drawn', () => {
    const create = createPickTargets();
    const [a, b, c] = nodes.map(create);
    expect(a.material.visible).toBe(false);
    expect(a.material).toBe(c.material);
    expect(a.geometry).toBe(b.geometry);
    expect(c.geometry).not.toBe(a.geometry);
  });
});

describe('createGraphBatch', () => {
  const graph = () => ({
    nodes: nodes.map((n, i) => ({ ...n, x: i * 10, y: i, z: -i })),
    links: [{ source: 'a', target: 'b' }, { source: 'b', target: 'c' }],
  });
  const style = (overrides) => ({
    lit: () => true,
    linkColor: () => 'rgba(220,228,238,0.5)',
    hasParticle: () => false,
    ...overrides,
  });
  const position = (mesh, i) => {
    const m = new THREE.Matrix4();
    mesh.getMatrixAt(i, m);
    return new THREE.Vector3().setFromMatrixPosition(m).toArray();
  };

  it('draws the whole graph with a fixed number of objects', () => {
    const batch = createGraphBatch(graph());
    expect(batch.group.children).toHaveLength(4); // lit nodes, dim nodes, links, particles
  });

  it('places nodes and link ends at the simulated positions', () => {
    const batch = createGraphBatch(graph());
    batch.setStyle(style());
    expect(position(batch.litNodes, 2)).toEqual([20, 2, -2]);
    expect(Array.from(batch.links.geometry.attributes.position.array)).toEqual([0, 0, 0, 10, 1, -1, 10, 1, -1, 20, 2, -2]);
  });

  it('follows the simulation on the next update', () => {
    const data = graph();
    const batch = createGraphBatch(data);
    batch.setStyle(style());
    data.nodes[0].x = 99;
    batch.updatePositions();
    expect(position(batch.litNodes, 0)[0]).toBe(99);
    expect(batch.links.geometry.attributes.position.array[0]).toBe(99);
  });

  it('restyles without allocating new geometry', () => {
    const batch = createGraphBatch(graph());
    batch.setStyle(style());
    const geometries = batch.group.children.map((o) => o.geometry);
    const alpha = () => batch.links.geometry.attributes.color.array[3];
    const before = alpha();

    batch.setStyle(style({ lit: (n) => n.id === 'a', linkColor: () => 'rgba(220,228,238,0.025)' }));

    expect([batch.litNodes.count, batch.dimNodes.count]).toEqual([1, 2]);
    expect(alpha()).toBeLessThan(before);
    batch.group.children.forEach((o, i) => expect(o.geometry).toBe(geometries[i]));
  });

  it('animates a particle along each highlighted link only', () => {
    const batch = createGraphBatch(graph());
    batch.setStyle(style({ hasParticle: (l) => l.source === 'b' }));
    expect(batch.particles.count).toBe(1);
    expect(position(batch.particles, 0)).toEqual([10, 1, -1]);
    batch.tickParticles();
    expect(position(batch.particles, 0)[0]).toBeGreaterThan(10);
  });
});

it('starts the 3D camera closer when there are fewer signals', () => {
  expect(cameraDistance(1500)).toBe(1200);
  expect(cameraDistance(125)).toBeGreaterThanOrEqual(400);
  expect(cameraDistance(125)).toBeLessThan(600);
  expect(cameraDistance(3)).toBeGreaterThanOrEqual(250);
});
