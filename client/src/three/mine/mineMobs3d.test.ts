// THE GLINT BEETLE in the mine: it looks back while it waits and hops once when the vein it led you to breaks, its last vein too.
import * as THREE from 'three';
import { beforeEach, describe, expect, it } from 'vitest';
import { DUNGEON_BLOCK as U, newCaveRun, type DungeonRun, type Enemy } from '@pixel-hotel/shared';
import { BEETLE_HOP_S, beetleHop, MineMobs3d } from './mineMobs3d.ts';

const VEIN = 77;
let run: DungeonRun;
let beetle: Enemy;
let scene: THREE.Group;
let mobs: MineMobs3d;
let t: number;
/** Draws until `to` (s) and returns how many separate hops were seen on the way. */
function play(to: number): number {
  let hops = 0;
  let up = false;
  const lit = new Set(Array.from({ length: run.map.cols * run.map.rows }, (_, i) => i));
  for (; t < to; t += 0.02) {
    const high = mobs.hopping(beetle.id) && beetleHop(hopAt, t) > 0.1;
    if (high && !up) hops++;
    up = high;
    mobs.update(0.02, t, run, lit, { x: run.player.x / U, z: run.player.y / U });
  }
  return hops;
}
let hopAt = 0;
const broke = (cell: number, at: number): void => {
  hopAt = at;
  mobs.veinBroken(cell, at);
};
const shown = (): number => mobs.group.children.filter((o) => o.children.length > 0 && o.visible).length;

beforeEach(() => {
  const base = newCaveRun({ seed: 5, xp: 0, gear: [], potions: 0, depth: 2 });
  beetle = { ...base.enemies[0]!, id: 7, kind: 'glint_beetle', hp: 1, x: 5 * U, y: 5 * U, path: [], vein: VEIN, windupMs: 0 };
  run = { ...base, enemies: [beetle], drops: [], player: { ...base.player, x: 7 * U, y: 5 * U } };
  scene = new THREE.Group();
  mobs = new MineMobs3d(scene);
  t = 1;
  play(2);
});

describe('Glint Beetle in the mine', () => {
  it('turns to the player while it waits', () => {
    const root = mobs.group.children.find((o) => Math.abs(o.position.x - 5) < 0.01 && Math.abs(o.position.z - 5) < 0.01)!;
    expect(root.rotation.y).toBeCloseTo(Math.PI / 2, 1); // the player stands at +x
  });
  it('another rock is none of its business', () => {
    broke(VEIN + 1, 2.2);
    expect(mobs.hopping(7)).toBe(false);
  });
  it('hops once, when the pickaxe lands', () => {
    broke(VEIN, 2.2);
    broke(VEIN, 2.2);
    beetle.vein = 90; // the rule sends it on to the next one
    expect(play(4)).toBe(1);
    expect(mobs.hopping(7)).toBe(false);
    expect(beetleHop(2.2, 2.2 + BEETLE_HOP_S / 2)).toBeCloseTo(0.3);
    expect(beetleHop(2.2, 2.1) + beetleHop(2.2, 2.2 + BEETLE_HOP_S) + beetleHop(undefined, 1)).toBeCloseTo(0, 9);
  });
  it('its last vein: it stays for the hop, then it is off', () => {
    broke(VEIN, 2.2);
    run = { ...run, enemies: [] };
    const before = shown();
    play(2.4);
    expect(mobs.hopping(7)).toBe(true);
    expect(shown()).toBe(before);
    play(2.6);
    expect(mobs.hopping(7)).toBe(false);
  });
  it('a new floor clears a hop that waits', () => {
    broke(VEIN, 2.2);
    const before = shown();
    mobs.clear();
    expect(mobs.hopping(7)).toBe(false);
    expect(shown()).toBe(before - 1);
  });
});
