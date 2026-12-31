import { describe, expect, it } from 'vitest';
import {
  FARM_CARE_GAIN_MAX,
  FARM_ORDER_ENABLED,
  GIANT_ENABLED,
  GIANT_YIELD_GAIN_MAX,
  PLANTS_ROOM_CAP,
  QUALITY_ENABLED,
  REALM_CROP_CAP,
  REALM_PLANT_CAP,
  WATER_GROW_MULT,
  WATER_VALUE_GAIN_MAX,
  WATERING_ENABLED,
} from './config.ts';
import { farmCropSeeds, farmOrderValue, giantYield, qualityValue, waterGainRows, waterGemsCeiling } from './balanceFarm.ts';

// FV20 FARM GATES (docs/PLAN-FARM-REVIVAL-4DEC.md): run on the placeholder numbers of config/farmCare.ts (OWNER OPEN). A failing gate
// means a game number must change, never the limit.

describe('FV20 the farm slices are off (the live economy is unchanged)', () => {
  it('watering and quality default off; giants are ON since 17 Dec (FV9 built, owner FV-Q4 yes), the crop box since 18 Dec (FV13, no gems)', () => {
    expect(WATERING_ENABLED).toBe(false);
    expect(QUALITY_ENABLED).toBe(false);
    expect(GIANT_ENABLED).toBe(true);
    expect(FARM_ORDER_ENABLED).toBe(true);
  });
});

describe('FV20 waterGain (FV7)', () => {
  it('watering alone earns at most WATER_VALUE_GAIN_MAX, watering + companion at most FARM_CARE_GAIN_MAX x the items per cell-hour, and does gain', () => {
    const rows = waterGainRows();
    expect(rows.length).toBe(farmCropSeeds().length);
    for (const r of rows) {
      expect(r.water, r.seed).toBeGreaterThan(1);
      expect(r.water, r.seed).toBeLessThanOrEqual(WATER_VALUE_GAIN_MAX + 1e-9);
      expect(r.care, r.seed).toBeGreaterThanOrEqual(r.water - 1e-9);
      expect(r.care, r.seed).toBeLessThanOrEqual(FARM_CARE_GAIN_MAX + 1e-9);
    }
  });

  it('a slower can (mult 1) gains nothing: the row reads the rule, not a constant', () => {
    for (const r of waterGainRows(1)) expect(r.water, r.seed).toBeCloseTo(1, 9);
    expect(WATER_GROW_MULT).toBeLessThan(1);
  });
});

describe('FV20 farm payoffs never raise gems per hour', () => {
  it('waterGain: watering any number of cells never lifts the worst-case harvest gems of a full plant cap (realm and farm room)', () => {
    for (const seed of farmCropSeeds()) {
      for (const cap of [REALM_PLANT_CAP, REALM_CROP_CAP + 20, PLANTS_ROOM_CAP.farm]) { // + 20 = Big garden, both ranks
        const g = waterGemsCeiling(seed, cap);
        expect(g.best, `${seed} cap ${cap}`).toBeLessThanOrEqual(g.plain + 1e-9);
      }
    }
  });

  it('why the guard exists: if a watered harvest rolled gems, watering WOULD raise the ceiling', () => {
    expect(farmCropSeeds().some((seed) => waterGemsCeiling(seed, REALM_PLANT_CAP, true).best > waterGemsCeiling(seed, REALM_PLANT_CAP, true).plain)).toBe(true);
  });

  it('qualityValue: a silver or gold crop pays no gems at the harvest and lifts no sale over the best house bonus of today', () => {
    const q = qualityValue();
    expect(q.harvestGems).toBe(0);
    expect(q.saleLift).toBe(0);
    expect(q.lifted).toBe(0);
    expect(q.renownPerHarvest).toBeGreaterThan(0); // the payoff is renown (not money)
  });

  it('giantYield: a giant pays no gems on top of its nine plants and at most GIANT_YIELD_GAIN_MAX x the items of the 3 x 3 it replaces', () => {
    for (const g of giantYield()) {
      expect(g.gems, g.seed).toBe(0);
      expect(g.ratio, g.seed).toBeLessThanOrEqual(GIANT_YIELD_GAIN_MAX + 1e-9);
      expect(g.ratio, `${g.seed}: a giant is never worse than its 3 x 3`).toBeGreaterThanOrEqual(1);
    }
  });

  it('farmOrderValue: a crop box adds no gems a day and pays back less seed value than the crops handed in (no item loop)', () => {
    for (const level of [1, 3, 8, 12]) {
      const f = farmOrderValue(level);
      expect(f.gemsPerDay, `level ${level}`).toBe(0);
      expect(f.seedValueOut, `level ${level}`).toBeLessThan(f.cropValueIn);
    }
  });
});
