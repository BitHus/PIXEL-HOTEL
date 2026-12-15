import { describe, expect, it } from 'vitest';
import { BAIT_STIR_PX, BAIT_TRAY_GAP, baitTrayBottom, baitTrayShown, leftArrival, waterNear } from './baitRow.ts';

describe('bait tray rules', () => {
  it('counts the arrival spot as left only after a real step', () => {
    expect(leftArrival({ x: 0, y: 0 }, { x: 0, y: 0 })).toBe(false);
    expect(leftArrival({ x: 0, y: 0 }, { x: BAIT_STIR_PX + 1, y: 0 })).toBe(true);
  });
  it('shows only by the water, between casts, in a fishing place', () => {
    expect(baitTrayShown({ place: true, nearWater: true, lineOut: false })).toBe(true);
    expect(baitTrayShown({ place: true, nearWater: false, lineOut: false })).toBe(false);
    expect(baitTrayShown({ place: true, nearWater: true, lineOut: true })).toBe(false);
    expect(baitTrayShown({ place: false, nearWater: true, lineOut: false })).toBe(false);
    // T15B-7: never on the parkour course
    expect(baitTrayShown({ place: true, nearWater: true, lineOut: false, parkour: true })).toBe(false);
  });
  it('finds water within the reach ring, not beyond', () => {
    const lake = (q: { x: number; y: number }): boolean => q.x >= 500;
    expect(waterNear({ x: 450, y: 0 }, lake, 100)).toBe(true);
    expect(waterNear({ x: 300, y: 0 }, lake, 100)).toBe(false);
    expect(waterNear({ x: 600, y: 0 }, lake, 100)).toBe(true);
  });
  it('sits just above the hotbar, with a fallback', () => {
    expect(baitTrayBottom(800, 700)).toBe(100 + BAIT_TRAY_GAP);
    expect(baitTrayBottom(800, null)).toBe(96 + BAIT_TRAY_GAP);
    expect(baitTrayBottom(800, 0)).toBe(96 + BAIT_TRAY_GAP);
  });
});
