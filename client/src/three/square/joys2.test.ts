import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import {
  clockLine, clockStrikes, flockArc, flockStartles, FLOCK_RUN_PX_S, FLOCK_UP, guardHail, GUARD_HAIL_RANK, hourStruck, LAMP_GAP_S, LAMP_FADE_S,
  CAT_FAR, CAT_FLICK_S, CAT_NEAR, CAT_TURN, catAsleep, catFlick, lampLevel, lampOrder, lampTrim, LAMP_TRIM_S, LAMPS_OFF_DARK, LAMPS_ON_DARK, stepCat, stepLampRound, type LampRound,
} from './joys2.ts';

describe('D27 the town clock (F8)', () => {
  it('strikes 1..12, midnight and noon twelve', () => {
    expect([0, 1, 6, 11, 12, 13, 18, 23].map(clockStrikes)).toEqual([12, 1, 6, 11, 12, 1, 6, 11]);
    fc.assert(fc.property(fc.integer({ min: 0, max: 23 }), (h) => clockStrikes(h) >= 1 && clockStrikes(h) <= 12));
    expect(clockLine(18)).toBe('The town clock strikes six.');
  });

  it('knows the local hour that just began, never a backlog', () => {
    const at = (h: number, m: number): number => Date.UTC(2026, 11, 15, h, m);
    expect(hourStruck(at(17, 59), at(18, 0), 0)).toBe(18);
    expect(hourStruck(at(17, 0), at(17, 30), 0)).toBeNull();
    // One hour east of UTC: 16:59 UTC -> 17:00 UTC is 18:00 local.
    expect(hourStruck(at(16, 59), at(17, 0), 60)).toBe(18);
    // A tab asleep for three hours strikes nothing.
    expect(hourStruck(at(14, 10), at(17, 5), 0)).toBeNull();
    expect(hourStruck(at(23, 59), at(24, 0), 0)).toBe(0);
  });
});

describe('D27 the lamps light one by one (F8)', () => {
  const off: LampRound = { lit: false, since: 0 };
  it('starts a round at dusk and lights the lamps in turn', () => {
    let r = stepLampRound(off, LAMPS_ON_DARK - 0.01, 0.1, false);
    expect(r.lit).toBe(false);
    r = stepLampRound(r, LAMPS_ON_DARK, 0.1, false);
    expect(r).toEqual({ lit: true, since: 0 });
    expect(lampLevel(r, 0, false)).toBe(0);
    for (let i = 0; i < 10; i++) r = stepLampRound(r, 0.6, 0.1, false); // 1 s
    expect(lampLevel(r, 0, false)).toBe(1);
    expect(lampLevel(r, 1, false)).toBeGreaterThan(0);
    expect(lampLevel(r, 1, false)).toBeLessThan(1);
    expect(lampLevel(r, 3, false)).toBe(0);
    // Every lamp is fully lit once its turn and fade are over; the order never makes a later lamp brighter.
    fc.assert(fc.property(fc.integer({ min: 0, max: 30 }), fc.float({ min: 0, max: 40, noNaN: true }), (k, s) => {
      const rr = { lit: true, since: s };
      return lampLevel(rr, k + 1, false) <= lampLevel(rr, k, false) && (s < k * LAMP_GAP_S + LAMP_FADE_S || lampLevel(rr, k, false) === 1);
    }));
  });

  it('a square opened after dark has every lamp lit; reduced motion lights them together; dawn puts them out', () => {
    const r = stepLampRound(off, 1, 0.016, true);
    expect(lampLevel(r, 20, false)).toBe(1);
    expect(lampLevel({ lit: true, since: 0 }, 5, true)).toBe(1);
    expect(stepLampRound({ lit: true, since: 99 }, LAMPS_OFF_DARK - 0.01, 0.1, false).lit).toBe(false);
    // Between OFF and ON the state holds (no flicker at the edge).
    expect(stepLampRound({ lit: true, since: 1 }, (LAMPS_ON_DARK + LAMPS_OFF_DARK) / 2, 0.1, false).lit).toBe(true);
    expect(stepLampRound(off, (LAMPS_ON_DARK + LAMPS_OFF_DARK) / 2, 0.1, false).lit).toBe(false);
  });

  it('goes round the centre from the north, clockwise, every lamp once', () => {
    const c = { x: 10, z: 10 };
    const pts = [{ x: 10, z: 14 }, { x: 14, z: 10 }, { x: 10, z: 6 }, { x: 6, z: 10 }];
    expect(lampOrder(pts, c)).toEqual([2, 1, 0, 3]);
    fc.assert(fc.property(fc.array(fc.record({ x: fc.integer({ min: 0, max: 40 }), z: fc.integer({ min: 0, max: 40 }) }), { maxLength: 20 }), (ps) => {
      const o = lampOrder(ps, c);
      return [...o].sort((a, b) => a - b).every((v, i) => v === i);
    }));
  });
});

