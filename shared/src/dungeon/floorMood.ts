// RT4 CRYPT FLOOR MOODS: every crypt floor of a run gets ONE seeded mood (its own light, props, particles and a one-line name), so
// going deeper LOOKS deeper and day 4 does not look like day 1. LOOK ONLY: no rule reads a mood; the layout's rolls, enemies, chests,
// drops, gold and gems stay exactly as they are (the pick uses its own hash, never the floor's rng). Data: shared/data/floorMoods.json.
// A daily run has one seed for everyone, so everyone sees the same moods that day. Pure.

import moodData from '../../data/floorMoods.json';

export type MoteKind = 'dust' | 'drips' | 'embers' | 'spores' | 'snow';

export interface FloorMood {
  id: string;
  name: string;
  line: string;
  /** Weight on floor 1, 2, 3 (deeper floors use the last); 0 = never on that floor. */
  weights: number[];
  fog: string;
  sky: string;
  ground: string;
  hemi: number;
  fire: string;
  floorTint: [number, number, number];
  /** RGB multiplier on the wall torch flames (1, 1, 1 = as always). */
  flame: [number, number, number];
  motes: MoteKind;
  puddles: number;
  /** Prop looks drawn as another look (the prop and its rule stay: a solid one stays solid). */
  swap: Record<string, string>;
  scatter: { look: string; perMille: number } | null;
}

export const FLOOR_MOODS: readonly FloorMood[] = moodData.moods as FloorMood[];
/** The most extra walk-through decor pieces a mood scatters on one floor. */
export const MOOD_SCATTER_MAX = 18;

export function getFloorMood(id: string): FloorMood | null {
  return FLOOR_MOODS.find((m) => m.id === id) ?? null;
}

function weightOn(m: FloorMood, floor: number): number {
  const i = Math.min(m.weights.length, Math.max(1, Math.floor(floor))) - 1;
  return m.weights[i] ?? 0;
}

/** A 32-bit hash of the run seed and the floor (its own salt: never the layout's rng). */
export function moodHash(seed: number, floor: number): number {
  let h = Math.imul((seed ^ 0x4d00d5) >>> 0, 0x85ebca6b) ^ Math.imul(floor + 7, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 13), 0x27d4eb2f);
  return (h ^ (h >>> 16)) >>> 0;
}

/** The mood of floor `floor` of the run with this seed: by weight among the moods allowed on that floor. */
export function floorMoodOf(seed: number, floor: number): FloorMood {
  const fit = FLOOR_MOODS.filter((m) => weightOn(m, floor) > 0);
  const total = fit.reduce((a, m) => a + weightOn(m, floor), 0);
  let roll = (moodHash(seed, floor) / 4294967296) * total;
  for (const m of fit) {
    roll -= weightOn(m, floor);
    if (roll < 0) return m;
  }
  return fit[fit.length - 1] ?? FLOOR_MOODS[0]!;
}

/** The one line shown when a floor starts: "Floor 2: The Drowned Ossuary. Water drips through the bones." */
export function moodLine(mood: Pick<FloorMood, 'name' | 'line'>, floor: number): string {
  return `Floor ${floor}: ${mood.name}. ${mood.line}`;
}

/** The look a prop is drawn with on this mood's floor (the swap table, else its own). */
export function moodPropLook(mood: Pick<FloorMood, 'swap'>, look: string): string {
  return mood.swap[look] ?? look;
}
