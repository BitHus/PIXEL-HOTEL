// MIDWINTER IN THE TOWN PARK: the winter look is a look (nothing on the walk floor, nothing in the way of a tap) and keeps its budget.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { createRoom, LAKE_COLS, LAKE_ROWS, MIDWINTER_END_MS } from '@pixel-hotel/shared';
import { buildLakeWorld } from './lakeScene.ts';
import { cloneWithSnow, PARK_PINE, PARK_SNOWMAN, parkWinter, snowCover } from './parkWinter3d.ts';
import { ringSpots } from './outdoorKit.ts';

const room = createRoom(4, 'lakeside', 1, 1, 'lakeside');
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
    expect(parkWinter(MIDWINTER_END_MS + 1)).toBe(false);
    expect(parkWinter(Date.UTC(2027, 5, 1))).toBe(false);
  });
  it('costs few draw calls and triangles more than the summer park', () => {
    const summer = count(buildLakeWorld(room, false).group);
    const winter = count(buildLakeWorld(room, true).group);
    expect(winter.calls - summer.calls).toBeLessThanOrEqual(6);
    expect(winter.tris - summer.tris).toBeLessThan(7500);
  });
  it('the summer park has no winter pieces', () => {
    const w = buildLakeWorld(room, false);
    for (const n of ['park-winter', 'park-ice', 'midwinter-snow']) expect(w.group.getObjectByName(n)).toBeUndefined();
  });
  it('the winter pieces stand outside the walk area and never catch a tap', () => {
    for (const p of [PARK_PINE, PARK_SNOWMAN]) expect(p.x > 0 && p.x < LAKE_COLS && p.z > 0 && p.z < LAKE_ROWS).toBe(false);
    const g = buildLakeWorld(room, true).group;
    const ray = new THREE.Raycaster(new THREE.Vector3(PARK_PINE.x, 9, PARK_PINE.z), new THREE.Vector3(0, -1, 0));
    expect(ray.intersectObject(g.getObjectByName('park-winter')!, true)).toHaveLength(0);
    expect(ringSpots(LAKE_COLS, LAKE_ROWS, 15, 70, 53, (x, z) => Math.hypot(x - PARK_PINE.x, z - PARK_PINE.z) >= 2.4).every((s) => Math.hypot(s.x - PARK_PINE.x, s.z - PARK_PINE.z) >= 2.4)).toBe(true);
  });
  it('snow copies a material (another place keeps its own) and a faded copy keeps the snow', () => {
    const shared = new THREE.MeshStandardMaterial();
    const m = new THREE.Mesh(new THREE.BoxGeometry(), shared);
    snowCover(m);
    expect(m.material).not.toBe(shared);
    expect(cloneWithSnow(m.material).customProgramCacheKey()).toBe((m.material as THREE.Material).customProgramCacheKey());
  });
});
