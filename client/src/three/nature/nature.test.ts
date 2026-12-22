// The nature + village kit (22 Dec): every plant stands on the ground, stays cheap and repeats; the patterns tile; a winding path keeps its ends.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { forestSpots } from '../square/townNature3d.ts';
import { windingLine } from './groundPaint.ts';
import { PAT, patternAt, patternOfColour, setNearCut, nearCut } from './paint3d.ts';
import { bush, fence, flowers, grass, log, rock, stump, tree, TREE_KINDS, TREE_REACH } from './plants3d.ts';

const tris = (g: THREE.Object3D): number => {
  let n = 0;
  g.traverse((o) => void ((o as THREE.Mesh).isMesh && (n += (o as THREE.Mesh).geometry.getAttribute('position').count / 3)));
  return n;
};
const make = (f: (g: THREE.Group) => void): THREE.Group => {
  const g = new THREE.Group();
  f(g);
  g.updateMatrixWorld(true);
  return g;
};

describe('nature kit', () => {
  it('trees stand on the ground inside their reach, higher than a doll, under 160 triangles; a far one is cheaper; snow and seeds repeat', () => {
    for (const kind of TREE_KINDS)
      for (const seed of [1, 7, 40]) {
        const g = make((p) => tree(p, kind, 0, 0, 1, seed));
        const b = new THREE.Box3().setFromObject(g);
        expect(b.min.y).toBeGreaterThan(-0.15);
        expect(b.min.y).toBeLessThan(0.05);
        expect(b.max.y).toBeGreaterThan(1.8);
        expect(Math.max(b.max.x, -b.min.x, b.max.z, -b.min.z), kind).toBeLessThan(TREE_REACH[kind] + 0.6);
        expect(tris(g), kind).toBeLessThan(160);
        expect(tris(make((p) => tree(p, kind, 0, 0, 1, seed, { snow: true }, true)))).toBeLessThan(tris(g));
        const c = make((p) => tree(p, kind, 0, 0, 1, seed));
        expect(new THREE.Box3().setFromObject(c)).toEqual(b);
      }
  });
  it('small things are cheap', () => {
    expect(tris(make((p) => bush(p, 0, 0, 1, 2, { snow: false }, true)))).toBeLessThan(90);
    expect(tris(make((p) => grass(p, 0, 0)))).toBeLessThan(10);
    expect(tris(make((p) => flowers(p, 0, 0)))).toBeLessThan(24);
    for (const f of [rock, stump, log]) expect(tris(make((p) => f(p, 0, 0)))).toBeLessThan(80);
    expect(tris(make((p) => fence(p, 0, 0, 4, 0)))).toBeLessThan(80);
  });
  it('patterns stay near 1, so a colour keeps its value; plain colours get plain paint', () => {
    for (const [name, l] of Object.entries(PAT)) {
      let sum = 0;
      for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) sum += patternAt(l, x, y);
      expect(sum / 4096, name).toBeGreaterThan(0.75);
      expect(sum / 4096, name).toBeLessThan(1.2);
    }
    expect(patternOfColour(new THREE.Color('#123456'))).toBe(0);
  });
  it('a winding path starts and ends where the data says', () => {
    const l = windingLine([[0, 0], [4, 2], [8, 0]]);
    expect(l[0]).toEqual([0, 0]);
    expect(l.at(-1)).toEqual([8, 0]);
  });
  it('the forest stands outside the walls and leaves the roads open', () => {
    const f = forestSpots(48, 36);
    expect(f.length).toBeGreaterThan(50);
    expect(f).toEqual(forestSpots(48, 36));
    for (const t of f) {
      expect(t.x < -2 || t.x > 50 || t.z > 38).toBe(true);
      expect(Math.abs(t.z - 22) > 1.5 || t.x > 0 || t.x < -4, `${t.x},${t.z}`).toBe(true);
    }
  });
  it('the near cut is one shared value', () => {
    setNearCut(2);
    expect(nearCut()).toBe(2);
    setNearCut(99);
  });
});
