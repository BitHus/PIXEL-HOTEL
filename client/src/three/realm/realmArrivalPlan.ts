// LW5 ARRIVAL, the PURE part (docs/PLAN-LIVELY-WORLDS-4DEC.md LW5; carries ROADMAP I2a arrival line): the once-only camera glide from
// the far landmark to the doorstep (or a still wide shot under reduced motion), the birds that lift off the tavern roof, the 3-arm
// signpost by the door that names landmarks by direction, and the FIRST-DAY GUIDE GLINT (a placeholder: the finds rule in shared/ does
// not yet force a find near the door, so a glint within FIRST_FIND_R of the door points the way to the nearest real find). Device memory
// only (localStorage, never the save). No THREE here: plain numbers, tested in realmArrivalPlan.test.ts. Draw side: realmArrival3d.ts.
import { compassWord, type LandmarkSpot } from '@pixel-hotel/shared';

/** The numbers of the arrival (PROPOSALS, look only: no rule, no economy). */
export const ARRIVAL = {
  /** The glide from the far landmark to the doorstep (ms). The e2e gate: over in under 7 s. */
  glideMs: 6000,
  /** Reduced motion: a still wide shot this long, then a cut to the doorstep (ms). */
  stillMs: 2000,
  /** The zoom at the far end of the glide, as a share of the normal zoom (wide = more land on screen). */
  wide: 0.45,
  /** The glide starts this far from the door when the land has no landmark (columns). */
  fallbackFar: 24,
  /** A landmark further than this is not the glide's start (the view would cross the whole sea). */
  farMax: 60,
  /** Birds on the roof ridge. */
  birds: 5,
  /** A bird's flight from the ridge until it is gone (ms). */
  birdFlyMs: 3200,
  /** Signpost arms (at most) and the most characters on one arm. */
  arms: 3,
  armTextMax: 40,
  /** The sign card shows while the avatar stands within this many columns of the post. */
  signReadR: 5,
  /** A landmark within this many columns of the door is not on the sign (you already stand at it). */
  signMinDist: 4,
  /** LW5: the first find lies within this many columns of the door (Chebyshev); further = the guide glint. */
  firstFindR: 10,
  /** The guide glint stands this many columns from the doorstep, toward the nearest find. */
  glintStep: 6,
  /** Screen radius of a tap on the guide glint (CSS px). */
  glintTapPx: 34,
} as const;

/** Device memory keys (localStorage; not in the save, not in prefs). */
export const ARRIVAL_SEEN_KEY = 'pb_realm_arrival';

export interface Pt3 {
  x: number;
  y: number;
  z: number;
}

/** Smoothstep 0..1. */
const ease = (k: number): number => {
  const c = Math.min(1, Math.max(0, k));
  return c * c * (3 - 2 * c);
};

/** The centre of a landmark's plot (column middle). */
function plotMid(s: LandmarkSpot): { x: number; z: number } {
  return { x: s.plot.x0 + s.plot.w / 2, z: s.plot.z0 + s.plot.d / 2 };
}

/**
 * Where the glide starts: the farthest landmark from the door within ARRIVAL.farMax columns, else ARRIVAL.fallbackFar columns out the
 * way the front faces (awayZ = +1 south, -1 north). y = the door's level (an orthographic view only pans).
 */
export function glideFrom(landmarks: readonly LandmarkSpot[], door: Pt3, awayZ: 1 | -1): Pt3 {
  let best: { x: number; z: number } | null = null;
  let bestD = -1;
  for (const s of landmarks) {
    const m = plotMid(s);
    const d = Math.hypot(m.x - door.x, m.z - door.z);
    if (d > ARRIVAL.farMax || d <= bestD) continue;
    best = m;
    bestD = d;
  }
  return best ? { x: best.x, y: door.y, z: best.z } : { x: door.x, y: door.y, z: door.z + awayZ * ARRIVAL.fallbackFar };
}

export interface GlidePose {
  /** The camera's look target. */
  at: Pt3;
  /** The zoom as a share of the normal zoom. */
  zoom: number;
  /** True once the arrival shot is over (the normal follow takes over). */
  done: boolean;
}

