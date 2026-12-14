import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { FISH_DEPTH_RATE_CAP, lakeFishPerHour } from './balanceFishSpots.ts';
import { fishPerHour } from './balancePond.ts';
import {
  FISH_BITE_MS,
  FISH_PERFECT_MS,
  FISH_PERFECT_START,
  FISH_REEL_START,
  FISH_SPOT_RADIUS_PX,
  FISH_SPOT_SLOT_MS,
  FISH_SPOT_WAIT_MULT,
  FISH_STREAK_N,
  FISH_STREAK_WAIT_MULT,
  FISH_DEPTH_FAVOUR,
  FISH_SPOT_FEATURE_MULT,
} from './config.ts';
import { BASE_CATCH_TYPES, getCatchType } from './fish.ts';
import { newFishSession, rollCatch, step, type FishSession } from './fishing.ts';
import {
  castPool,
  castWaitMult,
  castWaterAt,
  DEPTH_FAMILIES,
  featurePool,
  fishSpotsAt,
  lakeCastSession,
  nextStreak,
  spotAt,
  spotCandidates,
  streakReady,
  waterDepthAt,
} from './fishSpots.ts';
import { isWater } from './lakeLayout.ts';
import { seededRng } from './rng.ts';

const T0 = Date.UTC(2026, 11, 14, 12, 0, 0);

describe('F1 depth', () => {
  it('the pond has shallow and deep water, both with hot spot places', () => {
    const c = spotCandidates();
    expect(c.shallow.length).toBeGreaterThan(3);
    expect(c.deep.length).toBeGreaterThan(3);
    for (const p of [...c.shallow, ...c.deep]) expect(isWater(p)).toBe(true);
    for (const p of c.deep) expect(waterDepthAt(p)).toBe('deep');
    for (const p of c.shallow) expect(waterDepthAt(p)).toBe('shallow');
  });

  it('shallow and deep favour different families and keep every rank', () => {
    expect(DEPTH_FAMILIES.shallow.some((f) => DEPTH_FAMILIES.deep.includes(f))).toBe(false);
    for (const depth of ['shallow', 'deep'] as const) {
      const pool = castPool({ depth, spot: null });
      expect(pool.map((c) => c.id)).toEqual(BASE_CATCH_TYPES.map((c) => c.id));
      for (const c of pool) {
        const base = getCatchType(c.id);
        const fav = c.kind === 'fish' && (c.family ?? []).some((f) => DEPTH_FAMILIES[depth].includes(f));
        expect(c.weight).toBe(fav ? base.weight * FISH_DEPTH_FAVOUR : base.weight);
      }
    }
    // Shallow: more pond fish; deep: more river / deep fish (seeded rolls).
    const count = (depth: 'shallow' | 'deep', fam: 'pond' | 'river'): number => {
      const rng = seededRng(7);
      const pool = castPool({ depth, spot: null });
      let n = 0;
      for (let i = 0; i < 4000; i++) if (rollCatch(rng, {}, pool).type.family?.includes(fam)) n++;
      return n;
    };
    expect(count('shallow', 'pond')).toBeGreaterThan(count('deep', 'pond') * 1.4);
    expect(count('deep', 'river')).toBeGreaterThan(count('shallow', 'river') * 1.4);
  });

  it('rank odds never change: the same rng rolls the same rank in every water (same gems)', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 1e9 }), fc.integer({ min: 0, max: 50 }), (seed, slot) => {
        const spot = fishSpotsAt(T0 + slot * FISH_SPOT_SLOT_MS).spots[seed % 2] ?? null;
        const plain = rollCatch(seededRng(seed), {}).rank;
        for (const pool of [castPool({ depth: 'shallow', spot }), castPool({ depth: 'deep', spot })]) expect(rollCatch(seededRng(seed), {}, pool).rank).toBe(plain);
      }),
      { numRuns: 300 },
    );
  });
});

describe('F1 hot spots', () => {
  it('two spots, one shallow and one deep, apart, on open water, featuring a fish of the depth', () => {
    for (let k = 0; k < 200; k++) {
      const now = T0 + k * FISH_SPOT_SLOT_MS;
      const { spots, endsAt, slot } = fishSpotsAt(now);
      expect(spots.map((s) => s.depth)).toEqual(['shallow', 'deep']);
      expect(Math.hypot(spots[0]!.x - spots[1]!.x, spots[0]!.y - spots[1]!.y)).toBeGreaterThanOrEqual(FISH_SPOT_RADIUS_PX * 2.5);
      for (const s of spots) {
        expect(isWater(s)).toBe(true);
        expect(waterDepthAt(s)).toBe(s.depth);
        expect(featurePool(s.depth).map((c) => c.id)).toContain(s.featured);
      }
      expect(endsAt).toBe((slot + 1) * FISH_SPOT_SLOT_MS);
      expect(endsAt).toBeGreaterThan(now);
    }
  });

  it('spots hold still within a slot and move between slots (a pure function of the time)', () => {
    const a = fishSpotsAt(T0);
    expect(fishSpotsAt(a.endsAt - 1)).toEqual(a);
    let moved = 0;
    for (let k = 1; k <= 20; k++) if (JSON.stringify(fishSpotsAt(T0 + k * FISH_SPOT_SLOT_MS).spots) !== JSON.stringify(a.spots)) moved++;
    expect(moved).toBeGreaterThanOrEqual(18);
  });

  it('a bobber in a spot is in it (and gets its featured fish more often), outside it is not', () => {
    const { spots } = fishSpotsAt(T0);
    const s = spots[0]!;
    expect(spotAt(spots, { x: s.x + FISH_SPOT_RADIUS_PX - 1, y: s.y })).toBe(s);
    expect(spotAt(spots, { x: s.x + FISH_SPOT_RADIUS_PX + 40, y: s.y + 200 })).toBeNull();
    const cast = castWaterAt(s, T0);
    expect(cast.spot).toEqual(s);
    expect(castPool(cast).find((c) => c.id === s.featured)!.weight).toBe(getCatchType(s.featured).weight * FISH_DEPTH_FAVOUR * FISH_SPOT_FEATURE_MULT);
    const tally = (pool: ReturnType<typeof castPool>): number => {
      const rng = seededRng(3);
      let n = 0;
      for (let i = 0; i < 3000; i++) if (rollCatch(rng, {}, pool).type.id === s.featured) n++;
      return n;
    };
    expect(tally(castPool(cast))).toBeGreaterThan(tally(castPool({ depth: cast.depth, spot: null })) * 2);
  });

  it('a hot spot and a full streak shorten the wait; nothing else does', () => {
    expect(castWaitMult(null, false)).toBe(1);
    expect(castWaitMult({ depth: 'deep', spot: null }, false)).toBe(1);
    expect(castWaitMult({ depth: 'deep', spot: fishSpotsAt(T0).spots[1]! }, false)).toBe(FISH_SPOT_WAIT_MULT);
    expect(castWaitMult(null, true)).toBe(FISH_STREAK_WAIT_MULT);
    expect(FISH_SPOT_WAIT_MULT).toBeLessThan(1);
    expect(FISH_STREAK_WAIT_MULT).toBeLessThan(1);
  });
});

