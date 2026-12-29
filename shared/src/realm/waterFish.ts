// WG5 FISH ANY WATER (docs/PLAN-WORLD-GAMEPLAY.md 3.3): every realm water body of REALM_FISH_MIN_SURFACE surface columns or more fishes
// with the LAKE rules (fishing.ts whole: the bobber dip, the reel, fishRecords, weights). Only WHAT bites and HOW LONG the bite waits
// depend on the body: its TIER (shared/data/waterFish.json: by surface, depth and natural or made; legendary only in natural water) and
// its REGION (2 fish to the front, weight x regionBoost within their own rank). Stocked kinds (WG8, later) use the same "front" list.
// By construction no front list raises the value per hour: when it lifts the expected value of a catch, the bite waits that much longer
// (regionWaitMult). Gates: shared/src/balanceWorld.ts (every tier <= the lakeside's fish per hour and value per catch).
// WA4 (fishWhen.ts): a cast may carry CONDITIONS (the water's biome, the weather, the local hour): the `only` fish whose conditions hold join
// the table (castPoolOf; stocked kinds too, wherever they came from) and every fish whose `when` holds goes to the front. The same
// regionWaitMult, now against the BASE table, keeps value per hour flat: a richer table only bites slower.
import waterFishData from '../../data/waterFish.json';
import { FISH_BITE_MS, FISH_REEL, FISH_REEL_FULL, FISH_REEL_START, FISH_WAIT_MAX_MS, FISH_WAIT_MIN_MS, RANK_WEIGHTS } from '../config.ts';
import { BASE_CATCH_TYPES, CATCH_TYPES, type CatchType } from '../fish.ts';
import { castHintOf, catchAllowed, catchFavoured, type FishConditions, type WaterBiome } from '../fishWhen.ts';
import type { BaitPull } from '../fishBait.ts';
import { castLean, fishPowerOf, newFishSession, rollCm, type FishSession } from '../fishing.ts';
import { ownedRod } from '../gear.ts';
import { RANKS } from '../ranks.ts';
import type { Bonuses } from '../stats.ts';
import type { Rank, Rng } from '../types.ts';
import type { RegionName, WaterBody } from './water.ts';

export type WaterTierId = 'small_pond' | 'pond' | 'big_pond' | 'wild';

export interface WaterTier {
  id: WaterTierId;
  name: string;
  minSurface: number;
  minDepth: number;
  /** Only natural (seeded) water reaches this tier (the wild tier: legendary fish live only there). */
  naturalOnly?: boolean;
  /** The ranks that can bite. */
  ranks: Rank[];
  /** The lake's bite wait times this (>= 1). */
  waitMult: number;
}

interface WaterFishData {
  tiers: WaterTier[];
  regionBoost: number;
  regions: Record<RegionName, string[]>;
}

const DATA = waterFishData as unknown as WaterFishData;
export const WATER_TIERS: readonly WaterTier[] = DATA.tiers;
export const WATER_REGION_FISH: Readonly<Record<RegionName, readonly string[]>> = DATA.regions;
export const WATER_REGION_BOOST = DATA.regionBoost;

/** The facts of a body the table reads (a WaterBody, or a model in the gates). */
export interface BodyFacts {
  surface: number;
  depth: number;
  natural: boolean;
}

export const factsOf = (b: Pick<WaterBody, 'surface' | 'depth' | 'natural'>): BodyFacts => ({ surface: b.surface.length, depth: b.depth, natural: b.natural });

/** The tier of a body: the last tier whose conditions hold, or null (a puddle: "Too small to hold fish"). */
export function waterTierOf(b: BodyFacts): WaterTier | null {
  let out: WaterTier | null = null;
  for (const t of WATER_TIERS) if (b.surface >= t.minSurface && b.depth >= t.minDepth && (!t.naturalOnly || b.natural)) out = t;
  return out;
}

/** One line of a water's catch table: a catch and its chance (0..1). */
export interface WaterCatchChance {
  type: CatchType;
  rank: Rank;
  chance: number;
}

/** The rank odds of a cast: RANK_WEIGHTS times `mult`, only the tier's ranks that have catches, normalised. */
function rankOdds(tier: WaterTier, mult: Partial<Record<Rank, number>>, pool: readonly CatchType[] = BASE_CATCH_TYPES): Map<Rank, number> {
  const out = new Map<Rank, number>();
  let total = 0;
  for (const r of RANKS) {
    if (!tier.ranks.includes(r) || !pool.some((c) => c.rank === r)) continue;
    const w = RANK_WEIGHTS[r] * (mult[r] ?? 1);
    out.set(r, w);
    total += w;
  }
  for (const [r, w] of out) out.set(r, total > 0 ? w / total : 0);
  return out;
}

