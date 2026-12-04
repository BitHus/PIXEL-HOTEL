import { describe, expect, it } from 'vitest';
import { ideasOn, parseIdeasBests } from './ideasFlags.ts';
import { isCheersLine, TOAST_COOLDOWN_MS, TOAST_HOLD_MS, TOAST_RIPPLE_MAX_MS, toastLeftMs, toastLift, toastLine, toastPlan, toastReady } from './ideasToast.ts';

describe('ideas flags', () => {
  it('all three are on by default and ?ideas=0 kills all', () => {
    expect(ideasOn('')).toEqual({ toast: true, round: true, lantern: true });
    expect(ideasOn('?e2e&ideas=0')).toEqual({ toast: false, round: false, lantern: false });
    expect(ideasOn('?ideas=off')).toEqual({ toast: false, round: false, lantern: false });
  });
  it('a list keeps only the named ones; an unknown word keeps the defaults; a flag that is off stays off', () => {
    expect(ideasOn('?ideas=toast,lantern')).toEqual({ toast: true, round: false, lantern: true });
    expect(ideasOn('?ideas=1')).toEqual({ toast: true, round: true, lantern: true });
    expect(ideasOn('?ideas=round', { toast: true, round: false, lantern: true })).toEqual({ toast: false, round: false, lantern: false });
  });
  it('bests parse to whole numbers, broken text to zeros', () => {
    expect(parseIdeasBests(null)).toEqual({ roundStreak: 0, roundServed: 0 });
    expect(parseIdeasBests('{nope')).toEqual({ roundStreak: 0, roundServed: 0 });
    expect(parseIdeasBests('{"roundStreak":4.7,"roundServed":-2}')).toEqual({ roundStreak: 4, roundServed: 0 });
  });
});

describe('N3 toast', () => {
  it('cooldown: ready at first, then after 20 s', () => {
    expect(toastReady(0, null)).toBe(true);
    expect(toastReady(1000, 0)).toBe(false);
    expect(toastLeftMs(5000, 0)).toBe(TOAST_COOLDOWN_MS - 5000);
    expect(toastReady(TOAST_COOLDOWN_MS, 0)).toBe(true);
    // A clock that went backwards never locks the button for longer than the cooldown.
    expect(toastLeftMs(0, 9_999_999)).toBe(TOAST_COOLDOWN_MS);
  });
  it('only seated guests in range answer, nearest first; a drink = mug, else a wave; the ripple is capped', () => {
    const plan = toastPlan({ x: 0, y: 0 }, [
      { id: 1, x: 300, y: 0, seated: true, drink: true },
      { id: 2, x: 50, y: 0, seated: true, drink: false },
      { id: 3, x: 10, y: 0, seated: false, drink: true },
      { id: 4, x: 900, y: 0, seated: true, drink: true },
      { id: 5, x: 350, y: 0, seated: true, drink: true },
    ]);
    expect(plan.map((b) => b.id)).toEqual([2, 1, 5]);
    expect(plan[0]).toEqual({ id: 2, kind: 'wave', delayMs: 70 });
    expect(plan[1]!.kind).toBe('mug');
    expect(plan[1]!.delayMs).toBeLessThanOrEqual(TOAST_RIPPLE_MAX_MS);
    expect(plan[2]!.delayMs).toBe(TOAST_RIPPLE_MAX_MS);
    expect(toastPlan({ x: 0, y: 0 }, [])).toEqual([]);
  });
  it('the mug lift starts and ends on the table and is held high in the middle', () => {
    expect(toastLift(0)).toBe(0);
    expect(toastLift(-5)).toBe(0);
    expect(toastLift(TOAST_HOLD_MS)).toBe(0);
    expect(toastLift(TOAST_HOLD_MS / 2)).toBe(1);
    expect(toastLift(TOAST_HOLD_MS * 0.1)).toBeGreaterThan(0);
    expect(toastLift(TOAST_HOLD_MS * 0.1)).toBeLessThan(1);
    expect(toastLift(TOAST_HOLD_MS * 0.9)).toBeLessThan(1);
    for (let t = 0; t <= TOAST_HOLD_MS; t += 50) expect(toastLift(t)).toBeLessThanOrEqual(1);
  });
  it('lines and the cheers phrase', () => {
    expect(toastLine(4200, 3)).toContain('5 s');
    expect(toastLine(0, 0)).toContain('alone');
    expect(toastLine(0, 2)).toContain('join in');
    expect(isCheersLine('Cheers!')).toBe(true);
    expect(isCheersLine(' cheers ')).toBe(true);
    expect(isCheersLine('Cheers, mate')).toBe(false);
    expect(isCheersLine('One more round!')).toBe(false);
  });
});