/**
 * The arrival shot at `ms` after it began. Glide: eased pan from `from` to `to`, the zoom eases from ARRIVAL.wide to 1 in the second half.
 * Still (reduced motion): the wide shot over the doorstep for ARRIVAL.stillMs, then a cut (no motion at all).
 */
export function glidePose(ms: number, from: Pt3, to: Pt3, still: boolean): GlidePose {
  if (still) {
    const done = ms >= ARRIVAL.stillMs;
    return { at: { ...to }, zoom: done ? 1 : ARRIVAL.wide, done };
  }
  const k = ms / ARRIVAL.glideMs;
  const p = ease(k);
  const z = ease((k - 0.45) / 0.55);
  return {
    at: { x: from.x + (to.x - from.x) * p, y: from.y + (to.y - from.y) * p, z: from.z + (to.z - from.z) * p },
    zoom: ARRIVAL.wide + (1 - ARRIVAL.wide) * z,
    done: k >= 1,
  };
}

export interface SignArm {
  /** The text on the arm: "Ruined mill, north-east" (at most ARRIVAL.armTextMax). */
  text: string;
  /** The landmark's id. */
  id: string;
  /** Unit direction from the post to the landmark (x east, z south). */
  dx: number;
  dz: number;
}

/** The sign names: the gate for path pride (the gate is the place), the rest without "The ". */
function signName(s: LandmarkSpot): string {
  const n = s.def.spot === 'path' ? 'The gate' : s.def.name;
  return n.replace(/^The /, '').replace(/^./, (c) => c.toUpperCase());
}

/** Sign order: the far places first (the well stands by the door, the gate is on the road anyway). */
const SIGN_ORDER: readonly string[] = ['ruined_mill', 'standing_stones', 'watch_ruin', 'cairn', 'hollow_oak', 'path', 'well'];

/**
 * The signpost's arms: up to ARRIVAL.arms landmarks at least ARRIVAL.signMinDist from the post, the far places first, each pointing a
 * different compass way when it can. Empty on a land without landmarks (gen 1): then no sign stands.
 */
export function signArms(landmarks: readonly LandmarkSpot[], post: { x: number; z: number }): SignArm[] {
  const cands = landmarks
    .map((s) => {
      const m = plotMid(s);
      const dx = m.x - (post.x + 0.5);
      const dz = m.z - (post.z + 0.5);
      return { s, dx, dz, d: Math.hypot(dx, dz), word: compassWord(Math.round(dx), Math.round(dz)) };
    })
    .filter((c) => c.d >= ARRIVAL.signMinDist && c.word !== null)
    .sort((a, b) => SIGN_ORDER.indexOf(a.s.def.spot) - SIGN_ORDER.indexOf(b.s.def.spot));
  const picked: typeof cands = [];
  for (const c of cands) if (picked.length < ARRIVAL.arms && !picked.some((p) => p.word === c.word)) picked.push(c);
  for (const c of cands) if (picked.length < ARRIVAL.arms && !picked.includes(c)) picked.push(c); // same way twice only when it must
  return picked.map((c) => ({ text: `${signName(c.s)}, ${c.word}`.slice(0, ARRIVAL.armTextMax), id: c.s.def.id, dx: c.dx / c.d, dz: c.dz / c.d }));
}

/**
 * Where the signpost stands: the first column beside the doorstep (2 or 3 to a side, on the doorstep row or one out) whose ground is
 * within 1 of the doorstep and has 2 free cells above. `groundAt` = the standing level of a column (-1 = none), `free(x, y, z)` = air.
 */
export function signSpot(doorstep: Pt3, awayZ: 1 | -1, groundAt: (x: number, z: number) => number, free: (x: number, y: number, z: number) => boolean): Pt3 | null {
  for (const dz of [0, awayZ])
    for (const dx of [2, -2, 3, -3]) {
      const x = doorstep.x + dx;
      const z = doorstep.z + dz;
      const y = groundAt(x, z);
      if (y < 1 || Math.abs(y - doorstep.y) > 1) continue;
      if (free(x, y, z) && free(x, y + 1, z)) return { x, y, z };
    }
  return null;
}

/** Chebyshev columns between two points. */
const cheb = (a: { x: number; z: number }, b: { x: number; z: number }): number => Math.max(Math.abs(a.x - b.x), Math.abs(a.z - b.z));

