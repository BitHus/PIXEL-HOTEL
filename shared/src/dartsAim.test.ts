import { describe, expect, it } from 'vitest';
import { DART_SWIPE_FULL_PX, DART_SWIPE_MIN_PX, keyDartPower, swipeToDart } from './dartsAim.ts';
import { DART_SWEET_POWER, throwDartsAimed } from './pastimes.ts';
import { seededRng } from './rng.ts';

describe('dart swipe to aim', () => {
  it('a short press is a tap (null)', () => {
    expect(swipeToDart(3, -4)).toBeNull();
    expect(swipeToDart(0, -(DART_SWIPE_MIN_PX - 1))).toBeNull();
  });
  it('an upward swipe aims up; length sets power, capped at 1', () => {
    const s = swipeToDart(0, -DART_SWIPE_FULL_PX * DART_SWEET_POWER)!;
    expect(s.aim.x).toBeCloseTo(0);
    expect(s.aim.y).toBeCloseTo(1);
    expect(s.power).toBeCloseTo(DART_SWEET_POWER);
    expect(s.sweet).toBe(true);
    expect(swipeToDart(0, -1000)!.power).toBe(1);
    expect(swipeToDart(0, -1000)!.sweet).toBe(false);
  });
  it('a swipe to the right aims right', () => {
    expect(swipeToDart(100, 0)!.aim.x).toBeCloseTo(1);
  });
});

describe('throwDartsAimed', () => {
  const mean = (aim: { x: number; y: number }, power: number): number => {
    let sum = 0;
    for (let i = 1; i <= 200; i++) sum += throwDartsAimed(aim, power, seededRng(i)).score;
    return sum / 200;
  };
  it('is deterministic for a fixed rng and stays in 0..50', () => {
    const a = throwDartsAimed({ x: 0.1, y: 1 }, 0.7, seededRng(5));
    expect(a).toEqual(throwDartsAimed({ x: 0.1, y: 1 }, 0.7, seededRng(5)));
    expect(a.score).toBeGreaterThanOrEqual(0);
    expect(a.score).toBeLessThanOrEqual(50);
    expect(a.text).toContain(`(${a.score})`);
  });
  it('straight and sweet beats sideways and beats limp or wild', () => {
    const best = mean({ x: 0, y: 1 }, DART_SWEET_POWER);
    expect(best).toBeGreaterThan(40);
    expect(best).toBeGreaterThan(mean({ x: 1, y: 0.2 }, DART_SWEET_POWER) + 20);
    expect(best).toBeGreaterThan(mean({ x: 0, y: 1 }, 0.1) + 20);
    expect(best).toBeGreaterThan(mean({ x: 0, y: 1 }, 1) + 10);
  });
  it('a zero aim vector is a miss-ish throw, never an error', () => {
    expect(mean({ x: 0, y: 0 }, 0.7)).toBeLessThan(25);
  });
});

it('the keyboard power swings between 0.5 and 1 and is green only near the sweet spot', () => {
  const all = Array.from({ length: 200 }, (_, i) => keyDartPower(i * 20));
  expect(Math.min(...all.map((p) => p.power))).toBeGreaterThanOrEqual(0.5);
  expect(Math.max(...all.map((p) => p.power))).toBeLessThanOrEqual(1);
  for (const p of all) expect(p.sweet).toBe(Math.abs(p.power - 0.7) <= 0.1);
  expect(all.some((p) => p.sweet) && all.some((p) => !p.sweet)).toBe(true);
});
