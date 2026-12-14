// F1 HOT SPOTS AND DEPTH (owner 14 Dec "fishing is boring", docs/PLAN-DEPTH-14DEC.md F1; F2 streak helpers at the end). Pure.
//
//   WHERE THE BOBBER LANDS MATTERS:
//   - DEPTH: the pond's shallow rim (terrain level < FISH_DEEP_LEVEL) favours the 'pond' family (perch, loach, carp, catfish); the navy
//     deep middle favours 'river' and 'deep' (dace, trout, pike, eels, sturgeon). Each favoured fish weighs FISH_DEPTH_FAVOUR more
//     WITHIN its rank.
//   - HOT SPOTS: two spots (one shallow, one deep) that move every FISH_SPOT_SLOT_MS, a pure function of the time (the same for every
//     player, no save). A bobber inside one bites sooner (FISH_SPOT_WAIT_MULT) and its FEATURED fish (a common or rare of the spot's
//     favoured families) weighs FISH_SPOT_FEATURE_MULT more within its rank.
//   Rank odds never change (rollCatch rolls the rank first over the same ranks): the gems of a catch stay the same. The rate gate is
//   balanceFishSpots.ts. Kill switch FISH_DEPTH_ENABLED (callers check it: these functions always answer).
import {
  FISH_DEEP_LEVEL,
  FISH_DEPTH_FAVOUR,
  FISH_PERFECT_MS,
  FISH_PERFECT_START,
  FISH_SPOT_FEATURE_MULT,
  FISH_SPOT_RADIUS_PX,
  FISH_SPOT_SLOT_MS,
  FISH_SPOT_WAIT_MULT,
  FISH_STREAK_N,
  FISH_STREAK_WAIT_MULT,
  LAKE_CELL,
  LAKE_PIER,
  LAKE_POND_DECOR,
} from './config.ts';
import { BASE_CATCH_TYPES, type CatchType, type FishFamily } from './fish.ts';
import { isPierCell, isWater, isWaterCell, LAKE_COLS, LAKE_ROWS, terrainAt } from './lakeLayout.ts';
import type { FishSession } from './fishing.ts';
import { seededRng } from './rng.ts';
import type { Point } from './types.ts';

export type WaterDepth = 'shallow' | 'deep';

/** The families a depth favours. OWNER OPEN (which family lives where). */
export const DEPTH_FAMILIES: Record<WaterDepth, readonly FishFamily[]> = { shallow: ['pond'], deep: ['river', 'deep'] };

export interface FishSpot {
  /** The middle, lake px. */
  x: number;
  y: number;
  depth: WaterDepth;
  /** The catch id this spot features (a base fish of the depth's families, common or rare). */
  featured: string;
}

export interface FishSpotsNow {
  spots: FishSpot[];
  /** The slot index (floor(now / FISH_SPOT_SLOT_MS)). */
  slot: number;
  /** When these spots move on (ms, the same clock as `now`). */
  endsAt: number;
}

/** The depth of the water at a lake point (any point; land reads as shallow). */
export function waterDepthAt(p: Point): WaterDepth {
  return terrainAt(p) >= FISH_DEEP_LEVEL ? 'deep' : 'shallow';
}

/** Px from the pier's rectangle (0 on or in it). */
function pierDist(p: Point): number {
  const nx = Math.min(Math.max(p.x, LAKE_PIER.x), LAKE_PIER.x + LAKE_PIER.w);
  const ny = Math.min(Math.max(p.y, LAKE_PIER.y), LAKE_PIER.y + LAKE_PIER.h);
  return Math.hypot(p.x - nx, p.y - ny);
}

/**
 * The cell centres a hot spot may sit on: open water all round its circle (never over the bank), clear of the pier and the rowboat,
 * split by depth. Fixed geometry, computed once.
 */
let candidates: Record<WaterDepth, Point[]> | null = null;
export function spotCandidates(): Record<WaterDepth, Point[]> {
  if (candidates) return candidates;
  const out: Record<WaterDepth, Point[]> = { shallow: [], deep: [] };
  const boats = LAKE_POND_DECOR.filter((d) => d.kind === 'rowboat');
  const ring = FISH_SPOT_RADIUS_PX * 0.8;
  for (let r = 0; r < LAKE_ROWS; r++) {
    for (let c = 0; c < LAKE_COLS; c++) {
      if (!isWaterCell(c, r) || isPierCell(c, r)) continue;
      const p = { x: (c + 0.5) * LAKE_CELL, y: (r + 0.5) * LAKE_CELL };
      if (pierDist(p) < FISH_SPOT_RADIUS_PX + 8) continue;
      if (boats.some((b) => Math.hypot(b.x - p.x, b.y - 20 - p.y) < FISH_SPOT_RADIUS_PX + 16)) continue;
      const around = [[ring, 0], [-ring, 0], [0, ring], [0, -ring]] as const;
      if (!around.every(([dx, dy]) => isWater({ x: p.x + dx, y: p.y + dy }))) continue;
      out[waterDepthAt(p)].push(p);
    }
  }
  candidates = out;
  return out;
}

