import * as THREE from 'three';
import { PALETTE, RANK_COLORS, getMaterialType, type ThingId } from '@pixel-hotel/shared';
import { ball, box, cyl, hex } from '../kit.ts';

/** Drop-sized beach versions of the bag keepsakes (about the size of a room drop, well under knee height of the avatar),
 *  half sunk in a damp patch of sand with a thin foam ring on the sea side, a few wisps of wrack and, for driftwood, the drag
 *  mark the tide left. The model keeps the bag icon's shape and colours. Bake the whole find once. */
export const FIND_SIZE = 0.4;
export function shoreFind(item: ThingId) {
  const root = new THREE.Group();
  const g = new THREE.Group();
  root.add(g);
  const wood = item === 'driftwood';
  const flat = item === 'shell';
  // Damp sand: a darker patch with a wetter middle, flat on the beach.
  const damp = cyl(root, 0.3, 0.3, 0.006, 'sand', 0, 0, 0.04, 12);
  damp.scale.set(wood ? 1.35 : 1.05, 1, 0.8);
  const wet = cyl(root, 0.19, 0.19, 0.008, 'tan', 0.02, 0, 0.06, 10);
  wet.scale.set(wood ? 1.3 : 1, 1, 0.7);
  // A broken foam ring on the sea side (+z), where the last wave stopped.
  for (let i = -3; i <= 3; i++) {
    if (i === 1) continue;
    const a = i * 0.32;
    const rx = (wood ? 0.42 : 0.32) * Math.sin(a), rz = 0.3 * Math.cos(a);
    box(root, 0.11, 0.012, 0.035, 'white', rx, 0, 0.05 + rz, 0).rotation.y = -a;
  }
  // Wrack: two or three thin wisps of weed caught beside it.
  box(root, 0.16, 0.012, 0.025, 'forest', -0.27, 0, 0.12, 0).rotation.y = 0.5;
  box(root, 0.12, 0.012, 0.022, 'pine', 0.25, 0, -0.06, 0).rotation.y = -0.7;
  if (!flat) box(root, 0.09, 0.012, 0.02, 'green', -0.2, 0, -0.14, 0).rotation.y = 1.2;
  if (wood) for (const dx of [-0.07, 0.07]) box(root, 0.025, 0.006, 0.42, 'tan', dx, 0, 0.42, 0);
  // The thing itself, half sunk: about room-drop size.
  g.scale.setScalar(flat ? FIND_SIZE * 1.12 : FIND_SIZE);
  g.position.y = -0.02;
  if (item === 'old_boot') {
    // Split sole, folded cuff, dark open top and kelp tangled in the laces.
    box(g, 0.92, 0.1, 0.46, 'outline', 0, 0, 0, 0);
    box(g, 0.85, 0.22, 0.42, 'walnut', 0, 0.08, 0);
    box(g, 0.43, 0.46, 0.42, 'oak', -0.21, 0.21, 0, 0);
    box(g, 0.54, 0.15, 0.52, 'tan', -0.22, 0.56, 0, 0);
    box(g, 0.38, 0.02, 0.36, 'outline', -0.22, 0.705, 0, 0);
    for (const y of [0.31, 0.44]) box(g, 0.13, 0.054, 0.44, 'sand', -0.03, y, 0, 0);
    box(g, 0.09, 0.33, 0.06, 'green', -0.3, 0.25, 0.23, 0).rotation.z = 0.22;
  } else if (item === 'cork_float') {
    // The cork has rolled onto its side. A white band separates the painted cap from the bare cork.
    const bob = new THREE.Group();
    g.add(bob);
    bob.position.y = 0.34;
    bob.rotation.z = -1.32;
    cyl(bob, 0.045, 0.04, 1.17, 'walnut', 0, -0.53, 0, 6);
    cyl(bob, 0.32, 0.14, 0.32, 'tan', 0, -0.32, 0, 9);
    cyl(bob, 0.34, 0.34, 0.09, 'white', 0, -0.045, 0, 9);
    cyl(bob, 0.15, 0.32, 0.28, 'red', 0, 0.045, 0, 9);
    cyl(bob, 0.064, 0.064, 0.16, 'red', 0, 0.53, 0, 6);
    ball(bob, 0.055, 'white', -0.19, 0.14, 0.16, 0);
  } else if (wood) {
    cyl(g, 0.2, 0.17, 1.24, 'oak', 0, -0.43, 0, 7).rotation.z = -Math.PI / 2;
    cyl(g, 0.15, 0.15, 0.035, 'sand', 0.62, 0.17, 0, 7).rotation.z = -Math.PI / 2;
    cyl(g, 0.09, 0.14, 0.49, 'tan', -0.26, 0.06, -0.14, 6).rotation.set(-0.88, 0, 0.58);
    box(g, 0.72, 0.07, 0.1, 'sand', 0.16, 0.325, 0.06, 0);
    box(g, 0.8, 0.05, 0.07, 'walnut', -0.1, 0.16, 0.16, 0);
    box(g, 0.1, 0.06, 0.27, 'green', -0.07, 0.355, 0, 0);
    box(g, 0.1, 0.22, 0.06, 'green', -0.07, 0.16, 0.16, 0).rotation.x = -0.52;
  } else {
    // Coral scallop, with a darker lip showing between the cream-tipped ribs.
    for (let i = -3; i <= 3; i++) {
      const a = i * 0.33;
      const x = Math.sin(a), z = -Math.cos(a);
      const h = 0.23 - Math.abs(i) * 0.026;
      box(g, 0.23, h, 0.67, i % 2 ? 'rose' : 'clay', x * 0.38, 0.015, 0.3 + z * 0.38, 0).rotation.y = -a;
      box(g, 0.18, 0.046, 0.14, 'skin', x * 0.65, h - 0.008, 0.3 + z * 0.65, 0).rotation.y = -a;
    }
    ball(g, 0.14, 'cream', 0, 0.18, 0.2, 1);
    box(g, 0.36, 0.16, 0.17, 'rust', 0, 0.04, 0.35, 0);
  }
  g.rotation.y = wood ? -0.53 : flat ? 0.31 : item === 'old_boot' ? -0.18 : 0.6;
  return root;
}

