import * as THREE from 'three';
import { expect, it } from 'vitest';
import { createTableMap3d } from './tableMap3d.ts';

it('fits one folded chart on the table with one draw and no shadow or tap target', () => {
  const map = createTableMap3d();
  expect(map.visible).toBe(false);
  expect(map.castShadow || map.receiveShadow).toBe(false);
  expect(map.children).toHaveLength(0);
  expect(map.geometry.groups).toHaveLength(0);
  expect(map.material.vertexColors).toBe(true);
  expect(map.material.map).toBeNull();
  const vertices = map.geometry.getAttribute('position').count;
  expect(map.geometry.getAttribute('color').count).toBe(vertices);
  expect(vertices / 3).toBeLessThanOrEqual(32);

  map.geometry.computeBoundingBox();
  const box = map.geometry.boundingBox!;
  expect(box.min.y).toBe(0);
  const size = box.getSize(new THREE.Vector3());
  expect(size.x).toBeLessThanOrEqual(0.52);
  expect(size.z).toBeLessThanOrEqual(0.38);
  expect(size.y).toBeGreaterThan(0.03);
  map.visible = true;
  const ray = new THREE.Raycaster(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, -1, 0));
  expect(ray.intersectObject(map)).toHaveLength(0);
});
