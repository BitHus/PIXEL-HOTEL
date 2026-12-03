// TOWN MAP slice 1 (docs/PLAN-TOWN-MAP.md): the castle square grew into a walled town (48 x 36 cells). This is the pure layout the 3D
// town and the parchment TOWN MAP panel both read: the street cells (cobble lanes), the buildings, the stalls, the fountain, the pins
// (each with the point a tap walks to) and the four exits. Data lives in shared/data/stalls.json (square.town). Pure: no time, no rng.
import { BUILD_CELL, SQUARE_H, SQUARE_W } from './config.ts';
import {
  buildingCols, buildingRows, getStall, SQUARE_BOARD_CELL, squareArchRect, squareHotelDoorRect, squareScene, squareTavernDoorRect, STALL_D, STALL_W,
  STALLS, stallFront, stallOpen, TOWN, type StallId, type TownExit,
} from './square.ts';
import type { Point } from './types.ts';

/** A rectangle in cells (col, row = top-left). */
export interface CellRect {
  c: number;
  r: number;
  w: number;
  h: number;
}

export type TownPinKind = 'stall' | 'tavern' | 'fountain' | 'board' | 'hotel';

export interface TownPin {
  /** Stable id: the stall id, or 'tavern' / 'fountain' / 'board' / 'hotel'. */
  id: string;
  kind: TownPinKind;
  name: string;
  /** One short line under the name (the seller, what is there). */
  sub: string;
  /** Where the pin stands on the map, in cells (the middle of the thing). */
  col: number;
  row: number;
  /** Where a tap on the pin walks to (room px): the stall's customer cell, the door's step, the fountain's front. */
  walkTo: Point;
  stall?: StallId;
}

export interface TownBuildingView {
  name: string;
  rect: CellRect;
  roof: string;
  tavern: boolean;
}

export interface TownMapView {
  w: number;
  h: number;
  /** Cobble lanes: the two cross streets and the four sides of the ring road. */
  roads: CellRect[];
  plaza: { col: number; row: number; r: number };
  fountain: CellRect | null;
  buildings: TownBuildingView[];
  stalls: { id: StallId; rect: CellRect }[];
  pins: TownPin[];
  exits: TownExit[];
}

/** The ring road's four sides as cell rectangles. */
export function ringRects(): CellRect[] {
  const g = TOWN.ring;
  const w = g.c1 - g.c0 + 1;
  const h = g.r1 - g.r0 + 1;
  return [
    { c: g.c0, r: g.r0, w, h: g.width },
    { c: g.c0, r: g.r1 - g.width + 1, w, h: g.width },
    { c: g.c0, r: g.r0, w: g.width, h },
    { c: g.c1 - g.width + 1, r: g.r0, w: g.width, h },
  ];
}

/** Every road rectangle: the cross streets, then the ring road. */
export function townRoads(): CellRect[] {
  return [...TOWN.streets.map((s) => ({ ...s })), ...ringRects()];
}

const inRect = (c: number, r: number, x: CellRect): boolean => c >= x.c && c < x.c + x.w && r >= x.r && r < x.r + x.h;

/** True when a cell lies on the fountain plaza (its centre within the plaza's radius). */
export function onPlaza(c: number, r: number): boolean {
  const p = TOWN.plaza;
  return Math.hypot(c + 0.5 - p.col, r + 0.5 - p.row) <= p.r;
}

/** True when a cell is paved (a street, the ring road or the plaza): the 3D town lays flagstones there. */
export function townPaved(c: number, r: number): boolean {
  return onPlaza(c, r) || townRoads().some((x) => inRect(c, r, x));
}

const cellCentre = (c: number, r: number): Point => ({ x: c * BUILD_CELL + BUILD_CELL / 2, y: r * BUILD_CELL + BUILD_CELL / 2 });
const rectMid = (x: { x: number; y: number; w: number; h: number }): Point => ({ x: x.x + x.w / 2, y: x.y + x.h / 2 });

