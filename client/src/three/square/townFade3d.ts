// A street block is baked together. Only the house crossing the doll's sightline fades.
import * as THREE from 'three';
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

// Baked houses use non-indexed triangles in town coordinates. Reject empty roof
// corners and gaps between posts before making even one house transparent.
const ray = new THREE.Ray();
const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), hit = new THREE.Vector3();
const AIM_MID = [0] as const;
/** While see-through, the hold margin at the wall's own edge counts too. */
const AIM_HOLD = [0, FADE_HOLD_GROW, -FADE_HOLD_GROW] as const;
/**
 * Does a wall or roof of this house cross a sightline (chest and head, at each sideways offset)? One round over the triangles for all the lines:
 * they run side by side, so a triangle that does not reach over a line sideways is out after six multiplications.
 */
export function hitsHouse(house: Pick<FadeBlock, 'range' | 'mesh'>, at: { x: number; z: number }, g: { x: number; z: number }, hold: boolean): boolean {
  const range = house.range;
  if (!range) return true;
  const p = house.mesh.geometry.getAttribute('position').array;
  const offsets = hold ? AIM_HOLD : AIM_MID;
  const reach = (hold ? FADE_HOLD_GROW : 0) + 1e-4;
  const side = at.x * g.z - at.z * g.x;
  const [low, high] = [side - reach, side + reach];
  ray.direction.set(g.x, Math.tan(ISO_PITCH), g.z).normalize();
  for (let i = range.start * 3, end = (range.start + range.count) * 3; i < end; i += 9) {
    const sa = p[i]! * g.z - p[i + 2]! * g.x;
    const sb = p[i + 3]! * g.z - p[i + 5]! * g.x;
    const sc = p[i + 6]! * g.z - p[i + 8]! * g.x;
    if ((sa < low && sb < low && sc < low) || (sa > high && sb > high && sc > high)) continue;
    a.fromArray(p, i);
    b.fromArray(p, i + 3);
    c.fromArray(p, i + 6);
    for (const offset of offsets) {
      ray.origin.set(at.x + offset * g.z, OCCLUDE_AVATAR_Y, at.z - offset * g.x);
      if (ray.intersectTriangle(a, b, c, false, hit)) return true;
      ray.origin.y = FADE_HEAD_Y;
      if (ray.intersectTriangle(a, b, c, false, hit)) return true;
    }
  }
  return false;
}

export interface FadeBlock {
  id: string;
  mesh: THREE.Mesh;
  material: THREE.Material;
  boxes: Box3u[];
  range?: { start: number; count: number };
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

// Static geometry: rescan only when the player moves or the camera turns.
// The opacity still eases every frame, even when the view is stationary.
const scans = new WeakMap<readonly FadeBlock[], { x: number; z: number; gx: number; gz: number }>();

export function stepTownFade(blocks: readonly FadeBlock[], g: { x: number; z: number }, dt: number): void {
  const still = reducedMotion();
  const last = scans.get(blocks);
  // Even a tiny final step or turn can cross a triangle edge.
  const scan = !avatar || !last || avatar.x !== last.x || avatar.z !== last.z || g.x !== last.gx || g.z !== last.gz;
  if (!avatar) scans.delete(blocks);
  else if (scan) scans.set(blocks, { x: avatar.x, z: avatar.z, gx: g.x, gz: g.z });
  for (const b of blocks) {
    if (scan) {
      // Keep the hold margin at the actual wall edge as well as on the box.
      b.hiding = avatar !== null && blockHides(b.hiding, b.boxes, avatar, g) && hitsHouse(b, avatar, g, b.hiding);
    }
    const goal = b.hiding ? FADE_OPACITY : 1;
    if (b.v !== goal) {
      b.v = still ? goal : easeRoof(b.v, goal, dt);
      const wasTransparent = b.material.transparent;
      applyRoofFade(b.mesh, b.material, b.v);
      // One draw for a solid street. Split its ranges only while a house fades.
      const materials = b.mesh.material;
      if (Array.isArray(materials) && wasTransparent !== b.material.transparent) {
        const geo = b.mesh.geometry;
        geo.clearGroups();
        if (materials.some((m) => m.transparent)) {
          for (const h of blocks) if (h.mesh === b.mesh && h.range) geo.addGroup(h.range.start, h.range.count, materials.indexOf(h.material));
        } else geo.addGroup(0, geo.getAttribute('position').count, 0);
      }
      if (b.glow) {
        // Over a half = its glass is left out (houseGlowMaterial).
        (b.glow.gone.array as Float32Array).fill(1.001 - b.v, b.glow.start, b.glow.start + b.glow.count);
        b.glow.gone.needsUpdate = true;
      }
    }
    for (const f of followers) if (f.block === b.id) applyRoofFade(f.mesh, f.material, b.v);
  }
}
