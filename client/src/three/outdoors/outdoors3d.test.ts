import { describe, expect, it } from 'vitest';
import { isWater, LAKE_PIER, terrainAt } from '@pixel-hotel/shared';
import { hash2 } from './outdoorKit.ts';
import { groundY, WATER_Y } from './lakeScene.ts';

describe('3D lakeside terrain', () => {
  it('land stays above the water and the pond floor dips under it', () => {
    expect(groundY(0)).toBeCloseTo(0);
    expect(groundY(1)).toBeGreaterThan(WATER_Y);
    expect(groundY(2)).toBeLessThan(WATER_Y);
    expect(groundY(3)).toBeLessThan(groundY(2));
  });
  it('every water point of the shared pond is drawn under the water plane', () => {
    for (let y = 0; y < 384; y += 8) {
      for (let x = 0; x < 576; x += 8) {
        if (isWater({ x, y })) expect(groundY(terrainAt({ x, y }))).toBeLessThan(WATER_Y + 0.12);
      }
    }
  });
  it('the pier deck is above the water', () => {
    expect(isWater({ x: LAKE_PIER.x + 40, y: LAKE_PIER.y + 16 })).toBe(false);
  });
  it('hash2 is stable and in 0..1', () => {
    expect(hash2(3, 4, 1)).toBe(hash2(3, 4, 1));
    for (let i = 0; i < 200; i++) {
      const v = hash2(i, i * 7, 3);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
});
