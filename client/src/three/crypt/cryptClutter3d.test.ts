import { expect, it } from 'vitest';
import * as THREE from 'three';
import { CryptClutter3d } from './cryptClutter3d.ts';

it('the book stack is drawn where it lies, in its own colours, on the floor and as big as a stack', () => {
  const scene = new THREE.Scene();
  const clutter = new CryptClutter3d(scene, {} as ConstructorParameters<typeof CryptClutter3d>[1]);
  clutter.setFloor([{ kind: 'books', x: 3.5, z: 4.5, yaw: 0, size: 1, cell: 7 }]);
  clutter.refresh(new Set([7]), { x: 3, z: 4 }, 9);
  const mesh = scene.getObjectByName('crypt-clutter-books') as THREE.InstancedMesh;
  expect(mesh.visible).toBe(true);
  expect(mesh.count).toBe(1);
  mesh.geometry.computeBoundingBox();
  const b = mesh.geometry.boundingBox!;
  expect(b.min.y).toBeCloseTo(0, 2);
  expect(b.max.y).toBeGreaterThan(0.2);
  expect(b.max.x - b.min.x).toBeGreaterThan(0.4);
  const c = mesh.geometry.getAttribute('color');
  expect(new Set(Array.from({ length: c.count }, (_, i) => c.getX(i).toFixed(2))).size).toBeGreaterThan(5);
  // Walked through, it breaks and only bits are left.
  expect(clutter.hit({ x: 3.5, z: 4.5 }, null, new Set([7]))).toHaveLength(1);
  clutter.refresh(new Set([7]), { x: 3, z: 4 }, 9);
  expect(mesh.visible).toBe(false);
});
