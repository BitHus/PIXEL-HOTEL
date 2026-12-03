// CS7 SQUARE EVENTS (docs/PLAN-CASTLE-SQUARE.md 5.6, ROADMAP CS7 / 3.11): the festival dressing of the castle square, DATA-DRIVEN from the
// event calendar: the season of the day (seasons.ts seasonAt: dates, the ?season= override and the event kill switch) picks its entry in
// shared/data/squareFestivals.json. Looks only: nothing here sells, pays, stores or counts (no SAVE bump, no ledger). Pure: time is passed in.
// The 3D dressing (garlands on the wall and every stall's awning, a dressed pine, snow caps, falling snow, the festival sign) is
// client/src/three/square/squareFestival3d.ts.
import data from '../data/squareFestivals.json';
import { STALLS, STALL_W } from './square.ts';
import { SQUARE_H, SQUARE_W } from './config.ts';
import type { PaletteName } from './palette.ts';
import { seasonAt, type SeasonId } from './seasons.ts';

export interface FestivalCell {
  col: number;
  row: number;
}

export interface SquareFestival {
  /** The season of seasons.json this dressing belongs to. */
  season: SeasonId;
  name: string;
  /** The festival board over the well: its text and cell. */
  sign: FestivalCell & { text: string };
  /** The pine rope: [rope, tips]. */
  garland: readonly [PaletteName, PaletteName];
  /** The garland's light bulbs, in turn. */
  bulbs: readonly PaletteName[];
  /** The glass of the hanging lanterns. */
  lantern: PaletteName;
  /** Falling snow + snow caps. */
  snow: boolean;
  /** A dressed pine in a flower bed (null = none). */
  tree: FestivalCell | null;
  /** One calm line for the square (a toast when you arrive); no hurry or end-time words. */
  line: string;
}

export const SQUARE_FESTIVALS: readonly SquareFestival[] = (data as unknown as { festivals: SquareFestival[] }).festivals;

/** The square's festival dressing of a moment (null = the plain square). `force` = the ?season= override (seasons.ts seasonForceFrom). */
export function squareFestivalAt(atMs: number, force: string | null = null): SquareFestival | null {
  const s = seasonAt(atMs, force);
  if (!s) return null;
  return SQUARE_FESTIVALS.find((f) => f.season === s.id) ?? null;
}

/** One garland swag in square cells: from (x0, z) to (x1, z) at height y (world units = cells), sagging by `sag` in the middle. */
export interface FestivalSwag {
  x0: number;
  x1: number;
  z: number;
  y: number;
  sag: number;
}

/** The castle wall's garland (below the bunting) and one swag along the front edge of every stall's canopy. Pure, cells. */
export function festivalSwags(): FestivalSwag[] {
  const wall: FestivalSwag[] = [];
  // The wall: 4 swags of 5.5 cells across the 22-cell face, broken at the Grand Hotel door (cols 9.6 .. 12.4).
  for (const [x0, x1] of [[0.3, 4.9], [4.9, 9.5], [12.5, 17.1], [17.1, 21.7]] as const) wall.push({ x0, x1, z: 0.2, y: 1.85, sag: 0.25 });
  // The stalls: the canopy's front edge (stalls3d AWNING_FRONT 2.3, AWNING_EDGE 0.86 from the back), corner to corner.
  const stalls = STALLS.map((s) => ({ x0: s.cell.c + 0.12, x1: s.cell.c + STALL_W - 0.12, z: s.cell.r + 0.96, y: 2.2, sag: 0.15 }));
  return [...wall, ...stalls];
}

/** True when a cell lies on the square (0..SQUARE_W, 0..SQUARE_H). */
export const onSquareCells = (col: number, row: number): boolean => col >= 0 && row >= 0 && col < SQUARE_W && row < SQUARE_H;
