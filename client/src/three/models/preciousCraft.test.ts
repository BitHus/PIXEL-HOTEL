// The precious and green pieces (27 Dec, sheets oudmodel9, oudmodel10 and zaal): light enough for a phone, one draw call, closed, inside their cells, tops and seats where they were.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { getFurnitureType } from '@pixel-hotel/shared';
import { furnitureModel, SURFACE_Y } from '../models.ts';
import { seatHeight } from '../tavern/guestPose.ts';
import { familyFindings } from './geometryFamilies.ts';

const IDS = ['heartwood_throne', 'gilded_chair', 'honey_table', 'vine_bench', 'hunters_table', 'lord_chair', 'feast_table'] as const;
const build = (id: string): { root: THREE.Object3D; tris: number; mats: Set<unknown>; size: THREE.Vector3 } => {
  const t = getFurnitureType(id);
  const root = furnitureModel(id, t.w, t.d);
  let tris = 0;
  const mats = new Set<unknown>();
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const g = o.geometry as THREE.BufferGeometry;
    tris += (g.index?.count ?? g.attributes.position!.count) / 3;
    mats.add(o.material);
  });
  return { root, tris, mats, size: new THREE.Box3().setFromObject(root, true).getSize(new THREE.Vector3()) };
};

describe.each(IDS)('%s', (id) => {
  it('is light, in one material, closed and inside its cells', () => {
    const { tris, mats, size } = build(id);
    const t = getFurnitureType(id);
    expect(tris).toBeLessThanOrEqual(2400);
    expect(mats.size).toBe(id === 'feast_table' ? 2 : 1); // its two candles burn
    // Leaves may hang over the side a little.
    expect(size.x).toBeLessThanOrEqual(t.w / 32 + (id === 'vine_bench' ? 0.12 : 0));
    expect(size.z).toBeLessThanOrEqual(t.d / 32);
    expect(familyFindings('furniture', [id])).toEqual([]);
  });
});

/** The height of what lies under a point, seen from above. */
const topAt = (root: THREE.Object3D, x: number, z: number): number => {
  root.updateMatrixWorld(true);
  return new THREE.Raycaster(new THREE.Vector3(x, 5, z), new THREE.Vector3(0, -1, 0)).intersectObject(root, true)[0]?.point.y ?? 0;
};
it('table tops lie where the plates stand and cushions where the doll sits', () => {
  expect(topAt(build('honey_table').root, -0.4, 0.1)).toBeCloseTo(SURFACE_Y.honey_table!, 1.5);
  expect(topAt(build('hunters_table').root, 0.6, 0.1)).toBeCloseTo(SURFACE_Y.hunters_table!, 1.5);
  expect(topAt(build('feast_table').root, 1, 0.7)).toBeCloseTo(SURFACE_Y.feast_table!, 1.5);
  expect(topAt(build('feast_table').root, 0, 0) - SURFACE_Y.feast_table!).toBeLessThan(0.03); // the middle stays free
  expect(topAt(build('lord_chair').root, 0, 0.06)).toBeCloseTo(0.53, 1);
  expect(topAt(build('gilded_chair').root, 0, 0.06)).toBeCloseTo(0.53, 1);
  expect(topAt(build('vine_bench').root, 0.5, 0)).toBeCloseTo(0.52, 1.5);
  expect(topAt(build('heartwood_throne').root, 0, 0.16) - seatHeight('heartwood_throne')!).toBeLessThan(0.06);
});
