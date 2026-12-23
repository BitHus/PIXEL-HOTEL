import { describe, expect, it } from 'vitest';
import { GLIDE_PX, routeLeft, stepGait, dropReached, trimRoute } from './gait.ts';

/** Walks `len` px at 128 px/s; returns the seconds it took and the shares used. */
function run(len: number, dt: number): { s: number; shares: number[] } {
  let left = len;
  let v = 0;
  let s = 0;
  const shares: number[] = [];
  while (left > 0 && s < 20) {
    v = stepGait(v, Math.min(16, left), dt);
    shares.push(v);
    left -= 128 * v * dt;
    s += dt;
  }
  return { s, shares };
}

describe('soft start and stop', () => {
  it('moves in the first frame, reaches full speed and slows at the end, never faster than the walk', () => {
    const { shares } = run(160, 1 / 60);
    expect(shares[0]).toBeGreaterThanOrEqual(0.5);
    expect(shares[0]).toBeLessThan(1);
    expect(Math.max(...shares)).toBe(1);
    expect(shares.at(-1)!).toBeLessThan(0.6);
  });
  it('costs little time, about the same at 30 and 120 frames a second', () => {
    const slow = run(160, 1 / 30).s;
    const fast = run(160, 1 / 120).s;
    expect(slow - 160 / 128).toBeLessThan(0.2);
    expect(Math.abs(slow - fast)).toBeLessThan(0.05);
  });
  it('standing is 0', () => expect(stepGait(1, 0, 0.016)).toBe(0));
});

describe('the glide after letting go', () => {
  const route = [{ x: 4, y: 0 }, { x: 4, y: 40 }];
  it('stays on the checked path and is GLIDE_PX long', () => {
    const cut = trimRoute({ x: 0, y: 0 }, route, GLIDE_PX);
    expect(cut).toEqual([{ x: 4, y: 0 }, { x: 4, y: GLIDE_PX - 4 }]);
    expect(routeLeft({ x: 0, y: 0 }, cut)).toBeCloseTo(GLIDE_PX);
  });
  it('a shorter route is kept whole; no distance is no walk', () => {
    expect(trimRoute({ x: 0, y: 0 }, [{ x: 3, y: 0 }], GLIDE_PX)).toEqual([{ x: 3, y: 0 }]);
    expect(trimRoute({ x: 0, y: 0 }, route, 0)).toEqual([]);
  });
});

describe('a route to where you already stand', () => {
  it('is dropped at once, so the walker arrives', () => {
    const route = [{ x: 5, y: 5 }, { x: 5, y: 5 }];
    dropReached({ x: 5, y: 5 }, route);
    expect(route).toEqual([]);
  });
  it('keeps the points still ahead', () => {
    const route = [{ x: 5, y: 5 }, { x: 9, y: 5 }];
    dropReached({ x: 5, y: 5 }, route);
    expect(route).toEqual([{ x: 9, y: 5 }]);
  });
});
