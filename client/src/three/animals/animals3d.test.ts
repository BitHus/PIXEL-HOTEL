// The ordinary animals: one skin each, on the ground, inside the triangle caps, the same left and right, with joints to move.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { CRITTER_FAR_TRIS, CRITTER_KINDS } from '../realm/critterPlan.ts';
import { AnimalHerd } from './animalHerd.ts';
import { ANIMAL_KINDS, animalAt, animalGeometry, animalTris, DUCK_LEGS, farTris } from './animals3d.ts';

const FLOATS: Partial<Record<string, number>> = DUCK_LEGS;
const joints = (k: (typeof ANIMAL_KINDS)[number]): Set<number> => new Set(Array.from(animalGeometry(k).getAttribute('aJoint').array).filter((_v, i) => i % 2 === 0));

describe('animals', () => {
  it('stay inside the triangle caps', () => {
    for (const k of CRITTER_KINDS) expect(farTris(k), k).toBeLessThanOrEqual(CRITTER_FAR_TRIS);
    for (const k of ANIMAL_KINDS) {
      expect(animalTris(k), k).toBeLessThanOrEqual(1500);
      const [mid, far] = [animalAt(k, 1), animalAt(k, 2)].map((g) => g.getAttribute('position').count / 3) as [number, number];
      expect(mid, k).toBeLessThanOrEqual(640);
      expect(far, k).toBeLessThanOrEqual(farTris(k));
      expect(far, k).toBeGreaterThan(farTris(k) * 0.5);
    }
  });
  it('stand on the ground (water birds: their feet hang under the waterline), no broken numbers', () => {
    for (const k of ANIMAL_KINDS) {
      const g = animalGeometry(k);
      for (const a of ['position', 'normal', 'color']) expect(Array.from(g.getAttribute(a).array).every(Number.isFinite), `${k} ${a}`).toBe(true);
      g.computeBoundingBox();
      // The turtle's round belly lies a little in the sand.
      const low = g.boundingBox!.min.y + (FLOATS[k] ?? 0);
      expect(low, k).toBeLessThan(0.035);
      expect(low, k).toBeGreaterThan(k === 'turtle' ? -0.07 : -0.035);
    }
  });
  it('can move: birds have a head, wings and legs, the dog a tail', () => {
    for (const k of ['bird', 'crow', 'pigeon', 'gull', 'duck', 'duckling'] as const) expect([...joints(k)].sort(), k).toEqual([0, 1, 2, 3]);
    expect(joints('dog').has(4)).toBe(true);
    expect(joints('dog_sit').has(4)).toBe(true);
  });
  it('the herd: one draw call for all kinds, never over its triangle room, the nearest animal the finest', () => {
    const root = new THREE.Group();
    const herd = new AnimalHerd(root, 4, 't', 1200);
    herd.begin();
    for (let i = 0; i < 3; i++) herd.put('duck', 9 - i * 3, 0, 0, 0);
    herd.put('frog', 1, 0, 0, 0);
    herd.put('frog', 1, 0, 0, 0); // no room for a fifth
    herd.end();
    expect([herd.calls, herd.count, root.children.length]).toEqual([1, 4, 1]);
    const cam = new THREE.OrthographicCamera(-7, 7, 7, -7, -50, 50);
    cam.position.set(1, 5, 0);
    cam.lookAt(1, 0, 0);
    cam.updateMatrixWorld();
    herd.look(cam);
    expect(herd.tris).toBeLessThanOrEqual(1200);
    const b = root.children[0] as THREE.BatchedMesh;
    const tris = [0, 1, 2, 3].map((i) => b.getGeometryRangeAt(b.getGeometryIdAt(i))!.vertexCount / 3);
    expect(tris[3]).toBeGreaterThanOrEqual(tris[0]!);
    expect(tris[0]).toBeLessThanOrEqual(farTris('duck')); // x 9 is out of the window
    expect(tris.reduce((x, y) => x + y) - tris[0]!).toBe(herd.tris);
    // Zoomed far out everybody keeps the far-off skin.
    cam.zoom = 0.5;
    cam.updateProjectionMatrix();
    herd.look(cam);
    expect(herd.tris).toBeLessThanOrEqual(3 * farTris('duck') + farTris('frog'));
    herd.begin();
    herd.end();
    expect([herd.calls, herd.tris, b.visible]).toEqual([0, 0, false]);
    herd.dispose();
    expect(root.children.length).toBe(0);
  });
});
