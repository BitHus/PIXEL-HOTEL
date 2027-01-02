import { newCaveRun, type DungeonRun } from '@pixel-hotel/shared';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { MinePouches3d } from './minePouches3d.ts';

const base = newCaveRun({ seed: 1, xp: 0, gear: [], potions: 0, pouches: { first: false } });
const run: DungeonRun = { ...base, pouches: { hid: {}, popped: 1, made: 1, ground: [{ id: 1, tier: 'gold', x: 48, y: 80, bornMs: 0 }] } };
const cell = 2 * run.map.cols + 1;

describe('pouches lying in the mine', () => {
  it('waits for the strike, lies on its spot, is tapped near it, and flies to the doll once picked up', () => {
    const scene = new THREE.Scene();
    const v = new MinePouches3d(scene);
    const seen = new Set([cell]);
    const screen = (p: THREE.Vector3) => ({ x: p.x * 100, y: p.z * 100 });
    v.hold(1, 10, 1);
    v.update(run, 9.9, seen, false);
    expect(scene.children[0]!.visible).toBe(false);
    expect(v.at(run, screen, { x: 150, y: 250 }, 40)).toBeNull();
    v.update(run, 12, seen, false);
    expect(scene.children[0]!.position.toArray()).toEqual([1.5, 0, 2.5]);
    expect(v.at(run, screen, { x: 160, y: 250 }, 40)?.id).toBe(1);
    expect(v.at(run, screen, { x: 220, y: 250 }, 40)).toBeNull();
    const empty = { ...run, pouches: { ...run.pouches!, ground: [] } };
    v.update(empty, 13, seen, false);
    expect(scene.children).toHaveLength(1);
    expect(v.at(empty, screen, { x: 150, y: 250 }, 40)).toBeNull(); // in the bag already: the flight is only a picture
    v.update(empty, 13.4, seen, false);
    expect(scene.children).toHaveLength(0);
  });
});
