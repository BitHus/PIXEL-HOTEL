import { describe, expect, it } from 'vitest';
import type { Enemy } from '@pixel-hotel/shared';
import { bossBar, windPitch } from './cryptBeats.ts';

const foe = (id: number, kind: Enemy['kind'], hp: number, maxHp = 40): Enemy => ({ id, kind, hp, maxHp, x: 0, y: 0 }) as Enemy;

describe('crypt boss bar', () => {
  it('names the living Bone King once it is shown, with its hp share', () => {
    const run = { enemies: [foe(1, 'slime', 5), foe(2, 'bone_king', 30)] };
    expect(bossBar(run, () => false)).toBeNull();
    expect(bossBar(run, (id) => id === 2)).toEqual({ id: 2, name: 'The Bone King', frac: 0.75 });
  });

  it('no bar for normal enemies or a dead boss', () => {
    expect(bossBar({ enemies: [foe(1, 'skeleton', 9)] }, () => true)).toBeNull();
    expect(bossBar({ enemies: [foe(2, 'bone_king', 0)] }, () => true)).toBeNull();
  });
});

it('1 JAN: a big foe draws back with a low sound, a small one with a high one', () => {
  expect(windPitch('bone_king')).toBe(1);
  expect(windPitch('skeleton')).toBe(2);
  expect(windPitch('bat')).toBe(3);
});
