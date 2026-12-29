import { expect, it } from 'vitest';
import * as THREE from 'three';
import { cutOut, oneDraw, tileLists, trisInView } from './tiles.ts';

it('a tiled mesh holds every triangle once, in one draw, and a camera takes only what it sees', () => {
  const g = new THREE.PlaneGeometry(20, 20, 20, 20).rotateX(-Math.PI / 2).toNonIndexed();
  const n = g.getAttribute('position').count / 3;
  const lists = tileLists(g.getAttribute('position') as THREE.BufferAttribute, 2);
  expect(lists.flat().sort((a, b) => a - b)).toEqual(Array.from({ length: n }, (_, i) => i * 3));
  const b = oneDraw(lists.map((l) => cutOut(g, l)), new THREE.MeshBasicMaterial());
  b.updateMatrixWorld(true);
  const view = (w: number): number => {
    const cam = new THREE.OrthographicCamera(-w, w, w, -w, 0.1, 50);
    cam.position.set(0, 10, 0);
    cam.lookAt(0, 0, 0);
    cam.updateMatrixWorld(true);
    return trisInView(b, new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)));
  };
  expect(view(20)).toBe(n);
  expect(view(2)).toBeLessThan(n / 4);
  b.geometry.dispose(); // frees the batch too
  expect(() => b.dispose()).not.toThrow(); // and twice is once
});
