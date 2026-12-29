import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { AQUARIUM_FISH_MAX, HOLD_UP_MS, NEAR_RECORD_SHARE } from './config/fishShow.ts';
import { getCatchType } from './fish.ts';
import { holdUpMs, nearRecord, nearRecordLine, shareFish, sizeShare, sizeStars, swimAt, tankFish } from './fishShow.ts';

const rec = (cm: number) => ({ cm, g: 1, at: 0 });

describe('tankFish (D14 aquarium)', () => {
  it('shows a caught weekly fish once while retaining the rarest other fish', () => {
    const records = { mudfin: rec(12), lantern_carp: rec(40), old_king_barbel: rec(150) };
    expect(tankFish(records, 2, 'mudfin').map(f => f.id)).toEqual(['mudfin', 'old_king_barbel']);
    expect(tankFish(records, 2, 'reed_minnow')).toEqual(tankFish(records, 2));
    expect(tankFish(records, 3, 'lantern_carp')).toHaveLength(3);
  });
  it('nothing caught = an empty tank', () => {
    expect(tankFish(undefined)).toEqual([]);
    expect(tankFish({})).toEqual([]);
  });
  it('only fish swim (no boot), unknown ids are skipped, rarest first, capped', () => {
    const got = tankFish({ mudfin: rec(12), old_boot: rec(5), nope: rec(9), lantern_carp: rec(40), old_king_barbel: rec(150), moonscale_eel: rec(80) });
    expect(got.map((f) => f.id)).toEqual(['old_king_barbel', 'moonscale_eel', 'lantern_carp']);
    expect(got.length).toBe(AQUARIUM_FISH_MAX);
    expect(got[0]).toMatchObject({ cm: 150, rank: 'legendary' });
  });
  it('same rank: the bigger one for its kind first, ties by id', () => {
    const got = tankFish({ reed_minnow: rec(12), mudfin: rec(8), pebble_perch: rec(8) }, 5);
    expect(got.map((f) => f.id)).toEqual(['reed_minnow', 'mudfin', 'pebble_perch']);
  });
  it('the order does not depend on the record order', () => {
    const a = tankFish({ mudfin: rec(10), reed_minnow: rec(6), stripe_pike: rec(50) });
    const b = tankFish({ stripe_pike: rec(50), reed_minnow: rec(6), mudfin: rec(10) });
    expect(a).toEqual(b);
  });
});

describe('swimAt', () => {
  it('stays inside the box and is the same for the same time', () => {
    const box = { hx: 0.28, hy: 0.1, hz: 0.15, cy: 0.32 };
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 5 }), fc.integer({ min: 1, max: 6 }), fc.double({ min: 0, max: 1e5, noNaN: true }), (i, n, t) => {
        const p = swimAt(i, n, t, box);
        expect(Math.abs(p.x)).toBeLessThanOrEqual(box.hx + 1e-9);
        expect(Math.abs(p.z)).toBeLessThanOrEqual(box.hz + 1e-9);
        expect(Math.abs(p.y - box.cy)).toBeLessThanOrEqual(box.hy + 1e-9);
        expect(Number.isFinite(p.yaw)).toBe(true);
        expect(swimAt(i, n, t, box)).toEqual(p);
      }),
    );
  });
  it('moves smoothly (no jumps between 60 fps frames)', () => {
    const box = { hx: 0.28, hy: 0.1, hz: 0.15, cy: 0.32 };
    for (let t = 0; t < 30; t += 1 / 60) {
      const a = swimAt(1, 3, t, box);
      const b = swimAt(1, 3, t + 1 / 60, box);
      expect(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)).toBeLessThan(0.01);
    }
  });
  it('two fish are not on the same spot', () => {
    const box = { hx: 0.28, hy: 0.1, hz: 0.15, cy: 0.32 };
    const a = swimAt(0, 2, 3, box);
    const b = swimAt(1, 2, 3, box);
    expect(a).not.toEqual(b);
  });
});

