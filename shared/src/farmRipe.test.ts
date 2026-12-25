import { describe, expect, it } from 'vitest';
import { SEED_YIELD } from './config.ts';
import { harvestPlant } from './farm.ts';
import { ripeCount, ripeCountText } from './farmRipe.ts';
import { seededRng } from './rng.ts';
import type { Bonuses } from './stats.ts';
import type { SeedId } from './types.ts';

describe('W-B8 ripe count', () => {
  it('basic terrain: the yield range by rank plus the guaranteed seed', () => {
    expect(ripeCount({ seed: 'dirt_seed' })).toEqual({ item: 'dirt', min: SEED_YIELD.common.min, max: SEED_YIELD.common.max, seedsSure: 1 });
    expect(ripeCountText(ripeCount({ seed: 'dirt_seed' }))).toBe('2 to 4');
  });

  it('a non-basic seed has no sure seed; Bountiful adds one at the top', () => {
    expect(ripeCount({ seed: 'turnip_seed' }).seedsSure).toBe(0);
    const b = { harvestBonusPct: 20 } as unknown as Bonuses;
    expect(ripeCount({ seed: 'turnip_seed' }, b).max).toBe(SEED_YIELD.common.max + 1);
  });

  it('a spliced plant shows one (its result is a surprise)', () => {
    const rc = ripeCount({ seed: 'dirt_seed', with: 'clay_seed' });
    expect(rc).toEqual({ item: null, min: 1, max: 1, seedsSure: 0 });
    expect(ripeCountText(rc)).toBe('x1');
  });

  it('the tag never promises more or less than the real harvest roll gives', () => {
    const b = { harvestBonusPct: 50 } as unknown as Bonuses;
    for (const seed of ['dirt_seed', 'brick_seed', 'turnip_seed', 'glass_seed'] as SeedId[])
      for (const skills of [undefined, b]) {
        const rc = ripeCount({ seed }, skills);
        const rng = seededRng(7);
        for (let i = 0; i < 300; i++) {
          const roll = harvestPlant({ seed, plantedAt: 0, readyAt: 0 }, rng, [], skills);
          expect(roll.qty, seed).toBeGreaterThanOrEqual(rc.min);
          expect(roll.qty, seed).toBeLessThanOrEqual(rc.max);
          expect(roll.seedQty, seed).toBeGreaterThanOrEqual(rc.seedsSure);
        }
      }
  });
});
