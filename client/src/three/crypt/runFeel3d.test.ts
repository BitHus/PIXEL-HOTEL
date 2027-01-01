import { describe, expect, it } from 'vitest';
import { ACTION_MS } from '../people/pose3d.ts';
import { flungAt, FLING_U, KNOCK, knockOffset, playSlash, recoilLean, roomBehind, SLASH_LEAD } from './runFeel3d.ts';

const far = (by?: (typeof KNOCK)['hit']): number => Math.max(...Array.from({ length: 60 }, (_, i) => knockOffset(0, 1, 0, i * 0.01, by).x));

describe('the weight of a blow (1 Jan)', () => {
  it('the third blow of the combo throws a foe at least twice as far as a plain one, and everyone comes back', () => {
    expect(far(KNOCK.finisher)).toBeGreaterThan(far() * 2);
    for (const k of Object.values(KNOCK)) expect(knockOffset(0, 1, 0, k.s + 0.01, k)).toEqual({ x: 0, z: 0 });
  });
  it('a killed body flies along the blow, fast first, and stays where it lands', () => {
    expect(flungAt(0)).toBe(0);
    expect(flungAt(0.1)).toBeGreaterThan(FLING_U / 2);
    expect(flungAt(0.3)).toBeCloseTo(FLING_U);
    expect(flungAt(2)).toBeCloseTo(FLING_U);
  });
  it('nobody is thrown into a wall', () => {
    const wallAt = (w: number) => (x: number): boolean => x < w;
    expect(roomBehind(wallAt(9), 0, 0, 1, 0, 0.5)).toBe(0.5);
    expect(roomBehind(wallAt(0.2), 0, 0, 1, 0, 0.5)).toBe(0);
    const some = roomBehind(wallAt(0.5), 0, 0, 1, 0, 0.5);
    expect(some).toBeGreaterThan(0);
    expect(some + 0.25).toBeLessThan(0.5);
  });
  it('the doll bends away from the blow, whichever way it looks, and stands straight again', () => {
    const t = KNOCK.hurt.s * 0.3;
    for (const yaw of [0, 1, 2.5, -2]) {
      const l = recoilLean(yaw, 0, 1, 0, t); // the blow runs along +x
      // The top of a doll (0, 1, 0), turned by z, then x, then y (order YXZ).
      const sx = -Math.sin(l.z), cy = Math.cos(l.z);
      const top = { x: sx, z: cy * Math.sin(l.x) };
      expect(top.x * Math.cos(yaw) + top.z * Math.sin(yaw)).toBeGreaterThan(0.25);
      expect(Math.abs(-top.x * Math.sin(yaw) + top.z * Math.cos(yaw))).toBeLessThan(0.03);
    }
    expect(Math.abs(recoilLean(1, 0, 1, 0, 1).x)).toBe(0);
  });
  it('a slash starts past its own wind-up, so the blade lands with the number', () => {
    const calls: unknown[][] = [];
    playSlash({ gesture: (...a: unknown[]) => void calls.push(a) }, 3);
    expect(calls).toEqual([['slash3', ACTION_MS.slash3, ACTION_MS.slash3 * SLASH_LEAD]]);
  });
});
