import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { ISO_VIEW_H } from '../core/isoCamera.ts';
import { frustumOf, LONG, OUTSKIRTS, OUTSKIRTS_MARGIN, splitTown, townBin, windowCamera } from './squareQuadrants.ts';
import { openBox, plate } from './townHouses3d.ts';

describe('TM3 town quadrants', () => {
  it('a part goes to the quadrant its middle is in; far outside the town = the outskirts', () => {
    expect(townBin(5, 5, 48, 36)).toBe(0);
    expect(townBin(40, 5, 48, 36)).toBe(3);
    expect(townBin(5, 30, 48, 36)).toBe(12);
    expect(townBin(40, 30, 48, 36)).toBe(15);
    expect(townBin(24, 18, 48, 36)).toBe(10); // 4 x 4 parts since SQ3 (3 x 3 since the 4 Dec critic pass)
    expect(townBin(12, 9, 48, 36)).toBe(5); // a cut line belongs to the east / south side
    expect(townBin(11.9, 8.9, 48, 36)).toBe(0);
    expect(townBin(-1.6, -0.6, 48, 36)).toBe(0); // the corner tower just outside the wall
    expect(townBin(24, -4.6, 48, 36)).toBe(OUTSKIRTS); // the keep
    expect(townBin(24, 36 + OUTSKIRTS_MARGIN + 1, 48, 36)).toBe(OUTSKIRTS);
    expect(townBin(-99, 10, 48, 36)).toBe(OUTSKIRTS);
  });

  it('splitTown keeps every triangle, merges per bin and gives each mesh its own bounds', () => {
    const tri = (x: number, z: number): THREE.BufferGeometry => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute([x, 0, z, x + 1, 0, z, x, 1, z], 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
      return g;
    };
    const parts = [[2, 2], [3, 3], [40, 2], [2, 30], [40, 30], [24, -9]].map(([x, z]) => ({ geo: tri(x!, z!), cx: x!, cz: z! }));
    const out = splitTown(parts, 48, 36);
    expect(out.length).toBe(18);
    expect(out.map((g) => (g ? g.getAttribute('position').count / 3 : 0))).toEqual([2, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 1, 0]);
    expect(out[0]!.boundingSphere!.center.x).toBeLessThan(10);
    expect(out[15]!.boundingSphere!.center.x).toBeGreaterThan(30);
    // A long piece (a wall) goes to the LONG bin, wherever its middle lies; a long piece far outside stays outskirts.
    const long = splitTown([{ geo: tri(2, 2), cx: 12, cz: 0, span: 24 }, { geo: tri(2, 2), cx: 24, cz: -9, span: 24 }, { geo: tri(2, 2), cx: 2, cz: 2, span: 3 }], 48, 36);
    expect(long[LONG]!.getAttribute('position').count / 3).toBe(1);
    expect(long[OUTSKIRTS]!.getAttribute('position').count / 3).toBe(1);
    expect(long[0]!.getAttribute('position').count / 3).toBe(1);
    expect(splitTown([], 48, 36).every((g) => g === null)).toBe(true);
  });

  it("the window camera is the game's: 14 units tall at zoom 1, a point at the look-at spot is in view, a far one is not", () => {
    const cam = windowCamera({ x: 24, z: 18 }, Math.PI / 4, 1, 360 / 780);
    expect(cam.top - cam.bottom).toBe(ISO_VIEW_H);
    const f = frustumOf(cam);
    expect(f.containsPoint(new THREE.Vector3(24, 0, 18))).toBe(true);
    expect(f.containsPoint(new THREE.Vector3(24.5, 1, 18.5))).toBe(true);
    expect(f.containsPoint(new THREE.Vector3(2, 0, 34))).toBe(false);
    // Zooming in shows less.
    const near = frustumOf(windowCamera({ x: 24, z: 18 }, Math.PI / 4, 2, 360 / 780));
    const p = new THREE.Vector3(24 - 6, 0, 18 - 6);
    expect(f.containsPoint(p)).toBe(true);
    expect(near.containsPoint(p)).toBe(false);
  });
});

describe('TM2 cheap facade pieces', () => {
  it('a plate is 2 triangles facing the way asked; an open box is 8 (no back, no underside)', () => {
    const g = new THREE.Group();
    const n = (m: THREE.Mesh): THREE.Vector3 => new THREE.Vector3().fromBufferAttribute(m.geometry.getAttribute('normal'), 0);
    const tris = (m: THREE.Mesh): number => (m.geometry.index ? m.geometry.index.count : m.geometry.getAttribute('position').count) / 3;
    const front = plate(g, 1, 2, 'walnut', 0, 0, 0);
    expect(tris(front)).toBe(2);
    expect(n(front).z).toBeCloseTo(1);
    expect(front.position.y).toBe(1); // y = its bottom
    expect(n(plate(g, 1, 1, 'walnut', 0, 0, 0, 'x+')).x).toBeCloseTo(1);
    expect(n(plate(g, 1, 1, 'walnut', 0, 0, 0, 'x-')).x).toBeCloseTo(-1);
    const top = plate(g, 1, 1, 'walnut', 0, 3, 0, 'y');
    expect(n(top).y).toBeCloseTo(1);
    expect(top.position.y).toBe(3);
    const ob = openBox(g, 1, 1, 1, 'oak', 0, 0, 0);
    expect(tris(ob)).toBe(8);
    const nor = ob.geometry.getAttribute('normal');
    for (let i = 0; i < nor.count; i++) {
      expect(nor.getZ(i)).toBeGreaterThanOrEqual(0);
      expect(nor.getY(i)).toBeGreaterThanOrEqual(0);
    }
  });
});
