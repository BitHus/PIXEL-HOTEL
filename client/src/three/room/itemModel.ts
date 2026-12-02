// 3D: a small model of a drink (a mug) or a dish (a plate with food), coloured by the item, and the waiter's round tray (R9: rounded
// forms instead of plain boxes). Used on tables, the tray and order markers. Mug ~ 0.22 high, plate ~ 0.4 wide, tray ~ 0.66 x 0.46.
import * as THREE from 'three';
import { isDrinkId, type MaterialId } from '@pixel-hotel/shared';
import { itemColor } from '../core/itemColor.ts';
import { ball, box, cyl, mat } from '../kit.ts';

/** A half ring (a mug handle) standing on its side: x = outward, y = height. */
function handle(g: THREE.Group, x: number, y: number): void {
  const m = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.018, 6, 10, Math.PI), mat('walnut'));
  m.rotation.z = -Math.PI / 2;
  m.position.set(x, y, 0);
  m.castShadow = true;
  g.add(m);
}

export function itemModel(item: MaterialId): THREE.Group {
  const g = new THREE.Group();
  const color = new THREE.Color(itemColor(item));
  const fill = new THREE.MeshStandardMaterial({ color, roughness: 0.6 });
  if (isDrinkId(item)) {
    // A tapered oak tankard with a dark band, the drink's colour on top under a cream foam cap, and a ring handle.
    cyl(g, 0.115, 0.095, 0.22, 'oak', 0, 0, 0, 14);
    cyl(g, 0.118, 0.112, 0.025, 'walnut', 0, 0.04, 0, 14);
    cyl(g, 0.1, 0.1, 0.02, fill, 0, 0.2, 0, 14);
    ball(g, 0.1, 'cream', 0, 0.225, 0).scale.set(1, 0.38, 1);
    handle(g, 0.112, 0.1);
  } else {
    // A plate with a rim and a dip, the dish heaped in the middle.
    cyl(g, 0.2, 0.15, 0.035, 'cream', 0, 0, 0, 18);
    cyl(g, 0.13, 0.13, 0.01, 'sand', 0, 0.032, 0, 18);
    ball(g, 0.1, fill, 0, 0.075, 0).scale.y = 0.6;
  }
  return g;
}

/** The waiter's round wooden tray: a shallow dish with a raised rim and two grip nubs. One Group (ownAvatar keeps it as the first child). */
export function trayModel(): THREE.Group {
  const g = new THREE.Group();
  const dish = new THREE.Group();
  cyl(dish, 0.33, 0.3, 0.035, 'walnut', 0, 0, 0, 20);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.022, 6, 24), mat('oak'));
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.04;
  rim.castShadow = true;
  dish.add(rim);
  dish.scale.z = 0.7; // oval 0.66 x 0.46
  g.add(dish);
  box(g, 0.08, 0.04, 0.06, 'oak', -0.36, 0.005, 0, 0.02);
  box(g, 0.08, 0.04, 0.06, 'oak', 0.36, 0.005, 0, 0.02);
  return g;
}
