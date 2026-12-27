import { blocksWallHook, getFurnitureType } from '@pixel-hotel/shared';
import { Box3, Mesh, type MeshStandardMaterial } from 'three';
import { expect, it } from 'vitest';
import { flames } from '../kit.ts';
import { furnitureModel } from '../models.ts';
import { scaleFault } from '../shots/scaleRules.ts';
import { modelStats } from './common.ts';

it('the great hearth fills its three cells, burns with one light and stays cheap', () => {
  const t = getFurnitureType('great_hearth');
  const m = furnitureModel(t.id, t.w, t.d);
  const box = new Box3();
  m.traverse((o) => { if (o instanceof Mesh && !flames.some((f) => f.mesh === o)) box.expandByObject(o, true); });
  expect(box.min.y).toBeCloseTo(0, 2);
  expect(box.max.y).toBeCloseTo(2.6, 1);
  expect(Math.max(-box.min.x, box.max.x)).toBeLessThanOrEqual(t.w / 64);
  expect(Math.max(-box.min.z, box.max.z)).toBeLessThanOrEqual(t.d / 64);
  expect(scaleFault(t.id, { w: box.max.x - box.min.x, h: box.max.y - box.min.y, d: box.max.z - box.min.z })).toBeNull();
  const own = flames.filter((f) => f.mesh.parent === m);
  expect(own).toHaveLength(1);
  expect(own.filter((f) => f.light)).toHaveLength(1);
  const { tris, calls } = modelStats(m);
  expect(calls).toBeLessThanOrEqual(3); // stone, wood and iron in one; embers; the flame
  expect(tris).toBeLessThanOrEqual(2400);
  expect(blocksWallHook(t)).toBe(true);
  // No hole in the numbers: a bent stone must never give a corner that is not a number.
  m.traverse((o) => { if (o instanceof Mesh) for (const v of o.geometry.attributes.position.array) if (!Number.isFinite(v)) throw new Error((o.material as MeshStandardMaterial).name); });
});
