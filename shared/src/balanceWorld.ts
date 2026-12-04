// BALANCE WORLD (WG1, docs/PLAN-WORLD-GAMEPLAY.md 3.1 GATES + 9): the trees on the land must not outpay the lakeside. Wood per hour of a
// stand of trees = min(the REGROW ceiling (trees x hour / stump time), the PACE of steady play (swings at the axe cooldown + a walk between
// trees)). The lakeside today: TREE_COUNT trees, TREE_REGROW_MS. The land: its wild trees (wildTreesOf, any land size) at
// REALM_TREE_REGROW_MS, plus (cap full) REALM_TREE_CAP planted trees, each felled once per its kind's growMs (a felled planted tree is gone
// and replanted). balanceWorld.test.ts holds: land wood/h <= the lakeside's; with the cap full <= 1.5x; sapling lineage <= 1.5; saplings a
// small share of the value (not a faucet); trees pay 0 gems. Pure.
import { AXE_COOLDOWN_MS, RANK_WEIGHTS, TREE_HITS, TREE_REGROW_MS, TREE_WOOD_MAX, TREE_WOOD_MIN } from './config.ts';
import { REALM_START_SIZE } from './config/realm.ts';
import {
  REALM_SAPLING_BACK,
  REALM_SAPLING_EXTRA_CHANCE,
  REALM_SAPLING_WILD_CHANCE,
  REALM_TREE_CAP,
  REALM_TREE_GEMS,
  REALM_TREE_REGROW_MS,
} from './config/realmTrees.ts';
import type { CatchType } from './fish.ts';
import { TREE_COUNT } from './lakeLayout.ts';
import { getMaterialType } from './materials.ts';
import { wildRegrowFactor, wildTreesOf } from './realm/trees.ts';
import { TREE_DATA } from './treeData.ts';
import { catchValue, regionWaitMult, tierCycleMs, waterCatchTable, type WaterTier } from './realm/waterFish.ts';
import type { MaterialId, Rank } from './types.ts';
import { TREE_RANK_DROPS } from './woodcut.ts';

/** ASSUMPTION: seconds of walking from one tree to the next in steady play (lakeside and land alike). */
export const WALK_BETWEEN_TREES_S = 2;
/** The steel axe (2 hits per swing): the best a player chops today. */
export const STEEL_AXE_HITS = 2;

/** The wood one fell gives on average. */
export const AVG_TREE_WOOD = (TREE_WOOD_MIN + TREE_WOOD_MAX) / 2;

/** Seconds per tree at steady play: the swings at the axe cooldown plus the walk to the next. */
export function chopSecondsPerTree(hitsPerSwing = STEEL_AXE_HITS): number {
  const swings = Math.ceil(TREE_HITS / hitsPerSwing);
  return ((swings - 1) * AXE_COOLDOWN_MS) / 1000 + WALK_BETWEEN_TREES_S;
}

/** Fells per hour of stands of trees: each stand = [trees, ms from one fell to the next]; the regrow ceiling, capped by the pace. */
export function steadyFellsPerHour(stands: readonly (readonly [number, number])[], hitsPerSwing = STEEL_AXE_HITS): number {
  const ceiling = stands.reduce((a, [n, cycleMs]) => a + (n * 3_600_000) / cycleMs, 0);
  return Math.min(ceiling, 3600 / chopSecondsPerTree(hitsPerSwing));
}

/** The lakeside's wood per hour today (8 trees, 5 min stumps, steel axe, steady play). */
export function lakesideWoodPerHour(): number {
  return steadyFellsPerHour([[TREE_COUNT, TREE_REGROW_MS]]) * AVG_TREE_WOOD;
}

/** Wild trees inside a land (gen 1 for now). */
export function realmWildTreeCount(seed: number, size: number = REALM_START_SIZE, gen = 1): number {
  return wildTreesOf({ gen, seed, size }).length;
}

