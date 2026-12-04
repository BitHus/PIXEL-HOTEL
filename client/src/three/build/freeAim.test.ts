// FP1: the finger offset, the hold-to-spin timing and the Snap to grid setting of 3D build mode.
import { describe, expect, it } from 'vitest';
import { getFurnitureType } from '@pixel-hotel/shared';
import { FINGER_LIFT_PX, liftedPoint, loadSnapGrid, parseSnapGrid, saveSnapGrid, SPIN_EVERY_MS, SPIN_HOLD_MS, spinSteps } from './freeAim.ts';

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
