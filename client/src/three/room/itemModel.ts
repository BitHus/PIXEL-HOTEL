// 3D: a small model of a drink (a vessel by drink family) or a dish (a bowl or a plate with the dish's shape), coloured by the item, and the
// waiter's oval tray. Used on tables, the tray and order markers. The builds live in tavern/carryModels3d.ts (chunky round, 3 Dec);
// these two names stay for the callers. Tankard ~0.27 high, plate 0.4 wide, tray 0.8 x 0.56.
import type * as THREE from 'three';
import type { MaterialId } from '@pixel-hotel/shared';
import { carryModel, waiterTray } from '../tavern/carryModels3d.ts';

export function itemModel(item: MaterialId): THREE.Group {
  return carryModel(item);
}

/** The waiter's oval wooden tray. One Group (ownAvatar keeps it as the first child). */
export function trayModel(): THREE.Group {
  return waiterTray();
}
