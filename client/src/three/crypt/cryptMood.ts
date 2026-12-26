// RT4 CRYPT FLOOR MOODS, the render side (pure, no three.js): which mood a crypt floor is drawn with (shared floorMoodOf, from the run
// seed and the floor), its fog colour under the dark twist, its walk-through scatter decor, and its particle numbers. LOOK ONLY.
import { floorMoodOf, MOOD_SCATTER_MAX, type DungeonMap, type DungeonRun, type FloorMood, type MoteKind } from '@pixel-hotel/shared';
import { cellHash, floorCells } from './cryptLayout.ts';

/** The mood of the floor the run is on. */
export function moodOf(run: Pick<DungeonRun, 'seed' | 'floor'> & Partial<Pick<DungeonRun, 'varied'>>): FloorMood {
  return floorMoodOf(run.seed, run.floor, run.varied === true);
}

/** The fog / background colour: the mood's, or half way to black under the dark twist ('#rrggbb'). */
export function moodFog(mood: Pick<FloorMood, 'fog'>, dark: boolean): string {
  if (!dark) return mood.fog;
  const n = parseInt(mood.fog.slice(1), 16);
  const ch = (s: number): string => Math.round(((n >> s) & 255) * 0.5).toString(16).padStart(2, '0');
  return `#${ch(16)}${ch(8)}${ch(0)}`;
}

export interface ScatterSpot {
  c: number;
  r: number;
  look: string;
}

/** The mood's extra walk-through decor: plain floor cells (no prop, not the exit, not next to the start), at most MOOD_SCATTER_MAX. */
export function moodScatter(m: DungeonMap, mood: Pick<FloorMood, 'scatter'>, start: { c: number; r: number } | null): ScatterSpot[] {
  const s = mood.scatter;
  if (!s || s.perMille <= 0) return [];
  const busy = new Set((m.decor ?? []).map((d) => d.r * m.cols + d.c));
  busy.add(m.exit.r * m.cols + m.exit.c);
  const out: ScatterSpot[] = [];
  for (const f of floorCells(m)) {
    if (out.length >= MOOD_SCATTER_MAX) break;
    if (busy.has(f.r * m.cols + f.c)) continue;
    if (start && Math.abs(f.c - start.c) <= 1 && Math.abs(f.r - start.r) <= 1) continue;
    if (cellHash(f.c, f.r, 61) % 1000 >= s.perMille) continue;
    out.push({ c: f.c, r: f.r, look: s.look });
  }
  return out;
}

/** The floating particles of a mood: how many, colour, size (units), drift (units / s: x sway, y fall (+) or rise (-)), glow. */
export interface MoteSpec {
  count: number;
  color: string;
  size: number;
  fall: number;
  sway: number;
  opacity: number;
}

export const MOTE_SPECS: Readonly<Record<MoteKind, MoteSpec>> = {
  dust: { count: 40, color: '#c0cbdc', size: 0.1, fall: 0.03, sway: 0.08, opacity: 0.35 },
  drips: { count: 36, color: '#8bd5e8', size: 0.09, fall: 1.8, sway: 0, opacity: 0.6 },
  spores: { count: 48, color: '#63c74d', size: 0.14, fall: -0.08, sway: 0.15, opacity: 0.75 },
  snow: { count: 60, color: '#ffffff', size: 0.12, fall: 0.35, sway: 0.2, opacity: 0.7 },
  sparks: { count: 52, color: '#e0b8ff', size: 0.13, fall: -0.06, sway: 0.06, opacity: 0.85 },
  embers: { count: 44, color: '#f77622', size: 0.12, fall: -0.45, sway: 0.12, opacity: 0.85 },
};
