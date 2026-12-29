// PURE (ambience3d.test.ts): the AMBIENT ONE-SHOTS over the beds: when the hearth crackles, the tables chatter or laugh (tavern),
// and when the wind gusts, a bird sings (day) or a cricket chirps (night) outdoors. Time (dt) and rng come in; tick() says what to play.
// LW4 AREA SOUND: outdoors a `zone` (soundZone3d.ts) swaps the cue set: lake = frogs at night / birds by day, coast = a gull by day + wind,
// pine = gusts, stones = a slow hum, mill = a creak + wind.
// The looping murmur bed itself stays in audio/sound.ts setAmbience (scaled by the guests).

import type { BedScene, SoundZone } from '../../audio/ambienceMix.ts';
import type { CuePart } from './cues3d.ts';
import { indoorCues, type IndoorZone } from './indoorZones3d.ts';

export type AmbienceScene = 'tavern' | 'outdoor' | 'cellar' | 'beach' | 'carnival' | 'mine' | 'crypt' | 'hotel';
type HotelCue = 'hallVoices' | 'hallSteps' | 'hallBell';
export type AmbientCue = HotelCue | 'crackle' | 'chatter' | 'laugh' | 'wind' | 'bird' | 'cricket' | 'frog' | 'gull' | 'creak' | 'hum' | 'sizzle' | 'bubble' | 'pot' | 'embers' | 'drip' | 'woodcreak' | 'cavedrip' | 'draft' | 'deep';

/** Distant lobby sounds with pauses between them. The lift keeps its familiar bell but loses the loud gate. */
export function hotelAmbience(cue: HotelCue, rng: () => number): CuePart[] {
  const v = 0.94 + rng() * 0.12;
  if (cue === 'hallBell') {
    const hz = 1047 * v;
    return [
      { t: 'tone', wave: 'sine', f0: hz, f1: hz, s: 0.72, g: 0.006, a: 0.014 },
      { t: 'tone', wave: 'sine', f0: hz * 2.4, f1: hz * 2.4, s: 0.22, g: 0.001, a: 0.01 },
    ];
  }
  if (cue === 'hallSteps') {
    const pace = 0.36 + rng() * 0.16;
    return [0, pace, 2 * pace].map((delay, i): CuePart => ({
      t: 'tone', wave: 'triangle', f0: (i === 1 ? 205 : 185) * v, f1: 94 * v,
      s: 0.12, g: 0.016 - i * 0.004, a: 0.008, delay,
    }));
  }
  // Two overlapping voices under a swell of filtered noise.
  return [
    { t: 'hiss', filter: 'bandpass', freq: 490 * v, s: 1.6 + rng() * 0.6, g: 0.018, a: 0.38 },
    { t: 'tone', wave: 'triangle', f0: 166 * v, f1: 141 * v, s: 0.65, g: 0.005, a: 0.15 },
    { t: 'tone', wave: 'triangle', f0: 217 * v, f1: 234 * v, s: 0.52, g: 0.004, a: 0.12, delay: 0.32 + rng() * 0.22 },
  ];
}

/** The ambience of a place: the tavern (kind 'shop', and a kitchen room) or outdoors (farm, lakeside; the realm plays as 'farm'). */
export function ambienceScene(place: string | null): AmbienceScene | null {
  if (place === 'hotelLobby') return 'hotel';
  if (place === 'shop' || place === 'kitchen') return 'tavern';
  if (place === 'cellar') return 'cellar';
  if (place === 'farm' || place === 'lakeside') return 'outdoor';
  if (place === 'beach' || place === 'carnival' || place === 'mine' || place === 'crypt') return place;
  return null;
}

/** The looping bed of a scene (sound.ts setAmbience) and its zone; the cellar, the mine and the crypt have single sounds only. */
export function sceneBed(scene: AmbienceScene | null, zone: SoundZone | null): { bed: BedScene | null; zone: SoundZone | null } {
  if (scene === 'beach') return { bed: 'outdoor', zone: 'coast' };
  if (scene === 'carnival') return { bed: 'outdoor', zone: null };
  return { bed: scene === 'tavern' || scene === 'outdoor' ? scene : null, zone };
}

export interface AmbienceState {
  scene: AmbienceScene | null;
  /** Seated guests 0..1 (audio3d crowd()). */
  crowd: number;
  night: boolean;
  /** LW4: the area zone while the flag is on and the island has one; undefined / null = the plain outdoor cues. */
  zone?: SoundZone | null;
  /** TAVERN 10 DEC: a stove is cooking (pans sizzle) / a brewing barrel is working (it bubbles). */
  kitchen?: { cooking: boolean; brewing: boolean };
  /** D19: the indoor zone in the tavern (indoorZones3d.ts); null / undefined / 'hall' = today's tavern cues. */
  indoor?: IndoorZone | null;
  /** The mine's depth now (1 = the first). */
  depth?: number;
  /** The carnival is open: people about. */
  fair?: boolean;
}

