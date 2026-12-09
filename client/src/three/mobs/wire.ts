// Wiring of the blocky mobs (createMob) into the crypt and the mine (Q13, 30 Nov: approved). ONE switch: BLOCKY_MOBS = false gives
// back the old chunky models in crypt/cryptModels.ts and mine/mineMobs3d.ts. Draw only: maps the run's enemy kinds to mob kinds.
import type { Enemy } from '@pixel-hotel/shared';
import type { Mob, MobKind, MobPose } from './mobTypes.ts';

export const BLOCKY_MOBS = true;

/** Which blocky mob draws this enemy (a woken mimic is a skeleton with the flag; the mine has its own cave kinds). */
export function mobKindOf(e: Pick<Enemy, 'kind' | 'mimic'>, mine: boolean): MobKind {
  if (e.mimic) return 'mimic';
  switch (e.kind) {
    case 'slime': return mine ? 'cave_slime' : 'bog_slime';
    case 'bat': return mine ? 'cave_bat' : 'gloom_bat';
    case 'bone_king': return 'bone_king';
    case 'twin_ooze': return 'twin_ooze';
    case 'ooze_bit': return 'twin_ooze';
    case 'ash_bowman': return 'ash_bowman';
    case 'laser_sentinel': return 'laser_sentinel';
    case 'wickling': return 'wickling';
    case 'tomb_ram': return 'tomb_ram';
    default: return 'rattlebones';
  }
}

/** How long the death pose runs (s) before the mob is freed. */
export const MOB_DEATH_S = 0.45;
/** Hurt pose length (s). */
export const MOB_HURT_S = 0.2;

export interface DyingMob {
  mob: Mob;
  age: number;
}

/** The pose of a living mob from the draw state (windup 0..1 from the run, seconds since the last hit, speed in cells per second). */
export function livePose(t: number, windup: number, sinceHit: number, speed: number): MobPose {
  return {
    t,
    move: Math.min(1, speed / 1.2),
    windup,
    hurt: sinceHit >= 0 && sinceHit < MOB_HURT_S ? 1 - sinceHit / MOB_HURT_S : 0,
  };
}
