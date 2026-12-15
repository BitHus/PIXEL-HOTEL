import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  CRUMB_MAX_CELLS, CRUMB_MIN_CELLS, CRUMB_PECK_CELLS, crumbArc, crumbSpot, firstVisitToday, LAMP_SWING_RAD, LAMP_SWING_S, lampSwing, localDayKey,
  morningLine, MORNING_GREET_PX, nearestSeller, waddleStep,
} from './secrets.ts';
import { SCARE_CELLS } from './townCritters3d.ts';

describe('D25 the lantern wobble', () => {
  it('starts still, rocks, and dies out by the end', () => {
    expect(lampSwing(0, false)).toBe(0);
    const peak = Math.max(...Array.from({ length: 40 }, (_v, i) => Math.abs(lampSwing(i * 0.05, false))));
    expect(peak).toBeGreaterThan(0.05);
    expect(peak).toBeLessThanOrEqual(LAMP_SWING_RAD);
    expect(lampSwing(LAMP_SWING_S, false)).toBe(0);
    expect(lampSwing(-1, false)).toBe(0);
  });
  it('reduced motion never rocks it', () => {
    for (const t of [0.1, 0.3, 1]) expect(lampSwing(t, true)).toBe(0);
  });
});

describe('D25 the crumb', () => {
  it('lands between you and the pigeon, never inside the pigeons\' fright distance', () => {
    fc.assert(
      fc.property(fc.double({ min: -20, max: 20, noNaN: true }), fc.double({ min: -20, max: 20, noNaN: true }), (x, z) => {
        const me = { x: 0, z: 0 };
        const s = crumbSpot(me, { x, z });
        const d = Math.hypot(x, z);
        if (d < CRUMB_MIN_CELLS || d > CRUMB_MAX_CELLS) return s === null;
        return s !== null && Math.hypot(s.x, s.z) >= CRUMB_MIN_CELLS - 1e-9 && Math.hypot(s.x - x, s.z - z) <= 1.2 + 1e-9;
      }),
    );
    expect(CRUMB_MIN_CELLS).toBeGreaterThan(SCARE_CELLS);
  });
  it('a pigeon waddles up without overshooting and stops to peck', () => {
    let at = { x: 0, z: 0 };
    const crumb = { x: 2, z: 0 };
    let there = false;
    for (let i = 0; i < 100 && !there; i++) ({ at, there } = waddleStep(at, crumb, 0.05));
    expect(there).toBe(true);
    expect(Math.hypot(crumb.x - at.x, crumb.z - at.z)).toBeCloseTo(CRUMB_PECK_CELLS, 5);
    expect(waddleStep(at, crumb, 1).at).toEqual(at);
  });
  it('the toss arcs up and lands', () => {
    expect(crumbArc(0).up).toBe(0);
    expect(crumbArc(0.5).up).toBeGreaterThan(0.5);
    expect(crumbArc(1).up).toBeCloseTo(0);
    expect(crumbArc(2).along).toBe(1);
  });
});

describe('D25 good morning', () => {
  it('a new local day greets once, the same day does not', () => {
    const now = Date.UTC(2026, 11, 15, 23, 30);
    expect(localDayKey(now, 60)).toBe(localDayKey(now, 0) + 1); // past midnight one hour east
    const today = localDayKey(now, 0);
    expect(firstVisitToday(null, today)).toBe(true);
    expect(firstVisitToday('junk', today)).toBe(true);
    expect(firstVisitToday(String(today - 1), today)).toBe(true);
    expect(firstVisitToday(String(today), today)).toBe(false);
  });
  it('says morning, day or evening by the hour', () => {
    expect(morningLine(8, 0)).toMatch(/morning/i);
    expect(morningLine(14, 1)).toMatch(/day/i);
    expect(morningLine(21, 0)).toMatch(/evening/i);
    expect(morningLine(2, -3)).toMatch(/evening/i);
  });
  it('picks the nearest seller within reach only', () => {
    const s = [{ id: 'a', at: { x: 0, y: 0 } }, { id: 'b', at: { x: 100, y: 0 } }];
    expect(nearestSeller(s, { x: 90, y: 0 })?.id).toBe('b');
    expect(nearestSeller(s, { x: 1000, y: 0 }, MORNING_GREET_PX)).toBeNull();
  });
});
