import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import * as THREE from 'three';
import { readdirSync, readFileSync } from 'node:fs';
import { shadowReach } from './squareLod.ts';
import { BoxCull, boxOf } from './squareCull.ts';
import { frustumOf, windowCamera } from './squareQuadrants.ts';

describe('SQ3 tight box cull', () => {
  it('a caster box grows toward its shadow (+x, -z) by its height', () => {
    expect(shadowReach(0)).toEqual({ x: 0.5, z: 0.5 });
    expect(shadowReach(2.4).x).toBeCloseTo(1.9);
    expect(shadowReach(2.4).z).toBeCloseTo(1.5);
    const m = new THREE.Mesh(new THREE.BoxGeometry(1, 2.4, 1).translate(0.5, 1.2, 0.5));
    const plain = boxOf(m, false)!;
    const cast = boxOf(m, true)!;
    expect(cast.max.x).toBeCloseTo(plain.max.x + 1.9);
    expect(cast.min.z).toBeCloseTo(plain.min.z - 1.5);
    expect(cast.min.x).toBe(plain.min.x);
  });

  it('hides what the phone window cannot see and keeps what it can', () => {
    const near = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1));
    near.position.set(10, 0.5, 10);
    const far = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1));
    far.position.set(40, 0.5, 10);
    const cull = new BoxCull();
    cull.add(near, false);
    cull.add(far, false);
    expect(cull.size).toBe(2);
    cull.apply(frustumOf(windowCamera({ x: 10, z: 10 }, Math.PI / 4, 1, 360 / 780)));
    expect(near.visible).toBe(true);
    expect(far.visible).toBe(false);
    cull.reset();
    expect(far.visible).toBe(true);
    cull.remove(far);
    expect(cull.size).toBe(1);
  });

  it('never hides more than the renderer would: anything the sphere test drops stays dropped, anything the box keeps the sphere keeps too', () => {
    const f = frustumOf(windowCamera({ x: 20, z: 20 }, 1.1, 1, 360 / 780));
    fc.assert(
      fc.property(fc.double({ min: 0, max: 40, noNaN: true }), fc.double({ min: 0, max: 40, noNaN: true }), fc.double({ min: 0.2, max: 12, noNaN: true }), (x, z, len) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(len, 1, 1));
        m.position.set(x, 0.5, z);
        m.updateMatrixWorld(true);
        const b = boxOf(m, false)!;
        return !f.intersectsBox(b) || f.intersectsObject(m);
      }),
      { numRuns: 200 },
    );
  });
});

describe('BOX NPCS 9 DEC: no box people', () => {
  it('no square or people code swaps a doll for a box figure or hides goods by distance', () => {
    for (const dir of ['../square', '../people', '../outdoors', '../online']) {
      const url = new URL(`${dir}/`, import.meta.url);
      let names: string[] = [];
      try {
        names = readdirSync(url).filter((n) => n.endsWith('.ts') && !n.endsWith('.test.ts'));
      } catch {
        continue;
      }
      for (const n of names) {
        const src = readFileSync(new URL(n, url), 'utf8');
        expect(/farFigure|DollLod|capGoods/.test(src), `${dir}/${n}`).toBe(false);
      }
    }
  });
});
