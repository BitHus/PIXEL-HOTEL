import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { bedKerbs, buildLoamBed } from './loamBed.ts';

const L = [{ c: 0, r: 2 }, { c: 0, r: 3 }, { c: 0, r: 4 }, { c: 1, r: 4 }];

describe('the loam bed', () => {
  it('has a kerb round the outside only: none between two cells, none against a wall', () => {
    const k = bedKerbs(L, 8, 5);
    expect(k).toHaveLength(5);
    expect(k).toContainEqual({ c: 0, r: 2, dx: 0, dz: -1 });
    expect(k.some((x) => x.dx === -1 || (x.r === 4 && x.dz === 1))).toBe(false);
    expect(k.some((x) => x.c === 0 && x.r === 3 && x.dz !== 0)).toBe(false);
  });
  it('stays low, so mushrooms and feet stand in it', () => {
    const g = new THREE.Group();
    buildLoamBed(g, L, 8, 5);
    const b = new THREE.Box3().setFromObject(g);
    expect(b.max.y).toBeLessThanOrEqual(0.17);
    expect(b.min.x).toBeGreaterThanOrEqual(-0.04);
  });
});
