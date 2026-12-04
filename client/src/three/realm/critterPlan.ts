// LW6 CRITTERS THAT REACT, the PURE part (docs/PLAN-LIVELY-WORLDS-4DEC.md LW6): WHERE the little animals sit (rabbits in the meadow,
// frogs on the banks, ground birds on grass and paths, crabs on the sandy shore), only near the avatar and each UTC day somewhere else
// (crittersOf: seed + day + column hash), and HOW they react: when the avatar comes within CRITTER_FLEE_R blocks a critter flees at once
// (rabbits hop away, crabs scurry sideways, frogs hop into the water and stay under a while, birds fly off and come back later).
// Reduced motion = they sit still and never flee or fly. No three.js, no clock: time comes in. Draw only, never a rule (no catching, no
// care, nothing saved). The 3D side is realmCritters3d.ts.
// WA3: ONE rare critter of the weather (shared rareCritterNow: mist heron, glow frog, silver hare, snow fox) sits near the avatar
// (rareCritterSpot) and lets you look RARE_CRITTER_STAY_MS before it leaves; rain sends rabbits and birds in, night the birds (CritterMood).
import { getCell, R2_MOSS, R2_PATH, R2_SAND, R_AIR, R_GRASS, R_WATER, RARE_CRITTER_STAY_MS, type RareCritterKind, type RealmGrid, topSolid } from '@pixel-hotel/shared';
import { BOX_TRIS, type BoxPart } from './boxBatch.ts';

/** The common kinds (LW6). */
export type CommonCritterKind = 'rabbit' | 'frog' | 'bird' | 'crab';
export const CRITTER_KINDS: readonly CommonCritterKind[] = ['rabbit', 'frog', 'bird', 'crab'];
/** WA3: a common kind or one of the rare critters of the weather (shared realm/todayCorner.ts rareCritterOf; at most ONE out). */
export type CritterKind = CommonCritterKind | RareCritterKind;
/** WA3: how a rare critter moves and flees = the common kind it is built like. */
export const CRITTER_BASE: Readonly<Record<CritterKind, CommonCritterKind>> = {
  rabbit: 'rabbit',
  frog: 'frog',
  bird: 'bird',
  crab: 'crab',
  mist_heron: 'bird',
  glow_frog: 'frog',
  silver_hare: 'rabbit',
  snow_fox: 'rabbit',
};
const baseOf = (k: CritterKind): CommonCritterKind => CRITTER_BASE[k];
export const isRareCritter = (k: CritterKind): k is RareCritterKind => CRITTER_BASE[k] !== k;

/** At most this many of each kind at once (10 together; the plan's phone cap is 12). The rare one is extra (at most one). */
export const CRITTER_MAX: Readonly<Record<CommonCritterKind, number>> = { rabbit: 3, frog: 2, bird: 3, crab: 2 };
/** Critters sit only within this many columns of the avatar (near-player spawn) ... */
export const CRITTER_NEAR_R = 12;
/** ... and never closer than this when they are picked (they would flee at once). */
export const CRITTER_MIN_R = 5;
/** The avatar within this many blocks = the critter flees (plan: 3 blocks). */
export const CRITTER_FLEE_R = 3;
/** The avatar must move this many columns before the spots are picked again. */
export const CRITTER_REPICK_STEP = 4;
/** The lattice step of the spot scan. */
export const CRITTER_SCAN_STEP = 2;
/** Chance a fitting lattice column holds a critter of its kind (per day). */
export const CRITTER_CHANCE: Readonly<Record<CommonCritterKind, number>> = { rabbit: 0.09, frog: 0.3, bird: 0.07, crab: 0.3 };
/** How long a flight takes (ms) and how far it goes (blocks). */
export const CRITTER_FLEE_MS: Readonly<Record<CommonCritterKind, number>> = { rabbit: 900, frog: 550, bird: 1400, crab: 650 };
export const CRITTER_FLEE_DIST: Readonly<Record<CommonCritterKind, number>> = { rabbit: 3, frog: 1.6, bird: 7, crab: 1.5 };
/** A bird that flew off / a frog that dove stays away this long, then comes back to its spot (only once the avatar is farther than FLEE_R + 2). */
export const CRITTER_AWAY_MS = { bird: 9000, frog: 7000 } as const;
/** A returning bird drops in over this long. */
export const CRITTER_LAND_MS = 600;
/** The plan's promise: a critter reacts within this many ms of the avatar entering its radius (the step reacts in the same frame). */
export const CRITTER_REACT_MS = 300;
/**
 * LW6's share of the life layer budget: ONE instanced box mesh for the common critters + (WA3 art round 1) ONE soft-baked mesh for the
 * one rare critter while it is out (rareCritterModel.ts). Was { calls: 1, tris: 800 } with the rare one as boxes; raised +400 tris, +1 call.
 */
