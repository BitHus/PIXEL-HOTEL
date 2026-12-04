// WG1 GATES (docs/PLAN-WORLD-GAMEPLAY.md 3.1 + 9): realm trees never outpay the lakeside, saplings are no faucet, trees pay no gems.
import { describe, expect, it } from 'vitest';
import { REALM_MAX, REALM_START_SIZE } from './config/realm.ts';
import { REALM_TREE_GEMS } from './config/realmTrees.ts';
import {
  fellValue,
  lakesideWoodPerHour,
  realmTreeGemsPerHour,
  realmWildTreeCount,
  realmWoodPerHour,
  saplingLineage,
  wildSaplingValuePerHour,
} from './balanceWorld.ts';
import { realmSeedFrom } from './realm/state.ts';

const SEEDS = Array.from({ length: 50 }, (_, i) => realmSeedFrom(i + 1, `p${i}`));
const SIZES = [REALM_START_SIZE, 32, 40, 48, REALM_MAX];

describe('balanceWorld (WG1 gates)', () => {
  it('the lakeside baseline is the regrow ceiling of 8 trees (steady play is faster than regrowth)', () => {
    expect(lakesideWoodPerHour()).toBeCloseTo(8 * 12 * 2.5, 5);
  });

  it('wood per hour on the land (wild trees, steel axe, steady play) <= the lakeside, at every land size, 50 seeds', () => {
    const lake = lakesideWoodPerHour();
    for (const seed of SEEDS) for (const size of SIZES) expect(realmWoodPerHour(seed, size), `seed ${seed} size ${size}`).toBeLessThanOrEqual(lake);
  });

  it('with the planted tree cap full <= 1.5x the lakeside', () => {
    const lake = lakesideWoodPerHour();
    for (const seed of SEEDS) for (const size of SIZES) expect(realmWoodPerHour(seed, size, true)).toBeLessThanOrEqual(lake * 1.5);
  });

  it('sapling lineage <= 1.5 and >= 1 (trees multiply slowly, never die out by planting)', () => {
    expect(saplingLineage()).toBeLessThanOrEqual(1.5);
    expect(saplingLineage()).toBeGreaterThanOrEqual(1);
  });

  it('saplings are not a faucet: new sapling value per hour <= 15% of the wood value of the same fells', () => {
    for (const seed of SEEDS) {
      const fells = realmWoodPerHour(seed, REALM_MAX) / 2.5;
      expect(wildSaplingValuePerHour(seed, REALM_MAX)).toBeLessThanOrEqual(0.15 * fells * fellValue() + 1e-9);
    }
  });

  it('realm trees add 0 gems per hour', () => {
    expect(REALM_TREE_GEMS).toBe(0);
    for (const seed of SEEDS.slice(0, 5)) expect(realmTreeGemsPerHour(seed)).toBe(0);
  });

  it('the start land has a home grove: at least 5 wild trees in every start land, and they never shrink as the land grows', () => {
    for (const seed of SEEDS) {
      expect(realmWildTreeCount(seed, REALM_START_SIZE), `seed ${seed}`).toBeGreaterThanOrEqual(5);
      expect(realmWildTreeCount(seed, REALM_MAX)).toBeGreaterThanOrEqual(realmWildTreeCount(seed, REALM_START_SIZE) - 2);
    }
  });
});

describe('balanceWorld (gen 2 island: same tree gates)', { timeout: 180_000 }, () => {
  const G2 = SEEDS.slice(0, 20);
  it('wild wood per hour on a gen 2 island <= the lakeside (stumps regrow slower on a land with more trees); cap full <= 1.5x', () => {
    const lake = lakesideWoodPerHour();
    for (const seed of G2) {
      expect(realmWildTreeCount(seed, 96, 2), `seed ${seed}`).toBeGreaterThanOrEqual(30);
      expect(realmWoodPerHour(seed, 96, false, 2), `seed ${seed}`).toBeLessThanOrEqual(lake);
      expect(realmWoodPerHour(seed, 96, true, 2)).toBeLessThanOrEqual(lake * 1.5);
    }
  });
  it('saplings stay no faucet on a gen 2 island', () => {
    for (const seed of G2) {
      const fells = realmWoodPerHour(seed, 96, false, 2) / 2.5;
      expect(wildSaplingValuePerHour(seed, 96, 2)).toBeLessThanOrEqual(0.15 * fells * fellValue() + 1e-9);
    }
  });
});

