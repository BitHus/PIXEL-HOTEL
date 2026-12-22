import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { BUILD_CELL, createRoom, doorX, doorY, floorStyleAt } from '@pixel-hotel/shared';
import { mergeStatic } from '../mergeStatic.ts';
import { createFloorWear } from './floorWear.ts';

const room = { ...createRoom(2, 'shop', 1, 1, 'square_shop'), planV: 1 as const }; // the kept brewhouse wing
const planks = new THREE.MeshStandardMaterial({ map: new THREE.Texture() });
const entry = doorX(room) / BUILD_CELL;
const front = doorY(room) / BUILD_CELL;

function tile(c: number, r: number, source = room) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 0.2, 1).translate(c + 0.5, -0.1, r + 0.5), planks);
  createFloorWear(source)?.(mesh, c, r, floorStyleAt(source, c, r));
  return mesh;
}

function top(mesh: THREE.Mesh, x: number, z: number) {
  const { position, normal, color } = mesh.geometry.attributes;
  for (let i = 0; i < position!.count; i++) {
    if (normal!.getY(i) === 1 && position!.getX(i) === x && position!.getZ(i) === z) {
      return [color!.getX(i), color!.getY(i), color!.getZ(i)];
    }
  }
  throw new Error('Missing floor corner');
}

describe('bare tavern floor', () => {
  it('keeps the threshold bright, darkens the rim and matches across plank seams', () => {
    const right = tile(entry, front - 1);
    const threshold = top(right, entry, front);
    expect(threshold).toEqual(top(tile(entry - 1, front - 1), entry, front));
    expect(Math.min(...threshold)).toBeGreaterThan(1.2);
    expect(Math.max(...top(tile(0, front - 1), 0, front))).toBeLessThan(0.8);
    expect(right.geometry.getAttribute('color').getX(0)).toBe(1);
  });

  it('leaves other rooms, chosen styles, paint and kitchen tiles alone', () => {
    expect(createFloorWear(createRoom(1, 'hotel', 1, 1, 'square'))).toBeNull();
    expect(createFloorWear({ ...room, floorStyle: 'stone' })).toBeNull();
    const painted = tile(9, 12, { ...room, floorCells: { '9,12': 'stone' } });
    for (const cell of [painted, tile(1, 1)]) {
      expect(cell.material).toBe(planks);
      expect(cell.geometry.hasAttribute('color')).toBe(false);
    }
  });

  it('batches with neutral staff planks without changing the shared material or texture', () => {
    const hall = tile(entry, front - 1);
    const staff = tile(9, 6);
    expect(staff.geometry.hasAttribute('color')).toBe(false);
    expect(hall.material.map).toBe(planks.map);
    expect(planks.vertexColors).toBe(false);
    const group = new THREE.Group().add(hall, staff);
    mergeStatic(group);
    expect(group.children).toHaveLength(1);
    const merged = group.children[0] as THREE.Mesh;
    expect(top(merged, 9, 6)).toEqual([1, 1, 1]);
    expect(Math.min(...top(merged, entry, front))).toBeGreaterThan(1.2);
  });
});