/** The fountain's footprint in cells (null when the data has none). */
export function fountainRect(): CellRect | null {
  const f = squareScene().items.find((i) => i.typeId === 'square_fountain');
  if (!f) return null;
  const w = buildingCols('square_fountain');
  const h = buildingRows('square_fountain');
  return { c: Math.round(f.x / BUILD_CELL - w / 2), r: Math.round(f.y / BUILD_CELL - h), w, h };
}

/** Every pin of the town map: the stalls (open ones; a covered stall is still a pin), the fountain, the notice board, your tavern and the
 * Grand Hotel. A tap on a pin walks to its walkTo point. */
export function townPins(): TownPin[] {
  const pins: TownPin[] = [];
  for (const s of STALLS) {
    pins.push({
      id: s.id, kind: 'stall', name: s.sign, sub: stallOpen(s) ? s.seller.name : `${s.seller.name} (setting up)`,
      col: s.cell.c + STALL_W / 2, row: s.cell.r + STALL_D / 2, walkTo: stallFront(s.id)!, stall: s.id,
    });
  }
  const f = fountainRect();
  if (f) pins.push({ id: 'fountain', kind: 'fountain', name: 'Fountain', sub: 'The middle of town', col: f.c + f.w / 2, row: f.r + f.h / 2, walkTo: cellCentre(f.c + 1, f.r + f.h) });
  const b = SQUARE_BOARD_CELL;
  pins.push({ id: 'board', kind: 'board', name: 'Notice board', sub: 'News and requests', col: b.col + 1, row: b.row + 0.5, walkTo: cellCentre(b.col + 1, b.row + 1) });
  const t = TOWN.tavernDoor;
  pins.push({ id: 'tavern', kind: 'tavern', name: 'Your tavern', sub: 'Walk in by its door', col: t.col + t.w / 2, row: t.row - 1, walkTo: rectMid(squareTavernDoorRect()) });
  const h = squareHotelDoorRect();
  pins.push({ id: 'hotel', kind: 'hotel', name: 'Grand Hotel', sub: 'Meet people, find rooms', col: (h.x + h.w / 2) / BUILD_CELL, row: 0.6, walkTo: rectMid(h) });
  return pins;
}

/** One pin by id, or null. */
export function townPin(id: string): TownPin | null {
  return townPins().find((p) => p.id === id) ?? null;
}

/** Everything the TOWN MAP panel draws, in cells. */
export function townMap(): TownMapView {
  const stalls = STALLS.map((s) => ({ id: s.id, rect: { c: s.cell.c, r: s.cell.r, w: STALL_W, h: STALL_D } }));
  const buildings = TOWN.buildings.map((b) => ({
    name: b.name, roof: b.roof, tavern: b.typeId === 'town_tavern',
    rect: { c: b.col, r: b.row, w: buildingCols(b.typeId), h: buildingRows(b.typeId) },
  }));
  return { w: SQUARE_W, h: SQUARE_H, roads: townRoads(), plaza: { ...TOWN.plaza }, fountain: fountainRect(), buildings, stalls, pins: townPins(), exits: TOWN.exits.map((e) => ({ ...e })) };
}

/** A point in cells as a percent of the map (x across, y down), clamped to 0..100. */
export function townPct(col: number, row: number): { x: number; y: number } {
  const k = (v: number): number => Math.round(Math.max(0, Math.min(100, v)) * 100) / 100;
  return { x: k((col / SQUARE_W) * 100), y: k((row / SQUARE_H) * 100) };
}

/** The 'You are here' dot: a room point (px) as a percent of the map. */
export function townHere(p: Point): { x: number; y: number } {
  return townPct(p.x / BUILD_CELL, p.y / BUILD_CELL);
}

/** Where an open exit walks to (room px): south = onto the arch (the Travel map opens), north = the Grand Hotel door. Null = a road for later. */
export function townExitWalk(id: TownExit['id']): Point | null {
  const e = TOWN.exits.find((x) => x.id === id);
  if (!e || !e.open) return null;
  if (id === 'south') return rectMid(squareArchRect());
  if (id === 'north') return rectMid(squareHotelDoorRect());
  return null;
}

/** The stall a pin opens (null for the other pins). */
export const townPinStall = (id: string): StallId | null => (getStall(id) ? (id as StallId) : null);
