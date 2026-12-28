// FV20 FARM GATES (docs/PLAN-FARM-REVIVAL-4DEC.md FV20): the EC3-style rows for the farm payoffs BEFORE FV7-FV13 ship: waterGain (FV7),
// qualityValue (FV8), giantYield (FV9), farmOrderValue (FV13). Pure maths on the real rules and data with the PLACEHOLDER numbers of
// config/farmCare.ts (OWNER OPEN; every flag is off, so the live game is unchanged). The guard every row serves: farm payoffs go to
// ITEMS, DISH QUALITY, RENOWN and SHOW-OFF, never more gems per hour. Gates in balanceFarm.test.ts; tools/simulate-economy.ts prints
// the rows (section FARM). The limits are TEST limits: a failing gate means a game number must change (owner decision), never the limit.

import { harvestYield } from './balance.ts';
import {
  BLOCK_HIT_COOLDOWN_MS,
  COMFORT_GEMS,
  FARM_ORDER,
  GIANT_BONUS_ITEMS,
  GIANT_CROPS,
  GIANT_ITEMS,
  MENU_BREADTH_MAX,
  PLANT_SPROUT_SHARE,
  QUALITY_CHANCE,
  QUALITY_HOUSE_BONUS,
  QUALITY_RENOWN,
  SEED_YIELD,
  WATER_GROW_MULT,
  WATER_HARVEST_GEMS,
} from './config.ts';
import { commissionDayCap } from './commissions.ts';
import { harvestPlant } from './farm.ts';
import { boostPlant, companionsOf } from './farmCompanions.ts';
import { houseBonus } from './houseBonus.ts';
import { CROP_TYPES, DRINK_TYPES, FOOD_TYPES } from './materials.ts';
import type { Plant } from './room.ts';
import { isFoodSeed, seedGrowMs, seedRank } from './seeds.ts';
import type { SeedId } from './types.ts';
import { waterPlant } from './watering.ts';

/** The crop seeds the farm rows look at (every food crop of crops.json). */
export function farmCropSeeds(): SeedId[] {
  return CROP_TYPES.map((c) => c.seed as SeedId).filter((s) => isFoodSeed(s));
}

// ---------- FV7 waterGain ----------

/**
 * The grow time of ONE plant cared for at its best: planted at 0 (companion boost first when `companion`), watered at once and again the
 * first ms of its 'small' stage (the most a watering can take off). Real rules (boostPlant, waterPlant with the flag forced on).
 */
export function caredGrowMs(seed: SeedId, water: boolean, companion: boolean, mult: number = WATER_GROW_MULT): number {
  let p: Plant = { seed, plantedAt: 0, readyAt: seedGrowMs(seed) };
  if (companion) p = boostPlant(p, 0);
  if (water) {
    p = waterPlant(p, 0, true, mult);
    const small = Math.ceil((p.readyAt - p.plantedAt) * PLANT_SPROUT_SHARE);
    p = waterPlant(p, small, true, mult);
  }
  return p.readyAt - p.plantedAt;
}

/** FV7: per food crop the best-case gain in items per cell-hour from watering alone and from watering + companion (vs a plain cell). */
export function waterGainRows(mult: number = WATER_GROW_MULT): { seed: SeedId; water: number; care: number }[] {
  return farmCropSeeds().map((seed) => {
    const plain = seedGrowMs(seed);
    const companion = companionsOf(seed).length > 0;
    return { seed, water: plain / caredGrowMs(seed, true, false, mult), care: plain / caredGrowMs(seed, true, companion, mult) };
  });
}

/** The taps one hour of punching allows (one hit or one watering per BLOCK_HIT_COOLDOWN_MS). */
export const FARM_TAPS_PER_HOUR = 3_600_000 / BLOCK_HIT_COOLDOWN_MS;

/**
 * FV7 + FV20: the harvest GEMS per hour of `cap` cells of one crop, every plant punched the moment it ripens and replanted at once, at the
 * WORST case of the real harvest rule (rng 0 = every chance hits). `x` cells are watered twice (4 taps a harvest: 2 waterings, punch,
 * replant), the rest plain (2 taps); the taps of one hour are the limit and go to the best gems per tap first. Returns the plain field
 * (x = 0) and the best x. `harvestGems` = whether a watered harvest rolls gems (default the live rule WATER_HARVEST_GEMS).
 */
export function waterGemsCeiling(seed: SeedId, cap: number, harvestGems: boolean = WATER_HARVEST_GEMS, mult: number = WATER_GROW_MULT): { plain: number; best: number; bestX: number } {
  const plantGems = harvestPlant({ seed, plantedAt: 0, readyAt: 0 }, () => 0).gems;
  const wetGems = harvestGems ? plantGems : 0;
  const plainRate = 3_600_000 / seedGrowMs(seed);
  const wetRate = 3_600_000 / caredGrowMs(seed, true, false, mult);
  const gemsAt = (x: number): number => {
    const kinds = [
      { harvests: (cap - x) * plainRate, taps: 2, gems: plantGems },
      { harvests: x * wetRate, taps: 4, gems: wetGems },
    ].sort((a, b) => b.gems / b.taps - a.gems / a.taps);
    let taps = FARM_TAPS_PER_HOUR;
    let gems = 0;
    for (const k of kinds) {
      const n = Math.min(k.harvests, taps / k.taps);
      gems += n * k.gems;
      taps -= n * k.taps;
    }
    return gems;
  };
  let best = gemsAt(0);
  let bestX = 0;
  for (let x = 1; x <= cap; x++) {
    const g = gemsAt(x);
    if (g > best + 1e-9) {
      best = g;
      bestX = x;
    }
  }
  return { plain: gemsAt(0), best, bestX };
}

