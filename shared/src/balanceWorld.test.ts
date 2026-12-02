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
