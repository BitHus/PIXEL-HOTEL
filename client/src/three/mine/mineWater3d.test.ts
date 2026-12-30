import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { DungeonRun } from '@pixel-hotel/shared';
import { MINE_BAND_LOOKS } from './mineBand.ts';
import { MineWater3d } from './mineWater3d.ts';

const floor = (water: number[]): DungeonRun => ({ map: { cols: 5, rows: 5 }, dig: { water } }) as unknown as DungeonRun;

describe('the mine lake', () => {
  it('a new floor whose water is still out of sight shows nothing of the lake before it', () => {
    const at = new THREE.Group();
    const water = new MineWater3d(at);
    const corners = (): number[] => at.children.map((m) => (m as THREE.Mesh).geometry.attributes.position?.count ?? 0);
    const upstairs = floor([6, 7]);
    water.setFloor(upstairs, MINE_BAND_LOOKS[0]!);
    water.show(upstairs, new Set([6, 7]));
    expect(corners().every((n) => n > 0)).toBe(true);
    const below = floor([24]);
    water.setFloor(below, MINE_BAND_LOOKS[0]!);
    water.show(below, new Set([6, 7]));
    expect(corners()).toEqual([0, 0]);
    water.show(below, new Set([24]));
    expect(corners().every((n) => n > 0)).toBe(true);
  });
  it('runs on two cells under the rock past the shown lake, never round the edge of the map', () => {
    const at = new THREE.Group();
    const water = new MineWater3d(at);
    const lake = floor([5, 6, 7, 8, 9, 10]);
    water.setFloor(lake, MINE_BAND_LOOKS[0]!);
    const cells = (seen: number[]): number => {
      water.show(lake, new Set(seen));
      return (at.children[0] as THREE.Mesh).geometry.attributes.position!.count / 9;
    };
    expect(cells([5])).toBe(4); // 5, 6, 7 and 10 below it; not 8 or 9
    expect(cells([9])).toBe(3); // 7, 8, 9; not 10, which is the far side of the next row
  });
});
