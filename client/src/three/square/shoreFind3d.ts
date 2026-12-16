import * as THREE from 'three';
import type { ThingId } from '@pixel-hotel/shared';
import { ball, box, cyl } from '../kit.ts';

/** Tiny beach versions of the bag keepsakes. Bake the whole find, including its damp sand impression, once. */
export function shoreFind(item: ThingId) {
  const root = new THREE.Group();
  const g = new THREE.Group();
  root.add(g);
  const wood = item === 'driftwood';
  const flat = item === 'shell';
  const mark = cyl(g, 0.43, 0.44, 0.012, 'tan', 0.03, 0, 0.03, 9);
  mark.scale.set(wood ? 1.65 : 1.16, 1, flat ? 0.96 : 0.64);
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
