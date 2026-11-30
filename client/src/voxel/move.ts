// VOXEL PROTOTYPE: free movement for the stick and the keys (pure; owner 30 Nov, docs/PLAN-CONTROLS-MOBS.md part A).
// The body is a small square (BODY_R each way) at a stand level y (whole blocks, the feet are in cell y). It moves per axis, so a wall
// only stops the part of the move that goes into it (WALL SLIDE). A one-block step is walked up by itself (AUTO HOP, needs head room),
// a ledge of up to MAX_DROP blocks is stepped off, a deeper drop, lava or a two-high wall stops it like a wall.
import { MAX_DROP } from './path.ts';
import { LAVA, type Realm, solid } from './world.ts';

/** Half the body's width in blocks. */
export const BODY_R = 0.3;
/** Walking speed in blocks per second at full stick (the game's 128 px/s = 4 blocks). */
export const MOVE_SPEED = 4;
/** The inner share of the stick radius that does nothing (no drift from a resting thumb). */
export const STICK_DEAD = 0.18;
/** A stick angle this close to one of the 8 directions snaps to it (straight lines are easy to hold). */
export const STICK_SNAP_RAD = (10 * Math.PI) / 180;
/** The longest piece one move is cut into (no tunnelling through a block on a slow frame). */
const SUB_STEP = 0.2;

export interface Body {
  /** Middle of the body in blocks (x right, z toward the camera at the start view). */
  x: number;
  z: number;
  /** The stand level: the feet are in block row y. */
  y: number;
}

export interface StickVec {
  /** Screen direction times strength (x right, y down), length = m. */
  x: number;
  y: number;
  /** Strength 0..1 after the dead zone. */
  m: number;
}

/** The stick's vector for a thumb dx, dy (CSS px) from its base, radius = full strength. */
export function stickVec(dx: number, dy: number, radius: number): StickVec {
  const len = Math.hypot(dx, dy);
  if (radius <= 0 || len === 0) return { x: 0, y: 0, m: 0 };
  const m = Math.min(1, Math.max(0, (len / radius - STICK_DEAD) / (1 - STICK_DEAD)));
  if (m === 0) return { x: 0, y: 0, m: 0 };
  let a = Math.atan2(dy, dx);
  const eighth = Math.PI / 4;
  const snap = Math.round(a / eighth) * eighth;
  if (Math.abs(a - snap) < STICK_SNAP_RAD) a = snap;
  return { x: Math.cos(a) * m, y: Math.sin(a) * m, m };
}

/** A floating stick's base follows a thumb that slides past the radius (it never runs out of room). */
export function dragBase(base: { x: number; y: number }, finger: { x: number; y: number }, radius: number): { x: number; y: number } {
  const d = Math.hypot(finger.x - base.x, finger.y - base.y);
  if (d <= radius) return base;
  const k = 1 - radius / d;
  return { x: base.x + (finger.x - base.x) * k, y: base.y + (finger.y - base.y) * k };
}

/** A screen direction (x right, y down) as a ground direction, given the unit vector toward the camera (only x and z are used). */
export function groundDir(sx: number, sy: number, camX: number, camZ: number): { x: number; z: number } {
  const l = Math.hypot(camX, camZ) || 1;
  const fx = -camX / l;
  const fz = -camZ / l;
  // Screen right is the forward direction turned a quarter clockwise seen from above.
  return { x: -fz * sx + fx * -sy, z: fx * sx + fz * -sy };
}

/** The block columns the body covers at (x, z). */
export function bodyColumns(x: number, z: number): [number, number][] {
  const out: [number, number][] = [];
  const x0 = Math.floor(x - BODY_R);
  const x1 = Math.floor(x + BODY_R - 1e-6);
  const z0 = Math.floor(z - BODY_R);
  const z1 = Math.floor(z + BODY_R - 1e-6);
  for (let cz = z0; cz <= z1; cz++) for (let cx = x0; cx <= x1; cx++) out.push([cx, cz]);
  return out;
}

/** The cells (at the feet level) the body covers: a block may not be placed in them or one above. */
export function bodyCells(b: Body): { x: number; y: number; z: number }[] {
  return bodyColumns(b.x, b.z).map(([x, z]) => ({ x, y: b.y, z }));
}

