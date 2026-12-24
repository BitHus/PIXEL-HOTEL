import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createNewPlayer, type Facing } from '@pixel-hotel/shared';
import { barFront } from './barFront.ts';
import { mergeInto, staticMeshes } from './mergeStatic.ts';
import { furnitureModel, HAND_MADE } from '../models.ts';
import { U } from '../kit.ts';
import { craftFinish } from '../models/craft.ts';

const none = new Set<number>();
const row = (facing: Facing = 'down') => {
  const horizontal = facing === 'down' || facing === 'up';
  return [0, 1, 2, 3].map(i => ({
    uid: i, typeId: 'bar', facing, x: (horizontal ? i : 0) * U, y: (horizontal ? 0 : i) * U + U / 2,
  }));
};
const bounds = (parts: THREE.Mesh[]) => {
  const box = new THREE.Box3();
  for (const mesh of parts) box.expandByObject(mesh);
  return box;
};

describe('tavern bar front', () => {
  it('is made of the same painted wood, iron and brass as every modular segment', () => {
    const segment = new THREE.Group();
    HAND_MADE.bar!(segment, 1, 1);
    const materials = staticMeshes(segment).map(m => m.material);
    for (const tone of ['oak', 'petrol', 'brass'] as const) expect(materials).toContain(craftFinish(tone));
    for (const part of barFront(row(), none, none)) expect(materials).toContain(part.material);
  });

  it('tiles without a gap: the top reaches both x ends of the cell exactly', () => {
    const segment = new THREE.Group();
    HAND_MADE.bar!(segment, 1, 1);
    const box = bounds(staticMeshes(segment));
    expect(box.min.x).toBeCloseTo(-0.5, 5);
    expect(box.max.x).toBeCloseTo(0.5, 5);
    expect(box.max.y).toBeCloseTo(1.12, 5);
  });

  it('uses the starter run and adds no call to the existing lean furniture batch', () => {
    const parts = barFront(createNewPlayer().items, none, none);
    expect(parts.length).toBeGreaterThan(0);
    expect(parts.length * 2).toBeLessThan(90);
    expect(parts.every(p => !p.castShadow)).toBe(true);
    const bar = furnitureModel('bar', U, U);
    bar.updateMatrixWorld();
    const calls = (extra: THREE.Mesh[]) => {
      const group = new THREE.Group();
      mergeInto([...staticMeshes(bar), ...extra], group, { lite: true, lean: true, untiled: true });
      return group.children.length;
    };
    expect(calls(parts)).toBe(calls([]));
  });

  it('centres the joinery on the guest side and stays inside the oak top in all orientations', () => {
    for (const facing of ['down', 'right', 'up', 'left'] as const) {
      const box = bounds(barFront(row(facing).reverse(), none, none));
      const horizontal = facing === 'down' || facing === 'up';
      const front = horizontal ? 'z' : 'x';
      const axis = horizontal ? 'x' : 'z';
      expect(box.min[axis]).toBeGreaterThan(-0.5);
      expect(box.max[axis]).toBeLessThan(3.5);
      expect(box.getCenter(new THREE.Vector3())[axis]).toBeCloseTo(1.5);
      for (const point of [box.min, box.max]) {
        const depth = point[front] * (facing === 'left' || facing === 'up' ? -1 : 1);
        expect(depth).toBeGreaterThan(0.45);
        expect(depth).toBeLessThan(0.5);
      }
      expect(box.min.y).toBeGreaterThan(0.27);
      expect(box.max.y).toBeLessThan(0.925);
    }
  });

  it('never bridges a gap, corner, skewed or hidden piece, and disappears during fade', () => {
    const bars = row();
    const middle = new Set([1]);
    expect(barFront(bars, middle, none)).toEqual([]);
    expect(barFront(bars, none, middle)).toEqual([]);
    expect(barFront(bars.filter(b => b.uid !== 1), none, none)).toEqual([]);
    expect(barFront(bars.map(b => b.uid === 1 ? { ...b, rot: 15 } : b), none, none)).toEqual([]);
    bars[1]!.facing = 'up';
    expect(barFront(bars, none, none)).toEqual([]);
  });
});