/** Gap between two of a cue in ms [min, max] (the random gap is drawn in between). Chatter gaps shrink with the crowd. */
export const AMBIENT_GAP_MS: Record<AmbientCue, readonly [number, number]> = {
  hallVoices: [3500, 9000],
  hallSteps: [9000, 22000],
  hallBell: [45000, 105000],
  crackle: [800, 4000],
  chatter: [2500, 6500],
  laugh: [9000, 22000],
  wind: [4000, 9000],
  bird: [1800, 7000],
  cricket: [2000, 6000],
  frog: [1500, 5000],
  gull: [5000, 14000],
  creak: [6000, 15000],
  hum: [9000, 20000],
  sizzle: [1600, 4200],
  bubble: [2200, 6000],
  pot: [2600, 6000],
  embers: [900, 3000],
  drip: [1800, 5500],
  woodcreak: [9000, 20000],
  cavedrip: [3000, 9000],
  draft: [9000, 20000],
  deep: [14000, 32000],
};

/** The cues that may play now. Chatter needs a guest; a laugh needs a few (crowd >= 0.3); birds by day, crickets by night. */
export function cuesFor(s: AmbienceState): AmbientCue[] {
  if (s.scene === 'hotel') return ['hallVoices', 'hallSteps', 'hallBell'];
  if (s.scene === 'tavern' && s.indoor && s.indoor !== 'hall') return indoorCues(s.indoor, s.kitchen);
  if (s.scene === 'tavern') {
    const out: AmbientCue[] = ['crackle'];
    if (s.crowd > 0) out.push('chatter');
    if (s.crowd >= 0.3) out.push('laugh');
    if (s.kitchen?.cooking) out.push('sizzle');
    if (s.kitchen?.brewing) out.push('bubble');
    return out;
  }
  // 24 Dec: the cellar was silent: a drop from the vault, old wood that settles (the casks' own voices are tavern/casks3d.ts).
  if (s.scene === 'cellar') return ['drip', 'woodcreak'];
  if (s.scene === 'beach') return zoneCues('coast', s.night);
  if (s.scene === 'carnival') return [s.night ? 'cricket' : 'bird', ...(s.fair ? (['chatter', 'laugh'] as const) : [])];
  if (s.scene === 'crypt') return ['cavedrip', 'draft'];
  // The mine: wet timber near the top, a draught further down, then the rock hums and shifts.
  if (s.scene === 'mine') {
    const d = s.depth ?? 1;
    return ['cavedrip', d <= 2 ? 'woodcreak' : 'draft', ...(d >= 5 ? (['hum'] as const) : []), ...(d >= 7 ? (['deep'] as const) : [])];
  }
  if (s.scene === 'outdoor' && s.zone) return zoneCues(s.zone, s.night);
  if (s.scene === 'outdoor') return ['wind', s.night ? 'cricket' : 'bird'];
  return [];
}

/** LW4: the cues of an area zone. Quiet places have few: the bed does most of the work. */
export function zoneCues(zone: SoundZone, night: boolean): AmbientCue[] {
  switch (zone) {
    case 'lake': return night ? ['frog'] : ['bird'];
    case 'coast': return night ? ['wind'] : ['gull', 'wind'];
    case 'pine': return night ? ['wind', 'cricket'] : ['wind', 'bird'];
    case 'stones': return ['hum'];
    case 'mill': return ['creak', 'wind'];
  }
}

/** The next gap of a cue (ms); chatter comes faster in a full room (down to 2/3 less at crowd 1). */
export function gapMs(cue: AmbientCue, crowd: number, rng: () => number): number {
  const [lo, hi] = AMBIENT_GAP_MS[cue];
  const g = lo + rng() * (hi - lo);
  return cue === 'chatter' ? g / (1 + 2 * Math.max(0, Math.min(1, crowd))) : g;
}

export class AmbienceClock {
  private wait = new Map<AmbientCue, number>();
  private scene: AmbienceScene | null = null;

  /** Advances `dtMs`; returns the cues due now (each at most once per tick). A scene change restarts every timer. */
  tick(s: AmbienceState, dtMs: number, rng: () => number): AmbientCue[] {
    if (s.scene !== this.scene) {
      this.scene = s.scene;
      this.wait.clear();
    }
    const due: AmbientCue[] = [];
    const live = cuesFor(s);
    for (const cue of live) {
      const left = (this.wait.get(cue) ?? gapMs(cue, s.crowd, rng)) - dtMs;
      if (left <= 0) {
        due.push(cue);
        this.wait.set(cue, gapMs(cue, s.crowd, rng));
      } else this.wait.set(cue, left);
    }
    for (const cue of this.wait.keys()) if (!live.includes(cue)) this.wait.delete(cue);
    return due;
  }
}
