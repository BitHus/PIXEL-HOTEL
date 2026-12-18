// The realm's balance gate (B1 S2): the whole start land dug out pays at most about one hour of mixed play in gems.
import { describe, expect, it } from 'vitest';
import { mixedGemsPerHour, seedRatio } from './balance.ts';
import { FORAGE_REGROW_MS, FORAGE_SPOTS_MAX } from './config/realmForage.ts';
import { DAILY_FINDS_PER_DAY } from './config/realmLife.ts';
import { WILD_FINDS_MAX, WILD_FINDS_REGROW_MS } from './config/realmWild.ts';
import { dailyFindsValuePerDay, forageValuePerHour, wildFindsValuePerHour, landmarkOneOffs, realmStartYield, worldStartYield } from './balanceRealm.ts';
import { claimDailyFind, realmDayFinds } from './realm/dailyFinds.ts';
import { createNewPlayer } from './newPlayer.ts';
import { decodeRealm } from './realm/codec.ts';
import { world2 } from './realm/gen2/world.ts';
import { discoverLandmarks, realmLandmarks } from './realm/landmarks.ts';
import { newRealm, realmSeedFrom } from './realm/state.ts';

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

describe('WG12 landmarks are one-offs, never a faucet', () => {
  it('finding every landmark pays no gems or gold, a little xp and under half an hour of mixed gems in decor value (once per realm)', () => {
    const o = landmarkOneOffs();
    expect(o.gems).toBe(0);
    expect(o.gold).toBe(0);
    expect(o.xp).toBeLessThanOrEqual(30);
    expect(o.giftValue).toBeLessThanOrEqual(mixedGemsPerHour('new') / 2);
  });
  it('on real islands (6 seeds) every find leaves the wallet as it was and a second pass finds nothing', () => {
    for (let i = 0; i < 6; i++) {
      const seed = realmSeedFrom(i + 1, `p${i}`);
      const s0 = createNewPlayer(undefined, 0);
      const s = { ...s0, realm: newRealm(seed, undefined, 2) };
      const g = decodeRealm(s.realm);
      const gate = world2(seed).sites.find((x) => x.kind === 'gate')!;
      let cur = s;
      for (const l of realmLandmarks(2, seed)) cur = discoverLandmarks(cur, g, l.def.spot === 'path' ? gate.door : { x: l.plot.x0, z: l.plot.z0 }, 1).state;
      expect(cur.player.wallet).toEqual(s.player.wallet);
      expect(Object.keys(cur.realm.landmarks ?? {}).length).toBe(realmLandmarks(2, seed).length);
      for (const l of realmLandmarks(2, seed)) expect(discoverLandmarks(cur, g, { x: l.plot.x0, z: l.plot.z0 }, 2).found).toEqual([]);
    }
  });
});

describe('G6 wild patches stay a calm side loop', () => {
  it('picking every spot as it regrows is worth under half of a mixed hour, and pays no gems or gold', () => {
    const v = forageValuePerHour(FORAGE_SPOTS_MAX, FORAGE_REGROW_MS);
    expect(v.gems).toBe(0);
    expect(v.gold).toBe(0);
    expect(v.itemValue).toBeLessThanOrEqual(mixedGemsPerHour('new') / 2);
  });
});

describe('BIG-LAND-4 wild finds stay a calm side loop', () => {
  it('taking every find as it grows back (+ the ring gift every hour) is worth under half a mixed hour, pays no gems or gold, and breaking them all in a room adds under 2% of the mixed hour in gems', () => {
    const v = wildFindsValuePerHour(WILD_FINDS_MAX, WILD_FINDS_REGROW_MS);
    expect(v.gems).toBe(0);
    expect(v.gold).toBe(0);
    expect(v.itemValue).toBeLessThanOrEqual(mixedGemsPerHour('new') / 2);
    expect(v.roomGems).toBeLessThanOrEqual(mixedGemsPerHour('new') * 0.02);
  });
});

describe('LW3 daily wild finds stay small (plan 4: one day at or under 10 minutes of mixed play, 0 gems)', () => {
  it('the dearest possible day (dearest bundle on every find + the dearest decor piece) is worth at most 10 mixed minutes', () => {
    const v = dailyFindsValuePerDay(DAILY_FINDS_PER_DAY);
    expect(v.gems).toBe(0);
    expect(v.gold).toBe(0);
    expect(v.itemValue).toBeGreaterThan(0);
    expect(v.itemValue).toBeLessThanOrEqual(mixedGemsPerHour('new') / 6);
  });
  it('on real islands (6 seeds, 8 days each) every claim leaves the wallet as it was', () => {
    for (let k = 0; k < 6; k++) {
      const p = createNewPlayer(undefined, 0);
      let s = { ...p, realm: newRealm(realmSeedFrom(k + 11, `land${k}`), undefined, 2) };
      for (let d = 20_000; d < 20_008; d++)
        for (const f of realmDayFinds(s.realm, d)) {
          const r = claimDailyFind(s, f.id, d * 86_400_000 + 1000);
          if (!r.ok) throw new Error(r.problem);
          expect(r.state.player.wallet).toEqual(s.player.wallet);
          s = r.state;
        }
    }
  });
});
