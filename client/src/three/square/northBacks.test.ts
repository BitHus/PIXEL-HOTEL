import { expect, it } from 'vitest';
import * as THREE from 'three';
import { dropNorthBacks, northSeen } from './northBacks.ts';

it('keeps every face the camera can meet while the castle stands, drops the back walls', () => {
  expect(northSeen(0, 0, 1)).toBe(true);
  expect(northSeen(1, 0, 0)).toBe(true);
  expect(northSeen(-1, 0, 0)).toBe(true);
  expect(northSeen(0, 1, 0)).toBe(true);
  expect(northSeen(0, 0.6, -0.8)).toBe(true); // the far slope of a roof, seen over its ridge from the side
  expect(northSeen(0.5, 0, -0.86)).toBe(true); // the far quarter of a round tower
  expect(northSeen(0, 0, -1)).toBe(false);
  expect(northSeen(0, -1, 0)).toBe(false);
});

it.each([true, false])('takes them out of a mesh north of the line only (indexed: %s)', (indexed) => {
  const box = (z: number): THREE.BufferGeometry => {
    const g = new THREE.BoxGeometry(1, 1, 1).translate(0, 0, z);
    return indexed ? g : g.toNonIndexed();
  };
  const tris = (g: THREE.BufferGeometry): number => (g.index?.count ?? g.getAttribute('position').count) / 3;
  const g = dropNorthBacks(box(-5));
  expect(tris(g)).toBe(8); // without its back and its underside
  g.computeBoundingBox();
  expect(g.boundingBox!.min.z).toBeCloseTo(-5.5);
  expect(tris(dropNorthBacks(box(5)))).toBe(12);
});
