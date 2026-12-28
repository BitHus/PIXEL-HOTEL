import { describe, expect, it } from 'vitest';
import type { Plant } from '@pixel-hotel/shared';
import * as THREE from 'three';
import { focusRipe, ripeTagText } from './ripeTag.ts';

const plant = (over: Partial<Plant> = {}): Plant => ({ seed: 'dirt_seed', plantedAt: 0, readyAt: 1000, ...over }) as Plant;

describe('ripeTagText', () => {
  it('shows nothing for an unripe plant', () => {
    expect(ripeTagText(plant(), 500)).toBeNull();
  });
  it('says what and how many for a ripe plant', () => {
    expect(ripeTagText(plant(), 1000)).toMatch(/^Dirt.*: (x\d+|\d+ to \d+)$/);
  });
  it('one label at a time: only the nearest ripe plant in reach, crop or tree', () => {
    const at = (x: number): { tag: THREE.Object3D; root: THREE.Group } => {
      const root = new THREE.Group();
      root.position.set(x, 0, 0);
      return { tag: new THREE.Object3D(), root };
    };
    const row = [at(0), at(1), at(2)];
    focusRipe(row, 1.2, 0);
    expect(row.map((v) => v.tag.visible)).toEqual([false, true, false]);
    focusRipe(row, 9, 0);
    expect(row.some((v) => v.tag.visible)).toBe(false);
  });
  it('shows nothing for a spliced plant', () => {
    expect(ripeTagText(plant({ with: 'stone_seed' } as Partial<Plant>), 2000)).toBeNull();
  });
});
