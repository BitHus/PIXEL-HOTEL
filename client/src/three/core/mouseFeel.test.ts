import { describe, expect, it } from 'vitest';
import { classifyPress, orbitDelta, pressMs, smoothDamp, smoothZoom, stepGlide, trackGlide, wheelZoomFactor } from './mouseFeel.ts';

const run = (dt: number, total: number, goal = 10, smooth = 0.28) => {
  let s = { value: 0, vel: 0 };
  for (let t = 0; t < total - 1e-9; t += dt) s = smoothDamp(s, goal, smooth, dt);
  return s.value;
};

describe('smoothDamp', () => {
  it('is frame-rate independent (30 vs 144 fps)', () => {
    expect(Math.abs(run(1 / 30, 0.5) - run(1 / 144, 0.5))).toBeLessThan(0.15);
  });
  it('never overshoots and settles on the goal', () => {
    let s = { value: 0, vel: 0 };
    let max = 0;
    for (let i = 0; i < 600; i++) {
      s = smoothDamp(s, 10, 0.28, 1 / 60);
      max = Math.max(max, s.value);
    }
    expect(max).toBeLessThanOrEqual(10.0001);
    expect(s.value).toBe(10);
  });
  it('a zero dt changes nothing', () => {
    expect(smoothDamp({ value: 3, vel: 1 }, 9, 0.2, 0)).toEqual({ value: 3, vel: 1 });
  });
});

describe('smoothZoom', () => {
  it('eases in log space and stays positive', () => {
    let s = { value: 1, vel: 0 };
    for (let i = 0; i < 300; i++) s = smoothZoom(s, 2, 0.14, 1 / 60);
    expect(s.value).toBeCloseTo(2, 3);
  });
});

describe('classifyPress', () => {
  it('sorts tap, hold, drag and pending', () => {
    expect(classifyPress(2, 100, true)).toBe('tap');
    expect(classifyPress(2, 100, false)).toBe('pending');
    expect(classifyPress(2, 400, true)).toBe('hold');
    expect(classifyPress(8, 50, false)).toBe('drag');
    expect(classifyPress(20, 900, true)).toBe('drag');
  });
});

describe('orbit and wheel', () => {
  it('the room follows the pointer', () => {
    expect(orbitDelta(10, 0.006)).toBeCloseTo(-0.06);
    expect(orbitDelta(0, 0.006)).toBeCloseTo(0);
  });
  it('wheel up zooms in, down out, line mode scaled, spikes capped', () => {
    expect(wheelZoomFactor(-100, 0)).toBeGreaterThan(1);
    expect(wheelZoomFactor(100, 0)).toBeLessThan(1);
    expect(wheelZoomFactor(-3, 1)).toBeCloseTo(wheelZoomFactor(-48, 0));
    expect(wheelZoomFactor(-99999, 0)).toBeCloseTo(wheelZoomFactor(-240, 0));
  });
});

describe('glide', () => {
  it('tracks the drag speed and then dies off', () => {
    let v = { x: 0, y: 0 };
    for (let i = 0; i < 10; i++) v = trackGlide(v, 10, 0, 1 / 60);
    expect(v.x).toBeGreaterThan(300);
    let n = 0;
    while (v.x > 0 && n++ < 1000) v = stepGlide(v, 1 / 60).next;
    expect(v.x).toBe(0);
    expect(n).toBeLessThan(200);
  });
});

describe('pressMs (CR1: a long frame never turns a quick touch tap into a hold)', () => {
  it('uses the event stamps when the handlers ran late', () => {
    // Touch at 1000, lift at 1090; a 400 ms frame ran the up handler at 1500.
    expect(pressMs(1000, 1090, 1000, 1500)).toBe(90);
    expect(classifyPress(0, pressMs(1000, 1090, 1000, 1500), true)).toBe('tap');
  });
  it('falls back on the handler times for missing or odd stamps', () => {
    expect(pressMs(0, 0, 10, 120)).toBe(110);
    expect(pressMs(5000, 4000, 10, 120)).toBe(110);
    expect(pressMs(1000, Number.NaN, 10, 120)).toBe(110);
    // A stamp gap far longer than the handler gap is from another clock.
    expect(pressMs(1000, 9000, 10, 120)).toBe(110);
  });
  it('a real hold stays a hold', () => {
    expect(classifyPress(0, pressMs(1000, 1400, 1000, 1400), true)).toBe('hold');
  });
});
