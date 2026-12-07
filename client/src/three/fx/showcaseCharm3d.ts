// ICON AUDIT R5 (7 Dec): the Best-Catch Plaque's bag / Book / catalog picture. The world model is EMPTY (room/showcase3d.ts mounts the
// player's record fish on it live), so its icon baked from the model alone was a bare oval board. The icon mounts a fish at bake time:
// the SAME fish model the room puts on the plaque (game/catchShow3d.ts buildFish3d, same spot and scale), a lantern carp (orange + gold
// read well on the navy band). Only the picture: the model itself stays empty. Dev bake only (obj 'plaque:best_catch_plaque',
// `node e2e/tools/icon-bake.mjs --set=furniture --only=best_catch_plaque --live <port>`).
import * as THREE from 'three';
import { getCatchType, getFurnitureType } from '@pixel-hotel/shared';
import { ISO_YAW0 } from '../core/isoCamera.ts';
import { buildFish3d } from '../game/catchShow3d.ts';
import { furnitureModel } from '../models.ts';
import { SHOWCASE_SPOTS } from '../models/showcase.ts';

/** The fish the plaque icon shows. */
export const PLAQUE_ICON_FISH = 'lantern_carp';
/** room/showcase3d.ts mounts the fish at 0.45; the icon a third bigger, so the fish is the read at 32 px (it stays inside the board). */
const FISH_SCALE = 0.6;

/** A showcase piece with a thing on it, for its icon (null for a piece without an icon filling). */
export function showcaseIconModel(typeId: string): THREE.Group | null {
  if (typeId !== 'best_catch_plaque') return null;
  const t = getFurnitureType(typeId);
  const piece = furnitureModel(typeId, t.w, t.d);
  const at = SHOWCASE_SPOTS[typeId]?.[0];
  if (at) {
    const fish = buildFish3d(PLAQUE_ICON_FISH, getCatchType(PLAQUE_ICON_FISH).icon.colors);
    fish.scale.setScalar(FISH_SCALE);
    fish.position.set(at.x, at.y, at.z);
    piece.add(fish);
  }
  // the furniture bake turns a WALL piece most of the way to the camera (ISO_YAW0 - 0.3); the 'obj' bake adds -0.12 itself
  piece.rotation.y = ISO_YAW0 - 0.3 + 0.12;
  const g = new THREE.Group();
  g.add(piece);
  g.name = `plaque:${typeId}`;
  return g;
}
