import { describe, expect, it } from 'vitest';
import { HEARTH_LOW, HEARTH_START } from '@pixel-hotel/shared';
import { lampWarmth, roomWarmth, warmShare } from './hearthWarmth.ts';

describe('the fire warms the room', () => {
  it('a fed fire gives exactly the approved light, a cold hearth none, a low one still most of it', () => {
    expect(roomWarmth(1)).toBe(1);
    expect(roomWarmth(1.4)).toBe(1);
    expect(roomWarmth(0)).toBe(0);
    expect(roomWarmth(HEARTH_LOW)).toBeGreaterThan(0.75);
    expect(roomWarmth(HEARTH_START)).toBeGreaterThan(0.98);
  });
  it('the lamps wake one by one from the hearth and end all full', () => {
    const at = (w: number): number[] => [0, 1, 2].map((r) => lampWarmth(w, r, 3));
    expect(at(0)).toEqual([0, 0, 0]);
    for (const k of at(1)) expect(k).toBeCloseTo(1);
    const [a, b, c] = at(0.4) as [number, number, number];
    expect(a).toBeGreaterThan(b);
    expect(b).toBeGreaterThan(c);
    expect(warmShare(0, 0.3)).toBe(0.3);
    expect(warmShare(1, 0.3)).toBe(1);
  });
});
