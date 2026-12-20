import { blocksWallHook, getFurnitureType } from '@pixel-hotel/shared';
import { Box3, Group } from 'three';
import { expect, it } from 'vitest';
import { U } from '../kit.ts';
import { furnitureModel, HAND_MADE } from '../models.ts';

it.each(['stone_fireplace', 'brick_pillar'])('%s fits below the wall and still covers a hook', id => {
  const t = getFurnitureType(id);
  const box = new Box3().setFromObject(furnitureModel(id, t.w, t.d), true);
  expect(box.min.y).toBeCloseTo(0, 5);
  expect(box.max.y).toBeGreaterThanOrEqual(1.8);
  expect(box.max.y).toBeLessThan(2.3);
  expect(blocksWallHook(t)).toBe(true);
});

it('keeps the hearth flame and mantel candle in place', () => {
  const t = getFurnitureType('stone_fireplace');
  const raw = new Group();
  HAND_MADE[t.id]!(raw, t.w / U, t.d / U);
  const fires = raw.children.filter(child => child.userData.fire);
  expect(fires).toHaveLength(2);
  const hearth = fires.find(child => child.userData.fire.light > 0)!;
  const candle = fires.find(child => child !== hearth)!;
  expect(hearth.position.toArray()).toEqual([0, 0.4, 0.2]);
  expect(candle.position.y).toBeCloseTo(1.64);
});
