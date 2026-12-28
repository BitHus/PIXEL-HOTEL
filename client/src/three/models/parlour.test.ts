// The Velvet Parlour (28 Dec): light enough for a phone, one draw call, closed, inside its cells, table top where the plates stand.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { getFurnitureType, PARLOUR_PIECES } from '@pixel-hotel/shared';
import { furnitureModel, SURFACE_Y } from '../models.ts';
import { familyFindings } from './geometryFamilies.ts';

const build = (id: string): THREE.Object3D => furnitureModel(id, getFurnitureType(id).w, getFurnitureType(id).d);

describe.each(PARLOUR_PIECES)('%s', (id) => {
  it('is light, in one material, closed and inside its cells', () => {
    const t = getFurnitureType(id);
    const root = build(id);
    let tris = 0;
    const mats = new Set<unknown>();
    root.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const g = o.geometry as THREE.BufferGeometry;
      tris += (g.index?.count ?? g.attributes.position!.count) / 3;
      mats.add(o.material);
    });
    const size = new THREE.Box3().setFromObject(root, true).getSize(new THREE.Vector3());
    expect(tris).toBeLessThanOrEqual(2400);
    expect(mats.size).toBe(id === 'parlour_candelabrum' ? 2 : 1); // its candles burn
    expect(size.x).toBeLessThanOrEqual(t.w / 32 + 0.001);
    expect(size.z).toBeLessThanOrEqual(t.d / 32 + 0.001);
    expect(familyFindings('furniture', [id])).toEqual([]);
  });
});

it('the table top lies where the plates stand, runner and all', () => {
  const root = build('parlour_table');
  root.updateMatrixWorld(true);
  const top = (z: number): number => new THREE.Raycaster(new THREE.Vector3(0.4, 5, z), new THREE.Vector3(0, -1, 0)).intersectObject(root, true)[0]!.point.y;
  for (const z of [0, 0.3]) expect(Math.abs(top(z) - SURFACE_Y.parlour_table!)).toBeLessThan(0.02);
});
