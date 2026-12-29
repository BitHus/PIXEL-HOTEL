// The mounted fish on the wall is the stripe pike of the fish book (29 Dec, owner: the fish do not look like our fish).
import * as THREE from 'three';
import { getFurnitureType } from '@pixel-hotel/shared';
import { expect, it } from 'vitest';
import { fishModel } from '../fx/fishModels3d.ts';
import { putAllFish } from '../fx/fishModels.testkit.ts';
import { furnitureModel, mountedLate } from '../models.ts';
import { MOUNTED_FISH } from './chunky4.ts';

it('is drawn anew when its file is in, wears the pike\'s own picture and stays flat on the wall', () => {
  const t = getFurnitureType('mounted_fish');
  expect(mountedLate('mounted_fish')).toBe(true);
  const before = furnitureModel(t.id, t.w, t.d);
  putAllFish();
  expect(mountedLate('mounted_fish')).toBe(false);
  const g = furnitureModel(t.id, t.w, t.d);
  const pike = g.children.find((o) => o instanceof THREE.Mesh && o.material === fishModel(MOUNTED_FISH)!.mat) as THREE.Mesh;
  expect(pike).toBeDefined();
  expect(before.children.some((o) => o instanceof THREE.Mesh && o.material === pike.material)).toBe(false);
  expect(pike.geometry).not.toBe(fishModel(MOUNTED_FISH)!.geo);
  const b = new THREE.Box3().setFromObject(g);
  expect(b.max.x - b.min.x).toBeLessThan(1.3);
  expect(b.max.y).toBeLessThanOrEqual((t.height ?? 46) / 32 + 0.03);
  expect(b.min.z).toBeGreaterThanOrEqual(-0.061);
  expect(b.max.z).toBeLessThan(0.3);
});
