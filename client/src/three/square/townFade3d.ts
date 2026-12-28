// TM7 FOREGROUND FADE (docs/PLAN-TOWN-CITY.md 5): the town's houses are real bodies with big roofs, and some stand between the camera
// and the street. NOTHING HIDES YOU: every BLOCK of houses is one mesh with its own material; when any house of a block stands on the
// line from the avatar's chest to the camera (core/occlusion.ts fadeWanted: the rule that fades tall furniture, with its hysteresis),
// the block eases to FADE_OPACITY (realm/roofFade3d.ts easeRoof / applyRoofFade: the shaft-house pattern) and back when the way is
// clear. Under reduced motion it switches at once. The avatar's spot comes from the place (square3d.ts setTownAvatar). No rules here.
import type * as THREE from 'three';
import { BUILD_CELL, squareArrival, type TownBuilding } from '@pixel-hotel/shared';
import { FADE_HOLD_GROW, OCCLUDE_AVATAR_Y, occludesAvatar, type Box3u } from '../core/occlusion.ts';
import { guideTarget } from '../core/worldMarkStore.ts';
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

/** The guide's spot (the lit door) is worth looking through a house for while it is this near the avatar (cells): on the same screen. */
export const GUIDE_FADE_CELLS = 16;
/** PLAY TEST 28 DEC: in a turned view the guide's ring lay on the blind back wall of the tavern: the house in front of the spot the guide
 *  points at is see-through too, so you see the door. `spot` null (no guide, no avatar) = nothing. */
export function guideHides(was: boolean, boxes: readonly Box3u[], at: { x: number; z: number } | null, spot: { x: number; z: number } | null, g: { x: number; z: number }): boolean {
  if (!at || !spot || Math.hypot(at.x - spot.x, at.z - spot.z) > GUIDE_FADE_CELLS + (was ? 1 : 0)) return false;
  return blockHides(was, boxes, spot, g);
}

/** SQ2 ARCH ROOFS: while the avatar stands within this many cells of the arch arrival, ... */
export const ARCH_FADE_AVATAR_CELLS = 3;
/** ... every block with a house on the camera side of it within this many cells (box edge, on the ground) is see-through too.
 * TESTER 19 DEC R3 M6: the arrival moved 4 rows north out of the gatehouse (row 28); the guard and gate keeper's houses now stand 5.4
 * cells away (were 1.4), so 6 keeps the same two blocks fading. */
export const ARCH_FADE_CELLS = 6;

/**
 * SQ2 (the first view looks north up Gate street): the house roofs by the arch stand between the camera and the street you arrive on
 * and frame the picture with big dark wedges. While you are near the arrival (`arrival`, cells) the blocks in front of you there fade.
 * `was` = see-through now (a half-cell hold so the edge never flickers).
 */
export function archFade(was: boolean, boxes: readonly Box3u[], at: { x: number; z: number } | null, arrival: { x: number; z: number }, g: { x: number; z: number }): boolean {
  if (!at) return false;
  const hold = was ? 0.5 : 0;
  if (Math.hypot(at.x - arrival.x, at.z - arrival.z) > ARCH_FADE_AVATAR_CELLS + hold) return false;
  for (const b of boxes) {
    // In front = the box's middle lies on the camera's side of the avatar.
    const cx = (b.minX + b.maxX) / 2 - at.x;
    const cz = (b.minZ + b.maxZ) / 2 - at.z;
    if (cx * g.x + cz * g.z <= 0) continue;
    const dx = Math.max(b.minX - at.x, 0, at.x - b.maxX);
    const dz = Math.max(b.minZ - at.z, 0, at.z - b.maxZ);
    if (Math.hypot(dx, dz) <= ARCH_FADE_CELLS + hold) return true;
  }
  return false;
}

/** The arch arrival in cells (world units), the spot archFade measures from. */
const arrivalCells = (): { x: number; z: number } => {
  const a = squareArrival();
  return { x: a.x / BUILD_CELL, z: a.y / BUILD_CELL };
};

export interface FadeBlock {
  id: string;
  mesh: THREE.Mesh;
  material: THREE.Material;
  boxes: Box3u[];
  /** Opacity now and whether the block is asked to be see-through. */
  v: number;
  hiding: boolean;
  /** The block's own stretch of the town's glow mesh (lantern glass, lit windows): its aGone vertices fade with the house. */
  glow?: { gone: THREE.BufferAttribute; start: number; count: number };
}

/** A mesh that hangs on a block's house but is not part of its baked mesh (the tavern's word boards): it fades with the block. */
export interface BlockFollower {
  block: string;
  mesh: THREE.Mesh;
  material: THREE.Material;
}
const followers = new Set<BlockFollower>();
/** Returns the undo. */
export function followTownBlock(f: BlockFollower): () => void {
  followers.add(f);
  return () => void followers.delete(f);
}

/** One step of every block's fade. */
export function stepTownFade(blocks: readonly FadeBlock[], g: { x: number; z: number }, dt: number): void {
  const still = reducedMotion();
  const arrival = arrivalCells();
  const spot = guideTarget();
  for (const b of blocks) {
    b.hiding = blockHides(b.hiding, b.boxes, avatar, g) || archFade(b.hiding, b.boxes, avatar, arrival, g) || guideHides(b.hiding, b.boxes, avatar, spot, g);
    const goal = b.hiding ? FADE_OPACITY : 1;
    if (b.v !== goal) {
      b.v = still ? goal : easeRoof(b.v, goal, dt);
      applyRoofFade(b.mesh, b.material, b.v);
      if (b.glow) {
        // Over a half = its glass is left out (houseGlowMaterial).
        (b.glow.gone.array as Float32Array).fill(1.001 - b.v, b.glow.start, b.glow.start + b.glow.count);
        b.glow.gone.needsUpdate = true;
      }
    }
    for (const f of followers) if (f.block === b.id) applyRoofFade(f.mesh, f.material, b.v);
  }
}
