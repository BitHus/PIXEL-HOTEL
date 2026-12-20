import { getFurnitureType } from '@pixel-hotel/shared';
import { Box3, Mesh } from 'three';
import { expect, it } from 'vitest';
import { mat, U } from '../kit.ts';
import { furnitureModel } from '../models.ts';
import { RUG_THICK_MAX } from '../room/rugStack.ts';
import { modelStats } from './common.ts';

it.each(['rug_runner', 'rug', 'shop_rug'])('%s keeps its fringe inside the placement cells on both axes', id => {
  const { w, d } = getFurnitureType(id);
  const model = furnitureModel(id, w, d);
  const { min, max } = new Box3().setFromObject(model, true);
  expect(Math.max(-min.x, max.x)).toBeLessThanOrEqual(w / (2 * U));
  expect(Math.max(-min.z, max.z)).toBeLessThanOrEqual(d / (2 * U));
  expect(min.y).toBeCloseTo(0);
  expect(max.y).toBeLessThanOrEqual(RUG_THICK_MAX);
});

it('weaves the runner in the house colours with cream fringe at both short ends', () => {
  const { w, d } = getFurnitureType('rug_runner');
  const runner = furnitureModel('rug_runner', w, d);
  const meshes = runner.children.filter(o => o instanceof Mesh);
  expect(new Set(meshes.map(m => m.material))).toEqual(new Set([mat('gold'), mat('forest'), mat('crimson'), mat('cream')]));
  const fringe = new Box3().setFromObject(meshes.find(m => m.material === mat('cream'))!, true);
  expect(fringe.min.z).toBeLessThan(-d * 0.46 / U);
  expect(fringe.max.z).toBeGreaterThan(d * 0.46 / U);
  // The previous six rounded slabs used 648 triangles and four materials.
  expect(modelStats(runner).tris).toBeLessThanOrEqual(648);
});
