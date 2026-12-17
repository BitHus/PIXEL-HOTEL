// SPLICE AT ONCE (owner 17 Dec): a splice shows its NEW plant straight away, never two plants (or a marker stake) in one cell. The old
// plant shrinks away with a twist while the new one pops in, and a sparkle burst rises (more and brighter for a rarer result).
// Pure (no three.js), tested in Node; plants3d.ts (rooms) and realm/realmPlants3d.ts (the land) draw it. Look only: no rule or save.
import { getMaterialType, isMaterialId, splice, type Plant, type Rank, type SeedId } from '@pixel-hotel/shared';

/** The old plant's shrink, ms. */
export const SPLICE_OUT_MS = 220;
/** The new plant's pop-in (it starts as the old one is gone), ms. */
export const SPLICE_IN_MS = 520;
/** The sparkles' life, ms. */
export const SPARKLE_MS = 900;

/** The seed a plant SHOWS: a spliced plant shows its result (one plant per cell), else its own seed. */
export function shownSeed(plant: Pick<Plant, 'seed' | 'with'>): SeedId {
  return plant.with ? (splice(plant.seed as SeedId, plant.with as SeedId) ?? (plant.seed as SeedId)) : (plant.seed as SeedId);
}

/** The rank of a spliced plant's result (common when unknown). */
export function spliceRank(plant: Pick<Plant, 'seed' | 'with'>): Rank {
  const s = shownSeed(plant);
  return isMaterialId(s) ? getMaterialType(s).rank : 'common';
}

/** How many sparkles a splice throws: rarer = bigger. */
export function sparkleCount(rank: Rank): number {
  return rank === 'legendary' ? 30 : rank === 'ultra_rare' ? 22 : rank === 'rare' ? 15 : 9;
}

/** Sparkle colours (palette names): butter and white, plus the rank colour of the world (rareBlockFx RARE_RANK_COLOR). */
export function sparkleColors(rank: Rank): readonly string[] {
  const rc = rank === 'legendary' ? 'gold' : rank === 'ultra_rare' ? 'orchid' : rank === 'rare' ? 'sky' : 'lime';
  return ['butter', 'white', rc, rc];
}

const clamp01 = (v: number): number => (v <= 0 || Number.isNaN(v) ? 0 : v >= 1 ? 1 : v);

/** The old plant at age ms: shrinks to nothing with a quarter turn (null once gone). */
export function spliceOutPose(ageMs: number): { s: number; spin: number } | null {
  if (ageMs >= SPLICE_OUT_MS) return null;
  const k = clamp01(ageMs / SPLICE_OUT_MS);
  return { s: (1 - k) ** 1.5, spin: k * Math.PI * 0.5 };
}

/** The new plant at age ms (age 0 = the splice): hidden while the old one shrinks, then pops past 1 and settles (null once at rest). */
export function spliceInPose(ageMs: number): { sx: number; sy: number } | null {
  const t = ageMs - SPLICE_OUT_MS * 0.6;
  if (t >= SPLICE_IN_MS) return null;
  if (t <= 0) return { sx: 0.001, sy: 0.001 };
  const k = t / SPLICE_IN_MS;
  // ease-out-back: overshoots to about 1.2, then a small squash wobble settles on 1
  const c = 2.2;
  const grow = 1 + (c + 1) * (k - 1) ** 3 + c * (k - 1) ** 2;
  const sy = Math.max(0.001, grow);
  return { sx: Math.max(0.001, 1 + (grow - 1) * 0.6), sy };
}

/** One sparkle's start (deterministic from its index): a direction round the plant, a rise speed and a delay. */
export function sparkleSeed(i: number, n: number): { ang: number; out: number; rise: number; delay: number; size: number } {
  const h = Math.sin(i * 12.9898 + n * 78.233) * 43758.5453;
  const f = h - Math.floor(h);
  return { ang: (i / n) * Math.PI * 2 + f * 0.8, out: 0.3 + f * 0.45, rise: 0.55 + ((i * 7) % 5) * 0.12, delay: (i % 4) * 40, size: 0.6 + ((i * 3) % 4) * 0.2 };
}

/** A sparkle at age ms: offset from the plant's foot and its scale (twinkles, then fades); null before its delay or once over. */
export function sparklePose(seed: ReturnType<typeof sparkleSeed>, ageMs: number): { x: number; y: number; z: number; s: number } | null {
  const t = ageMs - seed.delay;
  if (t < 0 || t >= SPARKLE_MS) return null;
  const k = t / SPARKLE_MS;
  const r = seed.out * (1 - (1 - k) ** 2);
  const twinkle = 0.65 + 0.35 * Math.abs(Math.sin(k * Math.PI * 5 + seed.ang));
  return { x: Math.cos(seed.ang) * r, y: 0.25 + seed.rise * k, z: Math.sin(seed.ang) * r, s: seed.size * twinkle * (1 - k) };
}
