// LAND MARKS, the PURE part (guide chapter "Your land", NOTES GUIDE V2 YOUR LAND): WHAT the 3D guide mark stands on while a land step is
// the current doable step and the avatar is in the realm. punch = the nearest punchable dirt block (else stone), pickup = the nearest
// drop (no drop on the ground: the next block to punch), first seed = the nearest dirt block, plant = the nearest free block top in reach (only with a seed in the bag), harvest = the
// nearest grown plant (a grown turnip first), else the plant ready first in a CALM "growing" state. Nearest by distance from the feet, ties by x then z (no rng),
// a little hysteresis so the mark does not hop between two blocks while walking, null when there is nothing to mark.
// No THREE here: plain numbers, tested in guideMarkPlan.test.ts. Draw side: guideMark3d.ts; the step comes from game/guideLand.ts.
import { realmBlockId, type SeedId } from '@pixel-hotel/shared';

export interface Pt3 {
  x: number;
  y: number;
  z: number;
}

/** The numbers of the land mark (PROPOSALS, look only: no rule, no economy). */
export const LAND_MARK = {
  /** Blocks and plant hosts are searched this many columns round the feet (Chebyshev). */
  r: 8,
  /** A block may lie this many levels above or below the block under the feet. */
  dy: 3,
  /** Under the top block this many more levels count when their SIDE shows (a step, a bank, a pit wall). */
  under: 2,
  /** The mark stays on its block while that block is at most this much farther than the nearest one (columns). */
  keep: 1.5,
  /** The search runs this often (ms); the glow itself moves every frame. */
  everyMs: 200,
} as const;

export type LandMarkStep = 'punch' | 'pickup' | 'seed' | 'plant' | 'harvest' | 'harvest_turnip';

const STEP_OF: Readonly<Record<string, LandMarkStep>> = { punch: 'punch', pickup_place: 'pickup', first_seed: 'seed', plant_dirt: 'plant', plant_turnip: 'plant', harvest_land: 'harvest', harvest_turnip: 'harvest_turnip' };

/** FH-B: the seed a plant step plants (a food seed needs a soil host: the mark then only stands on dirt or grass); absent = any seed. */
const SEED_OF: Readonly<Record<string, SeedId>> = { plant_turnip: 'turnip_seed' };

/** The seed the plant mark of this guide step is for (the planting rule checks its host), or null = any seed. */
export function landMarkSeed(stepId: string | null): SeedId | null {
  return stepId !== null && Object.hasOwn(SEED_OF, stepId) ? SEED_OF[stepId]! : null;
}

/** TESTER 19 DEC H1: true for a guide step whose block mark asks for a PUNCH (seeds in hand then punch the mark, never plant on it). */
export function isPunchMarkStep(stepId: string | null): boolean {
  const s = landMarkStep(stepId);
  return s === 'punch' || s === 'pickup' || s === 'seed';
}

/** The land mark of a guide step id (guideV2.json), or null for a step that has none (land_walk: the travel hint points the way). */
export function landMarkStep(stepId: string | null): LandMarkStep | null {
  return stepId !== null && Object.hasOwn(STEP_OF, stepId) ? STEP_OF[stepId]! : null;
}

export interface LandMark {
  /** block = a glow round the whole block, top = a plate on its top face, drop = a small glow on the drop, plant = a glow round the plant. */
  shape: 'block' | 'top' | 'drop' | 'plant';
  /** The block cell (a drop: the column it lies in and its level). */
  cell: Pt3;
  /** The centre of the mark in world units. */
  at: Pt3;
  /** True = nothing to do yet (a plant still growing): a still, dimmer mark. */
  calm: boolean;
  /** A block in flat ground (only its top shows): the draw side lays a plate on it (a box round it read as an empty ghost cube). */
  flat?: boolean;
}

export interface LandMarkWorld {
  /** The avatar's feet in world units (y = the standing level). */
  feet: Pt3;
  /** The block kind at a cell ('' = air / none; the realm palette names: 'grass', 't:dirt', 't:stone', 'dirt' ...). */
  kindAt(x: number, y: number, z: number): string;
  /** The standing level of a column (top solid block + 1; below 1 = none). */
  groundAt(x: number, z: number): number;
  /** True when a punch at this block would be refused for good (protected plot, a plant or a tree on it, holds water, never breaks). */
  blocked(x: number, y: number, z: number): boolean;
  /** True when a seed can go on this block's top (the planting rule without the reach). */
  plantable(x: number, y: number, z: number): boolean;
  /** How far the avatar plants (shared REALM_REACH + the skill bonus on the side). */
  reach: { side: number; up: number; down: number };
  /** Ground drops in block units (x, z = the point they lie at, lvl = their standing level). */
  drops: readonly { x: number; z: number; lvl: number }[];
  /** Plants by their host block. */
  plants: readonly { x: number; y: number; z: number; seed?: SeedId; with?: SeedId; plantedAt: number; readyAt: number }[];
  /** The API clock (ms): is a plant grown? */
  now: number;
  /** A seed is in the bag (the hotbar shows bag items). */
  hasSeed: boolean;
}

