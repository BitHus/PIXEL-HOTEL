// MIDWINTER IN THE TOWN PARK: the winter look is a look (nothing on the walk floor, nothing in the way of a tap) and keeps its budget.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { LAKE_COLS, LAKE_ROWS, MIDWINTER_END_MS } from '@pixel-hotel/shared';
import { buildPondGarden } from './lakeScene.ts';
import { buildParkWinter, cloneWithSnow, PARK_PINE, PARK_SNOWMAN, parkWinter, snowCover } from './parkWinter3d.ts';
import { woodsScatter } from '../woods/woodsLand.ts';

const count = (root: THREE.Object3D): { calls: number; tris: number } => {
  let calls = 0;
  let tris = 0;
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || o.userData.shadowProxy || !o.visible) return;
    calls++;
    const g = o.geometry as THREE.BufferGeometry;
    tris += ((g.index?.count ?? g.attributes.position!.count) / 3) * (o instanceof THREE.InstancedMesh ? o.count : 1);
  });
  return { calls, tris };
};

describe('the park at Midwinter', () => {
  it('follows the season window', () => {
    expect(parkWinter(Date.UTC(2026, 11, 24))).toBe(true);
    expect(parkWinter(MIDWINTER_END_MS + 1)).toBe(true); // January: the snow stays
    expect(parkWinter(Date.UTC(2027, 1, 1))).toBe(false);
    expect(parkWinter(Date.UTC(2027, 5, 1))).toBe(false);
  });
  it('costs few draw calls and triangles more than the summer park', () => {
    const summer = count(buildPondGarden(false).group);
    const winter = count(buildPondGarden(true).group);
    expect(winter.calls - summer.calls).toBeLessThanOrEqual(6);
    expect(winter.tris - summer.tris).toBeLessThan(7500);
  });
  it('January keeps the snowman and puts the dressed pine away', () => {
    const g = buildParkWinter(new THREE.Group(), false).group;
    expect(g.getObjectByName('park-snowman')).toBeDefined();
    expect(g.getObjectByName('park-bulbs')).toBeUndefined();
    expect(g.children).toHaveLength(1);
  });
  it('the summer park has no winter pieces', () => {
    const w = buildPondGarden(false);
    for (const n of ['park-winter', 'park-ice', 'midwinter-snow']) expect(w.group.getObjectByName(n)).toBeUndefined();
  });
  it('the winter pieces stand outside the walk area and never catch a tap', () => {
    for (const p of [PARK_PINE, PARK_SNOWMAN]) expect(p.x > 0 && p.x < LAKE_COLS && p.z > 0 && p.z < LAKE_ROWS).toBe(false);
    const g = buildPondGarden(true).group;
    const ray = new THREE.Raycaster(new THREE.Vector3(PARK_PINE.x, 9, PARK_PINE.z), new THREE.Vector3(0, -1, 0));
    expect(ray.intersectObject(g.getObjectByName('park-winter')!, true)).toHaveLength(0);
    expect(woodsScatter().growth.every((s) => Math.hypot(s.x - PARK_PINE.x, s.z - PARK_PINE.z) >= 2.4)).toBe(true);
  });
  it('snow copies a material (another place keeps its own) and a faded copy keeps the snow', () => {
    const shared = new THREE.MeshStandardMaterial();
    const m = new THREE.Mesh(new THREE.BoxGeometry(), shared);
    snowCover(m);
    expect(m.material).not.toBe(shared);
    expect(cloneWithSnow(m.material).customProgramCacheKey()).toBe((m.material as THREE.Material).customProgramCacheKey());
  });
});
