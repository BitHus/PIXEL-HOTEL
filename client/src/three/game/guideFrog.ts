// U15 THE GUIDE FROG (owner 18 Dec: "a frog or another creature", not the tavern cat, not a Travellers Rest copy): the pure part. Where
// the frog sits (beside the thing to tap, on the player's side), its hops there (arcs, squash and stretch), its throat puff while it
// waits, and when it croaks. Units = 3D world units (1 = one build cell). No THREE, no DOM: tested in guideFrog.test.ts.

export interface XZ {
  x: number;
  z: number;
}

/** Longest hop (units), one hop's time and the pause between hops (ms). */
export const FROG_HOP_MAX = 0.6;
export const FROG_HOP_MS = 340;
export const FROG_HOP_GAP_MS = 90;
/** Top of the arc of a full hop (units). */
export const FROG_HOP_HEIGHT = 0.32;
/** How far from the target the frog sits (units), and where it first pops up beside the player. */
export const FROG_SEAT_GAP = 0.75;
export const FROG_START_GAP = 0.7;
/** The throat puffs every FROG_PUFF_EVERY_MS for FROG_PUFF_MS; a croak with the first puff and every FROG_CROAK_EVERY-th after. */
export const FROG_PUFF_EVERY_MS = 2600;
export const FROG_PUFF_MS = 520;
export const FROG_CROAK_EVERY = 3;
/** How many hops it takes to leave (away from the target), the last one shrinking out. */
export const FROG_LEAVE_HOPS = 2;

/** The seat: FROG_SEAT_GAP from the target toward the player (straight +x when the player stands on it). */
export function frogSeat(target: XZ, player: XZ, gap: number = FROG_SEAT_GAP): XZ {
  const dx = player.x - target.x;
  const dz = player.z - target.z;
  const d = Math.hypot(dx, dz);
  if (d < 1e-6) return { x: target.x + gap, z: target.z };
  const k = Math.min(gap, d) / d;
  return { x: target.x + dx * k, z: target.z + dz * k };
}

/** On screen the frog covers a doll, or sits hidden behind it, this near sideways and this far in front of or behind it (units). */
export const FROG_CROWD_SIDE = 0.95;
export const FROG_CROWD_FRONT = 1.6;
export const FROG_CROWD_BACK = 1.9;

/** HUD 27 DEC (tester: he sat on or behind the doll and in front of guests): true when a frog at `p` and a doll at `who` overlap in the
 *  picture. `cam` = the direction on the floor from the room to the camera (length 1). */
export function frogCrowds(p: XZ, who: XZ, cam: XZ): boolean {
  const dx = p.x - who.x;
  const dz = p.z - who.z;
  const front = dx * cam.x + dz * cam.z;
  return Math.abs(dx * cam.z - dz * cam.x) < FROG_CROWD_SIDE && front < FROG_CROWD_FRONT && front > -FROG_CROWD_BACK;
}

/** Where it pops up: beside the player, a little toward the target (so the first hop already goes the right way). */
export function frogStart(player: XZ, seat: XZ): XZ {
  const dx = seat.x - player.x;
  const dz = seat.z - player.z;
  const d = Math.hypot(dx, dz);
  if (d < 1e-6) return { x: player.x + FROG_START_GAP, z: player.z };
  // A quarter turn to the side of the way, so it never pops up inside the avatar's feet.
  return { x: player.x + (dx / d) * 0.35 + (-dz / d) * FROG_START_GAP * 0.6, z: player.z + (dz / d) * 0.35 + (dx / d) * FROG_START_GAP * 0.6 };
}

/** The landing points of the hops from `from` to `to` (each at most FROG_HOP_MAX long, all the same length); empty when already there. */
export function frogHops(from: XZ, to: XZ, max: number = FROG_HOP_MAX): XZ[] {
  const d = Math.hypot(to.x - from.x, to.z - from.z);
  if (d < 0.02) return [];
  const n = Math.max(1, Math.ceil(d / max));
  const out: XZ[] = [];
  for (let i = 1; i <= n; i++) out.push({ x: from.x + ((to.x - from.x) * i) / n, z: from.z + ((to.z - from.z) * i) / n });
  return out;
}

/** The hops of leaving: FROG_LEAVE_HOPS straight away from the target. */
export function frogLeave(at: XZ, target: XZ): XZ[] {
  const dx = at.x - target.x;
  const dz = at.z - target.z;
  const d = Math.hypot(dx, dz) || 1;
  const out: XZ[] = [];
  for (let i = 1; i <= FROG_LEAVE_HOPS; i++) out.push({ x: at.x + (dx / d) * FROG_HOP_MAX * i, z: at.z + (dz / d) * FROG_HOP_MAX * i });
  return out;
}

export interface HopPose {
  /** 0..1 along the hop (ground position). */
  along: number;
  /** Height above the floor (units). */
  lift: number;
  /** Scale: up (y) and sideways (x, z). Volume stays about the same (squash = wide, stretch = thin). */
  sy: number;
  sxz: number;
}

const CROUCH = 0.18;
const LAND = 0.82;
const ease = (u: number): number => u * u * (3 - 2 * u);

/** The pose `k` (0..1) into one hop: crouch (squash), the arc (stretched going up, back to round at the top), land (squash), settle. */
export function hopPose(k: number, height: number = FROG_HOP_HEIGHT): HopPose {
  const t = Math.min(1, Math.max(0, k));
  if (t < CROUCH) {
    const u = ease(t / CROUCH);
    return { along: 0, lift: 0, sy: 1 - 0.24 * u, sxz: 1 + 0.14 * u };
  }
  if (t < LAND) {
    const u = (t - CROUCH) / (LAND - CROUCH);
    const stretch = Math.cos(Math.PI * u); // +1 at take-off, 0 at the top, -1 coming down
    return { along: ease(u), lift: height * Math.sin(Math.PI * u), sy: 1 + 0.18 * Math.abs(stretch), sxz: 1 - 0.1 * Math.abs(stretch) };
  }
  const u = (t - LAND) / (1 - LAND);
  const squash = Math.sin(Math.PI * u); // in and back out
  return { along: 1, lift: 0, sy: 1 - 0.2 * squash, sxz: 1 + 0.12 * squash };
}

/** The throat sac's scale `ms` after the frog sat down (1 = flat; it swells to about 1.9 and back once per FROG_PUFF_EVERY_MS). */
export function throatPuff(ms: number): number {
  if (ms < 0) return 1;
  const u = (ms % FROG_PUFF_EVERY_MS) / FROG_PUFF_MS;
  return u >= 1 ? 1 : 1 + 0.9 * Math.sin(Math.PI * u);
}

/** True when the puff that starts in (prevMs, ms] comes with a croak (the first one, then every FROG_CROAK_EVERY-th). */
export function croakNow(prevMs: number, ms: number): boolean {
  if (ms < 0 || ms <= prevMs) return false;
  const a = prevMs < 0 ? -1 : Math.floor(prevMs / FROG_PUFF_EVERY_MS);
  const b = Math.floor(ms / FROG_PUFF_EVERY_MS);
  if (b === a) return false;
  return b % FROG_CROAK_EVERY === 0;
}

/** The frog's yaw to look from `at` toward `to` (three.js: yaw 0 faces +z). */
export function faceYaw(at: XZ, to: XZ): number {
  return Math.atan2(to.x - at.x, to.z - at.z);
}
