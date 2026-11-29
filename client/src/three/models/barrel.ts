// 3D furniture: the shared barrel (also used loose by world.ts outside the door).
import * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import { box, cyl } from '../kit.ts';

/** A cosy bellied barrel, 0.9 tall at s = 1, bottom at y. */
export function barrel(g: THREE.Object3D, x = 0, y = 0, z = 0, s = 1, wood: PaletteName = 'oak', hoop: PaletteName = 'dusk'): THREE.Group {
  const b = new THREE.Group();
  cyl(b, 0.33, 0.33, 0.3, wood, 0, 0.3, 0, 12).scale.set(1.18, 1, 1.18);
  cyl(b, 0.39, 0.32, 0.3, wood, 0, 0, 0, 12);
  cyl(b, 0.32, 0.39, 0.3, wood, 0, 0.6, 0, 12);
  for (const hy of [0.1, 0.74]) cyl(b, 0.395, 0.395, 0.07, hoop, 0, hy, 0, 12);
  cyl(b, 0.27, 0.27, 0.03, 'clay', 0, 0.9, 0, 12);
  box(b, 0.07, 0.07, 0.16, 'gold', 0, 0.28, 0.42, 0);
  b.position.set(x, y, z);
  b.scale.setScalar(s);
  g.add(b);
  return b;
}
