import * as THREE from 'three';
import { expect, it } from 'vitest';
import { CATCH_TYPES } from '@pixel-hotel/shared';
import { buildFish3d, freeFish } from '../game/catchShow3d.ts';
import { checkGeometry } from '../models/geometryCheck.ts';
import { CATCH_KEEPSAKES } from './catchKeepsakes.ts';
import { FISH_LONG } from './fishModels3d.ts';

const finds = CATCH_TYPES.filter((c) => c.kind === 'thing');

it('every non-fish catch has its own keepsake', () => {
  expect(Object.keys(CATCH_KEEPSAKES).sort()).toEqual(finds.map((c) => c.id).sort());
  expect(new Set(Object.values(CATCH_KEEPSAKES).map(([shape]) => shape)).size).toBe(finds.length);
});

it.each(finds)('$id has volume, one coloured mesh and uniform scale in the hands', ({ id, icon }) => {
  const g = buildFish3d(id, icon.colors);
  const box = new THREE.Box3().setFromObject(g);
  const axes = box.getSize(new THREE.Vector3()).toArray();
  expect(Math.max(...axes)).toBeCloseTo(FISH_LONG);
  expect(Math.min(...axes)).toBeGreaterThan(0.16);
  expect(box.getCenter(new THREE.Vector3()).length()).toBeLessThan(0.001);
  expect(g.children).toHaveLength(1);
  const mesh = g.children[0] as THREE.Mesh;
  expect(mesh.geometry.hasAttribute('color')).toBe(true);
  expect(new Set(mesh.scale.toArray()).size).toBe(1);
  expect(checkGeometry(g, { base: 'none' })).toEqual([]);
  freeFish(g);
});