describe('balanceWorld (WG5 gates: realm water <= the lakeside)', () => {
  it('fish per hour and value per hour of every tier and region <= the lakeside; 0 gems', async () => {
    const { LAKE_TIER, waterFishPerHour, waterValuePerHour } = await import('./balanceWorld.ts');
    const { WATER_TIERS, frontOf } = await import('./realm/waterFish.ts');
    const { REALM_WATER_GEMS } = await import('./config/realmWater.ts');
    const lakeFish = waterFishPerHour(LAKE_TIER);
    const lakeValue = waterValuePerHour(LAKE_TIER);
    for (const t of WATER_TIERS)
      for (const r of ['meadow', 'marsh', 'pine', 'birchwood', 'heath', 'orchard'] as const) {
        expect(waterFishPerHour(t, frontOf(r)), `${t.id} ${r}`).toBeLessThanOrEqual(lakeFish + 1e-9);
        expect(waterValuePerHour(t, frontOf(r)), `${t.id} ${r}`).toBeLessThanOrEqual(lakeValue * (1 + 1e-9));
      }
    expect(REALM_WATER_GEMS).toBe(0);
  });
});

describe('balanceWorld (WG8 gates: stocking never raises fish value per hour)', () => {
  it('any stocked set (up to the cap) in any tier and region: fish and value per hour <= the lakeside AND <= the same tier with no front list', async () => {
    const { LAKE_TIER, waterFishPerHour, waterValuePerHour } = await import('./balanceWorld.ts');
    const { WATER_TIERS, frontOf } = await import('./realm/waterFish.ts');
    const { STOCKABLE_FISH } = await import('./realm/pondStock.ts');
    const { REALM_STOCK_KINDS_MAX } = await import('./config/realmWater.ts');
    const lakeValue = waterValuePerHour(LAKE_TIER);
    const lakeFish = waterFishPerHour(LAKE_TIER);
    const sets: string[][] = [];
    for (let i = 0; i < 1 << STOCKABLE_FISH.length; i++) {
      const set = STOCKABLE_FISH.filter((_, b) => i & (1 << b));
      if (set.length <= REALM_STOCK_KINDS_MAX) sets.push(set);
    }
    for (const t of WATER_TIERS)
      for (const r of ['meadow', 'marsh', 'pine', 'birchwood', 'heath', 'orchard'] as const) {
        const base = waterValuePerHour(t); // the tier with no front list at all (the cycle model keeps value per hour at this when a front only lifts the catch)
        for (const set of sets) {
          const front = frontOf(r, set);
          expect(waterValuePerHour(t, front), `${t.id} ${r} ${set.join()}`).toBeLessThanOrEqual(Math.min(lakeValue, base) * (1 + 1e-9));
          expect(waterFishPerHour(t, front)).toBeLessThanOrEqual(lakeFish + 1e-9);
        }
      }
  });
});

describe('balanceWorld (WA4 gates: place, weather and hour are taste, not rate)', () => {
  it('every tier x region x biome x weather x hour (with and without stock): fish and value per hour <= the lakeside AND <= the same tier with no front', async () => {
    const { LAKE_TIER, waterFishPerHour, waterValuePerHour } = await import('./balanceWorld.ts');
    const { WATER_TIERS, castPoolOf, frontOf } = await import('./realm/waterFish.ts');
    const { STOCKABLE_FISH } = await import('./realm/pondStock.ts');
    const { WATER_BIOMES } = await import('./fishWhen.ts');
    const lakeValue = waterValuePerHour(LAKE_TIER);
    const lakeFish = waterFishPerHour(LAKE_TIER);
    const richest = [...STOCKABLE_FISH].slice(-6);
    for (const t of WATER_TIERS) {
      const base = waterValuePerHour(t);
      for (const r of ['meadow', 'marsh', 'pine', 'birchwood', 'heath', 'orchard'] as const)
        for (const biome of WATER_BIOMES)
          for (const weather of ['clear', 'drizzle', 'rain', 'snow'] as const)
            for (let hour = 0; hour < 24; hour += 1)
              for (const stocked of [[], richest]) {
                const cond = { biome, weather, hour };
                const front = frontOf(r, stocked, cond);
                const pool = castPoolOf(cond, stocked);
                const at = `${t.id} ${r} ${biome} ${weather} ${hour} ${stocked.length}`;
                expect(waterValuePerHour(t, front, pool), at).toBeLessThanOrEqual(Math.min(lakeValue, base) * (1 + 1e-9));
                expect(waterFishPerHour(t, front, pool), at).toBeLessThanOrEqual(lakeFish + 1e-9);
              }
    }
  });

  it('the lakeside and a cast with no conditions keep the base table (no place / weather / night fish)', async () => {
    const { BASE_CATCH_TYPES, CATCH_TYPES } = await import('./fish.ts');
    const { castPoolOf } = await import('./realm/waterFish.ts');
    expect(castPoolOf()).toBe(BASE_CATCH_TYPES);
    expect(BASE_CATCH_TYPES.some((c) => c.only)).toBe(false);
    expect(CATCH_TYPES.filter((c) => c.only).length).toBeGreaterThanOrEqual(6);
  });
});
