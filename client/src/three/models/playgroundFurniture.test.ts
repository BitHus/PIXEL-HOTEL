import { getFurnitureType } from '@pixel-hotel/shared';
import { Mesh } from 'three';
import { expect, it } from 'vitest';
import { furnitureModel } from '../models.ts';
import { modelStats } from './common.ts';
import { PLAYGROUND_FURNITURE } from './playgroundFurniture.ts';

it.each(Object.keys(PLAYGROUND_FURNITURE))('%s uses static, painted and shared Blender geometry', id => {
  const t = getFurnitureType(id);
  const first = furnitureModel(id, t.w, t.d);
  const second = furnitureModel(id, t.w, t.d);
  const { calls, tris } = modelStats(first);
  expect(calls).toBeLessThanOrEqual(5);
  expect(tris).toBeGreaterThanOrEqual(800);
  expect(tris).toBeLessThanOrEqual(2000);
  first.traverse(part => {
    expect(part.userData.live).toBeFalsy();
    expect(part.userData.dynamic).toBeFalsy();
  });
  const painted = first.children.filter((o): o is Mesh => o instanceof Mesh && !!o.geometry.getAttribute('color'));
  expect(painted.length).toBeGreaterThan(0);
  for (const mesh of painted) {
    expect(second.children.some(o => o instanceof Mesh && o.geometry === mesh.geometry)).toBe(true);
  }
});
