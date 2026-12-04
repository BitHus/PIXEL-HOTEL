// TM7 FOREGROUND FADE (docs/PLAN-TOWN-CITY.md 5): the town's houses are real bodies with big roofs, and some stand between the camera
// and the street. NOTHING HIDES YOU: every BLOCK of houses is one mesh with its own material; when any house of a block stands on the
// line from the avatar's chest to the camera (core/occlusion.ts fadeWanted: the rule that fades tall furniture, with its hysteresis),
// the block eases to FADE_OPACITY (realm/roofFade3d.ts easeRoof / applyRoofFade: the shaft-house pattern) and back when the way is
// clear. Under reduced motion it switches at once. The avatar's spot comes from the place (square3d.ts setTownAvatar). No rules here.
import type * as THREE from 'three';
import type { TownBuilding } from '@pixel-hotel/shared';
import { FADE_HOLD_GROW, OCCLUDE_AVATAR_Y, occludesAvatar, type Box3u } from '../core/occlusion.ts';
import { ISO_PITCH } from '../core/isoCamera.ts';
import { reducedMotion } from '../kit.ts';
import { applyRoofFade, easeRoof } from '../realm/roofFade3d.ts';

/** How see-through a block gets while it hides the avatar. */
export const FADE_OPACITY = 0.22;

let avatar: { x: number; z: number } | null = null;
/** The avatar's ground spot in cells (null = nobody on the square: every block solid). */
export function setTownAvatar(p: { x: number; z: number } | null): void {
  avatar = p;
}
export const townAvatar = (): { x: number; z: number } | null => avatar;

/** The blocks of the town data, in first-seen order: block id -> the indexes of its houses. */
export function townBlocks(buildings: readonly TownBuilding[]): Map<string, number[]> {
  const out = new Map<string, number[]>();
  buildings.forEach((b, i) => out.set(b.block, [...(out.get(b.block) ?? []), i]));
  return out;
}

/**
 * TESTER 4 DEC DAY 2 #1: the house box is the walls' footprint, but the ROOF overhangs it (eaves, jetties) and the doll's HEAD sits
 * above the chest: an avatar just behind a house corner was hidden under the eaves while the chest ray slipped past the box. The fade
 * now tests the box grown by the eave and both the chest and the head top.
 */
export const FADE_EAVE_GROW = 0.4;
export const FADE_HEAD_Y = 1.6;

/** True when a block must be see-through: one of its house boxes hides the avatar from the camera (g = unit ground direction to the
 * camera). `was` = it is see-through now (the hold margin of fadeWanted). */
export function blockHides(was: boolean, boxes: readonly Box3u[], at: { x: number; z: number } | null, g: { x: number; z: number }): boolean {
  if (!at) return false;
  const grow = FADE_EAVE_GROW + (was ? FADE_HOLD_GROW : 0);
  for (const b of boxes) {
    if (occludesAvatar(b, at, g, ISO_PITCH, grow, OCCLUDE_AVATAR_Y) || occludesAvatar(b, at, g, ISO_PITCH, grow, FADE_HEAD_Y)) return true;
  }
  return false;
}

export interface FadeBlock {
  id: string;
  mesh: THREE.Mesh;
  material: THREE.Material;
  boxes: Box3u[];
  /** Opacity now and whether the block is asked to be see-through. */
  v: number;
  hiding: boolean;
}

/** One step of every block's fade. */
export function stepTownFade(blocks: readonly FadeBlock[], g: { x: number; z: number }, dt: number): void {
  const still = reducedMotion();
  for (const b of blocks) {
    b.hiding = blockHides(b.hiding, b.boxes, avatar, g);
    const goal = b.hiding ? FADE_OPACITY : 1;
    if (b.v === goal) continue;
    b.v = still ? goal : easeRoof(b.v, goal, dt);
    applyRoofFade(b.mesh, b.material, b.v);
  }
}
