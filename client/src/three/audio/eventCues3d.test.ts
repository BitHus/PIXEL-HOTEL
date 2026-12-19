import { describe, expect, it } from 'vitest';
import {
  barrelReady, BurstLadder, buyChime, caskDrip, caskThunk, clickCue, cropPluck, Ducker, pluckSizeOf, DUCK_ATTACK_MS, DUCK_PLANS, DUCK_RELEASE_MS, duckLevel, emberTick, emptyTapKnock,
  gemTick, harvestPop, LADDER_TOP, lastDrip, panClank, pickupClink, potBurble, questDone, stationOf, stoveReady, unhappyHuff, woodCreak,
} from './eventCues3d.ts';
import type { CuePart } from './cues3d.ts';

const rng = (): number => 0.5;
const loud = (p: CuePart[]): number => Math.max(...p.map((x) => x.g));
const top = (p: CuePart[]): number => Math.max(...p.map((x) => (x.t === 'tone' ? x.f0 : 0)));

describe('D19 event cues', () => {
  it('every cue is short-ish, quiet and valid', () => {
    const all = [buyChime(), questDone(), unhappyHuff(rng), emptyTapKnock(rng), lastDrip(rng), stoveReady(), barrelReady(), pickupClink('legendary', 3), gemTick(0.5, 2), harvestPop(4), potBurble(rng), emberTick(rng), caskDrip(rng), woodCreak(rng), caskThunk(), panClank(rng)];
    for (const parts of all) {
      expect(parts.length).toBeGreaterThan(0);
      expect(loud(parts)).toBeLessThanOrEqual(0.09);
      for (const p of parts) {
        expect(p.s).toBeGreaterThan(0);
        expect(p.s).toBeLessThan(1);
        if (p.t === 'tone') expect(p.f0).toBeGreaterThan(20);
      }
    }
  });
  it('FV18 pluck by size: big crops pluck lower than small ones, a giant lowest; small is the H4 pop; all quiet and valid', () => {
    expect(pluckSizeOf('pumpkin_seed')).toBe('big');
    expect(pluckSizeOf('cabbage_seed')).toBe('big');
    expect(pluckSizeOf('turnip_seed')).toBe('small');
    expect(pluckSizeOf('stone_seed')).toBe('small');
    expect(pluckSizeOf(null)).toBe('small');
    expect(cropPluck('small', 2)).toEqual(harvestPop(2));
    const low = (p: CuePart[]): number => Math.min(...p.map((x) => (x.t === 'tone' ? x.f0 : 1e9)));
    expect(low(cropPluck('big', 0))).toBeLessThan(low(cropPluck('small', 0)));
    expect(low(cropPluck('giant', 0))).toBeLessThan(low(cropPluck('big', 0)));
    expect(top(cropPluck('big', 3))).toBeGreaterThan(top(cropPluck('big', 0))); // big still climbs in a row
    for (const s of ['small', 'big', 'giant'] as const) {
      const parts = cropPluck(s, 99);
      expect(loud(parts)).toBeLessThanOrEqual(0.09);
      for (const p of parts) expect(p.s).toBeLessThan(1);
    }
  });
  it('stations: stove and barrel have their own earcon, the rest the plain ding', () => {
    expect(stationOf('stove')).toBe('stove');
    expect(stationOf('brewing_barrel')).toBe('barrel');
    expect(stationOf('keg_rack')).toBe('plain');
    expect(stationOf(undefined)).toBe('plain');
  });
  it('a rarer pickup rings higher and richer; the ladder raises the pitch but stops at the top', () => {
    expect(top(pickupClink('rare', 0))).toBeGreaterThan(top(pickupClink('common', 0)));
    expect(pickupClink('legendary', 0).length).toBeGreaterThan(pickupClink('common', 0).length);
    expect(top(pickupClink('common', 3))).toBeGreaterThan(top(pickupClink('common', 0)));
    expect(top(pickupClink('common', 99))).toBeCloseTo(top(pickupClink('common', LADDER_TOP)));
    expect(top(harvestPop(2))).toBeGreaterThan(top(harvestPop(0)));
    expect(top(gemTick(1, 0))).toBeLessThan(top(gemTick(0, 0))); // a bigger gem ticks lower
  });
  it('buy reading: a priced or Buy confirm is a buy, other confirms chime, plain buttons tick', () => {
    expect(clickCue(true, 'Buy for 40')).toBe('buy');
    expect(clickCue(true, 'Upgrade for 300')).toBe('buy');
    expect(clickCue(true, 'Buy')).toBe('buy');
    expect(clickCue(true, 'Resume')).toBe('confirm');
    expect(clickCue(false, 'Buy for 40')).toBe('click');
  });
});

describe('BurstLadder (GS3 rate limit + H4 rising pitch)', () => {
  it('never more than max per window', () => {
    const b = new BurstLadder(6, 300, 600);
    const played = Array.from({ length: 20 }, (_, i) => b.next(i * 10)).filter((s) => s !== null);
    expect(played.length).toBe(6);
  });
  it('climbs within the chain gap, caps at the top, resets after a pause', () => {
    const b = new BurstLadder(6, 300, 600);
    const steps = Array.from({ length: 10 }, (_, i) => b.next(i * 100));
    expect(steps.slice(0, 4)).toEqual([0, 1, 2, 3]);
    expect(Math.max(...steps.map((s) => s ?? 0))).toBe(LADDER_TOP);
    expect(b.next(5000)).toBe(0);
  });
});

describe('Ducker (EON5 music duck)', () => {
  it('dips to the plan depth, holds, and comes back to 1', () => {
    const d = new Ducker();
    d.duck(1000, 'fanfare');
    const p = DUCK_PLANS.fanfare;
    expect(d.level(1000)).toBe(1);
    expect(d.level(1000 + DUCK_ATTACK_MS + 10)).toBe(p.depth);
    expect(d.level(1000 + DUCK_ATTACK_MS + p.holdMs + DUCK_RELEASE_MS / 2)).toBeCloseTo(p.depth + (1 - p.depth) / 2);
    expect(d.level(1000 + DUCK_ATTACK_MS + p.holdMs + DUCK_RELEASE_MS + 1)).toBe(1);
  });
  it('overlapping ducks: the deepest wins', () => {
    const d = new Ducker();
    d.duck(0, 'perfect');
    d.duck(0, 'legendary');
    expect(d.level(DUCK_ATTACK_MS + 50)).toBe(DUCK_PLANS.legendary.depth);
  });
  it('never below the deepest plan, never above 1', () => {
    for (let t = -50; t < 4000; t += 37) {
      const v = duckLevel(t, 0.3, 500);
      expect(v).toBeGreaterThanOrEqual(0.3);
      expect(v).toBeLessThanOrEqual(1);
    }
  });
});
