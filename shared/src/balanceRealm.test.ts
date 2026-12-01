// The realm's balance gate (B1 S2): the whole start land dug out pays at most about one hour of mixed play in gems.
import { describe, expect, it } from 'vitest';
import { mixedGemsPerHour, seedRatio } from './balance.ts';
import { realmStartYield } from './balanceRealm.ts';
import { realmSeedFrom } from './realm/state.ts';

describe('realmStartYield (the start land)', () => {
  const seeds = [1, 12345, realmSeedFrom(1, 'Player')];

  it('the whole 24 x 24 dig zone pays at most one hour of mixed play (new player) in gems', () => {
    for (const seed of seeds) {
      const y = realmStartYield(seed);
      expect(y.cells).toBeGreaterThan(24 * 24 * 7); // stone, dirt and grass under the whole window
      expect(y.gems).toBeLessThanOrEqual(mixedGemsPerHour('new'));
    }
  });

  it('digging it all takes a long time at the punch cooldown (more than half an hour)', () => {
    expect(realmStartYield(1).minutes).toBeGreaterThan(30);
  });

  it('the dirt and stone seed ratios are the room ones (the realm adds no seed source of its own)', () => {
    // A seed planted gives back the same as before; realm breaks roll the same BLOCK_DROPS.
    expect(seedRatio('dirt')).toBeGreaterThan(0);
    const y = realmStartYield(1);
    expect(y.items.dirt_seed! / y.items.dirt!).toBeCloseTo(0.05 / 0.6, 5);
  });
});