describe('nearRecord (K5)', () => {
  it('first of its kind or above the best = record', () => {
    expect(nearRecord(0, 10)).toEqual({ kind: 'record' });
    expect(nearRecord(undefined, 10)).toEqual({ kind: 'record' });
    expect(nearRecord(30, 31)).toEqual({ kind: 'record' });
  });
  it('just below the best = close, with the cm short', () => {
    expect(nearRecord(50, 48)).toEqual({ kind: 'close', shortCm: 2, bestCm: 50 });
    expect(nearRecord(50, 50)).toEqual({ kind: 'close', shortCm: 0, bestCm: 50 });
    expect(nearRecord(50, Math.ceil(50 * NEAR_RECORD_SHARE))).toMatchObject({ kind: 'close' });
  });
  it('far below = nothing; things never', () => {
    expect(nearRecord(50, 30)).toBeNull();
    expect(nearRecord(50, null)).toBeNull();
  });
  it('lines', () => {
    expect(nearRecordLine(nearRecord(50, 48))).toBe('So close! 2 cm short of your best (50 cm)');
    expect(nearRecordLine(nearRecord(50, 50))).toContain('just as big');
    expect(nearRecordLine(nearRecord(50, 51))).toBeNull();
    expect(nearRecordLine(null)).toBeNull();
  });
});

describe('sizeStars (catch card only)', () => {
  const mudfin = getCatchType('mudfin'); // 8..18 cm
  it('1 to 3 by the share of the size range', () => {
    expect(sizeStars(mudfin, 8)).toBe(1);
    expect(sizeStars(mudfin, 12)).toBe(2);
    expect(sizeStars(mudfin, 16)).toBe(3);
    expect(sizeStars(mudfin, 18)).toBe(3);
  });
  it('things and no length = no stars', () => {
    expect(sizeStars(getCatchType('old_boot'), null)).toBe(0);
    expect(sizeStars(mudfin, null)).toBe(0);
  });
  it('sizeShare is clamped', () => {
    expect(sizeShare(mudfin, 2)).toBe(0);
    expect(sizeShare(mudfin, 99)).toBe(1);
    expect(sizeShare({}, 10)).toBe(0.5);
  });
});

describe('holdUpMs (K7)', () => {
  it('rarer = held up longer', () => {
    expect(holdUpMs('common')).toBe(HOLD_UP_MS.common);
    expect(holdUpMs('legendary')).toBeGreaterThan(holdUpMs('ultra_rare'));
    expect(holdUpMs('ultra_rare')).toBeGreaterThan(holdUpMs('rare'));
    expect(holdUpMs('rare')).toBeGreaterThan(holdUpMs('common'));
  });
});

describe('shareFish (30 Dec: more than one aquarium in a room)', () => {
  const fish = tankFish({ mudfin: { cm: 10, count: 1 }, reed_minnow: { cm: 6, count: 1 }, stripe_pike: { cm: 50, count: 1 }, silver_dace: { cm: 9, count: 1 } } as never, 9);
  const ids = (fits: number[], most: number, of = fish) => shareFish(of, fits, most).map((t) => t.map((f) => f.id));
  it('a tank takes as many as fit, the next one shows the next fish, and no fish swims twice in one tank', () => {
    const got = ids([3, 5, 1], 14);
    expect(got.map((t) => t.length)).toEqual([3, 4, 1]);
    expect(got[0]).toEqual(fish.slice(0, 3).map((f) => f.id));
    expect(got[1]![0]).toBe(fish[3]!.id);
    for (const t of got) expect(new Set(t).size).toBe(t.length);
  });
  it('never more than the room may hold: every tank one first, then they fill up from the first', () => {
    expect(ids([3, 3, 3, 3], 6).map((t) => t.length)).toEqual([3, 1, 1, 1]);
    expect(ids([3, 3, 3], 2).map((t) => t.length)).toEqual([1, 1, 0]);
    expect(ids([3, 1], 14, [])).toEqual([[], []]);
  });
});

it('fish in one tank keep apart: at every moment two of them differ in height or place', () => {
  const box = { hx: 0.24, hy: 0.09, hz: 0.085, cy: 0.46 };
  for (let t = 0; t < 300; t += 0.5) {
    const p = [0, 1, 2].map((i) => swimAt(i, 3, t, box));
    for (const [a, b] of [[0, 2]] as const) expect(p[b]!.y - p[a]!.y).toBeGreaterThan(0);
    for (const q of p) expect(Math.abs(q.x) <= box.hx && Math.abs(q.y - box.cy) <= box.hy && Math.abs(q.z) <= box.hz).toBe(true);
  }
});
