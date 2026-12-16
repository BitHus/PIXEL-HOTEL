// A4. A shallow stone fireplace on the hall side of the west wall.
// Local +z faces the room. Keep every detail inside the existing wall trim depth.
import type * as THREE from 'three';
import { cyl } from '../../kit.ts';
import { archTop, disc, slab, wallFrame } from './shellKit.ts';

export function hallHearth(west: THREE.Group, z: number, glass: THREE.Material): void {
  const g = wallFrame(west, -1, 0, 0, z);
  slab(g, 2.24, 1.47, 0.08, 'walnut', 0, 0, 0.09);
  slab(g, 1.42, 0.62, 0.04, 'night', 0, 0, 0.155);
  archTop(g, 0.71, 0.04, 'night', 0, 0.61, 0.155);
  for (const sign of [-1, 1]) {
    for (let j = 0; j < 4; j++) {
      slab(g, 0.37, 0.296, 0.15, j % 2 ? 'tan' : 'oak', sign * 0.92, 0.02 + j * 0.316, 0.172);
    }
    slab(g, 0.44, 0.12, 0.23, 'sand', sign * 0.92, 0.03, 0.174);
    slab(g, 0.4, 0.186, 0.17, 'sand', sign * 0.92, 1.284, 0.172);
  }
  // Voussoirs stand just proud of the two jambs. Seat a lighter keystone at the crown.
  for (let j = -4; j <= 4; j++) {
    const a = j * Math.PI / 9;
    const stone = slab(g, 0.26, j ? 0.26 : 0.34, 0.15, !j ? 'cream' : j % 2 ? 'tan' : 'sand', 0, 0, 0.19);
    stone.position.set(0.82 * Math.sin(a), 0.56 + 0.74 * Math.cos(a), !j ? 0.21 : j % 2 ? 0.197 : 0.19);
    stone.rotation.z = -a;
  }
  slab(g, 2.36, 0.16, 0.29, 'walnut', 0, 1.47, 0.15);
  slab(g, 2.34, 0.04, 0.04, 'oak', 0, 1.59, 0.278);
  slab(g, 1.46, 0.11, 0.21, 'dusk', 0, 0, 0.18);
  slab(g, 1.18, 0.045, 0.05, glass, 0, 0.112, 0.23);
  for (const x of [-0.48, -0.24, 0, 0.24, 0.48]) slab(g, 0.055, 0.18, 0.04, 'night', x, 0.08, 0.276);
  // A blackened iron pot and its brass hook over the flame.
  slab(g, 0.028, 0.51, 0.03, 'gold', 0, 0.78, 0.218);
  cyl(g, 0.19, 0.13, 0.23, 'dusk', 0, 0.56, 0.22, 8).scale.z = 0.38;
  slab(g, 0.42, 0.046, 0.14, 'steel', 0, 0.78, 0.22);
  for (const x of [-0.86, -0.62, 0.82]) {
    slab(g, 0.126, 0.17, 0.13, 'steel', x, 1.63, 0.18);
    slab(g, 0.14, 0.03, 0.14, 'silver', x, 1.79, 0.18);
    disc(g, 0.053, 0.04, 'steel', x + 0.075, 1.73, 0.18, 6);
  }
  slab(g, 0.11, 0.21, 0.1, 'cream', 0.48, 1.63, 0.16);
  slab(g, 0.057, 0.095, 0.055, glass, 0.48, 1.84, 0.16);
}