/**
 * How well a kind suits a punch mark: 0 = breaks as dirt (dirt, grass, sand, moss ...: it can drop the dirt seed), 1 = breaks as stone
 * (only when `stone`), -1 = not a mark. The road and the cobbles are built things: the guide never asks to dig them up.
 */
export function punchRank(kind: string, stone: boolean): number {
  if (kind === '' || kind === 't:path' || kind === 't:cobble') return -1;
  const id = realmBlockId(kind);
  return id === 'dirt' ? 0 : stone && id === 'stone' ? 1 : -1;
}

const SIDES: readonly (readonly [number, number])[] = [[1, 0], [-1, 0], [0, 1], [0, -1]];

interface Cand {
  cell: Pt3;
  rank: number;
  d: number;
}

/** The better of two candidates: lower rank first, then nearer; a tie keeps the first seen (the scan goes z then x: stable). */
const better = (a: Cand | null, b: Cand): Cand => (!a || b.rank < a.rank || (b.rank === a.rank && b.d < a.d) ? b : a);

const sameCell = (a: Pt3, b: Pt3): boolean => a.x === b.x && a.y === b.y && a.z === b.z;

/** The pick with hysteresis: `kept` (the last mark, still a candidate) stays while it has the best rank and is at most LAND_MARK.keep farther. */
const settle = (best: Cand | null, kept: Cand | null): Cand | null => (best && kept && kept.rank === best.rank && Math.sqrt(kept.d) <= Math.sqrt(best.d) + LAND_MARK.keep ? kept : best);

/** Calls `each` for every column within LAND_MARK.r of the feet but the one the avatar stands in, with its squared distance from the feet. */
function columns(w: LandMarkWorld, each: (x: number, z: number, d: number) => void): void {
  const fx = Math.floor(w.feet.x);
  const fz = Math.floor(w.feet.z);
  for (let dz = -LAND_MARK.r; dz <= LAND_MARK.r; dz++)
    for (let dx = -LAND_MARK.r; dx <= LAND_MARK.r; dx++) {
      if (dx === 0 && dz === 0) continue; // never the block under the feet (the avatar hides it, and digging it drops the avatar)
      const x = fx + dx;
      const z = fz + dz;
      each(x, z, (x + 0.5 - w.feet.x) ** 2 + (z + 0.5 - w.feet.z) ** 2);
    }
}

/**
 * The nearest block to punch: in each column the top block, else one of the LAND_MARK.under levels below it whose side shows; a kind
 * of punchRank >= 0, not blocked, within LAND_MARK.dy levels of the block under the feet. Dirt wins over stone whatever the distance.
 */
export function nearestPunch(w: LandMarkWorld, stone: boolean, prev: Pt3 | null = null): Pt3 | null {
  const under = Math.round(w.feet.y) - 1;
  let best: Cand | null = null;
  let kept: Cand | null = null;
  columns(w, (x, z, d) => {
    const top = w.groundAt(x, z) - 1;
    if (top < 1) return;
    for (let y = top; y >= top - LAND_MARK.under && y >= 1; y--) {
      if (Math.abs(y - under) > LAND_MARK.dy) continue;
      const rank = punchRank(w.kindAt(x, y, z), stone);
      if (rank < 0 || w.blocked(x, y, z)) continue;
      const shows = y === top || SIDES.some(([ox, oz]) => w.kindAt(x + ox, y, z + oz) === '' && w.groundAt(x + ox, z + oz) - 1 < y);
      if (!shows) continue;
      const c: Cand = { cell: { x, y, z }, rank, d };
      best = better(best, c);
      if (prev && sameCell(prev, c.cell)) kept = c;
      return; // one block a column: the highest that shows
    }
  });
  return settle(best, kept)?.cell ?? null;
}

/** The nearest block top a seed can go on: in reach first (whatever the distance of the others), else the nearest within LAND_MARK.r. */
export function nearestPlantTop(w: LandMarkWorld, prev: Pt3 | null = null): Pt3 | null {
  const fx = Math.floor(w.feet.x);
  const fz = Math.floor(w.feet.z);
  const fy = Math.round(w.feet.y);
  let best: Cand | null = null;
  let kept: Cand | null = null;
  columns(w, (x, z, d) => {
    const y = w.groundAt(x, z) - 1;
    if (y < 1 || Math.abs(y - (fy - 1)) > LAND_MARK.dy || !w.plantable(x, y, z)) return;
    const dy = y - fy;
    const inReach = Math.abs(x - fx) <= w.reach.side && Math.abs(z - fz) <= w.reach.side && dy >= -w.reach.down && dy <= w.reach.up;
    const c: Cand = { cell: { x, y, z }, rank: inReach ? 0 : 1, d };
    best = better(best, c);
    if (prev && sameCell(prev, c.cell)) kept = c;
  });
  return settle(best, kept)?.cell ?? null;
}

/**
 * The land mark of a step now, or null when there is nothing to mark. `prev` = the mark of the last search (it stays while it is still
 * about as near as the nearest: no hopping while the avatar walks).
 */
