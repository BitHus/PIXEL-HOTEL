// 3D: a small model of a drink (a mug) or a dish (a plate with food), coloured by the item. Used on tables, the tray and order markers.
import * as THREE from 'three';
import { isDrinkId, type MaterialId } from '@pixel-hotel/shared';
import { itemColor } from '../core/itemColor.ts';
import { ball, box, cyl } from '../kit.ts';

export function itemModel(item: MaterialId): THREE.Group {
  const g = new THREE.Group();
  const color = new THREE.Color(itemColor(item));
  const fill = new THREE.MeshStandardMaterial({ color, roughness: 0.6 });
  if (isDrinkId(item)) {
    cyl(g, 0.11, 0.1, 0.22, 'oak');
    cyl(g, 0.1, 0.1, 0.03, fill, 0, 0.2, 0);
    box(g, 0.05, 0.13, 0.05, 'walnut', 0.14, 0.04, 0);
  } else {
    cyl(g, 0.2, 0.17, 0.04, 'cream', 0, 0, 0, 16);
    ball(g, 0.1, fill, 0, 0.07, 0).scale.y = 0.6;
  }
  return g;
}
