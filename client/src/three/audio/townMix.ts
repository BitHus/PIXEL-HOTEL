// PURE (townMix.test.ts): SQ8 TOWN SOUND, the maths. Where the sound zones of the castle square are heard (distance in cells), how loud
// each looping layer of the town bed is by day and night, when the one-shots and the hour bell come, and what the feet walk on.
// Time, hour and rng come in. Nothing here plays sound: townBed.ts (loops), townCues.ts (one-shots) and audio3d.ts do.
import type { Surface } from './surfaces3d.ts';

export type TownZone = 'fountain' | 'anvil' | 'canal' | 'mill' | 'tavern';
export const TOWN_ZONES: readonly TownZone[] = ['fountain', 'anvil', 'canal', 'mill', 'tavern'];

/** Where the sounds are, in cells. A zone with several points (the canal) is as near as its nearest one; none = never heard. */
export interface TownSoundMap {
  zones: Record<TownZone, readonly { x: number; y: number }[]>;
  /** The market's middle (the plaza). */
  plaza: { x: number; y: number };
}

/** [full within, silent from] in cells. */
export const ZONE_RANGE: Record<TownZone, readonly [number, number]> = {
  fountain: [3.5, 12],
  anvil: [2, 11],
  canal: [1.5, 7],
  mill: [2.5, 10],
  tavern: [1.5, 9],
};

/** 1 within `near`, 0 from `far`, falling by the square in between (soft at the far edge). */
export function distanceGain(dist: number, near: number, far: number): number {
  if (dist <= near) return 1;
  if (dist >= far) return 0;
  const k = (far - dist) / (far - near);
  return k * k;
}

export interface TownHearing {
  zones: Record<TownZone, number>;
  /** The market's bustle 0.35 (far corner) .. 1 (on the plaza). */
  market: number;
}

export function townHearing(map: TownSoundMap, x: number, y: number): TownHearing {
  const zones = {} as Record<TownZone, number>;
  for (const z of TOWN_ZONES) {
    let d = Infinity;
    for (const p of map.zones[z]) d = Math.min(d, Math.hypot(p.x - x, p.y - y));
    zones[z] = distanceGain(d, ...ZONE_RANGE[z]);
  }
  const market = 0.35 + 0.65 * distanceGain(Math.hypot(map.plaza.x - x, map.plaza.y - y), 8, 24);
  return { zones, market };
}

export type TownLoop = 'murmur' | 'breeze' | 'fountain' | 'canal' | 'mill' | 'tavern';
export const TOWN_LOOPS: readonly TownLoop[] = ['murmur', 'breeze', 'fountain', 'canal', 'mill', 'tavern'];

/** All loops together never pass this (quiet, like the other beds). */
export const TOWN_BED_MAX = 0.07;
/** Under an open panel the town steps back. */
export const TOWN_PANEL_DUCK = 0.4;

/** Target gain of every looping layer (before the Ambience slider). Day = market murmur; night = breeze and a far hum from the tavern. */
export function townLoopTargets(h: TownHearing, night: boolean, panelOpen: boolean): Record<TownLoop, number> {
  const z = h.zones;
  const t: Record<TownLoop, number> = {
    murmur: night ? 0 : 0.014 * h.market,
    breeze: night ? 0.014 : 0.008,
    fountain: 0.024 * z.fountain,
    canal: 0.018 * z.canal,
    mill: 0.022 * z.mill,
    tavern: night ? 0.004 + 0.028 * z.tavern : 0.018 * z.tavern,
  };
  const sum = TOWN_LOOPS.reduce((s, l) => s + t[l], 0);
  const k = (sum > TOWN_BED_MAX ? TOWN_BED_MAX / sum : 1) * (panelOpen ? TOWN_PANEL_DUCK : 1);
  for (const l of TOWN_LOOPS) t[l] *= k;
  return t;
}

export type TownCue = 'bird' | 'cricket' | 'chatter' | 'drop' | 'plop' | 'anvil' | 'creak' | 'spill';

/** Gap between two of a one-shot in ms [min, max]. */
export const TOWN_GAP_MS: Record<TownCue, readonly [number, number]> = {
  bird: [4000, 12000],
  cricket: [900, 3200],
  chatter: [6000, 14000],
  drop: [400, 1300],
  plop: [2500, 7000],
  anvil: [4000, 10000],
  creak: [6000, 14000],
  spill: [5000, 13000],
};

/** A zone must be at least this loud before its one-shots play. */
export const TOWN_CUE_MIN = 0.12;

/** The one-shots that may play now, each with its loudness 0..1. The smith and the market sleep at night. */
export function townCues(h: TownHearing, night: boolean): Partial<Record<TownCue, number>> {
  const out: Partial<Record<TownCue, number>> = night ? { cricket: 0.7 } : { bird: 0.8, chatter: 0.6 * h.market };
  const add = (cue: TownCue, level: number): void => {
    if (level >= TOWN_CUE_MIN) out[cue] = level;
  };
  add('drop', h.zones.fountain);
  add('plop', h.zones.canal);
  if (!night) add('anvil', h.zones.anvil);
  add('creak', h.zones.mill);
  add('spill', h.zones.tavern);
  return out;
}

export class TownClock {
  private readonly wait = new Map<TownCue, number>();

  /** Advances `dtMs`; the one-shots due now (a cue that just became audible waits its first gap, never fires at once). */
  tick(live: Partial<Record<TownCue, number>>, dtMs: number, rng: () => number): { cue: TownCue; level: number }[] {
    const due: { cue: TownCue; level: number }[] = [];
    const gap = (c: TownCue): number => TOWN_GAP_MS[c][0] + rng() * (TOWN_GAP_MS[c][1] - TOWN_GAP_MS[c][0]);
    for (const [cue, level] of Object.entries(live) as [TownCue, number][]) {
      const left = (this.wait.get(cue) ?? gap(cue)) - dtMs;
      if (left <= 0) {
        due.push({ cue, level });
        this.wait.set(cue, gap(cue));
      } else this.wait.set(cue, left);
    }
    for (const cue of this.wait.keys()) if (live[cue] === undefined) this.wait.delete(cue);
    return due;
  }

  reset(): void {
    this.wait.clear();
  }
}

/** Strokes of the hour bell: two by day, one in the quiet hours (22:00 to 06:59). Never the full count: it must not tire. */
export function bellStrokes(hour: number): number {
  return hour >= 22 || hour < 7 ? 1 : 2;
}

export class HourBell {
  private hour: number | null = null;

  /** The strokes to ring now: only when the hour turns while you are listening (arriving never rings). */
  tick(hour: number): number {
    const was = this.hour;
    this.hour = hour;
    return was === null || was === hour ? 0 : bellStrokes(hour);
  }

  reset(): void {
    this.hour = null;
  }
}

/** What the feet hear on a town ground (shared townGround); `bridge` = the kind of the bridge under them. */
export function townSurface(ground: string, bridge: 'stone' | 'plank' | string | null): Surface {
  if (ground === 'bridge') return bridge === 'plank' ? 'wood' : 'stone';
  return ground === 'straw' ? 'straw' : 'stone';
}
