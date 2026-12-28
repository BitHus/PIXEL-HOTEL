// Wiring of the blocky mobs (createMob) into the crypt and the mine (Q13, 30 Nov: approved). ONE switch: BLOCKY_MOBS = false gives
// back the old chunky models in crypt/cryptModels.ts and mine/mineMobs3d.ts. Draw only: maps the run's enemy kinds to mob kinds.
import type { Enemy } from '@pixel-hotel/shared';
import { HIT } from './mobKit.ts';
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
    case 'lid_warden': case 'bell_keeper': case 'pebble_mite': case 'rock_worm': case 'glint_beetle': case 'bite_book': case 'ink_spirit': return e.kind;
    default: return 'rattlebones';
  }
}

/** How long the death pose runs (s) before the mob is freed. */
export const MOB_DEATH_S = 0.45;
/** Hurt pose length (s). */
export const MOB_HURT_S = 0.2;

/** How long it takes from the hit back to rest (s), for a kind that does not say so itself (MobModel.strikeS). */
export const STRIKE_S = 0.42;
/** The swing begins this long BEFORE the rule's moment, so the weapon arrives when the hit counts (it used to start then: a tenth late). */
export const SWING_MS = 110;
/** A wind-up that is broken off sinks back in this long (s). */
const DROP_S = 0.16;
/** The rules count in steps of this many ms; between two steps the drawing runs on by itself. */
const TICK_MS = 100;

/**
 * 24 DEC: the clock of one enemy's attack, for the crypt and the mine. The rule's wind-up jumps ten times a second; this one runs in between and
 * never strays more than one step. It hands out the wind-up, the swing that lands exactly on the rule's moment, and the way back.
 */
export class Beat {
  /** Ms to the hit, as drawn (0 = not winding up). */
  private left = 0;
  /** The rule's own count at the last picture. */
  private rule = 0;
  private wind = 0;
  /** Seconds since the hit. */
  private since = 99;

  /** `progress` = the rule's 0..1. A wind-up that ends with more than one step to go was broken off (a finisher): no blow, it sinks back. */
  step(dtS: number, windupMs: number, progress: number, strikeS: number): { windup: number; strike: number } {
    const was = this.rule;
    this.rule = windupMs;
    if (windupMs > 0) {
      this.left = this.left <= 0 ? windupMs : Math.max(1, windupMs - TICK_MS, Math.min(windupMs, this.left - dtS * 1000));
      this.since = 99;
      const total = progress < 1 ? windupMs / (1 - progress) : windupMs;
      if (this.left < SWING_MS && total > SWING_MS * 2) {
        this.wind = 1;
        return { windup: 1, strike: Math.max(0.001, HIT * (1 - this.left / SWING_MS)) };
      }
      this.wind = Math.min(1, Math.max(0, 1 - this.left / total));
      return { windup: this.wind, strike: 0 };
    }
    if (this.left > 0) {
      if (was <= TICK_MS) this.since = this.wind = 0;
      this.left = 0;
    } else {
      this.since += dtS;
      this.wind = Math.max(0, this.wind - dtS / DROP_S);
    }
    const k = this.since / strikeS;
    return k < 1 ? { windup: 0, strike: Math.max(0.001, HIT + (1 - HIT) * k) } : { windup: this.wind, strike: 0 };
  }
}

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
