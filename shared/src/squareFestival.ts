// CS7 SQUARE EVENTS (docs/PLAN-CASTLE-SQUARE.md 5.6, ROADMAP CS7 / 3.11): the festival dressing of the castle square, DATA-DRIVEN from the
// event calendar: the season of the day (seasons.ts seasonAt: dates, the ?season= override and the event kill switch) picks its entry in
// shared/data/squareFestivals.json. Looks only: nothing here sells, pays, stores or counts (no SAVE bump, no ledger). Pure: time is passed in.
// The 3D dressing (garlands on the wall and every stall's awning, a dressed pine, snow caps, falling snow, the festival sign) is
// client/src/three/square/squareFestival3d.ts.
import data from '../data/squareFestivals.json';
import { buildingCols, SQUARE_HOTEL_DOOR, STALLS, STALL_W, TOWN } from './square.ts';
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
  /** TM2: the ring-road lamp-post banners while this festival is on (cloths in turn, the band on top, the emblem); absent = the plain banners. */
  banner?: { cloth: readonly PaletteName[]; band: PaletteName; emblem: PaletteName };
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

/** The castle wall's garland (below the bunting) and one swag along the front edge of every stall's canopy. Pure, cells.
 * TOWN MAP slice 1: the wall swags hang only on the stretches of the back wall that no house front covers and that are not the Grand Hotel
 * door, each at most WALL_SWAG_MAX cells (a stretch under 1.5 cells gets none). */
export function festivalSwags(): FestivalSwag[] {
  const wall: FestivalSwag[] = [];
  const door = { x0: SQUARE_HOTEL_DOOR.col - 0.4, x1: SQUARE_HOTEL_DOOR.col + SQUARE_HOTEL_DOOR.w + 0.4 };
  const covered = [door, ...TOWN.buildings.filter((b) => b.row === 0).map((b) => ({ x0: b.col - 0.3, x1: b.col + buildingCols(b.typeId) + 0.3 }))].sort((a, b) => a.x0 - b.x0);
  let x = 0.3;
  for (const c of [...covered, { x0: SQUARE_W - 0.3, x1: SQUARE_W }]) {
    const end = Math.min(c.x0, SQUARE_W - 0.3);
    const len = end - x;
    if (len >= 1.5) {
      const n = Math.ceil(len / WALL_SWAG_MAX);
      for (let i = 0; i < n; i++) wall.push({ x0: x + (len * i) / n, x1: x + (len * (i + 1)) / n, z: 0.2, y: 1.85, sag: 0.25 });
    }
    x = Math.max(x, c.x1);
  }
  // The stalls: the canopy's front edge (stalls3d AWNING_FRONT 2.3, AWNING_EDGE 0.86 from the back), corner to corner.
  const stalls = STALLS.map((s) => ({ x0: s.cell.c + 0.12, x1: s.cell.c + STALL_W - 0.12, z: s.cell.r + 0.96, y: 2.2, sag: 0.15 }));
  return [...wall, ...stalls];
}

/** A wall swag is at most this many cells long. */
export const WALL_SWAG_MAX = 5.5;

/** True when a cell lies on the square (0..SQUARE_W, 0..SQUARE_H). */
export const onSquareCells = (col: number, row: number): boolean => col >= 0 && row >= 0 && col < SQUARE_W && row < SQUARE_H;
