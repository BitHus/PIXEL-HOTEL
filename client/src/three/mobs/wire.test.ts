import { describe, expect, it } from 'vitest';
import { BLOCKY_CHARACTERS } from '../people/blocky/flag.ts';
import { BLOCKY, BLOCKY_HIP_Y } from '../people/blocky/figure.ts';
import { createMob } from './createMob.ts';
import { BLOCKY_MOBS, livePose, mobKindOf } from './wire.ts';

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
});
