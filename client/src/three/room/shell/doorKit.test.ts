// DOORS 30 DEC: the shared door parts fit: stones touch, boards stay under the curve, and every Inn door stays in its doorway and light enough.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { createRoom, type Room } from '@pixel-hotel/shared';
import { buildDoors } from '../doors3d.ts';
import { arcTop, doorArc, inset, plankLeaf, plate, stoneRing } from './doorKit.ts';

const tris = (o: THREE.Object3D): number => {
  let n = 0;
  o.traverse((c) => {
    const g = (c as THREE.Mesh).geometry;
    if (g) n += (g.index?.count ?? g.attributes.position!.count) / 3;
  });
  return n;
};
const bounds = (o: THREE.Object3D): THREE.Box3 => {
  o.updateMatrixWorld(true);
  return new THREE.Box3().setFromObject(o, true);
};

describe('door kit', () => {
  it('a curve starts at the springing height and reaches its rise at the crown, round or low', () => {
    for (const [a, H, rise] of [[0.7, 1.2, 0.7], [0.86, 1.5, 0.36]] as const) {
      const arc = doorArc(a, H, rise);
      expect(arcTop(arc, a)).toBeCloseTo(H);
      expect(arcTop(arc, -a)).toBeCloseTo(H);
      expect(arcTop(arc, 0)).toBeCloseTo(H + rise);
    }
  });

  it('insets a square evenly', () => {
    const q = inset([[0, 0], [1, 0], [1, 1], [0, 1]], 0.1);
    for (const [k, [x, y]] of ([[0.1, 0.1], [0.9, 0.1], [0.9, 0.9], [0.1, 0.9]] as const).entries()) {
      expect(q[k]![0]).toBeCloseTo(x);
      expect(q[k]![1]).toBeCloseTo(y);
    }
  });

  it('a plate faces the room', () => {
    const n = plate(new THREE.Group(), [[0, 0], [1, 0], [1, 1], [0, 1]], 0.1, 'oak', 0).geometry.attributes.normal!;
    let front = 0;
    for (let i = 0; i < n.count; i++) {
      expect(n.getZ(i)).toBeGreaterThan(-1e-6);
      if (n.getZ(i) > 0.99) front++;
    }
    expect(front).toBe(6);
  });

  it('the boards run up to the crown and stay under the ring of stones', () => {
    const arc = doorArc(0.7, 1.2);
    const [leaf, ring] = [new THREE.Group(), new THREE.Group()];
    plankLeaf(leaf, arc, 0.72, { n: 5 });
    stoneRing(ring, arc, { n: 11, t: 0.27, d: 0.21 });
    const [l, r] = [bounds(leaf), bounds(ring)];
    expect(l.max.y).toBeGreaterThan(1.87);
    expect(l.max.y).toBeLessThan(1.95);
    expect(r.max.y).toBeGreaterThan(l.max.y + 0.2);
    expect(l.max.z).toBeLessThan(r.max.z);
  });
});

describe('the doors of the house', () => {
  const rooms: Room[] = [createRoom(1, 'hotel', 1, 1), createRoom(2, 'shop', 1, 1), { ...createRoom(2, 'shop', 1, 1), planV: 2 }, { ...createRoom(2, 'shop', 1, 1), planV: 3 }, createRoom(3, 'farm', 1, 1), createRoom(4, 'cellar', 1, 1)];
  it('each stays in its doorway: under the wall top, on the floor, at most 0.36 out over it (a step or mat lies flat), under 3,300 triangles with its shadow', () => {
    const seen = new Set<string>();
    for (const room of rooms)
      for (const d of buildDoors(room).children) {
        const id = d.userData.doorId as string | undefined;
        if (!id) continue;
        seen.add(id);
        d.position.set(0, 0, 0);
        d.rotation.set(0, 0, 0);
        const b = bounds(d);
        expect(b.min.y, id).toBeGreaterThanOrEqual(-1e-6);
        expect(b.max.y, id).toBeLessThanOrEqual(2.34);
        expect(Math.max(-b.min.x, b.max.x), id).toBeLessThanOrEqual(1.36);
        expect(b.max.z, id).toBeLessThanOrEqual(1.15);
        // What stands up (above the steps and mats) stays by the wall.
        const v = new THREE.Vector3();
        d.traverse((o) => {
          const p = (o as THREE.Mesh).geometry?.attributes.position;
          if (p) for (let i = 0; i < p.count; i++) if (v.fromBufferAttribute(p as THREE.BufferAttribute, i).applyMatrix4(o.matrixWorld).y > 0.1) expect(v.z, id).toBeLessThanOrEqual(0.4);
        });
        expect(tris(d), id).toBeLessThanOrEqual(3_300);
      }
    expect(seen.size).toBeGreaterThanOrEqual(5);
  });
});
