import { getFurnitureType } from '@pixel-hotel/shared';
import { Mesh } from 'three';
import { expect, it } from 'vitest';
import { furnitureModel } from '../models.ts';
import { modelStats } from './common.ts';
import { loadPlaygroundFurniture, onPlaygroundFurniture, PLAYGROUND_FURNITURE, PLAYGROUND_IDS, playgroundLate } from './playgroundFurniture.ts';

// Before the file is in: known as late, and a test or tool that asks for one hears it (it would check the stand-in).
let redraws = 0;
onPlaygroundFurniture(() => redraws++);
const before = [...PLAYGROUND_IDS].every(playgroundLate);
let refused = '';
try {
  furnitureModel('winch', 32, 32);
} catch (e) {
  refused = (e as Error).message;
}
await Promise.all([loadPlaygroundFurniture(), loadPlaygroundFurniture()]);

it('the shapes come in late: known before, told once, and the list of ids is the list in the file', () => {
  expect(before).toBe(true);
  expect(refused).toContain('loadPlaygroundFurniture');
  expect(redraws).toBe(1);
  expect(Object.keys(PLAYGROUND_FURNITURE).sort()).toEqual([...PLAYGROUND_IDS].sort());
  expect([...PLAYGROUND_IDS].some(playgroundLate)).toBe(false);
});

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