export const CRITTER_BUDGET = { calls: 2, tris: 1200 } as const;
/** WA3: the most triangles one rare critter's soft model may have (rareCritterModel.test.ts measures each). */
export const RARE_SOFT_TRIS_MAX = 520;

/** A box part with an animation role (head = nibble / peck dip, wings = flap in flight, claw = snip). */
export interface CritterPart extends BoxPart {
  role?: 'head' | 'wingL' | 'wingR' | 'claw';
  /** WA3: drawn brighter (the glow frog's glow; boxBatch lift). */
  glow?: number;
}

/** The models: blocky little animals of a few boxes each, front = +z, feet at y 0 (blocks). Endesga names only. */
export const CRITTER_MODELS: Readonly<Record<CritterKind, readonly CritterPart[]>> = {
  rabbit: [
    { x: 0, y: 0.1, z: 0, sx: 0.2, sy: 0.18, sz: 0.28, pal: 'tan' },
    { x: 0, y: 0.23, z: 0.15, sx: 0.15, sy: 0.14, sz: 0.14, pal: 'tan', role: 'head' },
    { x: -0.04, y: 0.36, z: 0.13, sx: 0.04, sy: 0.15, sz: 0.05, pal: 'sand', role: 'head', rz: 0.15 },
    { x: 0.04, y: 0.36, z: 0.13, sx: 0.04, sy: 0.15, sz: 0.05, pal: 'sand', role: 'head', rz: -0.15 },
    { x: 0, y: 0.15, z: -0.16, sx: 0.08, sy: 0.08, sz: 0.06, pal: 'white' },
  ],
  frog: [
    { x: 0, y: 0.06, z: 0, sx: 0.18, sy: 0.1, sz: 0.2, pal: 'green' },
    { x: -0.05, y: 0.13, z: 0.06, sx: 0.05, sy: 0.05, sz: 0.05, pal: 'lime', role: 'head' },
    { x: 0.05, y: 0.13, z: 0.06, sx: 0.05, sy: 0.05, sz: 0.05, pal: 'lime', role: 'head' },
    { x: -0.11, y: 0.03, z: -0.05, sx: 0.06, sy: 0.05, sz: 0.13, pal: 'forest' },
    { x: 0.11, y: 0.03, z: -0.05, sx: 0.06, sy: 0.05, sz: 0.13, pal: 'forest' },
  ],
  bird: [
    { x: 0, y: 0.09, z: 0, sx: 0.12, sy: 0.11, sz: 0.18, pal: 'clay' },
    { x: 0, y: 0.08, z: 0.07, sx: 0.1, sy: 0.08, sz: 0.06, pal: 'orange' },
    { x: 0, y: 0.17, z: 0.08, sx: 0.1, sy: 0.09, sz: 0.09, pal: 'clay', role: 'head' },
    { x: 0, y: 0.17, z: 0.14, sx: 0.03, sy: 0.03, sz: 0.05, pal: 'gold', role: 'head' },
    { x: 0, y: 0.12, z: -0.12, sx: 0.06, sy: 0.03, sz: 0.1, pal: 'walnut', rx: -0.3 },
    { x: -0.075, y: 0.11, z: -0.01, sx: 0.03, sy: 0.07, sz: 0.13, pal: 'walnut', role: 'wingL' },
    { x: 0.075, y: 0.11, z: -0.01, sx: 0.03, sy: 0.07, sz: 0.13, pal: 'walnut', role: 'wingR' },
  ],
  crab: [
    { x: 0, y: 0.06, z: 0, sx: 0.22, sy: 0.08, sz: 0.16, pal: 'red' },
    { x: -0.15, y: 0.07, z: 0.08, sx: 0.07, sy: 0.06, sz: 0.07, pal: 'crimson', role: 'claw' },
    { x: 0.15, y: 0.07, z: 0.08, sx: 0.07, sy: 0.06, sz: 0.07, pal: 'crimson', role: 'claw' },
    { x: -0.04, y: 0.12, z: 0.06, sx: 0.03, sy: 0.05, sz: 0.03, pal: 'ink' },
    { x: 0.04, y: 0.12, z: 0.06, sx: 0.03, sy: 0.05, sz: 0.03, pal: 'ink' },
  ],
  // WA3 rare critters: the OLD placeholder boxes (kept as data; since art round 1 the game draws the soft models of rareCritterModel.ts).
  mist_heron: [
    { x: 0, y: 0.32, z: 0, sx: 0.14, sy: 0.14, sz: 0.24, pal: 'silver' },
    { x: -0.03, y: 0.12, z: 0, sx: 0.03, sy: 0.24, sz: 0.03, pal: 'slate' },
    { x: 0.03, y: 0.12, z: 0, sx: 0.03, sy: 0.24, sz: 0.03, pal: 'slate' },
    { x: 0, y: 0.5, z: 0.1, sx: 0.05, sy: 0.22, sz: 0.05, pal: 'white', role: 'head' },
    { x: 0, y: 0.62, z: 0.15, sx: 0.08, sy: 0.07, sz: 0.1, pal: 'white', role: 'head' },
    { x: 0, y: 0.61, z: 0.25, sx: 0.025, sy: 0.025, sz: 0.12, pal: 'gold', role: 'head' },
    { x: -0.08, y: 0.33, z: -0.02, sx: 0.03, sy: 0.1, sz: 0.2, pal: 'steel', role: 'wingL' },
    { x: 0.08, y: 0.33, z: -0.02, sx: 0.03, sy: 0.1, sz: 0.2, pal: 'steel', role: 'wingR' },
  ],
  glow_frog: [
    { x: 0, y: 0.06, z: 0, sx: 0.18, sy: 0.1, sz: 0.2, pal: 'cyan', glow: 1.7 },
    { x: -0.05, y: 0.13, z: 0.06, sx: 0.05, sy: 0.05, sz: 0.05, pal: 'butter', role: 'head', glow: 1.8 },
    { x: 0.05, y: 0.13, z: 0.06, sx: 0.05, sy: 0.05, sz: 0.05, pal: 'butter', role: 'head', glow: 1.8 },
    { x: -0.11, y: 0.03, z: -0.05, sx: 0.06, sy: 0.05, sz: 0.13, pal: 'sky', glow: 1.4 },
    { x: 0.11, y: 0.03, z: -0.05, sx: 0.06, sy: 0.05, sz: 0.13, pal: 'sky', glow: 1.4 },
  ],
  silver_hare: [
    { x: 0, y: 0.12, z: 0, sx: 0.22, sy: 0.2, sz: 0.32, pal: 'silver' },
    { x: 0, y: 0.26, z: 0.17, sx: 0.16, sy: 0.15, sz: 0.15, pal: 'silver', role: 'head' },
    { x: -0.045, y: 0.42, z: 0.14, sx: 0.04, sy: 0.2, sz: 0.05, pal: 'white', role: 'head', rz: 0.12 },
    { x: 0.045, y: 0.42, z: 0.14, sx: 0.04, sy: 0.2, sz: 0.05, pal: 'white', role: 'head', rz: -0.12 },
    { x: 0, y: 0.17, z: -0.18, sx: 0.08, sy: 0.08, sz: 0.06, pal: 'white' },
  ],
  snow_fox: [
    { x: 0, y: 0.14, z: 0, sx: 0.18, sy: 0.16, sz: 0.36, pal: 'white' },
    { x: 0, y: 0.24, z: 0.22, sx: 0.15, sy: 0.13, sz: 0.14, pal: 'white', role: 'head' },
    { x: 0, y: 0.21, z: 0.31, sx: 0.06, sy: 0.05, sz: 0.06, pal: 'ink', role: 'head' },
    { x: -0.05, y: 0.33, z: 0.2, sx: 0.04, sy: 0.08, sz: 0.04, pal: 'white', role: 'head' },
    { x: 0.05, y: 0.33, z: 0.2, sx: 0.04, sy: 0.08, sz: 0.04, pal: 'white', role: 'head' },
    { x: 0, y: 0.2, z: -0.26, sx: 0.09, sy: 0.09, sz: 0.2, pal: 'silver', rx: 0.4 },
  ],
};
/** The most box parts the critters can draw at once (the instanced mesh's size): every common critter (the rare one has its own mesh). */
export const CRITTER_PARTS_MAX = CRITTER_KINDS.reduce((n, k) => n + CRITTER_MAX[k] * CRITTER_MODELS[k].length, 0);
/** Worst case triangles (every critter out + the one rare critter's soft model). */
export const CRITTER_TRIS_MAX = CRITTER_PARTS_MAX * BOX_TRIS + RARE_SOFT_TRIS_MAX;

