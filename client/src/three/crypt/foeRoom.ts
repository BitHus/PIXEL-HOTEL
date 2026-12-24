// SEE WHO STRIKES (24 Dec), draw only: bodies that the rule lets stand on one spot are DRAWN a little apart, so four foes are four outlines
// and not one heap. The rule's places, reaches and circles stay as they are. A foe that is making its blow never gives way: it is drawn
// exactly where its danger shape says it stands. Pure: no THREE, no clock.

export interface FoeBody {
  /** The rule's place (world units). */
  x: number;
  z: number;
  /** Stands still for this: it is winding up, leaping or diving. */
  fixed: boolean;
  /** It flies: it keeps further off, and may be drawn further from its place (a bat hung over the doll's face). */
  air?: boolean;
}

/** Wanted distance between two drawn middles, and between a foe and the doll (units; the doll is about 0.6 wide). */
export const FOE_ROOM = 0.95;
export const DOLL_ROOM = 0.85;
/** A body is never drawn further than this from where the rule has it (units). */
export const FOE_SHIFT_MAX = 0.42;
export const AIR_ROOM = 1.25;
export const AIR_SHIFT_MAX = 0.75;
const PASSES = 6;

/** The shift (x, z) of every body, in the same order. `free` = may a body stand there (floor, no wall or crate). */
export function foeShifts(bodies: readonly FoeBody[], doll: { x: number; z: number }, free: (x: number, z: number) => boolean): { x: number; z: number }[] {
  const out = bodies.map((b) => ({ x: b.x, z: b.z }));
  for (let pass = 0; pass < PASSES; pass++) {
    for (let i = 0; i < out.length; i++) {
      const a = out[i]!;
      if (!bodies[i]!.fixed) push(a, doll, bodies[i]!.air ? AIR_ROOM : DOLL_ROOM, 1, i);
      for (let j = i + 1; j < out.length; j++) {
        const [fa, fb] = [bodies[i]!.fixed, bodies[j]!.fixed];
        if (fa && fb) continue;
        const b = out[j]!;
        const before = { x: a.x, z: a.z };
        if (!fa) push(a, b, FOE_ROOM, fb ? 1 : 0.5, i + j);
        if (!fb) push(b, before, FOE_ROOM, fa ? 1 : 0.5, i + j + 1);
      }
    }
    // Held on the leash every pass, so the others can still make room for one that has no more.
    out.forEach((o, i) => {
      const b = bodies[i]!;
      const d = Math.hypot(o.x - b.x, o.z - b.z);
      const max = b.air ? AIR_SHIFT_MAX : FOE_SHIFT_MAX;
      if (d > max) {
        o.x = b.x + ((o.x - b.x) / d) * max;
        o.z = b.z + ((o.z - b.z) / d) * max;
      }
    });
  }
  return out.map((o, i) => {
    const b = bodies[i]!;
    const [dx, dz] = [o.x - b.x, o.z - b.z];
    if (free(o.x, o.z)) return { x: dx, z: dz };
    if (free(o.x, b.z)) return { x: dx, z: 0 };
    if (free(b.x, o.z)) return { x: 0, z: dz };
    return { x: 0, z: 0 };
  });
}

/** Moves a away from b to `room`, a's `share` of the way. Two on one spot part along a direction of their own (`n`). */
function push(a: { x: number; z: number }, b: { x: number; z: number }, room: number, share: number, n: number): void {
  let dx = a.x - b.x;
  let dz = a.z - b.z;
  const d = Math.hypot(dx, dz);
  if (d >= room) return;
  if (d < 1e-3) {
    dx = Math.cos(n * 2.4);
    dz = Math.sin(n * 2.4);
  } else {
    dx /= d;
    dz /= d;
  }
  a.x += dx * (room - d) * share;
  a.z += dz * (room - d) * share;
}
