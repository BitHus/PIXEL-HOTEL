import { getFurnitureType } from '@pixel-hotel/shared';
import { Box3, Mesh, PointLight } from 'three';
import { expect, it } from 'vitest';
import { flames } from '../kit.ts';
import { furnitureModel } from '../models.ts';
import { glowPartsOf, markGlowParts } from '../room/glowParts.ts';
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

it('keeps the record fish visible behind the glass and clear of the tank edges', () => {
  const tank = furnitureModel('fish_tank', 32, 32);
  const glass = tank.children.find(o => o instanceof Mesh && o.material.transparent);
  if (!(glass instanceof Mesh)) throw new Error('Missing transparent glass');
  expect(glass.material.depthWrite).toBe(false);
  expect(glass.material.opacity).toBeLessThan(0.3);
  const box = new Box3().setFromObject(glass);
  // The old tank allowed 0.74 x 0.46 x 0.46 around the swim path.
  expect(box.min.x).toBeLessThanOrEqual(-0.36);
  expect(box.max.x).toBeGreaterThanOrEqual(0.36);
  expect(box.min.y).toBeLessThan(0.135);
  expect(box.max.y).toBeGreaterThan(0.54);
  expect(box.min.z).toBeLessThan(-0.21);
  expect(box.max.z).toBeGreaterThan(0.21);
});

it('mounts the chandelier against the wall with a single shared source of light', () => {
  const lamp = furnitureModel('pearl_chandelier', 40, 4);
  const box = new Box3().setFromObject(lamp);
  expect(box.min.z).toBeCloseTo(-0.06, 3);
  expect(box.min.y).toBeGreaterThan(0.6);
  expect(box.max.y).toBeLessThanOrEqual(54 / 32);
  const lights = lamp.children.filter(o => o instanceof PointLight);
  expect(lights).toHaveLength(1);
  // In the shared flame list, so the frame loop flickers it and dims it by day.
  expect(flames.find(f => f.light === lights[0])?.base).toBe(1.8);
  // The other four flames would go out with it if this lamp ever gets a switch.
  markGlowParts(lamp);
  expect(glowPartsOf(lamp)).toHaveLength(1);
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
    if (flames.some(f => f.mesh === part)) return; // a live candle flame is never merged
    expect(part.userData.live).toBeFalsy();
    expect(part.userData.dynamic).toBeFalsy();
  });
  const painted = first.children.filter((o): o is Mesh => o instanceof Mesh && !!o.geometry.getAttribute('color'));
  expect(painted.length).toBeGreaterThan(0);
  for (const mesh of painted) {
    expect(second.children.some(o => o instanceof Mesh && o.geometry === mesh.geometry)).toBe(true);
  }
});