/** Stable 0..1 hash of three integers. */
export function critterHash(a: number, b: number, c: number): number {
  let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1) ^ Math.imul((c | 0) + 0x3c6ef372, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** What a column offers: its stand height (top solid + 1; -1 = no room to stand) and what its top is. */
export interface CritterColumn {
  stand: number;
  top: 'grass' | 'sand' | 'path' | 'moss' | 'water' | 'other';
}
export type CritterLand = (x: number, z: number) => CritterColumn;

/** The land a critter reads, from a realm grid (pure on the grid). Water = the column's top non-air cell is water. */
export function critterLandOf(g: RealmGrid): CritterLand {
  return (x, z) => {
    const t = topSolid(g, x, z);
    if (t < 0) return { stand: -1, top: 'other' };
    const above = getCell(g, x, t + 1, z);
    if (above === R_WATER) return { stand: -1, top: 'water' };
    if (above !== R_AIR || getCell(g, x, t + 2, z) !== R_AIR) return { stand: -1, top: 'other' };
    const k = getCell(g, x, t, z);
    const top = k === R_GRASS ? 'grass' : k === R2_SAND ? 'sand' : k === R2_PATH ? 'path' : k === R2_MOSS ? 'moss' : 'other';
    return { stand: t + 1, top };
  };
}

const N4 = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

/** The kind a column fits (null = none): rabbits and birds share dry grass (the hash splits them), frogs grass / moss by water, crabs sand by water. */
export function critterKindAt(land: CritterLand, x: number, z: number, k: number): CommonCritterKind | null {
  const c = land(x, z);
  if (c.stand < 0) return null;
  let wet = false;
  for (const [dx, dz] of N4) if (land(x + dx, z + dz).top === 'water') wet = true;
  if (wet) return c.top === 'sand' ? 'crab' : c.top === 'grass' || c.top === 'moss' ? 'frog' : null;
  if (c.top === 'grass') return k < 0.55 ? 'rabbit' : 'bird';
  if (c.top === 'path') return 'bird';
  return null;
}

/** A spot a critter sits on: its kind, the column, its stand height, a stable id and hash. */
export interface CritterSpot {
  id: string;
  kind: CritterKind;
  x: number;
  y: number;
  z: number;
  k: number;
}

/**
 * crittersOf: the critters around (cx, cz) on this UTC `day` (the plan's crittersOf(seed, day)): lattice columns within CRITTER_NEAR_R and
 * not nearer than CRITTER_MIN_R, each holding its fitting kind with CRITTER_CHANCE (hash of column, seed, day), nearest first, at most
 * CRITTER_MAX per kind. Same land + seed + day + place = the same critters.
 */
export function crittersOf(land: CritterLand, seed: number, day: number, cx: number, cz: number, mood: CritterMood = {}): CritterSpot[] {
  const S = CRITTER_SCAN_STEP;
  const R = CRITTER_NEAR_R;
  const cand: { s: CritterSpot; d: number }[] = [];
  const x0 = Math.floor((cx - R) / S) * S;
  const z0 = Math.floor((cz - R) / S) * S;
  const salt = (seed ^ Math.imul(day, 0x2545f491)) | 0;
  for (let z = z0; z <= cz + R; z += S)
    for (let x = x0; x <= cx + R; x += S) {
      const d = (x + 0.5 - cx) ** 2 + (z + 0.5 - cz) ** 2;
      if (d > R * R || d < CRITTER_MIN_R * CRITTER_MIN_R) continue;
      const k = critterHash(x, z, salt);
      const kind = critterKindAt(land, x, z, critterHash(z, x, salt ^ 0x51));
      if (!kind || k >= CRITTER_CHANCE[kind]) continue;
      cand.push({ s: { id: `${kind}:${x},${z}`, kind, x, y: land(x, z).stand, z, k: k / CRITTER_CHANCE[kind] }, d });
    }
  cand.sort((a, b) => a.d - b.d || a.s.x - b.s.x || a.s.z - b.s.z);
  const left = { ...CRITTER_MAX };
  // WA3 (C3): rain sends the rabbits and birds in (the frogs stay out); at night the birds sleep.
  if (mood.wet) {
    left.rabbit = 0;
    left.bird = 0;
  }
  if (mood.night) left.bird = 0;
  const out: CritterSpot[] = [];
  for (const c of cand) {
    const kb = baseOf(c.s.kind);
    if (left[kb] <= 0) continue;
    left[kb]--;
    out.push(c.s);
  }
  return out;
}

/** WA3 (C3): the weather and hour that change who is out (missing = a plain clear day). */
export interface CritterMood {
  wet?: boolean;
  night?: boolean;
}

/** WA3: the habitat of a rare critter: the heron and the glow frog by the water's edge, the hare on dry grass, the fox on any dry ground. */
function rareFits(land: CritterLand, kind: RareCritterKind, x: number, z: number): boolean {
  const c = land(x, z);
  if (c.stand < 0) return false;
  let wet = false;
  for (const [dx, dz] of N4) if (land(x + dx, z + dz).top === 'water') wet = true;
  if (kind === 'mist_heron') return wet && (c.top === 'grass' || c.top === 'sand' || c.top === 'moss');
  if (kind === 'glow_frog') return wet && (c.top === 'grass' || c.top === 'moss');
  if (kind === 'silver_hare') return !wet && c.top === 'grass';
  return !wet && (c.top === 'grass' || c.top === 'path' || c.top === 'moss' || c.top === 'sand');
}

/**
 * WA3 RARE CRITTER OF THE WEATHER, where it sits: a lattice column of its habitat between CRITTER_MIN_R and CRITTER_NEAR_R of the avatar,
 * the one with the lowest hash of the day (the caller keeps it while the avatar stays near). Null = no rare kind now or no fitting column.
 */
export function rareCritterSpot(land: CritterLand, seed: number, day: number, cx: number, cz: number, kind: RareCritterKind | null): CritterSpot | null {
  if (!kind) return null;
  const S = CRITTER_SCAN_STEP;
  const R = CRITTER_NEAR_R;
  const salt = (seed ^ Math.imul(day, 0x2545f491) ^ 0x7a3e) | 0;
  let best: CritterSpot | null = null;
  for (let z = Math.floor((cz - R) / S) * S; z <= cz + R; z += S)
    for (let x = Math.floor((cx - R) / S) * S; x <= cx + R; x += S) {
      const d = (x + 0.5 - cx) ** 2 + (z + 0.5 - cz) ** 2;
      if (d > R * R || d < CRITTER_MIN_R * CRITTER_MIN_R || !rareFits(land, kind, x, z)) continue;
      const k = critterHash(x, z, salt);
      if (!best || k < best.k) best = { id: `${kind}:${x},${z}`, kind, x, y: land(x, z).stand, z, k };
    }
  return best;
}

/** A live critter: where it sits now (block coords, centre of the column + 0.5), its facing, and its flight if any. */
export interface Critter {
  spot: CritterSpot;
  x: number;
  y: number;
  z: number;
  yaw: number;
  flee: { t0: number; fx: number; fy: number; fz: number; tx: number; ty: number; tz: number; dive: boolean } | null;
  /** Away (flown off / under water) until this time (ms); 0 = here. */
  away: number;
  /** When it came back (a bird drops in over CRITTER_LAND_MS). */
  back: number;
  /** WA3: a rare critter noticed the avatar at this time (ms) and leaves RARE_CRITTER_STAY_MS later; null = not yet. */
  noticed: number | null;
}

export function newCritter(s: CritterSpot): Critter {
  return { spot: s, x: s.x + 0.5, y: s.y, z: s.z + 0.5, yaw: s.k * Math.PI * 2, flee: null, away: 0, back: -Infinity, noticed: null };
}

/** Where a flight ends: away from the avatar (straight, then 45 and 90 degrees off, then shorter); null = nowhere to go (it flinches). */
export function fleeTarget(c: Critter, ax: number, az: number, land: CritterLand): { x: number; y: number; z: number; dive: boolean } | null {
  const kind = baseOf(c.spot.kind);
  let dx = c.x - ax;
  let dz = c.z - az;
  const len = Math.hypot(dx, dz);
  if (len < 1e-6) {
    const a = c.spot.k * Math.PI * 2;
    dx = Math.sin(a);
    dz = Math.cos(a);
  } else {
    dx /= len;
    dz /= len;
  }
  if (kind === 'bird') return { x: c.x + dx * CRITTER_FLEE_DIST.bird, y: c.y + 3.5, z: c.z + dz * CRITTER_FLEE_DIST.bird, dive: true };
  if (kind === 'frog') {
    // A frog dives into the nearest water beside it (the far side from the avatar first).
    const cx = Math.floor(c.x);
    const cz = Math.floor(c.z);
    const wet = N4.filter(([ox, oz]) => land(cx + ox, cz + oz).top === 'water').sort((a, b) => b[0] * dx + b[1] * dz - (a[0] * dx + a[1] * dz));
    if (wet.length > 0) return { x: cx + wet[0]![0] + 0.5, y: c.y - 0.6, z: cz + wet[0]![1] + 0.5, dive: true };
  }
  const dist = CRITTER_FLEE_DIST[kind];
  for (const turn of [0, 0.785, -0.785, 1.571, -1.571])
    for (const f of [1, 0.6]) {
      const s = Math.sin(turn);
      const co = Math.cos(turn);
      const rx = dx * co - dz * s;
      const rz = dx * s + dz * co;
      const tx = c.x + rx * dist * f;
      const tz = c.z + rz * dist * f;
      const col = land(Math.floor(tx), Math.floor(tz));
      if (col.stand < 0 || Math.abs(col.stand - c.y) > 1) continue;
      if (kind === 'crab' && col.top !== 'sand') continue; // crabs keep to the sand
      return { x: tx, y: col.stand, z: tz, dive: false };
    }
  return null;
}

/** Squared flat distance from the critter to the avatar. */
const near2 = (c: Critter, ax: number, az: number): number => (c.x - ax) ** 2 + (c.z - az) ** 2;

/**
 * One step of a critter at time `now` (ms) with the avatar at (ax, az): a flight that is over settles it, an away critter comes back when
 * its time is up and the avatar is not close, and a critter at rest within CRITTER_FLEE_R starts its flight NOW (same frame: well inside
 * CRITTER_REACT_MS). `still` = reduced motion: nothing ever moves. Returns true when a flight started this step. Mutates `c`.
 */
export function stepCritter(c: Critter, ax: number, az: number, now: number, land: CritterLand, still: boolean): boolean {
  if (still) return false;
  const kind = baseOf(c.spot.kind);
  if (c.flee && now >= c.flee.t0 + CRITTER_FLEE_MS[kind]) {
    const f = c.flee;
    c.flee = null;
    if (f.dive) {
      // Gone: back at its own spot later.
      c.away = now + (kind === 'bird' ? CRITTER_AWAY_MS.bird : CRITTER_AWAY_MS.frog);
      c.x = c.spot.x + 0.5;
      c.y = c.spot.y;
      c.z = c.spot.z + 0.5;
    } else {
      c.x = f.tx;
      c.y = f.ty;
      c.z = f.tz;
    }
  }
  if (c.away > 0) {
    if (now < c.away) return false;
    if (near2(c, ax, az) < (CRITTER_FLEE_R + 2) ** 2) {
      c.away = now + 1500; // the avatar is still here: wait a little more
      return false;
    }
    c.away = 0;
    c.back = now;
    return false;
  }
  if (c.flee || near2(c, ax, az) >= CRITTER_FLEE_R * CRITTER_FLEE_R) {
    if (!c.flee) c.noticed = null; // the avatar stepped back: a rare one stays calm again
    return false;
  }
  // WA3: a rare critter lets you look for RARE_CRITTER_STAY_MS before it leaves.
  if (isRareCritter(c.spot.kind)) {
    if (c.noticed === null) c.noticed = now;
    if (now - c.noticed < RARE_CRITTER_STAY_MS) return false;
  }
  c.noticed = null;
  const t = fleeTarget(c, ax, az, land);
  // Nowhere to go: a flinch in place (a short hop that lands where it was) still reacts.
  const to = t ?? { x: c.x, y: c.y, z: c.z, dive: false };
  c.flee = { t0: now, fx: c.x, fy: c.y, fz: c.z, tx: to.x, ty: to.y, tz: to.z, dive: to.dive };
  if (t) c.yaw = Math.atan2(t.x - c.x, t.z - c.z) + (kind === 'crab' ? Math.PI / 2 : 0); // a crab runs sideways
  return true;
}

/** The look of a critter now: where to draw it, facing, how high its hop is, head dip, wing flap, claw snip; visible false = away. */
export interface CritterPose {
  x: number;
  y: number;
  z: number;
  yaw: number;
  visible: boolean;
  head: number;
  flap: number;
  claw: number;
}

/** The pose at `now` (ms); `still` = reduced motion (sits still, no idle wiggle). */
export function critterPose(c: Critter, now: number, still: boolean): CritterPose {
  const kind = baseOf(c.spot.kind);
  const ph = c.spot.k * 40;
  if (c.away > 0 && now < c.away) return { x: c.x, y: c.y, z: c.z, yaw: c.yaw, visible: false, head: 0, flap: 0, claw: 0 };
  if (!c.flee || still) {
    let y = c.y;
    let flap = 0;
    if (!still && kind === 'bird' && now - c.back < CRITTER_LAND_MS) {
      const q = (now - c.back) / CRITTER_LAND_MS;
      y += (1 - q) * (1 - q) * 2.5;
      flap = Math.sin(now / 35) * 0.9;
    }
    if (still) return { x: c.x, y, z: c.z, yaw: c.yaw, visible: true, head: 0, flap: 0, claw: 0 };
    const s = now / 1000 + ph;
    // Idle: rabbits nibble now and then, birds peck, frogs blink their eyes up, crabs snip.
    const pulse = Math.max(0, Math.sin(s * (kind === 'bird' ? 2.6 : 1.3)) - 0.55) / 0.45;
    return { x: c.x, y, z: c.z, yaw: c.yaw, visible: true, head: pulse * (kind === 'frog' ? -0.02 : 0.05), flap, claw: kind === 'crab' ? Math.abs(Math.sin(s * 3)) * 0.4 : 0 };
  }
  const f = c.flee;
  const p = Math.min(1, Math.max(0, (now - f.t0) / CRITTER_FLEE_MS[kind]));
  const x = f.fx + (f.tx - f.fx) * p;
  const z = f.fz + (f.tz - f.fz) * p;
  let y = f.fy + (f.ty - f.fy) * p;
  let flap = 0;
  if (kind === 'rabbit') y += Math.abs(Math.sin(p * Math.PI * 3)) * 0.35;
  else if (kind === 'frog') y += Math.sin(p * Math.PI) * 0.5;
  else if (kind === 'bird') {
    y = f.fy + (f.ty - f.fy) * p * p;
    flap = Math.sin(now / 35) * 0.9;
  }
  // A crab runs sideways: it keeps its facing; the others face the way they go.
  const yaw = kind === 'crab' ? c.yaw : Math.atan2(f.tx - f.fx, f.tz - f.fz) || c.yaw;
  return { x, y, z, yaw, visible: !(f.dive && kind === 'frog' && p >= 1), head: 0, flap, claw: kind === 'crab' ? 0.4 : 0 };
}
