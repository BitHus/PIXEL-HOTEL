// FV10 CROWS ON THE FIELD, the PURE part (docs/PLAN-FARM-REVIVAL-4DEC.md FV10, the cosmetic half: "crows land on fields"). A few
// crows drop in on a FIELD of food crops on your land while you are away from it, peck between the rows and burst up cawing when you
// walk up (Stardew / Travellers Rest pattern), then come back a while later once you have left. Look only: they never eat, hurt or
// change a crop, nothing is saved, no rule. A field = a food crop with at least CROW_FIELD_MIN - 1 other food crops within 2 columns.
// Which crops they pick changes every CROW_VISIT_MS (hash of land seed + visit), some visits none. Night and rain = no crows.
// Reduced motion = they sit still and never fly. No three.js, no clock: time comes in. The 3D side is fieldCrows3d.ts.
import { isFoodSeed, type SeedId } from '@pixel-hotel/shared';
import type { CritterPart } from './critterPlan.ts';
import { critterHash } from './critterPlan.ts';

/** At most this many crows at once. */
export const CROW_MAX = 3;
/** Crows sit only on fields within this many columns of the avatar. */
export const CROW_NEAR_R = 14;
/** A field = this many food crops close together (the crop itself included). */
export const CROW_FIELD_MIN = 4;
/** Two crows never pick crops closer than this (columns). */
export const CROW_SPACING = 2;
/** The avatar within this many blocks = the crows burst up. */
export const CROW_FLEE_R = 3.5;
/** A crow that flew off (or has not come yet) only lands while the avatar is at least this far. */
export const CROW_SETTLE_R = 7;
/** A crow taking off scares every crow within this many blocks of it (the flock goes up together). */
export const CROW_FLOCK_R = 4;
/** The take-off flight and the landing glide (ms). */
export const CROW_FLY_MS = 1300;
export const CROW_LAND_MS = 900;
/** After a flight a crow stays away this long, plus up to CROW_AWAY_JITTER_MS by its hash. */
export const CROW_AWAY_MS = 14_000;
export const CROW_AWAY_JITTER_MS = 8_000;
/** The first landing waits up to this long by its hash (they do not all drop in at once). */
export const CROW_FIRST_MS = 4_000;
/** The picked crops change every this many ms (a visit); a visit has crows with CROW_VISIT_CHANCE. */
export const CROW_VISIT_MS = 20 * 60_000;
export const CROW_VISIT_CHANCE = 0.7;
/** How far a crow flies off (blocks) and how high it climbs. */
export const CROW_FLY_DIST = 9;
export const CROW_FLY_UP = 5;

/** A plant of the land: its HOST block (RealmState.plants key) and seed. */
export interface CrowPlant {
  x: number;
  y: number;
  z: number;
  seed: SeedId;
}

/** Where a crow sits: between the crops at a corner of its crop's cell (the crop model fills the cell middle). */
export interface CrowSpot {
  id: string;
  x: number;
  y: number;
  z: number;
  /** 0..1 stable hash (idle phase, facing, jitter). */
  k: number;
}

/** The crow model: blocky, ink black with a slate sheen, a gold beak; front = +z, feet at y 0. */
export const CROW_PARTS: readonly CritterPart[] = [
  { x: 0, y: 0.13, z: 0, sx: 0.15, sy: 0.14, sz: 0.24, pal: 'ink' },
  { x: 0, y: 0.25, z: 0.11, sx: 0.12, sy: 0.11, sz: 0.11, pal: 'ink', role: 'head' },
  { x: 0, y: 0.24, z: 0.2, sx: 0.04, sy: 0.04, sz: 0.08, pal: 'gold', role: 'head' },
  { x: 0, y: 0.17, z: -0.17, sx: 0.09, sy: 0.03, sz: 0.13, pal: 'night', rx: -0.35 },
  { x: -0.09, y: 0.15, z: -0.02, sx: 0.03, sy: 0.09, sz: 0.18, pal: 'slate', role: 'wingL' },
  { x: 0.09, y: 0.15, z: -0.02, sx: 0.03, sy: 0.09, sz: 0.18, pal: 'slate', role: 'wingR' },
  { x: -0.035, y: 0.03, z: 0.02, sx: 0.025, sy: 0.06, sz: 0.025, pal: 'night' },
  { x: 0.035, y: 0.03, z: 0.02, sx: 0.025, sy: 0.06, sz: 0.025, pal: 'night' },
];
/** Room the crows need in an instanced box mesh. */
export const CROW_PARTS_MAX = CROW_MAX * CROW_PARTS.length;

/** The visit number of a time (ms). */
export const crowVisitOf = (now: number): number => Math.floor(now / CROW_VISIT_MS);