export function pickLandMark(step: LandMarkStep, w: LandMarkWorld, prev: LandMark | null = null): LandMark | null {
  if (step === 'punch' || step === 'seed') {
    const c = nearestPunch(w, step === 'punch', prev?.shape === 'block' ? prev.cell : null);
    if (!c) return null;
    const flat = SIDES.every(([ox, oz]) => w.kindAt(c.x + ox, c.y, c.z + oz) !== '');
    return { shape: 'block', cell: c, at: { x: c.x + 0.5, y: c.y + 0.5, z: c.z + 0.5 }, calm: false, ...(flat ? { flat } : {}) };
  }
  if (step === 'plant') {
    if (!w.hasSeed) return null;
    const c = nearestPlantTop(w, prev?.shape === 'top' ? prev.cell : null);
    return c ? { shape: 'top', cell: c, at: { x: c.x + 0.5, y: c.y + 1, z: c.z + 0.5 }, calm: false } : null;
  }
  if (step === 'pickup') {
    let near: { x: number; z: number; lvl: number } | null = null;
    let nd = Infinity;
    for (const d of w.drops) {
      const dd = (d.x - w.feet.x) ** 2 + (d.z - w.feet.z) ** 2;
      if (dd < nd) {
        near = d;
        nd = dd;
      }
    }
    if (near) return { shape: 'drop', cell: { x: Math.floor(near.x), y: near.lvl, z: Math.floor(near.z) }, at: { x: near.x, y: near.lvl + 0.3, z: near.z }, calm: false };
    return pickLandMark('punch', w, prev); // nothing popped out (a break may drop nothing): the next block to punch
  }
  // harvest: the nearest grown plant; none grown = the plant ready first, calm.
  const dist = (p: { x: number; z: number }): number => (p.x + 0.5 - w.feet.x) ** 2 + (p.z + 0.5 - w.feet.z) ** 2;
  const order = (a: { x: number; z: number }, b: { x: number; z: number }): number => dist(a) - dist(b) || a.x - b.x || a.z - b.z;
  // The first harvest points back to the tutorial crop. Any harvest still counts if it was spliced or lost.
  const turnips = w.plants.filter((p) => p.seed === 'turnip_seed' && !p.with);
  const plants = step === 'harvest_turnip' || turnips.length ? turnips : w.plants;
  // TESTER 20 DEC CLARITY 4: 'Any grown plant counts' (harvest_land): with no grown tutorial turnip, any grown plant is marked (the mark
  // sat on the newest, unripe turnip while a grown plant waited); none grown = the plant that is ready FIRST (calm), not the newest.
  const grown = (list: typeof plants) => list.filter((p) => w.now >= p.readyAt).sort(order);
  let ripe = grown(plants);
  if (ripe.length === 0 && step === 'harvest' && plants !== w.plants) ripe = grown(w.plants);
  const young = ripe.length > 0 ? [] : [...plants].sort((a, b) => a.readyAt - b.readyAt || order(a, b));
  const p = ripe[0] ?? young[0];
  return p ? { shape: 'plant', cell: { x: p.x, y: p.y, z: p.z }, at: { x: p.x + 0.5, y: p.y + 1.45, z: p.z + 0.5 }, calm: ripe.length === 0 } : null;
}

/**
 * ONE HIGHLIGHT (owner 30 Dec, on the phone: 'a 3D highlight and another one on top of a block while I walked about, waiting for the plant'):
 * who shows, the guide's mark or the yellow aim box / ghost of the hand? True = the aim, false = the mark; never both.
 * A finger or key at work always shows what it hits. Else the mark leads; a CALM one (a plant still growing: nothing to do) also gives way
 * to a block in the hand and to a mouse that points somewhere.
 */
export function aimLeads(mark: Pick<LandMark, 'calm'> | null, hand: { acting: boolean; block: boolean; pointing: boolean }): boolean {
  return mark === null || hand.acting || (mark.calm && (hand.block || hand.pointing));
}

/** True when two marks are the same thing at the same place (the draw side then keeps its pulse running). */
export function sameLandMark(a: LandMark | null, b: LandMark | null): boolean {
  if (!a || !b) return a === b;
  return a.shape === b.shape && a.calm === b.calm && a.flat === b.flat && a.at.x === b.at.x && a.at.y === b.at.y && a.at.z === b.at.z;
}

/** The glow's box (world units) by shape. */
export const LAND_MARK_SIZE: Readonly<Record<LandMark['shape'], Pt3>> = {
  block: { x: 1.06, y: 1.06, z: 1.06 },
  top: { x: 1.04, y: 0.12, z: 1.04 },
  drop: { x: 0.62, y: 0.62, z: 0.62 },
  plant: { x: 0.9, y: 0.95, z: 0.9 },
};

/** The fill's opacity at time `t` (s): a pulse; `still` (reduced motion) or a calm mark = steady. */
export function landMarkGlow(t: number, calm: boolean, still: boolean): number {
  if (calm) return 0.14;
  return still ? 0.3 : 0.2 + 0.14 * (0.5 + 0.5 * Math.sin(t * 5));
}
