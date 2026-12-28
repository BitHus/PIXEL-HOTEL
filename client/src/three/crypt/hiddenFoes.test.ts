import * as THREE from 'three';
import { expect, it } from 'vitest';
import { DUNGEON_BLOCK as U, type DungeonRun, type Enemy } from '@pixel-hotel/shared';
import { CryptMobs3d } from './cryptMobs3d.ts';
import type { GroundShade3d } from './groundShade3d.ts';

const cols = 8;
const at = 3 * cols + 5;
/** One foe on an open floor, on its way into a blow. */
function scene(kind: Enemy['kind']) {
  const foe = { id: 1, kind, x: 5.5 * U, y: 3.5 * U, hp: 10, maxHp: 10, windupMs: 0, awake: true } as unknown as Enemy;
  const run = { map: { cols, rows: 8, blocks: Array<string>(64).fill('floor') }, enemies: [foe], drops: [], gems: [], loot: [], player: { attackMin: 1, attackMax: 2 } } as unknown as DungeonRun;
  const mobs = new CryptMobs3d(new THREE.Group(), { spot() {} } as unknown as GroundShade3d);
  let t = 0;
  /** Every joint (the whole body keeps turning to you). */
  const pose = (): number[] => {
    const out: number[] = [];
    const v = (mobs as unknown as { mobs: Map<number, { root: THREE.Group; tell: { ground: THREE.Object3D }; bar: { root: THREE.Object3D } }> }).mobs.get(1)!;
    for (const part of v.root.children) {
      if (part === v.tell.ground || part === v.bar.root || part.name === 'stars') continue; // the ring and the bar have clocks of their own
      part.traverse((o) => { out.push(...o.position.toArray(), ...o.quaternion.toArray(), ...o.scale.toArray()); });
    }
    return out.map((n) => Math.round(n * 1e4) / 1e4 + 0);
  };
  return {
    pose, mobs,
    frames(n: number, lit: boolean, windupMs = 0): void {
      for (let i = 0; i < n; i++) {
        t += 1 / 60;
        foe.windupMs = windupMs;
        (mobs as unknown as { updateEnemies: (...a: unknown[]) => void }).updateEnemies(1 / 60, t, run, new Set(lit ? [at] : []), { x: 2.5, z: 3.5 }, {});
      }
    },
  };
}

it.each(['slime', 'skeleton', 'bat'] as const)('28 DEC: a %s in the dark is not posed, and steps into the light in the pose it would have had', (kind) => {
  const dark = scene(kind), lit = scene(kind);
  dark.frames(1, true);
  lit.frames(1, true);
  const still = dark.pose();
  dark.frames(30, false);
  lit.frames(30, true);
  dark.frames(20, false, 300);
  lit.frames(20, true, 300);
  expect(dark.mobs.shown(1)).toBe(false);
  expect(dark.pose()).toEqual(still);
  expect(lit.pose()).not.toEqual(still);
  dark.frames(1, true, 200);
  lit.frames(1, true, 200);
  expect(dark.mobs.shown(1)).toBe(true);
  expect(dark.pose()).toEqual(lit.pose());
});
