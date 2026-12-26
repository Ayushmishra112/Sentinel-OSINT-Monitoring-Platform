import * as THREE from 'three';

// Batched rendering for the 3D explorer: the whole graph is four draw calls
// instead of one per node and per link. The force-graph library still runs the
// simulation and the mouse picking.

const DIM_COLOR = '#252c37';
const PARTICLE_COLOR = '#9ab4ce';
const PARTICLE_SPEED = 0.004; // fraction of a link per frame
// Links used to be cylinders far thinner than a pixel. A GL line is a full pixel
// wide, so it needs a lower alpha to carry the same weight on screen.
const LINE_ALPHA = 0.17;

const nodeRadius = (node) => Math.cbrt(node.val) * 1.4;

// A node is lit unless a focus (hover or selection) excludes it.
export function isLit(node, connected, focusDomain) {
  return (!connected || connected.has(node.id)) && (!focusDomain || focusDomain === node.domain);
}

// Returns the library's nodeThreeObject: an invisible mesh used only for hover
// and click detection. An invisible material costs no draw call.
export function createPickTargets() {
  const material = new THREE.MeshBasicMaterial({ visible: false });
  const geometries = new Map();
  return (node) => {
    const radius = nodeRadius(node);
    if (!geometries.has(radius)) geometries.set(radius, new THREE.SphereGeometry(radius, 8, 8));
    return new THREE.Mesh(geometries.get(radius), material);
  };
}

function parseRgba(value) {
  const [r, g, b, a = 1] = value.slice(value.indexOf('(') + 1, value.lastIndexOf(')')).split(',').map(Number);
  return { r: r / 255, g: g / 255, b: b / 255, a };
}

function instanced(geometry, material, capacity) {
  const mesh = new THREE.InstancedMesh(geometry, material, capacity);
  mesh.count = 0;
  mesh.frustumCulled = false; // instances move; the cached bounds would go stale
  return mesh;
}

export function createGraphBatch({ nodes, links }) {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  // The simulation replaces link ends (ids) with the node objects themselves.
  const end = (value) => (typeof value === 'object' ? value : byId.get(value));

  const sphere = new THREE.SphereGeometry(1, 8, 8);
  const litNodes = instanced(sphere, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.95 }), nodes.length);
  const dimNodes = instanced(sphere, new THREE.MeshBasicMaterial({ color: DIM_COLOR, transparent: true, opacity: 0.32, depthWrite: false }), nodes.length);

  const lineGeometry = new THREE.BufferGeometry();
  lineGeometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(links.length * 6), 3));
  lineGeometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(links.length * 8), 4));
  const lines = new THREE.LineSegments(lineGeometry, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }));
  lines.frustumCulled = false;

  const particles = instanced(new THREE.SphereGeometry(0.5, 4, 4), new THREE.MeshBasicMaterial({ color: PARTICLE_COLOR }), links.length);

  const group = new THREE.Group();
  group.add(litNodes, dimNodes, lines, particles);

  let lit = [];
  let dim = [];
  let particleLinks = [];
  let phase = 0;
  const matrix = new THREE.Matrix4();
  const color = new THREE.Color();

  const placeNodes = (mesh, list) => {
    list.forEach((node, i) => {
      const r = nodeRadius(node);
      matrix.makeScale(r, r, r).setPosition(node.x || 0, node.y || 0, node.z || 0);
      mesh.setMatrixAt(i, matrix);
    });
    mesh.count = list.length;
    mesh.instanceMatrix.needsUpdate = true;
  };

  const placeParticles = () => {
    particleLinks.forEach((link, i) => {
      const s = end(link.source);
      const t = end(link.target);
      const lerp = (k) => (s[k] || 0) + ((t[k] || 0) - (s[k] || 0)) * phase;
      matrix.makeTranslation(lerp('x'), lerp('y'), lerp('z'));
      particles.setMatrixAt(i, matrix);
    });
    particles.count = particleLinks.length;
    particles.instanceMatrix.needsUpdate = true;
  };

  const updatePositions = () => {
    placeNodes(litNodes, lit);
    placeNodes(dimNodes, dim);
    const { array } = lineGeometry.attributes.position;
    links.forEach((link, i) => {
      const s = end(link.source);
      const t = end(link.target);
      array.set([s.x || 0, s.y || 0, s.z || 0, t.x || 0, t.y || 0, t.z || 0], i * 6);
    });
    lineGeometry.attributes.position.needsUpdate = true;
    placeParticles();
  };

  // lit(node) -> boolean, linkColor(link) -> 'rgba(...)', hasParticle(link) -> boolean
  const setStyle = (style) => {
    lit = [];
    dim = [];
    nodes.forEach((node) => (style.lit(node) ? lit : dim).push(node));
    lit.forEach((node, i) => litNodes.setColorAt(i, color.set(node.color || PARTICLE_COLOR)));
    if (litNodes.instanceColor) litNodes.instanceColor.needsUpdate = true;

    const { array } = lineGeometry.attributes.color;
    const parsed = new Map();
    links.forEach((link, i) => {
      const value = style.linkColor(link);
      if (!parsed.has(value)) {
        const { r, g, b, a } = parseRgba(value);
        color.setRGB(r, g, b, THREE.SRGBColorSpace);
        parsed.set(value, [color.r, color.g, color.b, a * LINE_ALPHA]);
      }
      const rgba = parsed.get(value);
      array.set(rgba, i * 8);
      array.set(rgba, i * 8 + 4);
    });
    lineGeometry.attributes.color.needsUpdate = true;

    particleLinks = links.filter(style.hasParticle);
    updatePositions();
  };

  const tickParticles = () => {
    if (!particleLinks.length) return;
    phase = (phase + PARTICLE_SPEED) % 1;
    placeParticles();
  };

  const dispose = () => {
    group.removeFromParent();
    group.children.forEach((o) => {
      o.geometry.dispose();
      o.material.dispose();
      if (o.isInstancedMesh) o.dispose();
    });
  };

  return { group, litNodes, dimNodes, links: lines, particles, setStyle, updatePositions, tickParticles, dispose };
}

// How far back the 3D camera starts: the graph's width grows with the cube root of its size.
export const cameraDistance = (signals) => Math.round(Math.min(1200, Math.max(250, 1200 * Math.cbrt(signals / 1500))));