describe('F2 perfect strike', () => {
  const biting = (seed: number): FishSession => {
    const s = lakeCastSession({ ...newFishSession(seededRng(seed)), rank: 'common', catchId: 'mudfin' }, null, 0);
    return step({ ...s, waitMs: 100 }, [], 100, seededRng(seed)); // the dip starts on the last tick
  };

  it('a hook right after the dip is perfect: the bar starts at FISH_PERFECT_START and the event says so', () => {
    const s = biting(1);
    expect(s.phase).toBe('bite');
    const h = step(s, [{ t: 'tap' }], 0, seededRng(2));
    expect(h.phase).toBe('reel');
    expect(h.fill).toBe(FISH_PERFECT_START);
    expect(h.perfect).toBe(true);
    expect(h.events).toEqual([{ t: 'hooked', perfect: true }]);
    expect(FISH_PERFECT_START).toBeGreaterThan(FISH_REEL_START);
  });

  it('a hook later in the window is a plain hook', () => {
    let s = biting(1);
    s = step(s, [], FISH_PERFECT_MS + 50, seededRng(3));
    expect(s.phase).toBe('bite');
    const h = step(s, [{ t: 'tap' }], 0, seededRng(2));
    expect(h.fill).toBe(FISH_REEL_START);
    expect(h.perfect).toBeUndefined();
    expect(h.events).toEqual([{ t: 'hooked' }]);
  });

  it('a session without perfectMs (realm, old) never strikes perfectly', () => {
    const s = step({ ...newFishSession(seededRng(4)), rank: 'common', waitMs: 100 }, [], 100, seededRng(4));
    expect(step(s, [{ t: 'tap' }], 0, seededRng(2)).fill).toBe(FISH_REEL_START);
  });

  it('the perfect window fits inside every rank\'s dip', () => {
    for (const ms of Object.values(FISH_BITE_MS)) expect(FISH_PERFECT_MS).toBeLessThan(ms);
  });
});

describe('F2 streak', () => {
  it('three catches in a row make the next bite quick; a miss, escape or early pull starts again; a cancel keeps it', () => {
    let n = 0;
    for (let i = 0; i < FISH_STREAK_N; i++) {
      expect(streakReady(n)).toBe(false);
      n = nextStreak(n, 'caught', false);
    }
    expect(streakReady(n)).toBe(true);
    expect(nextStreak(n, 'cancelled', true)).toBe(n);
    expect(nextStreak(n, 'caught', true)).toBe(0); // the quick catch spends it
    for (const o of ['missed', 'escaped', 'early'] as const) expect(nextStreak(2, o, false)).toBe(0);
  });

  it('lakeCastSession sets the wait, the perfect window and the look flags', () => {
    const base = newFishSession(seededRng(9));
    const spot = fishSpotsAt(T0).spots[0]!;
    const hot = lakeCastSession(base, { depth: spot.depth, spot }, FISH_STREAK_N);
    expect(hot.waitMs).toBe(Math.round(base.waitMs * FISH_SPOT_WAIT_MULT * FISH_STREAK_WAIT_MULT));
    expect(hot).toMatchObject({ hot: true, quick: true, depth: 'shallow', perfectMs: FISH_PERFECT_MS });
    const plain = lakeCastSession(base, { depth: 'deep', spot: null }, 1);
    expect(plain.waitMs).toBe(base.waitMs);
    expect(plain.hot).toBe(false);
    expect(plain.quick).toBeUndefined();
  });
});

describe('F1 + F2 rate gate (no new money)', () => {
  it('the best case stays under FISH_DEPTH_RATE_CAP x the plain lake rate', () => {
    const plain = lakeFishPerHour(false);
    const best = lakeFishPerHour(true);
    expect(plain).toBeCloseTo(fishPerHour('lake'), 6);
    expect(best).toBeGreaterThan(plain);
    expect(best / plain).toBeLessThanOrEqual(FISH_DEPTH_RATE_CAP);
  });

  it('the realm pond still fishes slower than the plain lake (balancePond gate untouched)', () => {
    expect(fishPerHour('pond')).toBeLessThanOrEqual(fishPerHour('lake'));
  });
});
