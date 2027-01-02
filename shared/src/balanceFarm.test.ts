import { describe, expect, it } from 'vitest';
import {
  FARM_ORDER_ENABLED,
  GIANT_ENABLED,
  GIANT_YIELD_GAIN_MAX,
  QUALITY_ENABLED,
} from './config.ts';
import { farmOrderValue, giantYield, qualityValue } from './balanceFarm.ts';

// FV20 FARM GATES (docs/PLAN-FARM-REVIVAL-4DEC.md): run on the placeholder numbers of config/farmCare.ts (OWNER OPEN). A failing gate
// means a game number must change, never the limit.

describe('FV20 farm defaults', () => {
  it('quality defaults off; giants are ON since 17 Dec (FV9 built, owner FV-Q4 yes), the crop box since 18 Dec (FV13, no gems)', () => {
    expect(QUALITY_ENABLED).toBe(false);
    expect(GIANT_ENABLED).toBe(true);
    expect(FARM_ORDER_ENABLED).toBe(true);
  });
});

describe('FV20 farm payoffs never raise gems per hour', () => {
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