/** The base fish a spot of this depth may feature: commons and rares of the depth's families (never `only` fish, never things). */
export function featurePool(depth: WaterDepth): CatchType[] {
  const fam = DEPTH_FAMILIES[depth];
  return BASE_CATCH_TYPES.filter((c) => c.kind === 'fish' && (c.rank === 'common' || c.rank === 'rare') && (c.family ?? []).some((f) => fam.includes(f)));
}

/** The hot spots at time `now` (ms): one shallow, one deep (when the pond has candidates of that depth), from a seed of the slot. */
export function fishSpotsAt(now: number): FishSpotsNow {
  const slot = Math.floor(now / FISH_SPOT_SLOT_MS);
  const rng = seededRng((slot * 2654435761) >>> 0 || 1);
  const spots: FishSpot[] = [];
  for (const depth of ['shallow', 'deep'] as const) {
    const all = spotCandidates()[depth].filter((p) => spots.every((s) => Math.hypot(s.x - p.x, s.y - p.y) >= FISH_SPOT_RADIUS_PX * 2.5));
    const pool = featurePool(depth);
    const p = all[Math.floor(rng() * all.length)];
    const f = pool[Math.floor(rng() * pool.length)];
    if (p && f) spots.push({ x: p.x, y: p.y, depth, featured: f.id });
  }
  return { spots, slot, endsAt: (slot + 1) * FISH_SPOT_SLOT_MS };
}

/** The hot spot a lake point is in, or null. */
export function spotAt(spots: readonly FishSpot[], p: Point): FishSpot | null {
  for (const s of spots) if (Math.hypot(s.x - p.x, s.y - p.y) <= FISH_SPOT_RADIUS_PX) return s;
  return null;
}

/** What a cast's landing point means: its depth and the hot spot it is in (null = none). */
export interface CastWater {
  depth: WaterDepth;
  spot: FishSpot | null;
}

/** The cast water at a bobber point at time `now`. */
export function castWaterAt(p: Point, now: number): CastWater {
  return { depth: waterDepthAt(p), spot: spotAt(fishSpotsAt(now).spots, p) };
}

/**
 * The catch pool of a cast: `pool` (the base table or a bait pool) with the weights tilted WITHIN each rank: the depth's favoured
 * families x FISH_DEPTH_FAVOUR, the spot's featured fish x FISH_SPOT_FEATURE_MULT. Same entries, same ranks (rank odds unchanged).
 */
export function castPool(cast: CastWater, pool: readonly CatchType[] = BASE_CATCH_TYPES): CatchType[] {
  const fam = DEPTH_FAMILIES[cast.depth];
  return pool.map((c) => {
    let w = c.weight;
    if (c.kind === 'fish' && (c.family ?? []).some((f) => fam.includes(f))) w *= FISH_DEPTH_FAVOUR;
    if (cast.spot && c.id === cast.spot.featured) w *= FISH_SPOT_FEATURE_MULT;
    return w === c.weight ? c : { ...c, weight: w };
  });
}

/** F1 + F2: the bite wait multiplier of a cast: a hot spot, and a full streak (`streakReady`). */
export function castWaitMult(cast: CastWater | null, streakReady: boolean): number {
  return (cast?.spot ? FISH_SPOT_WAIT_MULT : 1) * (streakReady ? FISH_STREAK_WAIT_MULT : 1);
}

// ---------- F2: the streak (the running API keeps the count; no save) ----------

/** True when a streak count earns the quick next bite. */
export function streakReady(count: number): boolean {
  return count >= FISH_STREAK_N;
}

/**
 * The streak after a lake line ended: a catch adds one, a miss, an escape or an early pull-up starts again at 0, a cancel (walked
 * away, Escape) leaves it (the quick bite then waits for the next cast). `usedQuick` = this cast had the quick bite: a catch on it
 * spends the streak (0: three more catches earn the next one, so at best every 4th cast is quick).
 */
export function nextStreak(count: number, outcome: 'caught' | 'escaped' | 'missed' | 'early' | 'cancelled', usedQuick: boolean): number {
  if (outcome === 'cancelled') return count;
  if (outcome !== 'caught') return 0;
  return usedQuick ? 0 : count + 1;
}

/**
 * F1 + F2: a fresh lake session (rolled from castPool) made into a depth cast: the bite wait x castWaitMult, the perfect strike window,
 * and the look flags (hot, depth, quick). `cast` null = the landing point is unknown (no spot, no depth flag; the perfect strike and the
 * streak still count).
 */
export function lakeCastSession(s: FishSession, cast: CastWater | null, streak: number): FishSession {
  const quick = streakReady(streak);
  return {
    ...s,
    waitMs: Math.round(s.waitMs * castWaitMult(cast, quick)),
    perfectMs: FISH_PERFECT_MS,
    perfectStart: FISH_PERFECT_START,
    ...(cast ? { depth: cast.depth, hot: cast.spot !== null } : {}),
    ...(quick ? { quick: true } : {}),
  };
}