const open = (r: Realm, x: number, y: number, z: number): boolean => {
  const id = r.get(x, y, z);
  return !solid(id) && id !== LAVA;
};

/** The body fits at (x, z) on level y: two free cells (no block, no lava) in every column it covers. */
export function fits(r: Realm, x: number, z: number, y: number): boolean {
  for (const [cx, cz] of bodyColumns(x, z)) if (!open(r, cx, y, cz) || !open(r, cx, y + 1, cz)) return false;
  return true;
}

/** Something to stand on under at least one covered column (standing on an edge is fine). */
function supported(r: Realm, x: number, z: number, y: number): boolean {
  for (const [cx, cz] of bodyColumns(x, z)) if (solid(r.get(cx, y - 1, cz))) return true;
  return false;
}

/** The level the body stands on after moving from `from` to (x, z) at level y, or null when the move is blocked. */
export function levelAt(r: Realm, from: Body, x: number, z: number): number | null {
  const y = from.y;
  if (fits(r, x, z, y)) {
    if (supported(r, x, z, y)) return y;
    for (let d = 1; d <= MAX_DROP; d++) {
      if (!fits(r, x, z, y - d)) return null;
      if (supported(r, x, z, y - d)) return y - d;
    }
    return null;
  }
  // A one-block step: head room where it stands, and the body fits one higher with something under it.
  if (fits(r, from.x, from.z, y + 1) && fits(r, x, z, y + 1) && supported(r, x, z, y + 1)) return y + 1;
  return null;
}

/**
 * A body taken over from a path can overlap a block (halfway down a step): one level up, else the middle of its cell. Without this the
 * "stuck body moves freely" rule of moveStep would let the stick walk through that wall.
 */
export function settle(r: Realm, b: Body): Body {
  if (fits(r, b.x, b.z, b.y)) return b;
  if (fits(r, b.x, b.z, b.y + 1) && supported(r, b.x, b.z, b.y + 1)) return { ...b, y: b.y + 1 };
  const mid = { x: Math.floor(b.x) + 0.5, y: b.y, z: Math.floor(b.z) + 0.5 };
  return fits(r, mid.x, mid.z, mid.y) ? mid : b;
}

/** The stand cell a tap-walk starts from: the middle's cell, or (hanging over a ledge) the nearest covered column that holds it up. */
export function standCell(r: Realm, b: Body): { x: number; y: number; z: number } {
  let best = { x: Math.floor(b.x), y: b.y, z: Math.floor(b.z) };
  if (solid(r.get(best.x, b.y - 1, best.z))) return best;
  let bestD = Infinity;
  for (const [x, z] of bodyColumns(b.x, b.z)) {
    const d = Math.hypot(x + 0.5 - b.x, z + 0.5 - b.z);
    if (d < bestD && solid(r.get(x, b.y - 1, z))) {
      bestD = d;
      best = { x, y: b.y, z };
    }
  }
  return best;
}

function tryAxis(r: Realm, b: Body, dx: number, dz: number): Body {
  // Blocked: try a half and a quarter so the body ends close to the wall (no visible gap).
  for (const k of [1, 0.5, 0.25]) {
    const nx = b.x + dx * k;
    const nz = b.z + dz * k;
    const y = levelAt(r, b, nx, nz);
    if (y !== null) return { x: nx, y, z: nz };
  }
  return b;
}

/** Moves the body by (dx, dz) blocks with wall slide, auto hop and step-off. A body stuck in a block (one was placed in it) moves freely. */
export function moveStep(r: Realm, b: Body, dx: number, dz: number): Body {
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / SUB_STEP));
  const sx = dx / n;
  const sz = dz / n;
  let cur: Body = { ...b };
  for (let i = 0; i < n; i++) {
    if (!fits(r, cur.x, cur.z, cur.y)) {
      cur = { x: cur.x + sx, y: cur.y, z: cur.z + sz };
      continue;
    }
    if (sx !== 0) cur = tryAxis(r, cur, sx, 0);
    if (sz !== 0) cur = tryAxis(r, cur, 0, sz);
  }
  return cur;
}
