import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { flowerBed } from './flowerBed3d.ts';

const bed = (snow: boolean): { tris: number; box: THREE.Box3 } => {
  const g = new THREE.Group();
  flowerBed(g, 21.5, 2, 3, 2, 7, snow);
  let tris = 0;
  g.traverse((o) => {
    const geo = (o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined;
    if (geo) tris += (geo.index?.count ?? geo.getAttribute('position').count) / 3;
  });
  return { tris, box: new THREE.Box3().setFromObject(g) };
};

describe('the flower beds before the castle', () => {
  it('stay inside their own cells and low enough to look over, and cost no more than the town can pay', () => {
    for (const snow of [false, true]) {
      const { tris, box } = bed(snow);
      expect(tris).toBeLessThanOrEqual(snow ? 140 : 345);
      expect(box.min.y).toBeCloseTo(0);
      expect(box.max.y).toBeLessThan(1);
      expect(box.min.x).toBeGreaterThanOrEqual(20);
      expect(box.max.x).toBeLessThanOrEqual(23);
      expect(box.min.z).toBeGreaterThanOrEqual(1);
      expect(box.max.z).toBeLessThanOrEqual(3);
    }
  });
});
