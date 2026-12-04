import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import * as THREE from 'three';
import { capGoods, FAR_CELLS, FAR_GOODS_CAP, FAR_HYST, farNext, groundDist, shadowReach } from './squareLod.ts';
import { BoxCull, boxOf } from './squareCull.ts';
import { frustumOf, windowCamera } from './squareQuadrants.ts';

describe('SQ3 near / far switch', () => {
  it('goes far past FAR_CELLS and only comes back inside the band', () => {
    expect(farNext(false, FAR_CELLS - 0.01)).toBe(false);
    expect(farNext(false, FAR_CELLS + 0.01)).toBe(true);
    // In the band it keeps what it was: no popping at the edge.
    expect(farNext(true, FAR_CELLS - FAR_HYST / 2)).toBe(true);
    expect(farNext(false, FAR_CELLS - FAR_HYST / 2)).toBe(false);
    expect(farNext(true, FAR_CELLS - FAR_HYST - 0.01)).toBe(false);
    expect(farNext(false, Number.NaN)).toBe(true);
  });

  it('a doll wobbling on the edge switches at most once', () => {
    fc.assert(
      fc.property(fc.array(fc.double({ min: -FAR_HYST * 0.45, max: FAR_HYST * 0.45, noNaN: true }), { minLength: 2, maxLength: 60 }), (wobble) => {
        let far = false;
        let flips = 0;
        for (const w of wobble) {
          const next = farNext(far, FAR_CELLS - FAR_HYST / 2 + w);
          if (next !== far) flips++;
          far = next;
        }
        return flips <= 1;
      }),
    );
  });

  it('measures on the ground', () => {
    expect(groundDist({ x: 0, z: 0 }, { x: 3, z: 4 })).toBe(5);
  });
});

describe('SQ3 far goods cap', () => {
  it('keeps the biggest, in their first order, ties by order', () => {
    expect(capGoods([5, 1, 9, 3], 2)).toEqual([0, 2]);
    expect(capGoods([1, 1, 1, 1], 2)).toEqual([0, 1]);
    expect(capGoods([2, 3], 6)).toEqual([0, 1]);
    expect(capGoods([1, Number.NaN, 4], 1)).toEqual([2]);
  });

  it('never keeps more than the cap, and every index is real and unique', () => {
    fc.assert(
      fc.property(fc.array(fc.double({ min: 0, max: 10, noNaN: true }), { maxLength: 40 }), (sizes) => {
        const kept = capGoods(sizes);
        return kept.length === Math.min(sizes.length, FAR_GOODS_CAP) && new Set(kept).size === kept.length && kept.every((i, k) => i >= 0 && i < sizes.length && (k === 0 || i > kept[k - 1]!));
      }),
    );
  });
});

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
