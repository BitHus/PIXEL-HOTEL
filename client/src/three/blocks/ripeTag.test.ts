import { describe, expect, it } from 'vitest';
import type { Plant } from '@pixel-hotel/shared';
import * as THREE from 'three';
import { focusRipe, RipeFocus, ripeTagText } from './ripeTag.ts';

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
  it('the plant you aim at (yellow mark, finger) goes before the nearest one, and the label falls back when you let go', () => {
    const at = (x: number, y = 0, ripe = true): { tag: THREE.Object3D | null; root: THREE.Group } => {
      const root = new THREE.Group();
      root.position.set(x, y, 0);
      return { tag: ripe ? new THREE.Object3D() : null, root };
    };
    const row = [at(0), at(1), at(2), at(3), at(4)];
    const shown = (): number[] => row.flatMap((v, i) => (v.tag?.visible ? [i] : []));
    focusRipe(row, 1.2, 0, 0, row[3]);
    expect(shown()).toEqual([3]);
    focusRipe(row, 1.2, 0, 0, null);
    expect(shown()).toEqual([1]);
    // aiming at a growing plant has no label of its own: the ripe one beside you keeps it
    focusRipe(row, 1.2, 0, 0, at(2, 0, false));
    expect(shown()).toEqual([1]);
    // one level up or out of reach: only aiming shows it
    const high = at(1, 1);
    focusRipe([high], 1, 0, 0);
    expect(high.tag!.visible).toBe(false);
    focusRipe([high], 1, 0, 0, high);
    expect(high.tag!.visible).toBe(true);
  });
  it('28 DEC: looks through the plants only when something changed', () => {
    const v = { tag: new THREE.Object3D(), root: new THREE.Group() };
    let looks = 0;
    const views = { *[Symbol.iterator]() { looks++; yield v; } };
    const focus = new RipeFocus();
    expect(focus.update(views, 1, 0)).toBe(v.tag);
    expect(focus.update(views, 1, 0)).toBe(v.tag);
    expect(looks).toBe(1);
    expect(focus.update(views, 5, 0)).toBeNull();
    expect(focus.update(views, 5, 0, undefined, v)).toBe(v.tag);
    focus.stale = true;
    focus.update(views, 5, 0, undefined, v);
    expect(looks).toBe(4);
  });
  it('shows nothing for a spliced plant', () => {
    expect(ripeTagText(plant({ with: 'stone_seed' } as Partial<Plant>), 2000)).toBeNull();
  });
});