/** The weight of a catch in its rank: fish.json weight, x WATER_REGION_BOOST when it is in the front list. */
const weightIn = (c: CatchType, front: ReadonlySet<string>): number => c.weight * (front.has(c.id) ? WATER_REGION_BOOST : 1);

/** The front list of a water: its region's fish plus stocked kinds (never a legendary), plus (WA4) every catch whose `when` holds now. */
export function frontOf(region: RegionName, stocked: readonly string[] = [], cond?: FishConditions | null): Set<string> {
  const out = new Set([...(WATER_REGION_FISH[region] ?? []), ...stocked]);
  if (cond) for (const c of CATCH_TYPES) if (catchFavoured(c, cond)) out.add(c.id);
  return out;
}

/** WA4: what can bite a cast: the base catches, the `only` catches whose conditions hold, and every stocked kind (it swims there). */
export function castPoolOf(cond?: FishConditions | null, stocked: readonly string[] = []): CatchType[] {
  if (!cond && stocked.every((id) => BASE_CATCH_TYPES.some((c) => c.id === id))) return BASE_CATCH_TYPES;
  return CATCH_TYPES.filter((c) => catchAllowed(c, cond) || stocked.includes(c.id));
}

/** The whole catch table of a water (chances add up to 1). */
export function waterCatchTable(tier: WaterTier, front: ReadonlySet<string> = new Set(), mult: Partial<Record<Rank, number>> = {}, pool: readonly CatchType[] = BASE_CATCH_TYPES): WaterCatchChance[] {
  const out: WaterCatchChance[] = [];
  for (const [rank, p] of rankOdds(tier, mult, pool)) {
    const options = pool.filter((c) => c.rank === rank);
    const total = options.reduce((a, c) => a + weightIn(c, front), 0);
    for (const c of options) out.push({ type: c, rank, chance: (p * weightIn(c, front)) / total });
  }
  return out;
}

/** The expected baseValue of one catch from a table. */
export function catchValue(table: readonly WaterCatchChance[]): number {
  return table.reduce((a, l) => a + l.chance * l.type.baseValue, 0);
}

/** MODEL (the balancePond steady-fishing cycle): the cast swing before the wait, ms. */
export const WATER_MODEL_CAST_MS = 500;

/** The fastest reel of a rank (the catch bar from start to full, plus half the strike window), ms. */
export const reelMsOf = (rank: Rank): number => ((FISH_REEL_FULL - FISH_REEL_START) / FISH_REEL[rank].gain) * 1000 + FISH_BITE_MS[rank] / 2;

/** The mean steady-fishing cycle of a tier (cast + bite wait x `waitMult` + reel by its rank odds), ms. */
export function tierCycleMs(tier: WaterTier, waitMult = Math.max(1, tier.waitMult)): number {
  let reel = 0;
  for (const [rank, p] of rankOdds(tier, {})) reel += p * reelMsOf(rank);
  return WATER_MODEL_CAST_MS + ((FISH_WAIT_MIN_MS + FISH_WAIT_MAX_MS) / 2) * waitMult + reel;
}

/**
 * How much longer a bite waits because the front list lifts the value of a catch (>= 1; 1 without a front list): the whole cycle grows by
 * the value ratio, so value per hour never rises (only the wait carries it).
 */
export function regionWaitMult(tier: WaterTier, front: ReadonlySet<string>, pool: readonly CatchType[] = BASE_CATCH_TYPES): number {
  if (front.size === 0 && pool === BASE_CATCH_TYPES) return 1;
  const ratio = catchValue(waterCatchTable(tier, front, {}, pool)) / catchValue(waterCatchTable(tier));
  if (ratio <= 1) return 1;
  const tm = Math.max(1, tier.waitMult);
  const wait = ((FISH_WAIT_MIN_MS + FISH_WAIT_MAX_MS) / 2) * tm;
  return 1 + ((ratio - 1) * tierCycleMs(tier)) / wait;
}

