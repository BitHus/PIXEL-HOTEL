import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { newRealm, writeRealmCell } from '@pixel-hotel/shared';
import { gridOf } from './realmSync.ts';
import { coastalBeacon } from './coastalBeacon.ts';
import { RealmToys3d } from './realmToys3d.ts';

function tower(dx = 0, dz = 1) {
  let land = newRealm(4242);
  const g = gridOf(land);
  const x = Math.floor(g.w / 2), z = Math.floor(g.d / 2), y = g.h - 3;
  function put(rx: number, ry: number, rz: number, kind: string) {
    land = writeRealmCell(land, g, { x: x + rx, y: y + ry, z: z + rz }, kind);
  }
  put(0, -1, 0, 'sea_brick');
  put(0, 0, 0, 'lantern_block');
  put(0, 1, 0, 'terracotta_edge');
  put(dx, -1, dz, 'shell_tile');
  put(dx, 0, dz, 'glass');
  return { g, put, lens: () => coastalBeacon(g, x, y, z) };
}

describe('coastal beacon', () => {
  it.each([[0, 1], [1, 0], [0, -1], [-1, 0]])('faces the lens at %i,%i', (dx, dz) => {
    expect(tower(dx, dz).lens()).toEqual({ dx, dz });
  });

  it('requires the tile directly below an adjacent lens', () => {
    expect(tower(1, 1).lens()).toBeNull();
    const { put, lens } = tower();
    put(0, -1, 1, 'stone');
    put(1, -1, 0, 'shell_tile');
    expect(lens()).toBeNull();
  });

  it('accepts alternate materials and loses the signal if the pedestal or lantern is replaced', () => {
    const { put, lens } = tower();
    put(0, -1, 0, 'granite');
    put(0, 1, 0, 'copper_plate');
    put(0, -1, 1, 'tidestone');
    put(0, 0, 1, 'leaded_window');
    expect(lens()).toEqual({ dx: 0, dz: 1 });
    put(0, -1, 0, 'stone');
    expect(lens()).toBeNull();
    put(0, -1, 0, 'sea_brick');
    put(0, 0, 0, 'glass');
    expect(lens()).toBeNull();
  });

  it('updates the same lantern when the cap comes off and when the lens moves', () => {
    const { g, put } = tower();
    const toys = new RealmToys3d(new THREE.Scene());
    const lit = () => {
      toys.set(g);
      toys.update(1, { x: 0, y: 0, z: 0 });
      return toys.list().filter(t => t.beacon).length;
    };
    expect(lit()).toBe(1);
    put(0, 1, 0, 'air');
    expect(lit()).toBe(0);
    expect(toys.count).toBe(1);
    put(0, 1, 0, 'copper_plate');
    put(-1, -1, 0, 'shell_tile');
    put(-1, 0, 0, 'glass');
    expect(lit()).toBe(1);
    put(0, 0, 1, 'air');
    expect(lit()).toBe(1);
    put(-1, 0, 0, 'air');
    expect(lit()).toBe(0);
    toys.dispose();
  });
});
