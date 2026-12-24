import { describe, expect, it } from 'vitest';
import { BLOCKY_CHARACTERS } from '../people/blocky/flag.ts';
import { BLOCKY, BLOCKY_HIP_Y } from '../people/blocky/figure.ts';
import { createMob } from './createMob.ts';
import { BLOCKY_MOBS, dazedOf, livePose, mobKindOf } from './wire.ts';

describe('blocky wiring switches', () => {
  it('both switches are on (Q13) and the blocky hip height is the chosen figures', () => {
    expect(BLOCKY_CHARACTERS).toBe(true);
    expect(BLOCKY_MOBS).toBe(true);
    expect(BLOCKY_HIP_Y).toBe(BLOCKY.hipY);
  });

  it('maps every run enemy to a mob kind (crypt and mine)', () => {
    expect(mobKindOf({ kind: 'slime', mimic: false }, false)).toBe('bog_slime');
    expect(mobKindOf({ kind: 'slime', mimic: false }, true)).toBe('cave_slime');
    expect(mobKindOf({ kind: 'bat', mimic: false }, false)).toBe('gloom_bat');
    expect(mobKindOf({ kind: 'bat', mimic: false }, true)).toBe('cave_bat');
    expect(mobKindOf({ kind: 'skeleton', mimic: false }, false)).toBe('rattlebones');
    expect(mobKindOf({ kind: 'skeleton', mimic: true }, false)).toBe('mimic');
    expect(mobKindOf({ kind: 'bone_king', mimic: false }, false)).toBe('bone_king');
    // L7: the Ash Bowman and the Laser Sentinel draw as their own mobs.
    expect(mobKindOf({ kind: 'ash_bowman', mimic: false }, false)).toBe('ash_bowman');
    expect(mobKindOf({ kind: 'laser_sentinel', mimic: false }, false)).toBe('laser_sentinel');
    // 24 Dec: the five that waited draw as themselves.
    for (const kind of ['lid_warden', 'bell_keeper'] as const) expect(mobKindOf({ kind, mimic: false }, false)).toBe(kind);
    for (const kind of ['pebble_mite', 'rock_worm', 'glint_beetle'] as const) expect(mobKindOf({ kind, mimic: false }, true)).toBe(kind);
    // 3.2b: the Wickling and the Tomb Ram (?mobs=1) draw as their own modelled mobs.
    expect(mobKindOf({ kind: 'wickling', mimic: false }, false)).toBe('wickling');
    expect(mobKindOf({ kind: 'tomb_ram', mimic: false }, false)).toBe('tomb_ram');
  });

  it('poses: hurt falls off, move and wind-up are clamped', () => {
    expect(livePose(1, 0.5, 0, 0).hurt).toBe(1);
    expect(livePose(1, 0, 0.3, 0).hurt).toBe(0);
    expect(livePose(1, 0, -9, 5).move).toBe(1);
    const mob = createMob(mobKindOf({ kind: 'slime', mimic: false }, true), { seed: 3 });
    mob.update(livePose(2, 0.9, 0.05, 1));
    expect(mob.height).toBeGreaterThan(0);
    mob.dispose();
  });

  it('MOB-19: the run dazedMs drives the dazed pose; the three stars show only while dazedMs > 0', () => {
    expect(dazedOf(undefined)).toBe(0);
    expect(dazedOf(0)).toBe(0);
    expect(dazedOf(-50)).toBe(0);
    expect(dazedOf(1200)).toBe(1);
    expect(dazedOf(100)).toBeGreaterThan(0.05);
    expect(livePose(1, 0, -9, 0).dazed).toBe(0);
    expect(livePose(1, 0, -9, 0, 900).dazed).toBe(1);
    // Nothing else in the pose changes with the daze.
    const { dazed: _a, ...plain } = livePose(1, 0.3, 0.1, 0.6);
    const { dazed: _b, ...dazedPose } = livePose(1, 0.3, 0.1, 0.6, 900);
    expect(dazedPose).toEqual(plain);
    const mob = createMob(mobKindOf({ kind: 'tomb_ram', mimic: false }, false), { seed: 4 });
    const stars = mob.root.getObjectByName('stars')!;
    mob.update(livePose(1, 0, -9, 0));
    expect(stars.visible).toBe(false);
    // Every tick value the run can hold (TICK 100 ms steps) shows the stars.
    for (const ms of [1200, 500, 100]) {
      mob.update(livePose(1, 0, -9, 0, ms));
      expect(stars.visible).toBe(true);
    }
    mob.update(livePose(1, 0, -9, 0, 0));
    expect(stars.visible).toBe(false);
    mob.dispose();
  });
});
