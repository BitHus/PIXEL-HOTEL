// W-B8 BASIC TERRAIN GROWS IN 30-45 s: the data, the rule and the balance gates (balanceFaucets.ts basicFarmRate / basicFarmCeiling).
// A faster grow may never pay gems, never lift a basic farm past the punch ceiling, and never open the seed loop.
import { describe, expect, it } from 'vitest';
import { seedLineageGems, seedRatio } from './balance.ts';
import { basicFarmCeiling, basicFarmRate } from './balanceFaucets.ts';
import { BLOCK_TYPES, isBasicTerrain } from './blockTypes.ts';
import { BALANCE_TARGETS, BASIC_GROW_MS_MAX, BASIC_GROW_MS_MIN, PLANTS_ROOM_CAP, REALM_PLANT_CAP, REALM_PLATE_SEED_TREE_CAP, SEED_GROW_MS } from './config.ts';
import { harvestPlant } from './farm.ts';
import { seedGrowMs } from './seeds.ts';
import type { Bonuses } from './stats.ts';
import type { SeedId } from './types.ts';

const BASIC = BLOCK_TYPES.filter((b) => isBasicTerrain(b.id));

describe('W-B8 grow times', () => {
  it('the ten basic terrain blocks each have their own grow time inside 30-45 s; seedGrowMs reads it', () => {
    expect(BASIC).toHaveLength(19); // SPLICE TREE S1: + sand, chalk, flint; S2: + kaolin, bog oak; S3: + madder, weld, woad; S4: + slate
    for (const b of BASIC) {
      expect(b.growMs, b.id).toBeGreaterThanOrEqual(BASIC_GROW_MS_MIN);
      expect(b.growMs, b.id).toBeLessThanOrEqual(BASIC_GROW_MS_MAX);
      expect(seedGrowMs(b.seedId as SeedId), b.id).toBe(b.growMs);
    }
    expect(seedGrowMs('dirt_seed')).toBe(30_000);
    expect(seedGrowMs('brick_seed')).toBe(45_000);
  });

  it('a harder block never grows faster than a softer one', () => {
    for (const a of BASIC) for (const b of BASIC) if (a.hardness < b.hardness) expect(a.growMs!, `${a.id} < ${b.id}`).toBeLessThanOrEqual(b.growMs!);
  });

  it('only basic terrain is fast: other block seeds and crops keep SEED_GROW_MS by rank', () => {
    for (const b of BLOCK_TYPES.filter((x) => !isBasicTerrain(x.id) && x.seedId)) {
      expect(b.growMs, b.id).toBeUndefined();
      expect(seedGrowMs(b.seedId as SeedId), b.id).toBe(SEED_GROW_MS[b.rank]);
    }
    expect(seedGrowMs('turnip_seed')).toBe(SEED_GROW_MS.common);
  });
});

describe('W-B8 balance gates: faster terrain is building material, never money', () => {
  const allSkills = { harvestGemPct: 500, harvestBonusPct: 100, seedBackPts: 100 } as unknown as Bonuses;

  it('a basic block-seed harvest pays NO gems, even when every chance hits and with every harvest skill', () => {
    for (const b of BASIC) {
      const seed = b.seedId as SeedId;
      for (const roll of [() => 0, () => 0.5, () => 0.999]) {
        expect(harvestPlant({ seed, plantedAt: 0, readyAt: 0 }, roll).gems, b.id).toBe(0);
        expect(harvestPlant({ seed, plantedAt: 0, readyAt: 0 }, roll, [], allSkills).gems, b.id).toBe(0);
      }
      for (const cap of [REALM_PLANT_CAP, REALM_PLATE_SEED_TREE_CAP, PLANTS_ROOM_CAP.farm]) expect(basicFarmRate(b.id, cap).gemsPerHour, b.id).toBe(0); // S4: the plate's seed tree cap too
    }
  });

  it('the seed loop stays closed-bounded: lineage <= 1.5, harvest-only >= 1.1; LR1: one generation pays only the break gems of its blocks (grow time does not enter)', () => {
    for (const b of BASIC) {
      expect(seedRatio(b.id), b.id).toBeLessThanOrEqual(BALANCE_TARGETS.maxBasicSeedRatio);
      expect(seedRatio(b.id), b.id).toBeGreaterThanOrEqual(1);
      expect(seedLineageGems(b.id), b.id).toBeLessThan(1); // a basic seed's own blocks: well under one gem
    }
  });

  it('the realm plant cap is PUNCH-limited at the chosen times: a faster grow raises neither items nor value per hour', () => {
    for (const b of BASIC) {
      const now = basicFarmRate(b.id, REALM_PLANT_CAP);
      expect(now.punchLimited, b.id).toBe(true);
      const faster = basicFarmRate(b.id, REALM_PLANT_CAP, now.growMs / 10);
      expect(faster.valuePerHour, b.id).toBeCloseTo(now.valuePerHour, 9);
      expect(faster.itemsPerHour, b.id).toBeCloseTo(now.itemsPerHour, 9);
    }
  });

  it('no plant cap (rooms or realm) and no grow time can pass the punch ceiling', () => {
    for (const b of BASIC)
      for (const cap of [REALM_PLANT_CAP, PLANTS_ROOM_CAP.farm, PLANTS_ROOM_CAP.hotel, PLANTS_ROOM_CAP.shop])
        for (const ms of [b.growMs!, 1_000, BASIC_GROW_MS_MIN, SEED_GROW_MS.common])
          expect(basicFarmRate(b.id, cap, ms).valuePerHour, `${b.id} cap ${cap} ${ms}`).toBeLessThanOrEqual(basicFarmCeiling(b.id) + 1e-9);
  });
});