/**
 * crowSpots: where the crows of this visit sit around (cx, cz): food crops of a field within CROW_NEAR_R, lowest hash first, at least
 * CROW_SPACING apart, at most CROW_MAX; none on a visit that rolls no crows, at night or in rain. Same input = same spots.
 */
export function crowSpots(plants: readonly CrowPlant[], seed: number, visit: number, cx: number, cz: number, mood: { night?: boolean; wet?: boolean } = {}): CrowSpot[] {
  if (mood.night || mood.wet) return [];
  const salt = (seed ^ Math.imul(visit, 0x2545f491) ^ 0x6c0) | 0;
  if (critterHash(visit, seed, 0xc40) >= CROW_VISIT_CHANCE) return [];
  const crops = plants.filter((p) => isFoodSeed(p.seed));
  const cand: { p: CrowPlant; k: number }[] = [];
  for (const p of crops) {
    if ((p.x + 0.5 - cx) ** 2 + (p.z + 0.5 - cz) ** 2 > CROW_NEAR_R * CROW_NEAR_R) continue;
    let near = 0;
    for (const q of crops) if (Math.abs(q.x - p.x) <= 2 && Math.abs(q.z - p.z) <= 2 && Math.abs(q.y - p.y) <= 1) near++;
    if (near < CROW_FIELD_MIN) continue;
    cand.push({ p, k: critterHash(p.x, p.z, salt ^ p.y) });
  }
  cand.sort((a, b) => a.k - b.k || a.p.x - b.p.x || a.p.z - b.p.z);
  const out: CrowSpot[] = [];
  for (const c of cand) {
    if (out.length >= CROW_MAX) break;
    if (out.some((o) => Math.abs(Math.floor(o.x) - c.p.x) < CROW_SPACING && Math.abs(Math.floor(o.z) - c.p.z) < CROW_SPACING)) continue;
    // A corner of the crop's cell, picked by the hash (between the rows, not inside the leaves).
    const corner = Math.floor(c.k * 4 * 1000) % 4;
    const ox = corner & 1 ? 0.88 : 0.12;
    const oz = corner & 2 ? 0.88 : 0.12;
    out.push({ id: `${c.p.x},${c.p.y},${c.p.z}`, x: c.p.x + ox, y: c.p.y + 1, z: c.p.z + oz, k: c.k });
  }
  return out;
}

/** A live crow: 'away' (not here, lands at `t` when the avatar is far), 'landing' / 'here' / 'flying' (since `t`). */
export interface Crow {
  spot: CrowSpot;
  phase: 'away' | 'landing' | 'here' | 'flying';
  t: number;
  yaw: number;
  /** The flight: from where, to where. */
  from: { x: number; y: number; z: number };
  to: { x: number; y: number; z: number };
}

/** A new crow: away, landing first after up to CROW_FIRST_MS. `still` = reduced motion: already sitting. */
export function newCrow(s: CrowSpot, now: number, still: boolean): Crow {
  const p = { x: s.x, y: s.y, z: s.z };
  return { spot: s, phase: still ? 'here' : 'away', t: still ? now : now + s.k * CROW_FIRST_MS, yaw: s.k * Math.PI * 2, from: p, to: p };
}

const dist2 = (x: number, z: number, ax: number, az: number): number => (x - ax) ** 2 + (z - az) ** 2;

/** A crow's flat position now (a flying one: where it is in its flight). */
export function crowAt(c: Crow, now: number): { x: number; z: number } {
  if (c.phase !== 'flying' && c.phase !== 'landing') return { x: c.spot.x, z: c.spot.z };
  const dur = c.phase === 'flying' ? CROW_FLY_MS : CROW_LAND_MS;
  const p = Math.min(1, Math.max(0, (now - c.t) / dur));
  return { x: c.from.x + (c.to.x - c.from.x) * p, z: c.from.z + (c.to.z - c.from.z) * p };
}

/** Starts the take-off of a crow away from (ax, az). */
function takeOff(c: Crow, ax: number, az: number, now: number): void {
  const at = crowAt(c, now);
  let dx = at.x - ax;
  let dz = at.z - az;
  const len = Math.hypot(dx, dz);
  if (len < 1e-6) {
    dx = Math.sin(c.spot.k * Math.PI * 2);
    dz = Math.cos(c.spot.k * Math.PI * 2);
  } else {
    dx /= len;
    dz /= len;
  }
  // A little fan per crow so the flock spreads as it goes up.
  const turn = (c.spot.k - 0.5) * 0.9;
  const rx = dx * Math.cos(turn) - dz * Math.sin(turn);
  const rz = dx * Math.sin(turn) + dz * Math.cos(turn);
  const y = crowPose(c, now, false).y; // a landing crow goes back up from where it is in its glide
  c.from = { x: at.x, y, z: at.z };
  c.to = { x: at.x + rx * CROW_FLY_DIST, y: c.spot.y + CROW_FLY_UP, z: at.z + rz * CROW_FLY_DIST };
  c.yaw = Math.atan2(rx, rz);
  c.phase = 'flying';
  c.t = now;
}

