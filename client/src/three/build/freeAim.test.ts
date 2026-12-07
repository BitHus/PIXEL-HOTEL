// FP1: the finger offset, the hold-to-spin timing and the Snap to grid setting of 3D build mode.
import { describe, expect, it } from 'vitest';
import { getFurnitureType } from '@pixel-hotel/shared';
import { FINGER_LIFT_PX, ghostIntoView, liftedPoint, loadSnapGrid, parseSnapGrid, saveSnapGrid, SPIN_EVERY_MS, SPIN_HOLD_MS, spinSteps } from './freeAim.ts';

describe('MED-1 a new ghost eases into the free view', () => {
  const free = { x: 12, y: 104, w: 388, h: 500 };
  it('a wall ghost above the top band (under the Worlds disc) is pulled down into view', () => {
    const s = ghostIntoView({ x: 350, y: 60, w: 30, h: 40 }, free, 24);
    expect(s).not.toBeNull();
    expect(s!.dy).toBe(104 + 24 - 60);
    expect(s!.dx).toBe(12 + 388 - 24 - 380);
  });
  it('a ghost already inside the free view moves nothing', () => {
    expect(ghostIntoView({ x: 150, y: 300, w: 60, h: 60 }, free, 24)).toBeNull();
  });
  it('after the shift the ghost sits inside (any start spot)', () => {
    for (const [x, y] of [[-200, -300], [600, 900], [20, 110], [380, 590]] as const) {
      const g = { x, y, w: 40, h: 50 };
      const s = ghostIntoView(g, free, 24) ?? { dx: 0, dy: 0 };
      expect(ghostIntoView({ ...g, x: g.x + s.dx, y: g.y + s.dy }, free, 24)).toBeNull();
    }
  });
  it('a ghost bigger than the view is centred on that axis', () => {
    const s = ghostIntoView({ x: 0, y: 0, w: 1000, h: 40 }, free, 24)!;
    expect(s.dx).toBe(12 + 388 / 2 - 500);
  });
});

describe('FP1 finger offset', () => {
  const candle = getFurnitureType('candle_stand');
  const table = getFurnitureType('table');
  it('a dragged candle shows above the thumb on touch; a mouse and grid furniture aim at the pointer itself', () => {
    expect(liftedPoint({ x: 200, y: 600 }, true, candle)).toEqual({ x: 200, y: 600 - FINGER_LIFT_PX });
    expect(liftedPoint({ x: 200, y: 600 }, false, candle)).toEqual({ x: 200, y: 600 });
    expect(liftedPoint({ x: 200, y: 600 }, true, table)).toEqual({ x: 200, y: 600 });
    expect(liftedPoint({ x: 200, y: 600 }, true, getFurnitureType('banner')).y).toBe(600 - FINGER_LIFT_PX);
  });
  it('the lift shrinks near the top edge and never leaves the screen', () => {
    expect(liftedPoint({ x: 10, y: 0 }, true, candle).y).toBe(0);
    const mid = liftedPoint({ x: 10, y: 60 }, true, candle).y;
    expect(mid).toBeGreaterThan(0);
    expect(mid).toBeLessThan(60);
  });
});

describe('FP1 hold to spin', () => {
  it('a short press is a tap (one step by the click); a hold spins step after step', () => {
    expect(spinSteps(0)).toBe(0);
    expect(spinSteps(SPIN_HOLD_MS - 1)).toBe(0);
    expect(spinSteps(SPIN_HOLD_MS)).toBe(1);
    expect(spinSteps(SPIN_HOLD_MS + SPIN_EVERY_MS * 3 + 1)).toBe(4);
  });
});

describe('FP1 Snap to grid setting', () => {
  it('is off by default and kept on the device', () => {
    const mem = new Map<string, string>();
    const storage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) };
    expect(loadSnapGrid(storage)).toBe(false);
    saveSnapGrid(true, storage);
    expect(loadSnapGrid(storage)).toBe(true);
    saveSnapGrid(false, storage);
    expect(loadSnapGrid(storage)).toBe(false);
    expect([parseSnapGrid(null), parseSnapGrid('true'), parseSnapGrid('1')]).toEqual([false, false, true]);
    expect(loadSnapGrid(null)).toBe(false);
  });
});
