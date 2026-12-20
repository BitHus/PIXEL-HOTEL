import { blocksWallHook, getFurnitureType } from '@pixel-hotel/shared';
import { Box3 } from 'three';
import { expect, it } from 'vitest';
import { U } from '../kit.ts';
import { furnitureModel } from '../models.ts';
import { modelStats } from './common.ts';
import { coplanarHits } from './coplanar.ts';

it('the Tavern claw fits its two floor cells below the wall and still covers a hook', () => {
  const t = getFurnitureType('claw_cabinet');
  const bounds = new Box3().setFromObject(furnitureModel(t.id, t.w, t.d), true);
  expect(bounds.min.y).toBeCloseTo(0, 5);
  expect(bounds.max.y).toBeGreaterThanOrEqual(1.8);
  expect(bounds.max.y).toBeLessThan(2.3);
  expect(Math.max(-bounds.min.x, bounds.max.x)).toBeLessThanOrEqual(t.w / U / 2);
  expect(Math.max(-bounds.min.z, bounds.max.z)).toBeLessThanOrEqual(t.d / U / 2);
  expect(blocksWallHook(t)).toBe(true);
});

it('the room claw fits the two-cell budget and has no coplanar faces even among the toys', () => {
  const t = getFurnitureType('claw_cabinet');
  const model = furnitureModel(t.id, t.w, t.d);
  expect(modelStats(model).tris).toBeLessThanOrEqual(2500);
  expect(coplanarHits(model)).toEqual([]);
});
