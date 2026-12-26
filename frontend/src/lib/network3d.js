import * as THREE from 'three';

const DIM_COLOR = '#252c37';

// A node is lit unless a focus (hover or selection) excludes it.
export function isLit(node, connected, focusDomain) {
  return (!connected || connected.has(node.id)) && (!focusDomain || focusDomain === node.domain);
}

// Node meshes for the 3D explorer. Geometry and material are shared, so hovering
// only swaps materials and never allocates a new mesh or GPU buffer.
export function createNodePool() {
  const geometries = new Map();
  const materials = new Map();
  const cached = (map, key, make) => {
    if (!map.has(key)) map.set(key, make());
    return map.get(key);
  };

  const geometry = (node) => {
    const radius = Math.cbrt(node.val) * 1.4;
    return cached(geometries, radius, () => new THREE.SphereGeometry(radius, 8, 8));
  };
  const material = (node, lit) => {
    const color = lit ? node.color || '#9ab4ce' : DIM_COLOR;
    const opacity = lit ? 0.95 : 0.32;
    return cached(materials, `${color}/${opacity}`, () => new THREE.MeshBasicMaterial({ color, transparent: true, opacity }));
  };

  return {
    create: (node, lit) => new THREE.Mesh(geometry(node), material(node, lit)),
    restyle: (mesh, node, lit) => {
      mesh.material = material(node, lit);
    },
  };
}
