// NOTHING HIDES YOU (PLAN-BUILD-ORDER 4.1): the pure decision "does this box stand between the camera and the avatar". No three.js.
// Units = build cells. The camera looks down at ISO_PITCH from the ground direction g (unit, from the target to the camera).
import { ISO_PITCH } from './isoCamera.ts';

export interface Box3u {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

/** Height of the point on the avatar that must stay visible (chest). */
export const OCCLUDE_AVATAR_Y = 0.9;
/** Pieces lower than this (rugs, flat decor) never hide anyone. */
export const OCCLUDE_MIN_HEIGHT = 0.45;
/** A hit closer than this along the view ray is the avatar's own seat or counter, not something in front of it. */
export const OCCLUDE_NEAR = 0.2;
/** Seen from the camera the item must reach past this distance (units) to count; farther than the room is never in front. */
export const OCCLUDE_FAR = 12;

/**
 * TABLE FADE FIX (4 Dec): a part narrower than this on BOTH x and z (a candle, its flame, a mug, a pole) cannot hide a chest-wide avatar.
 * Before, the fade tested the whole model's box, so the tavern table's 0.33-wide candle flame (top 1.42) made the full 2 x 1 table a
 * 1.42-high block, and it went see-through at many camera turns although its top (0.82) is below the chest.
 */
export const OCCLUDE_MIN_SPAN = 0.4;

/** True when this part of a piece can hide the avatar's chest: it reaches above the chest (the view ray only rises) and is wide enough. */
export function canOcclude(part: Box3u): boolean {
  return part.maxY > OCCLUDE_AVATAR_Y && part.maxY - part.minY >= 0.02 && Math.max(part.maxX - part.minX, part.maxZ - part.minZ) >= OCCLUDE_MIN_SPAN;
}

/** The parts (world boxes of a piece's meshes) the fade tests: only those that can hide the avatar (canOcclude). Empty = never fades. */
export function occluderBoxes(parts: readonly Box3u[]): Box3u[] {
  return parts.filter(canOcclude);
}

/** A piece already see-through stays so until the ray misses its box grown by this much on x and z (units): no flicker at the edge. */
export const FADE_HOLD_GROW = 0.12;
/** At most one change of the see-through set per this long (ms): at most 2 rebuilds of the tall batch a second. */
export const FADE_REBUILD_MS = 500;
/** The fade check runs again only after the avatar moved this far (units) or the camera's ground direction this much (vector length). */
export const FADE_SCAN_MOVE = 0.05;
export const FADE_SCAN_TURN = 0.01;
/** The working pieces of the bar: never see-through while the avatar works behind the bar or in the kitchen (tester 2 Dec evening). */
export const FADE_KEEP_BEHIND_BAR: ReadonlySet<string> = new Set(['bar', 'counter', 'counter_ext', 'register', 'tap_stand', 'food_counter', 'serving_hatch']);

/** One slab of the ray test; returns the narrowed [near, far] in the scratch pair, or false when the ray misses this axis. */
const span = { near: 0, far: 0 };
function slab(o: number, d: number, lo: number, hi: number): boolean {
  if (Math.abs(d) < 1e-9) return o >= lo && o <= hi;
  let t0 = (lo - o) / d;
  let t1 = (hi - o) / d;
  if (t0 > t1) {
    const t = t0;
    t0 = t1;
    t1 = t;
  }
  if (t0 > span.near) span.near = t0;
  if (t1 < span.far) span.far = t1;
  return span.near <= span.far;
}

/**
 * True when the box blocks the line from the avatar's chest to the camera. g = unit ground direction target -> camera. `grow` widens the
 * box on x and z (the hold test of a piece already faded). Scalar maths only: no arrays or objects per call (REVIEW 2 DEC M3).
 */
export function occludesAvatar(box: Box3u, avatar: { x: number; z: number }, g: { x: number; z: number }, pitch: number = ISO_PITCH, grow = 0, y = OCCLUDE_AVATAR_Y): boolean {
  if (box.maxY - box.minY < OCCLUDE_MIN_HEIGHT) return false;
  // The ray: P(s) = (ax + gx*cos*s, y + sin*s, az + gz*cos*s); slab test on the three axes (y = the chest unless a caller asks another height).
  const c = Math.cos(pitch);
  span.near = -Infinity;
  span.far = Infinity;
  if (!slab(avatar.x, g.x * c, box.minX - grow, box.maxX + grow)) return false;
  if (!slab(y, Math.sin(pitch), box.minY, box.maxY)) return false;
  if (!slab(avatar.z, g.z * c, box.minZ - grow, box.maxZ + grow)) return false;
  return span.near > OCCLUDE_NEAR && span.near < OCCLUDE_FAR;
}

/** HYSTERESIS: a piece starts fading when the ray hits its box, and stops only when the ray misses the box grown by FADE_HOLD_GROW. */
export function fadeWanted(was: boolean, box: Box3u, avatar: { x: number; z: number }, g: { x: number; z: number }, pitch: number = ISO_PITCH): boolean {
  return occludesAvatar(box, avatar, g, pitch, was ? FADE_HOLD_GROW : 0);
}

/** fadeWanted over a piece's occluder parts (occluderBoxes): it fades when any of them blocks the line (same hysteresis). */
export function fadeWantedParts(was: boolean, parts: readonly Box3u[], avatar: { x: number; z: number }, g: { x: number; z: number }, pitch: number = ISO_PITCH): boolean {
  for (const b of parts) if (fadeWanted(was, b, avatar, g, pitch)) return true;
  return false;
}

/** A prep top is thin and just below the chest ray. Check the waist against the
 * broad work surface, ignoring small things like fruit on the cutting board. */
export function prepTableHidesBody(was: boolean, parts: readonly Box3u[], avatar: { x: number; z: number }, g: { x: number; z: number }): boolean {
  for (const p of parts) {
    if (Math.max(p.maxX - p.minX, p.maxZ - p.minZ) < 1) continue;
    if (occludesAvatar({ ...p, minY: 0 }, avatar, g, ISO_PITCH, was ? FADE_HOLD_GROW : 0, 0.44)) return true;
  }
  return false;
}

/** True when the fade check must run again: the avatar or the camera direction moved since the last check (a NaN `last` = never checked). */
export function fadeScanDue(last: { x: number; z: number; gx: number; gz: number }, avatar: { x: number; z: number }, g: { x: number; z: number }): boolean {
  return !(Math.hypot(avatar.x - last.x, avatar.z - last.z) < FADE_SCAN_MOVE && Math.hypot(g.x - last.gx, g.z - last.gz) < FADE_SCAN_TURN);
}

/** A working bar piece never fades while the avatar is behind the bar (staff zone) or in the kitchen annex. */
export function fadeKept(typeId: string, avatarBehindBar: boolean): boolean {
  return avatarBehindBar && FADE_KEEP_BEHIND_BAR.has(typeId);
}
