// L2c THE CARNIVAL PET THAT FOLLOWS YOU: pure follow maths (no THREE, no clock). The pet walks the avatar's own footsteps a little way
// behind it (a breadcrumb trail), so it never cuts through a wall, a bar or a stall the avatar walked round; it eases onto its spot
// every frame (no stop-start), and a jump of the avatar (a new room, a door, the square) starts the trail again beside it.

export interface TrailPoint {
  x: number;
  y: number;
  z: number;
}

/** A new trail point only after the avatar moved this far (units). */
export const TRAIL_STEP = 0.06;
/** The trail never holds more than this length (units). */
export const TRAIL_MAX = 4;
/** How far behind the avatar, along its footsteps, the pet keeps (units). */
export const FOLLOW_GAP = 0.95;
/** A move longer than this in one frame is a jump (a new room, a door): the trail starts again (units). */
export const JUMP = 2.5;

const dist = (a: TrailPoint, b: TrailPoint): number => Math.hypot(a.x - b.x, a.z - b.z);

/** Adds the avatar's position to the trail (newest last). A jump starts a new trail; returns 'jump' then, else 'ok'. */
export function pushTrail(trail: TrailPoint[], p: TrailPoint): 'jump' | 'ok' {
  const last = trail[trail.length - 1];
  if (!last || dist(last, p) > JUMP) {
    trail.length = 0;
    trail.push({ ...p });
    return last ? 'jump' : 'ok';
  }
  if (dist(last, p) < TRAIL_STEP) {
    last.y = p.y; // standing on a step: keep the height true
    return 'ok';
  }
  trail.push({ ...p });
  // Drop the oldest points beyond TRAIL_MAX of length.
  let len = 0;
  for (let i = trail.length - 1; i > 0; i--) {
    len += dist(trail[i]!, trail[i - 1]!);
    if (len > TRAIL_MAX) {
      trail.splice(0, i - 1);
      break;
    }
  }
  return 'ok';
}

/** The point `back` units behind the newest trail point, measured along the trail (the oldest point when the trail is shorter). */
export function trailPoint(trail: readonly TrailPoint[], back: number): TrailPoint | null {
  if (trail.length === 0) return null;
  let left = back;
  for (let i = trail.length - 1; i > 0; i--) {
    const a = trail[i]!;
    const b = trail[i - 1]!;
    const d = dist(a, b);
    if (d >= left && d > 0) {
      const k = left / d;
      return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k };
    }
    left -= d;
  }
  return { ...trail[0]! };
}

/** A pet on its feet never stands nearer to the avatar than this (units): half a fox and half a doll. */
export const KEEP_OFF = 0.8;

/**
 * Where a walking pet stands. The trail alone may lead right under the avatar (just arrived, or walked back over its own footsteps). Too near
 * = out to KEEP_OFF: on along its own side when that is beside or behind the avatar, else behind its shoulder. Never in front: there is the
 * water while you fish, or the thing you work at.
 */
export function keepOff(goal: { x: number; z: number }, avatar: { x: number; z: number }, yaw: number): { x: number; z: number } {
  const dx = goal.x - avatar.x;
  const dz = goal.z - avatar.z;
  const d = Math.hypot(dx, dz);
  if (d >= KEEP_OFF) return goal;
  const ahead = dx * Math.sin(yaw) + dz * Math.cos(yaw);
  if (d > 0.2 && ahead <= 0) return { x: avatar.x + (dx / d) * KEEP_OFF, z: avatar.z + (dz / d) * KEEP_OFF };
  const a = yaw + Math.PI * 0.75;
  return { x: avatar.x + Math.sin(a) * KEEP_OFF, z: avatar.z + Math.cos(a) * KEEP_OFF };
}

/** Frame-rate independent easing of `cur` toward `target` (rate per second; higher = snappier). */
export function easeToward(cur: number, target: number, dt: number, rate: number): number {
  return target + (cur - target) * Math.exp(-rate * Math.max(0, dt));
}