/**
 * The FIRST-DAY GUIDE GLINT: null when no find is open or one already lies within ARRIVAL.firstFindR of the door (the LW5 promise holds);
 * else the column ARRIVAL.glintStep from the doorstep toward the nearest find (y from groundAt; null when that column has no ground) and
 * that find's id (a tap on the glint walks to it).
 */
export function guideGlint(door: Pt3, finds: readonly { id: string; x: number; z: number }[], groundAt: (x: number, z: number) => number): { at: Pt3; findId: string } | null {
  if (finds.length === 0) return null;
  if (finds.some((f) => cheb(f, door) <= ARRIVAL.firstFindR)) return null;
  let near = finds[0]!;
  for (const f of finds) if (Math.hypot(f.x - door.x, f.z - door.z) < Math.hypot(near.x - door.x, near.z - door.z)) near = f;
  const d = Math.hypot(near.x - door.x, near.z - door.z);
  const x = Math.round(door.x + ((near.x - door.x) / d) * ARRIVAL.glintStep);
  const z = Math.round(door.z + ((near.z - door.z) / d) * ARRIVAL.glintStep);
  const y = groundAt(x, z);
  return y < 1 ? null : { at: { x, y, z }, findId: near.id };
}

/**
 * F7a: WHERE the arrival plays. With a tavern front (ONE WORLD, ?world=one) = its doorstep, its side and its roof ridge (the birds' perch).
 * Without one (the default Worlds mode, ?life=1 alone) = the cell the avatar arrives on, facing south, no roof (so no birds). null = nothing.
 */
export interface ArrivalSpot {
  doorstep: Pt3;
  side: 'south' | 'north';
  /** The roof ridge (height, z) the birds sit on; null = no roof here, no birds. */
  roof: { y: number; z: number } | null;
}

/** The ridge sits this high over the front's base (tavernFront3d.ts RIDGE 5.1 + the ridge board). */
export const ARRIVAL_RIDGE_Y = 5.3;

export function arrivalSpot(
  plan: { doorstep: Pt3; side: 'south' | 'north'; baseY: number; plot: { z0: number; d: number } } | null,
  stand: Pt3 | null,
): ArrivalSpot | null {
  if (plan) return { doorstep: { ...plan.doorstep }, side: plan.side, roof: { y: plan.baseY + ARRIVAL_RIDGE_Y, z: plan.plot.z0 + plan.plot.d / 2 } };
  return stand ? { doorstep: { ...stand }, side: 'south', roof: null } : null;
}

/** The birds' perches along the roof ridge (x spread over the front's width, centred on the door column). */
export function birdPerches(door: Pt3, ridgeY: number, ridgeZ: number, n: number = ARRIVAL.birds): Pt3[] {
  const out: Pt3[] = [];
  for (let i = 0; i < n; i++) out.push({ x: door.x + 0.5 + (i - (n - 1) / 2) * 0.9 + (i % 2 ? 0.15 : -0.1), y: ridgeY, z: ridgeZ });
  return out;
}

export interface BirdPose extends Pt3 {
  /** Wing angle (rad, 0 = level). */
  flap: number;
  /** Heading (rad about y). */
  yaw: number;
  /** False once the bird has flown out of sight. */
  shown: boolean;
}

/**
 * A bird `ms` after the lift-off began (negative = still perched; each bird goes 140 ms after the one before). Flies up and away in a
 * fanned direction; gone after ARRIVAL.birdFlyMs. `still` (reduced motion) = perched, wings shut, never flaps.
 */
export function birdPose(ms: number, i: number, perch: Pt3, awayZ: 1 | -1, still: boolean): BirdPose {
  const t = ms - i * 140;
  if (still || t <= 0) return { ...perch, flap: 0, yaw: 0, shown: true };
  if (t >= ARRIVAL.birdFlyMs) return { ...perch, flap: 0, yaw: 0, shown: false };
  const s = t / 1000;
  const fan = (i - (ARRIVAL.birds - 1) / 2) * 0.35; // spread out like a startled flock
  const dirX = Math.sin(fan);
  const dirZ = -awayZ * Math.cos(fan); // away from the doorstep, over the roof
  const run = 2.2 * s + 1.4 * s * s; // speeds up
  return {
    x: perch.x + dirX * run,
    y: perch.y + 1.6 * s + 0.4 * s * s,
    z: perch.z + dirZ * run,
    flap: Math.sin(t * 0.035 + i) * 0.9,
    yaw: Math.atan2(dirX, dirZ),
    shown: true,
  };
}

