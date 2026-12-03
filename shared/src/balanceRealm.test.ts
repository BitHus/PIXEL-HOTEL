// The realm's balance gate (B1 S2): the whole start land dug out pays at most about one hour of mixed play in gems.
import { describe, expect, it } from 'vitest';
import { mixedGemsPerHour, seedRatio } from './balance.ts';
import { realmStartYield, worldStartYield } from './balanceRealm.ts';
import { realmSeedFrom } from './realm/state.ts';

describe('realmStartYield (the start land)', () => {
  const seeds = [1, 12345, realmSeedFrom(1, 'Player')];

  it('the whole 24 x 24 dig zone pays at most one hour of mixed play (new player) in gems', () => {
    for (const seed of seeds) {
      const y = realmStartYield(seed, undefined, 1);
      expect(y.cells).toBeGreaterThan(24 * 24 * 7); // stone, dirt and grass under the whole window
      expect(y.gems).toBeLessThanOrEqual(mixedGemsPerHour('new'));
    }
  });

  it('digging it all takes a long time at the punch cooldown (more than half an hour)', () => {
    expect(realmStartYield(1, undefined, 1).minutes).toBeGreaterThan(30);
  });

  it('the dirt and stone seed ratios are the room ones (the realm adds no seed source of its own)', () => {
    // A seed planted gives back the same as before; realm breaks roll the same BLOCK_DROPS.
    expect(seedRatio('dirt')).toBeGreaterThan(0);
    const y = realmStartYield(1, undefined, 1);
    expect(y.items.dirt_seed! / y.items.dirt!).toBeCloseTo(0.05 / 0.6, 5);
  });
});

describe('worldStartYield (GEN 2 start gate: the claim dug out + every wild tree once)', { timeout: 180_000 }, () => {
  const seeds = Array.from({ length: 12 }, (_, i) => realmSeedFrom(i + 1, `p${i}`));
  it('pays 0 gems, takes hours, and is never richer per minute of play than the gen 1 start land (12 seeds)', () => {
    for (const seed of seeds) {
      const y = worldStartYield(seed);
      const g1 = realmStartYield(seed, undefined, 1);
      expect(y.gems, `seed ${seed}`).toBe(0);
      expect(y.dig.gems).toBe(0);
      expect(y.minutes).toBeGreaterThan(120);
      expect(y.trees).toBeGreaterThan(0);
      expect(y.dig.itemValue / y.dig.minutes, `seed ${seed}`).toBeLessThanOrEqual((g1.itemValue / g1.minutes) * 1.1);
      expect(y.valuePerMinute, `seed ${seed}`).toBeLessThanOrEqual((g1.itemValue / g1.minutes) * 1.1);
    }
  });
});