// ---------- FV8 qualityValue ----------

/** Every menu price there is (owner 13 Dec, no price setting: each drink and dish sells at its baseValue). */
export function menuTopPrices(): number[] {
  return [...DRINK_TYPES, ...FOOD_TYPES].map((t) => t.baseValue);
}

/**
 * FV8: what a silver / gold crop is worth. Gems at the harvest: 0 (quality is a tag, harvestPlant pays as before). `saleLift` = the most
 * extra house-bonus gems ONE sale gets from a gold dish over today's best (menu variety + best seat), over every menu top price, with
 * `bonus` (default the placeholder QUALITY_HOUSE_BONUS); `lifted` = how many menu items that lift reaches. Renown per harvest = the mean.
 */
export function qualityValue(bonus: { silver: number; gold: number } = QUALITY_HOUSE_BONUS): { silver: number; gold: number; harvestGems: number; renownPerHarvest: number; saleLift: number; lifted: number } {
  const seat = COMFORT_GEMS[COMFORT_GEMS.length - 1]!;
  let saleLift = 0;
  let lifted = 0;
  for (const price of menuTopPrices()) {
    const lift = houseBonus(price, MENU_BREADTH_MAX, seat, Math.max(bonus.silver, bonus.gold)).total - houseBonus(price, MENU_BREADTH_MAX, seat).total;
    saleLift = Math.max(saleLift, lift);
    if (lift > 0) lifted++;
  }
  return {
    silver: QUALITY_CHANCE.silver,
    gold: QUALITY_CHANCE.gold,
    harvestGems: 0,
    renownPerHarvest: QUALITY_CHANCE.silver * QUALITY_RENOWN.silver + QUALITY_CHANCE.gold * QUALITY_RENOWN.gold,
    saleLift,
    lifted,
  };
}

// ---------- FV9 giantYield ----------

/** The chance table of the sum of `n` whole uniform rolls min..max (index = sum). */
function sumDist(n: number, min: number, max: number): number[] {
  let dist = [1];
  for (let i = 0; i < n; i++) {
    const next: number[] = new Array(dist.length + max).fill(0);
    for (let s = 0; s < dist.length; s++) for (let v = min; v <= max; v++) next[s + v]! += dist[s]! / (max - min + 1);
    dist = next;
  }
  return dist;
}

/**
 * FV9: per giant crop the EXPECTED crops of one giant (max(GIANT_ITEMS roll, the nine plain crop rolls) + GIANT_BONUS_ITEMS, the rule in
 * realm/giantCrops.ts) against the 9 plain harvests of the 3 x 3 it replaces; seeds and gems are the nine plain rolls on both sides, so
 * `gems` (what a giant pays ON TOP) is 0.
 */
export function giantYield(): { seed: SeedId; plainItems: number; giantItems: number; ratio: number; gems: number }[] {
  return GIANT_CROPS.map((seed) => {
    const y = SEED_YIELD[seedRank(seed)];
    const plainItems = 9 * harvestYield(seedRank(seed));
    const plain = sumDist(9, y.min, y.max);
    let giant = 0;
    for (let g = GIANT_ITEMS.min; g <= GIANT_ITEMS.max; g++) {
      for (let s = 0; s < plain.length; s++) giant += (plain[s]! * Math.max(g, s)) / (GIANT_ITEMS.max - GIANT_ITEMS.min + 1);
    }
    const giantItems = Math.round((giant + GIANT_BONUS_ITEMS) * 100) / 100;
    return { seed, plainItems, giantItems, ratio: giantItems / plainItems, gems: 0 };
  });
}

// ---------- FV13 farmOrderValue ----------

/**
 * FV13: the weekly crop box at a player level: gems per day it adds (placeholder FARM_ORDER.gems, inside the commission day cap), the
 * value handed in (the cheapest plain crops) against the seed value paid back (the dearest buyable seed), renown per week.
 */
export function farmOrderValue(level: number): { gemsPerDay: number; commissionCap: number; cropValueIn: number; seedValueOut: number; renownPerWeek: number } {
  const plain = CROP_TYPES.filter((c) => !c.spliceOnly && c.seedPrice !== null);
  const cheapest = [...plain].sort((a, b) => a.baseValue - b.baseValue).slice(0, FARM_ORDER.crops);
  const dearestSeed = Math.max(...plain.map((c) => c.seedValue));
  return {
    gemsPerDay: (FARM_ORDER.gems * FARM_ORDER.perWeek) / 7,
    commissionCap: commissionDayCap(level),
    cropValueIn: cheapest.reduce((a, c) => a + c.baseValue * FARM_ORDER.qty, 0),
    seedValueOut: FARM_ORDER.seedsPaid * dearestSeed,
    renownPerWeek: FARM_ORDER.renown * FARM_ORDER.perWeek,
  };
}