describe('D27 pigeons burst up when you walk through (F2)', () => {
  it('a walk through the flock startles it, standing or strolling slowly does not', () => {
    expect(flockStartles(128, 1)).toBe(true);
    expect(flockStartles(FLOCK_RUN_PX_S - 1, 1)).toBe(false);
    expect(flockStartles(128, 4)).toBe(false);
  });
  it('the burst goes up and lands back on the ground', () => {
    expect(flockArc(0, 1).up).toBeCloseTo(0);
    expect(flockArc(1, 1).up).toBeCloseTo(0);
    expect(flockArc(0.25, 1).up).toBeCloseTo(FLOCK_UP);
    expect(flockArc(0.5, -1).swing).toBeLessThan(0);
  });
});

describe('D25 the gate guards hail a famous keeper', () => {
  it('only from the hail rank, by the tavern name', () => {
    expect(guardHail(GUARD_HAIL_RANK - 1, 'Ada\'s Tavern', 0)).toBeNull();
    expect(guardHail(GUARD_HAIL_RANK, 'Ada\'s Tavern', 0)).toContain('Ada\'s Tavern');
    expect(guardHail(6, '', 1)).toContain('the tavern');
    fc.assert(fc.property(fc.integer({ min: 4, max: 6 }), fc.integer(), (r, n) => typeof guardHail(r, 'X', n) === 'string'));
  });
});

describe('the lamplighter and the bench cat', () => {
  it('a lamp that waits stays dark until he is there; a burning one sinks and comes back', () => {
    const r: LampRound = { lit: true, since: 60 };
    expect(lampLevel(r, 0, false, Infinity)).toBe(0);
    expect(lampLevel(r, 0, false, 59)).toBe(1);
    expect(lampLevel(r, 0, true, Infinity)).toBe(1);
    expect([lampTrim(Infinity), lampTrim(0), lampTrim(LAMP_TRIM_S)]).toEqual([1, 1, 1]);
    expect(lampTrim(LAMP_TRIM_S / 2)).toBeLessThan(0.3);
  });
  it('the cat turns to you when you come near, flicks its tail once and goes back to its nap', () => {
    let c = stepCat(catAsleep(), CAT_NEAR + 0.1, 2, 0.1);
    expect([c.near, c.mix, catFlick(c.age)]).toEqual([false, 0, 0]);
    c = stepCat(c, CAT_NEAR - 0.1, 2, 0.1);
    expect(c.age).toBe(0);
    for (let i = 0; i < 20; i++) c = stepCat(c, CAT_FAR - 0.1, 2, 0.1);
    expect(c.turn).toBeCloseTo(CAT_TURN, 2); // its neck has an end
    expect(c.age).toBeGreaterThan(CAT_FLICK_S);
    expect(catFlick(c.age)).toBe(0);
    for (let i = 0; i < 20; i++) c = stepCat(c, CAT_FAR + 0.1, 2, 0.1);
    expect(c.mix).toBeLessThan(0.01);
  });
});