/** The fastest planted cycle (the shortest growMs of a kind): a full cap felled as soon as grown. */
export function plantedCycleMs(): number {
  return Math.min(...TREE_DATA.map((t) => t.growMs));
}

/** Fells per hour on a land: its wild trees, plus a full cap of planted trees when `capFull`. */
export function realmFellsPerHour(seed: number, size: number = REALM_START_SIZE, capFull = false, gen = 1): number {
  const stands: [number, number][] = [[realmWildTreeCount(seed, size, gen), REALM_TREE_REGROW_MS * wildRegrowFactor({ gen, seed, size })]];
  if (capFull) stands.push([REALM_TREE_CAP, plantedCycleMs()]);
  return steadyFellsPerHour(stands);
}

/** Wood per hour on a land (see realmFellsPerHour). */
export function realmWoodPerHour(seed: number, size: number = REALM_START_SIZE, capFull = false, gen = 1): number {
  return realmFellsPerHour(seed, size, capFull, gen) * AVG_TREE_WOOD;
}

/** Saplings one planted sapling gives back over its life (it is felled once, then gone): back + the extra chance. Gate <= 1.5. */
export function saplingLineage(): number {
  return REALM_SAPLING_BACK + REALM_SAPLING_EXTRA_CHANCE;
}

const RANK_TOTAL = Object.values(RANK_WEIGHTS).reduce((a, b) => a + b, 0);

/** The item value of one fell's wood and ranked extra (woodcut.ts fellRoll), at baseValue. */
export function fellValue(): number {
  let v = AVG_TREE_WOOD * getMaterialType('wood').baseValue;
  for (const [rank, id] of Object.entries(TREE_RANK_DROPS) as [Rank, MaterialId][]) v += (RANK_WEIGHTS[rank] / RANK_TOTAL) * getMaterialType(id).baseValue;
  return v;
}

/** The highest sapling value of a kind. */
const maxSaplingValue = (): number => Math.max(...TREE_DATA.map((t) => t.saplingValue));

/** Sapling value per hour from WILD fells (the only new saplings: a planted one gives about its own back). */
export function wildSaplingValuePerHour(seed: number, size: number = REALM_START_SIZE, gen = 1): number {
  return steadyFellsPerHour([[realmWildTreeCount(seed, size, gen), REALM_TREE_REGROW_MS * wildRegrowFactor({ gen, seed, size })]]) * REALM_SAPLING_WILD_CHANCE * maxSaplingValue();
}

/** Gems per hour from realm trees (REALM_TREE_GEMS per fell: 0). */
export function realmTreeGemsPerHour(seed: number, size: number = REALM_START_SIZE): number {
  return realmFellsPerHour(seed, size, true) * REALM_TREE_GEMS;
}

// ---------- WG5 GATES (docs/PLAN-WORLD-GAMEPLAY.md 3.3): realm water never outfishes the lakeside ----------

/** Catches per hour of steady fishing in a water tier with a front list (region / stocked / WA4 conditions) and a cast pool (WA4
 * castPoolOf; default the base catches): the cycle model of waterFish.ts. */
export function waterFishPerHour(tier: WaterTier, front: ReadonlySet<string> = new Set(), pool?: readonly CatchType[]): number {
  return 3_600_000 / tierCycleMs(tier, Math.max(1, tier.waitMult) * regionWaitMult(tier, front, pool));
}

/** Item value per hour of a water tier (fish per hour x the value of a catch). */
export function waterValuePerHour(tier: WaterTier, front: ReadonlySet<string> = new Set(), pool?: readonly CatchType[]): number {
  return waterFishPerHour(tier, front, pool) * catchValue(waterCatchTable(tier, front, {}, pool));
}

/** The lakeside today in the same model: every rank, no front, wait x1. */
export const LAKE_TIER: WaterTier = { id: 'wild', name: 'Lakeside', minSurface: 0, minDepth: 0, ranks: ['common', 'rare', 'ultra_rare', 'legendary'], waitMult: 1 };
