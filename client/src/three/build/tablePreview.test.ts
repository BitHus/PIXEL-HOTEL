import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { createNewPlayer, kitchenZone, tavernSeats, type FurnitureItem } from '@pixel-hotel/shared';
import { servedPose } from '../tavern/livingTables3d.ts';
import { TablePreview3d } from './tablePreview.ts';

function fixture() {
  const state = createNewPlayer(undefined, 0);
  const items = state.items;
  const room = state.rooms.find(r => r.id === state.tavern.roomId)!;
  const table = items.find(i => i.typeId === 'table')!;
  const ghost: FurnitureItem = { ...table, uid: -1, typeId: 'lamp', onItemUid: table.uid };
  const scene = new THREE.Scene();
  const preview = new TablePreview3d(scene);
  const mesh = () => scene.getObjectByName('table-preview') as THREE.InstancedMesh;
  return { state, items, room, table, ghost, scene, preview, mesh };
}

function positions(mesh: THREE.InstancedMesh): THREE.Vector3[] {
  return Array.from({ length: mesh.count }, (_, i) => {
    const matrix = new THREE.Matrix4();
    mesh.getMatrixAt(i, matrix);
    return new THREE.Vector3().setFromMatrixPosition(matrix);
  });
}

describe('F-TR5 table preview', () => {
  // OP-1 (17 Dec): the start table's fourth chair sits behind it beside the third (no pinwheel), so both back places are at z 11.275.
  it('uses the four actual served positions, with one unpickable mesh and no gameplay changes', () => {
    const { state, items, room, ghost, scene, preview, mesh } = fixture();
    const before = JSON.stringify(state);
    preview.set(room, items, ghost, null);
    expect(scene.children).toHaveLength(1);
    expect(mesh().visible).toBe(true);
    const points = positions(mesh());
    expect(points).toHaveLength(4);
    for (const [x, y, z] of [[5.26, 0.85, 11.5], [6.74, 0.85, 11.5], [5.64, 0.867, 11.275], [6.36, 0.867, 11.275]] as const) {
      expect(points.some(p => p.distanceTo(new THREE.Vector3(x, y, z)) < 0.0001)).toBe(true);
    }
    const ray = new THREE.Raycaster(new THREE.Vector3(points[0]!.x + 0.17, 3, points[0]!.z), new THREE.Vector3(0, -1, 0));
    expect(ray.intersectObject(mesh())).toEqual([]);
    expect(JSON.stringify(state)).toBe(before);
  });

  it('reuses the batch after removing a chair or rotating a table and clears it on cancellation', () => {
    const { room, items, table, ghost, preview, mesh } = fixture();
    preview.set(room, items, ghost, null);
    const first = mesh();
    const chair = items.find(i => i.typeId === 'chair')!;
    const fewer = items.filter(i => i.uid !== chair.uid);
    preview.set(room, fewer, ghost, null);
    expect(first.count).toBe(3);
    const rotated = fewer.map(i => i.uid === table.uid ? { ...i, facing: 'right' as const } : i);
    preview.set(room, rotated, ghost, null);
    const seats = tavernSeats(rotated, room.id, kitchenZone(room)).filter(s => s.tableUid === table.uid);
    expect(seats.length).toBeGreaterThan(0);
    expect(first.count).toBe(seats.length);
    expect(mesh()).toBe(first);
    for (const [i, p] of positions(first).entries()) {
      const expected = servedPose(seats[i]!, false, rotated.find(r => r.uid === table.uid));
      expect(p.y).toBeCloseTo(expected.y + 0.03);
      expect(p.x).toBeCloseTo(expected.x);
      expect(p.z).toBeCloseTo(expected.z);
    }
    for (const next of [null, { ...ghost, onItemUid: null }, { ...ghost, onItemUid: 9999 }, { ...ghost, typeId: 'register' }]) {
      preview.set(room, items, ghost, null);
      preview.set(room, items, next, null);
      expect(first.visible).toBe(false);
    }
  });

  it('previews seated stools on a high bar, preserving the distinct standing guest reach', () => {
    const { room, items, ghost, preview, mesh } = fixture();
    const stool = items.find(i => i.typeId === 'bar_stool')!;
    const seat = tavernSeats(items, room.id, kitchenZone(room)).find(s => s.uid === stool.uid)!;
    preview.set(room, items, { ...ghost, onItemUid: seat.tableUid }, null);
    const [rim] = positions(mesh());
    expect(rim!.y).toBeCloseTo(1.15);
    expect(rim!.z).toBeCloseTo(seat.y / 32 - 0.72);
    expect(servedPose(seat, true).z).toBeCloseTo(seat.y / 32 - 0.55);
    expect(servedPose(seat, true).y).toBe(1.12);
  });
});
