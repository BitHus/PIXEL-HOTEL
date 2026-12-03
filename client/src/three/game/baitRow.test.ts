import { describe, expect, it } from 'vitest';
import { baitChipWidth, BAIT_MAX_W, BAIT_MIN_W } from './baitRow.ts';

describe('baitChipWidth', () => {
  it('fits three chips in a phone row', () => {
    const w = baitChipWidth(388);
    expect(w * 3 + 12).toBeLessThanOrEqual(388);
    expect(w).toBeGreaterThanOrEqual(BAIT_MIN_W);
  });
  it('clamps wide and tiny rows', () => {
    expect(baitChipWidth(2000)).toBe(BAIT_MAX_W);
    expect(baitChipWidth(10)).toBe(BAIT_MIN_W);
  });
});