/** A small soft halo on the sand under each revealed find, with a slow gentle pulse (owner 17 Dec: drop-sized finds may glow).
 *  Normal blending, unlit: it reads on day sand, night sand and snow. Rarer finds glow in their rank colour. */
export const GLOW_RADIUS = 0.6;
export function createFindGlow() {
  const size = 32;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const r = Math.hypot(x + 0.5 - size / 2, y + 0.5 - size / 2) / (size / 2);
    data.set([255, 255, 255, Math.round(255 * Math.min(1, Math.max(0, 1 - r) * 1.7))], (y * size + x) * 4);
  }
  const map = new THREE.DataTexture(data, size, size);
  map.magFilter = map.minFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  const geo = new THREE.PlaneGeometry(GLOW_RADIUS * 2, GLOW_RADIUS * 2);
  geo.rotateX(-Math.PI / 2);
  const discs = new Map<ThingId, THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>>();
  const STRENGTH = 0.75;
  return {
    hideAll() {
      for (const d of discs.values()) d.visible = false;
    },
    place(root: THREE.Object3D, item: ThingId, x: number, z: number) {
      let d = discs.get(item);
      if (!d) {
        const { rank } = getMaterialType(item);
        // Warm for common finds. Rare is navy in the UI, which would read as a shadow: its light sister, sky, on the sand.
        const color = rank === 'common' ? hex('orange') : rank === 'rare' ? hex('sky') : PALETTE[RANK_COLORS[rank]]!;
        d = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, map, transparent: true, opacity: STRENGTH, depthWrite: false, toneMapped: false }));
        d.name = 'glow';
        d.visible = false;
        root.add(d);
        discs.set(item, d);
      }
      d.position.set(x, 0.022, z);
    },
    show(item: ThingId) {
      const d = discs.get(item);
      if (d) d.visible = true;
    },
    hide(item: ThingId) {
      const d = discs.get(item);
      if (d) d.visible = false;
    },
    /** Not called with reduced motion: the halo then stays still at full strength. */
    update(t: number) {
      let k = 0;
      for (const d of discs.values()) {
        const wave = 0.5 + 0.5 * Math.sin(t * 1.8 + k++ * 1.3);
        d.material.opacity = STRENGTH * (0.7 + 0.3 * wave);
        d.scale.setScalar(0.92 + 0.14 * wave);
      }
    },
    dispose() {
      for (const d of discs.values()) d.material.dispose();
      geo.dispose();
      map.dispose();
    },
  };
}
