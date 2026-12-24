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
    case 'lid_warden': case 'bell_keeper': case 'pebble_mite': case 'rock_worm': case 'glint_beetle': return e.kind;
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

/** Dazed pose eases out over the last this many ms of the run's dazedMs (draw only; the stars show while it is above 0). */
export const MOB_DAZE_FADE_MS = 250;

/** 0..1 dazed pose from the run's enemy dazedMs (Tomb Ram after a wall): 0 when not dazed, full until the last MOB_DAZE_FADE_MS. */
export function dazedOf(dazedMs: number | undefined): number {
  const ms = dazedMs ?? 0;
  return ms > 0 ? Math.min(1, ms / MOB_DAZE_FADE_MS) : 0;
}

/** The pose of a living mob from the draw state (windup 0..1 from the run, seconds since the last hit, speed in cells per second, the run's dazedMs). */
export function livePose(t: number, windup: number, sinceHit: number, speed: number, dazedMs = 0): MobPose {
  return {
    t,
    move: Math.min(1, speed / 1.2),
    windup,
    hurt: sinceHit >= 0 && sinceHit < MOB_HURT_S ? 1 - sinceHit / MOB_HURT_S : 0,
    dazed: dazedOf(dazedMs),
  };
}