/** The device memory of the arrival: seen (never glide again) and the UTC day of the first arrival (the guide glint's one day). */
export interface ArrivalMemory {
  seen: boolean;
  day: number;
}

export function readArrival(text: string | null): ArrivalMemory {
  if (!text) return { seen: false, day: -1 };
  try {
    const o = JSON.parse(text) as Partial<ArrivalMemory>;
    return { seen: o.seen === true, day: typeof o.day === 'number' && Number.isFinite(o.day) ? o.day : -1 };
  } catch {
    return { seen: true, day: -1 }; // a broken note still means "been here": never replay the glide
  }
}

export function writeArrival(m: ArrivalMemory): string {
  return JSON.stringify({ seen: m.seen, day: m.day });
}

/** I2a: the punchable edge search reaches this many columns round the doorstep (Chebyshev). */
export const PUNCH_EDGE_R = 12;
/** The block kinds the first-visit glow may mark (dirt first: it gives the dirt seed; stone gives the stone seed). */
export const PUNCH_EDGE_KINDS: readonly string[] = ['dirt', 'stone'];

/**
 * I2a FIRST LAND VISIT: the cell of a punchable DIRT (else stone) block whose SIDE shows, the nearest to the doorstep within PUNCH_EDGE_R columns:
 * a block in a column's top three levels, of a PUNCH_EDGE_KINDS kind, with air beside it at its own level (a step, a bank, a pit wall), because the grass top
 * hides plain dirt. Dirt wins over stone whatever the distance. `kindAt(x, y, z)` = the block kind ('' = air / none). Ties go by x then z (pure, no rng).
 */
export function punchEdge(door: Pt3, kindAt: (x: number, y: number, z: number) => string, groundAt: (x: number, z: number) => number): Pt3 | null {
  let best: { at: Pt3; rank: number; d: number } | null = null;
  for (let dz = -PUNCH_EDGE_R; dz <= PUNCH_EDGE_R; dz++)
    for (let dx = -PUNCH_EDGE_R; dx <= PUNCH_EDGE_R; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dz)) < 2) continue; // not the doorstep itself
      const x = door.x + dx;
      const z = door.z + dz;
      const top = groundAt(x, z) - 1;
      if (top < 1) continue;
      for (let y = top; y >= top - 2 && y >= 1; y--) {
        const rank = PUNCH_EDGE_KINDS.indexOf(kindAt(x, y, z));
        if (rank < 0) continue;
        const open = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([ox, oz]) => kindAt(x + ox!, y, z + oz!) === '' && groundAt(x + ox!, z + oz!) - 1 < y + 1);
        if (!open) continue;
        const d = dx * dx + dz * dz;
        if (!best || rank < best.rank || (rank === best.rank && d < best.d)) best = { at: { x, y, z }, rank, d };
        break;
      }
    }
  return best ? best.at : null;
}

/** Phones (CSS width <= this) keep a right HUD column (the corner stack) that a world card must stay clear of. */
export const SIGN_PHONE_MAX_W = 680;
/** The right HUD column on a phone (px): a card's right edge stays at least this far from the screen's right edge. */
export const SIGN_HUD_RIGHT = 72;
/**
 * The signpost card's centre x (it is drawn centred over the post): clamped so the whole card stays on screen with an 8 px margin, and on a
 * phone its right edge stays at x <= innerWidth - SIGN_HUD_RIGHT (never under the right HUD column). A card wider than the room is centred in it.
 */
export function signCardX(cx: number, w: number, vw: number): number {
  const right = vw <= SIGN_PHONE_MAX_W ? SIGN_HUD_RIGHT : 8;
  const lo = 8 + w / 2;
  const hi = vw - right - w / 2;
  return hi < lo ? (8 + vw - right) / 2 : Math.min(hi, Math.max(lo, cx));
}
