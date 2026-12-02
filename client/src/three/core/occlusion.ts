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

/** True when the box blocks the line from the avatar's chest to the camera. g = unit ground direction target -> camera. */
export function occludesAvatar(box: Box3u, avatar: { x: number; z: number }, g: { x: number; z: number }, pitch: number = ISO_PITCH): boolean {
  if (box.maxY - box.minY < OCCLUDE_MIN_HEIGHT) return false;
  // The ray: P(s) = (ax + gx*cos*s, ay + sin*s, az + gz*cos*s); slab test on the three axes.
  const c = Math.cos(pitch);
  const d: number[] = [g.x * c, Math.sin(pitch), g.z * c];
  const o: number[] = [avatar.x, OCCLUDE_AVATAR_Y, avatar.z];
  const lo: number[] = [box.minX, box.minY, box.minZ];
  const hi: number[] = [box.maxX, box.maxY, box.maxZ];
  let near = -Infinity;
  let far = Infinity;
  for (let i = 0; i < 3; i++) {
    const di = d[i] as number;
    const oi = o[i] as number;
    if (Math.abs(di) < 1e-9) {
      if (oi < (lo[i] as number) || oi > (hi[i] as number)) return false;
      continue;
    }
    let t0 = ((lo[i] as number) - oi) / di;
    let t1 = ((hi[i] as number) - oi) / di;
    if (t0 > t1) [t0, t1] = [t1, t0];
    near = Math.max(near, t0);
    far = Math.min(far, t1);
    if (near > far) return false;
  }
  return near > OCCLUDE_NEAR && near < OCCLUDE_FAR;
}