/** Rolls what bites in a water: a rank by the table's odds, then a catch of that rank by its weight. */
export function rollWaterCatch(rng: Rng, tier: WaterTier, front: ReadonlySet<string> = new Set(), mult: Partial<Record<Rank, number>> = {}, pool?: readonly CatchType[], base: readonly CatchType[] = BASE_CATCH_TYPES): { type: CatchType; rank: Rank } {
  const all = rankOdds(tier, mult, base);
  // GP3-9 bait: only the ranks the pool holds, odds renormalised (no pool = unchanged, same rng use).
  const odds = pool ? new Map([...all].filter(([k]) => pool.some((c) => c.rank === k))) : all;
  const sum = pool ? [...odds.values()].reduce((a, b) => a + b, 0) || 1 : 1;
  let r = rng() * sum;
  let rank: Rank = [...odds.keys()][0] ?? 'common';
  for (const [k, p] of odds) {
    rank = k;
    if (r < p) break;
    r -= p;
  }
  const options = (pool ?? base).filter((c) => c.rank === rank);
  const total = options.reduce((a, c) => a + weightIn(c, front), 0);
  let x = rng() * total;
  let pick = options[options.length - 1]!;
  for (const c of options) {
    const w = weightIn(c, front);
    if (x < w) {
      pick = c;
      break;
    }
    x -= w;
  }
  return { type: pick, rank };
}

/** A water body as the client shows it (bobber, "what bites", the catch card's "caught at home"). */
export interface WaterBodyView {
  /** The surface cells (top water cell per column). */
  surface: { x: number; y: number; z: number }[];
  depth: number;
  natural: boolean;
  region: RegionName;
  /** Null = a puddle: "Too small to hold fish". */
  tier: WaterTierId | null;
  tierName: string;
  /** A MADE body (no natural water in it): a catch there is "caught at home". */
  home: boolean;
  /** WG8: the stocked fish kinds swimming in it (sorted ids; the 3D shadows and the bite table's front). */
  stocked: string[];
  /** WA4: the water's surroundings (waterBiome.ts) and the cast hint now ('Rain brings the copper trout.'; null = nothing special). */
  biome?: WaterBiome;
  hint?: string | null;
}

export function waterBodyView(b: WaterBody, stocked: readonly string[] = [], cond?: FishConditions | null): WaterBodyView {
  const tier = waterTierOf(factsOf(b));
  const view: WaterBodyView = { surface: b.surface.map((c) => ({ ...c })), depth: b.depth, natural: b.natural, region: b.region, tier: tier?.id ?? null, tierName: tier?.name ?? 'Puddle', home: !b.natural, stocked: [...stocked] };
  if (cond) {
    view.biome = cond.biome;
    view.hint = tier ? castHintOf(CATCH_TYPES, cond, tier.ranks) : null;
  }
  return view;
}

/** The rank multiplier a cast uses: the rod's, and Trophy hunter on the ranks above common (as fishing.ts newFishSession). */
function castMult(gear: readonly string[], skill?: Bonuses): Partial<Record<Rank, number>> {
  const rod = ownedRod(gear as never);
  const odds = 1 + (skill?.rankOddsPct ?? 0) / 100;
  const mult: Partial<Record<Rank, number>> = { ...(rod?.rankMultiplier ?? {}) };
  if (odds !== 1) for (const r of RANKS) if (r !== 'common') mult[r] = (mult[r] ?? 1) * odds;
  return mult;
}

/**
 * A new session for a cast into a realm water body: the lake's session (newFishSession: the rod, the skills, the reel), with the catch rolled
 * from the body's table and the bite wait x tier.waitMult x regionWaitMult. Null for a puddle (too small to hold fish).
 */
export function newBodySession(body: BodyFacts & { region: RegionName }, rng: Rng, gear: readonly string[] = [], skill?: Bonuses, stocked: readonly string[] = [], pool?: readonly CatchType[], cond?: FishConditions | null, pull?: BaitPull): FishSession | null {
  const tier = waterTierOf(body);
  if (!tier) return null;
  const s = newFishSession(rng, gear, skill);
  const front = frontOf(body.region, stocked, cond);
  const base = castPoolOf(cond, stocked);
  const mult = castMult(gear, skill);
  if (pull) for (const r of RANKS) mult[r] = (mult[r] ?? 1) * (pull.rankMultiplier[r] ?? 1);
  // The fishmonger's bait lures every fish of THIS water, its own kinds too; a dish brings its family.
  const { type, rank } = rollWaterCatch(rng, tier, front, mult, pull ? base.filter((c) => c.kind === 'fish') : pool, base);
  const cm = rollCm(type, rng, castLean(gear, skill, pull));
  const wait = Math.max(1, tier.waitMult) * regionWaitMult(tier, front, base);
  return { ...s, catchId: type.id, rank, cm, fishPower: fishPowerOf(type, cm), waitMs: Math.round(s.waitMs * wait) };
}