/**
 * One step of all crows at `now` (ms) with the avatar at (ax, az). A crow 'here' or 'landing' within CROW_FLEE_R takes off at once and
 * scares every sitting crow within CROW_FLOCK_R of it; a flight that is over sends it away for CROW_AWAY_MS (+ jitter); an away crow lands
 * when its time is up and the avatar is CROW_SETTLE_R or farther (else it waits 1.5 s more). `still` = nothing moves.
 * Returns how many crows took off this step (the caller caws once). Mutates the crows.
 */
export function stepCrows(crows: Crow[], ax: number, az: number, now: number, still: boolean): number {
  if (still) return 0;
  let up = 0;
  for (const c of crows) {
    if (c.phase === 'flying' && now >= c.t + CROW_FLY_MS) {
      c.phase = 'away';
      c.t = now + CROW_AWAY_MS + c.spot.k * CROW_AWAY_JITTER_MS;
    }
    if (c.phase === 'landing' && now >= c.t + CROW_LAND_MS) {
      c.phase = 'here';
      c.t = now;
    }
    if (c.phase === 'away' && now >= c.t) {
      if (dist2(c.spot.x, c.spot.z, ax, az) < CROW_SETTLE_R * CROW_SETTLE_R) c.t = now + 1500;
      else {
        // Drop in from up and behind its spot (away from the avatar).
        let dx = c.spot.x - ax;
        let dz = c.spot.z - az;
        const len = Math.hypot(dx, dz) || 1;
        dx /= len;
        dz /= len;
        c.from = { x: c.spot.x + dx * 5, y: c.spot.y + 4, z: c.spot.z + dz * 5 };
        c.to = { x: c.spot.x, y: c.spot.y, z: c.spot.z };
        c.yaw = Math.atan2(-dx, -dz);
        c.phase = 'landing';
        c.t = now;
      }
    }
  }
  for (const c of crows) {
    if (c.phase !== 'here' && c.phase !== 'landing') continue;
    const at = crowAt(c, now);
    if (dist2(at.x, at.z, ax, az) >= CROW_FLEE_R * CROW_FLEE_R) continue;
    takeOff(c, ax, az, now);
    up++;
    for (const o of crows) {
      if (o === c || (o.phase !== 'here' && o.phase !== 'landing')) continue;
      const oa = crowAt(o, now);
      if (dist2(oa.x, oa.z, at.x, at.z) < CROW_FLOCK_R * CROW_FLOCK_R) {
        takeOff(o, ax, az, now);
        up++;
      }
    }
  }
  return up;
}

/** The look of a crow now: where, facing, head dip (peck), wing flap, visible false = away. */
export interface CrowPose {
  x: number;
  y: number;
  z: number;
  yaw: number;
  visible: boolean;
  head: number;
  flap: number;
}

/** The pose at `now` (ms); `still` = reduced motion (sits still). */
export function crowPose(c: Crow, now: number, still: boolean): CrowPose {
  const s = c.spot;
  if (c.phase === 'away') return { x: s.x, y: s.y, z: s.z, yaw: c.yaw, visible: false, head: 0, flap: 0 };
  if (c.phase === 'here' || still) {
    if (still) return { x: s.x, y: s.y, z: s.z, yaw: c.yaw, visible: true, head: 0, flap: 0 };
    const ph = s.k * 50 + now / 1000;
    // Pecks in little bursts, and now and then turns its head to look round (a slow yaw sway).
    const peck = Math.max(0, Math.sin(ph * 5.2) - 0.35) / 0.65;
    const burst = Math.sin(ph * 0.9) > 0 ? 1 : 0;
    const hop = Math.max(0, Math.sin(ph * 0.37) - 0.97) / 0.03; // a rare small hop
    return { x: s.x, y: s.y + hop * 0.12, z: s.z, yaw: c.yaw + Math.sin(ph * 0.31) * 0.5, visible: true, head: peck * burst * 0.07, flap: hop * 0.6 };
  }
  const dur = c.phase === 'flying' ? CROW_FLY_MS : CROW_LAND_MS;
  const p = Math.min(1, Math.max(0, (now - c.t) / dur));
  const x = c.from.x + (c.to.x - c.from.x) * p;
  const z = c.from.z + (c.to.z - c.from.z) * p;
  // Flying: climbs steeper as it goes; landing: glides in and flares at the end.
  const q = c.phase === 'flying' ? p * p : 1 - (1 - p) * (1 - p);
  const y = c.from.y + (c.to.y - c.from.y) * q;
  const flap = Math.sin(now / (c.phase === 'flying' ? 32 : 55)) * 0.95;
  return { x, y, z, yaw: c.yaw, visible: true, head: 0, flap };
}
