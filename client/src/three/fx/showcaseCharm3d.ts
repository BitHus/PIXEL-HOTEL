// The Catch Wall's bag / Book picture. The world model is EMPTY (room/showcase3d.ts mounts the player's record fish live), so its icon mounts a
// big lantern carp the same way (room/mountedFish.ts). Only the picture: the model itself stays empty. Dev bake only (obj
// 'plaque:best_catch_plaque', `node e2e/tools/icon-bake.mjs --set=furniture --only=best_catch_plaque --live <port>`).
import * as THREE from 'three';
import { getFurnitureType } from '@pixel-hotel/shared';
import { ISO_YAW0 } from '../core/isoCamera.ts';
import { furnitureModel } from '../models.ts';
import { mountedFish } from '../room/mountedFish.ts';

/** The fish the icon shows, and its length (its species' biggest). */
export const PLAQUE_ICON_FISH = 'lantern_carp';
const ICON_CM = 60;

/** A showcase piece with a thing on it, for its icon (null for a piece without an icon filling). */
export function showcaseIconModel(typeId: string): THREE.Group | null {
  if (typeId !== 'best_catch_plaque') return null;
  const t = getFurnitureType(typeId);
  const piece = furnitureModel(typeId, t.w, t.d);
  piece.add(mountedFish(PLAQUE_ICON_FISH, ICON_CM));
  // the furniture bake turns a WALL piece most of the way to the camera (ISO_YAW0 - 0.3); the 'obj' bake adds -0.12 itself
  piece.rotation.y = ISO_YAW0 - 0.3 + 0.12;
  const g = new THREE.Group();
  g.add(piece);
  g.name = `plaque:${typeId}`;
  return g;
}
