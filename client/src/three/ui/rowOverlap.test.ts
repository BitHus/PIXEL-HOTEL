import { describe, expect, it } from 'vitest';
import { overlapArea, overlappingPairs, TOAST_LANE_MAX } from './rowOverlap.ts';

const row = (x: number, w: number) => ({ left: x, top: 0, right: x + w, bottom: 24 });

describe('HI3 icon and text rows', () => {
  it('a flex row (icon, 8 px gap, text) has no overlap', () => {
    expect(overlapArea(row(0, 24), row(32, 200))).toBe(0);
  });
  it('touching edges and sub-pixel rounding are not an overlap', () => {
    expect(overlapArea(row(0, 24), row(24, 100))).toBe(0);
    expect(overlapArea(row(0, 24.3), row(24, 100))).toBe(0);
  });
  it('an icon over its text is caught', () => {
    expect(overlapArea(row(0, 24), row(10, 100))).toBeGreaterThan(0);
    expect(overlappingPairs([row(0, 24), row(10, 100), row(200, 20)])).toEqual([[0, 1]]);
  });
  it('the lane holds at most two toasts, stacked without overlap', () => {
    expect(TOAST_LANE_MAX).toBe(2);
    const a = { left: 0, top: 0, right: 300, bottom: 40 };
    const b = { left: 0, top: 44, right: 300, bottom: 84 };
    expect(overlappingPairs([a, b])).toEqual([]);
  });
});
