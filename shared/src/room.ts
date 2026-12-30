// Room geometry (brief section 5, room shapes in step 7b). Pure functions on plain data.
//
// A room's floor is a union of rectangles of whole BUILD_CELL cells (step BG1), taken from its shape
// and level in shared/data/roomShapes.json (the data is in cells; everything in this file is px).
// room.w and room.h are the size of the floor's bounding box, which starts at (0, 0). Every floor edge that faces up gets the 64 px back wall band above it; every
// other outside edge gets the thin 16 px border. The door is a 2-cell (64 px) gap in the border under a
// bottom edge, centered on the shape's door x (a cell boundary); the door zone is the 2 x 2 cells of
// floor just inside it.

import roomShapeData from '../data/roomShapes.json';
import {
  BUILD_CELL,
  CELLAR_LOAM_CELLS,
  CELLAR_LOAM_FRONT,
  DOOR_WIDTH,
  DOOR_ZONE_H,
  DOOR_ZONE_W,
  FARM_FLOOR_STYLE,
  FARM_WALL_STYLE,
  KITCHEN_FLOOR_STYLE,
  ROOM_GRID,
  SIDE_BORDER,
  START_FLOOR_STYLE,
  START_WALL_STYLE,
  WALL_BAND,
  type RoomLevel,
} from './config.ts';
import type { BlockCell } from './blockTypes.ts';
import type { Point, Rect, SeedId } from './types.ts';
import type { RoomDrop } from './roomDrops.ts';
import type { WorldType } from './worldType.ts';
import { planDoorX, planRects, type RoomPlan } from './roomPlan.ts';

/** The hotel room, the shop, the farm (step 9b) and the lakeside (step 9f). */
export type RoomKind = 'hotel' | 'shop' | 'farm' | 'lakeside' | 'cellar';

/** A seed growing in a cell of a farm room (step BG6; Room.plants, key "col,row"). Times are ms on the game clock. */
export interface Plant {
  seed: SeedId;
  plantedAt: number;
  /** When it is fully grown (plantedAt + the grow time of its rank; a migrated old crop keeps its own). */
  readyAt: number;
  /** Step BG7: the second seed spliced into this cell. The cell then grows the new seed of the pair (splice.ts). */
  with?: SeedId;
  /** GP3-7: the companion boost was applied (once per plant; farmCompanions.ts). Optional: old saves read as not boosted, no save bump. */
  companion?: true;
  /** FV7 WATERING (watering.ts): the growth stage it was last watered in (once per stage). Optional: absent = never watered, no save bump. */
  watered?: 'sprout' | 'small';
}

export interface Room {
  /** Room ids are integers. */
  id: number;
  kind: RoomKind;
  level: RoomLevel;
  /** The room shape id (roomShapes.json). */
  shape: string;
  /** Size of the floor's bounding box in px (the floor starts at 0, 0). */
  w: number;
  h: number;
  /** The floor style of every cell that is not painted (floorCells). */
  floorStyle: string;
  /** Cells painted with another floor style (step BG1): "col,row" -> style id. Absent = none. */
  floorCells?: Record<string, string>;
  wallStyle: string;
  /** The foreground layer (step BG5, ST1): a STACK of 1 to BLOCK_STACK_MAX blocks per cell (bottom first), key "col,row". Empty = none. */
  blocks: Record<string, BlockCell[]>;
  /** Plants growing on soil cells (step BG6), one per cell, key "col,row"; a cell has a block or a plant, never both. */
  plants: Record<string, Plant>;
  ownerId: number;
  /** Owners can set a room to private (section 13). */
  private: boolean;
  /**
   * KITCHEN-ABOVE (owner 19 Nov, SAVE 42): true = a tavern whose kitchen annex sits ABOVE the main floor (behind the back wall and the bar; the main floor
   * starts annex-h cells lower). Every tavern made since has it (createRoom); a missing flag = the old annex BELOW the main floor (shape.kitchenBelow):
   * only saves older than 42 have that, and the 41 -> 42 migration turns them (kitchenAbove.ts).
   */
  annexAbove?: boolean;
  /**
   * KITCHEN APART (owner 14 + 15 Dec, option 2; SAVE 56; docs/PLAN-KITCHEN-15DEC.md): 'apart' = a tavern whose back is a brewhouse (left) and kitchen
   * (right), both open to the hall. The original gates stay clear for access and the serving pass keeps its place. Every new
   * tavern on a shape with `apart` data has it (createRoom); an older tavern gets it when the player picks 'Rearrange for me' or 'Keep mine'
   * (tavernLayout.ts). Absent = the open annex as before.
   */
  backRooms?: 'apart';
  /** KITCHEN APART (SAVE 56): true = this old tavern still waits for the player's 'Rearrange for me / Keep mine' choice (migration 55 -> 56). */
  apartOffer?: true;
  /**
   * R21-LAYOUT-1a (optional, no SAVE bump): the tavern's building-plan version. 2 = the cellar stairs are an arch in the back wall right
   * behind the bar (innDoors.json shopApartV2); 1 = the player kept the old side door in the brewhouse; absent on an apart tavern = not asked
   * yet (the 'Move the stairs / Keep the side door' card; tavernLayout.ts). Only an apart tavern reads it.
   * TAVERN 22 DEC (owner: "the cellar door on the wall left of the bar, and that whole left part can go"): 3 = no brewhouse wing: the hall's
   * back wall runs on to the west corner with the cellar door in it, left of the bar, and the brewing barrels stand in the cask corner beside
   * it (roomShapes.json apartNook, innDoors.json shopApartV3). Every tavern made from 22 to 30 Dec is 3; an older one only after the player's yes.
   * THE BIG TAVERN (SAVE 92, owner 30 Dec: his drawing groter-taverne-2): 4 = every new tavern: the hearth on the back wall, then the cask, the
   * bar, the open kitchen and the cellar door right of it (roomShapes.json apartHall, innDoors.json shopApartV4).
   */
  planV?: 1 | 2 | 3 | 4;
  /** TILE BY TILE (SAVE 77, roomPlan.ts): the player's own floor plan. Absent = the fixed shape of its level. */
  plan?: RoomPlan;
  /** ROOM DROPS (SAVE 46): items lying on the floor (roomDrops.ts). Absent = none (rooms made since 46 may leave it out). */
  drops?: RoomDrop[];
  /** THE RUN-DOWN TAVERN (SAVE 92, restore.ts): the worn spots still to mend in this room. Absent = whole (every room from before). */
  worn?: string[];
  /** WORLD TYPE TAG (R5-1, TW0; worldType.ts): one type for a visitable room ('trade', ...). Absent = none (optional: no SAVE bump). */
  worldType?: WorldType;
}

/** One level of a shape as it is stored: rectangles in CELLS, and the door's x as a cell boundary. */
export interface ShapeLevel {
  rects: Rect[];
  door: { x: number };
}

export interface RoomShape {
  id: string;
  name: string;
  kind: RoomKind | 'both';
  /** Levels 1, 2 and 3; each floor contains the one before. */
  levels: ShapeLevel[];
  /**
   * Where a new tavern's pieces stand (level 1, px anchors, the annex-above geometry): bar = the first (left) bar piece, bar_end = the last one (the pieces fill
   * the cells between, facing down; the register stands on the first, tap_stand marks the piece with the tap stand), bar_stool_1/2 in front of the bar, the
   * table with chair_left/right/back/front, brewing_barrel and stove in the kitchen annex. Shapes a tavern can use only.
   */
  shopStart?: Record<string, Point>;
  /** The KITCHEN ANNEX per level 1..3, in CELLS (owner 18 Nov; ABOVE the main floor since 19 Nov): x and w in cells, y always 0, h = how many cells the
   * main floor starts lower (the same h on every level, so an upgrade never moves the main floor). It touches the main floor only along its bottom edge, is
   * OPEN to the tavern there (no wall, no door) and staff only for guests. Shapes a tavern can use only; a hotel with the same shape gets no annex. */
  kitchen?: Rect[];
  /** The old annex BELOW the main floor (18 Nov to save 41): only rooms without annexAbove (old saves, until the 41 -> 42 migration) use it. */
  kitchenBelow?: Rect[];
  /** KITCHEN APART (SAVE 56): the back rooms per level 1..3 in CELLS (y 0 = the top); a tavern with backRooms 'apart' uses them instead of `kitchen`. */
  apart?: ApartData[];
  /** TAVERN 22 DEC (planV 3): the same per level without the brewhouse wing; `brewhouse` is the cask corner INSIDE the hall (no floor of its own). */
  apartNook?: ApartData[];
  /** planV 3: the start spots that differ from apartStart. */
  apartNookStart?: Record<string, Point>;
  /** THE BIG TAVERN (planV 4): the same per level, with the hearth on the back wall, and its start spots. */
  apartHall?: ApartData[];
  apartHallStart?: Record<string, Point>;
  /** KITCHEN APART: where a new apart tavern's pieces stand (px anchors, absolute; same keys as shopStart plus serving_hatch). */
  apartStart?: Record<string, Point>;
}

/** KITCHEN APART: the back rooms of one level as stored (cells). The hall starts one row below the lowest of them (the open row in front of both rooms). */
export interface ApartData {
  brewhouse: Rect;
  kitchen: Rect;
  /** Floor cells in the open row that join a back room to the hall: kept free like a door spot (nothing stands there). */
  gates: Rect[];
  /** The serving pass: floor cells in the open row where the serving hatch stands (kitchen on one side, the staff strip on the other). */
  pass: Rect;
  /** How many hall rows under the open row are staff only (the strip behind the bar). */
  staffRows: number;
  /** planV 4: the middle of the hearth on the hall's back wall (cells from the west). Absent = the hearth in the west wall by the front door. */
  hearth?: number;
}

/** KITCHEN APART: the back rooms of a tavern in world px. */
export interface ApartRooms {
  /** planV 3 and 4: the brewhouse is a corner of the hall (its rectangle lies on the hall's floor), not a room of its own. */
  nook: boolean;
  /** planV 4: the middle of the hearth on the back wall (px), else null (the west wall). */
  hearthX: number | null;
  brewhouse: Rect;
  kitchen: Rect;
  gates: Rect[];
  pass: Rect;
  /** Floor extends to the hall across both full widths. Gates and pass are already inside these two rectangles. */
  floor: Rect[];
  /** How many px the hall starts below y 0 (the back rooms, then one open row). */
  shift: number;
  /** Everything staff only: the back rooms, the open row and the staff strip, the hall's full width (the kitchen zone of an apart tavern). */
  zone: Rect;
}

export const ROOM_SHAPES = roomShapeData as RoomShape[];

export function getRoomShape(id: string): RoomShape {
  const s = ROOM_SHAPES.find((x) => x.id === id);
  if (!s) throw new Error(`unknown room shape ${id}`);
  return s;
}

/** The shapes a room of this kind can have. */
export function shapesFor(kind: RoomKind): RoomShape[] {
  return ROOM_SHAPES.filter((s) => s.kind === kind || (s.kind === 'both' && kind !== 'cellar'));
}

/** The shape of a new room (a shop: THE BIG TAVERN, SAVE 92; before that 'square_shop'). A saved room always names its own shape. */
export function defaultShape(kind: RoomKind): string {
  return kind === 'hotel' ? 'square' : kind === 'shop' ? 'tavern_hall' : kind === 'cellar' ? 'cellar_room' : kind;
}

function shapeLevel(shape: string, level: RoomLevel): ShapeLevel {
  const l = getRoomShape(shape).levels[level - 1];
  if (!l) throw new Error(`room shape ${shape} has no level ${level}`);
  return l;
}

/** The floor rectangles of a shape level in px (the data is in cells). A tavern (annex above) has its main floor `mainShiftOf` px lower. */
function levelRects(shape: string, level: RoomLevel, kind?: RoomKind, above = false, apart = false, planV?: Room['planV']): Rect[] {
  const back = kind === 'shop' && apart ? apartRoomsOf(shape, level, planV) : null;
  if (back) {
    const main = shapeLevel(shape, level).rects.map((r) => ({ x: r.x * BUILD_CELL, y: r.y * BUILD_CELL + back.shift, w: r.w * BUILD_CELL, h: r.h * BUILD_CELL }));
    return [...main, ...back.floor];
  }
  const annex = kind === 'shop' ? annexRectOf(shape, level, above) : null;
  const dy = kind === 'shop' && above && annex ? annex.h : 0;
  const main = shapeLevel(shape, level).rects.map((r) => ({ x: r.x * BUILD_CELL, y: r.y * BUILD_CELL + dy, w: r.w * BUILD_CELL, h: r.h * BUILD_CELL }));
  return annex ? [...main, annex] : main;
}

/** The kitchen annex of a tavern shape at a level in px, or null for a shape without one. above = the 19 Nov geometry (on top, y 0), else the old one below. */
export function annexRectOf(shape: string, level: RoomLevel, above = true): Rect | null {
  const s = getRoomShape(shape);
  const r = (above ? s.kitchen : s.kitchenBelow)?.[level - 1];
  return r ? { x: r.x * BUILD_CELL, y: r.y * BUILD_CELL, w: r.w * BUILD_CELL, h: r.h * BUILD_CELL } : null;
}

/**
 * The annex of a room (a tavern only), or null. KITCHEN APART: for an apart tavern this is its whole staff-only back (ApartRooms.zone: brewhouse,
 * kitchen, the open row and the staff strip, the hall's width), so every rule that keeps guests out of the kitchen zone keeps them out of all of it.
 */
export function roomAnnex(room: Room | undefined): Rect | null {
  if (!room || room.kind !== 'shop') return null;
  const back = roomApart(room);
  if (back) return back.zone;
  return annexRectOf(room.shape ?? defaultShape(room.kind), room.level, room.annexAbove === true);
}

/** KITCHEN APART: the back rooms of a shape level in px, or null for a shape without `apart` data. Pure. */
export function apartRoomsOf(shape: string, level: RoomLevel, planV?: Room['planV']): ApartRooms | null {
  const kind = planV === 4 ? 'apartHall' : planV === 3 ? 'apartNook' : 'apart';
  const key = `${shape}:${level}:${kind}`;
  const hit = APART_CACHE.get(key);
  if (hit !== undefined) return hit;
  const out = apartRoomsRaw(shape, level, kind);
  APART_CACHE.set(key, out);
  return out;
}

/** apartRoomsOf per shape and level (the data never changes while the game runs; the floor rules ask for it per cell). */
const APART_CACHE = new Map<string, ApartRooms | null>();

function apartRoomsRaw(shape: string, level: RoomLevel, kind: 'apart' | 'apartNook' | 'apartHall'): ApartRooms | null {
  const s = getRoomShape(shape);
  const d = s[kind]?.[level - 1];
  if (!d) return null;
  const nook = kind !== 'apart';
  const px = (r: Rect): Rect => ({ x: r.x * BUILD_CELL, y: r.y * BUILD_CELL, w: r.w * BUILD_CELL, h: r.h * BUILD_CELL });
  const rooms = nook ? [d.kitchen] : [d.brewhouse, d.kitchen];
  const all = [...rooms, ...d.gates, d.pass];
  const shiftCells = Math.max(...all.map((r) => r.y + r.h));
  const hallW = Math.max(...shapeLevel(shape, level).rects.map((r) => r.x + r.w), ...all.map((r) => r.x + r.w));
  return {
    nook,
    hearthX: d.hearth === undefined ? null : d.hearth * BUILD_CELL,
    brewhouse: px(d.brewhouse),
    kitchen: px(d.kitchen),
    floor: rooms.map((r) => px({ ...r, h: shiftCells - r.y })),
    gates: d.gates.map(px),
    pass: px(d.pass),
    shift: shiftCells * BUILD_CELL,
    zone: { x: 0, y: 0, w: hallW * BUILD_CELL, h: (shiftCells + d.staffRows) * BUILD_CELL },
  };
}

/** KITCHEN APART: the back rooms of a tavern with backRooms 'apart', or null (another room, or the open annex). Pure. */
export function roomApart(room: Pick<Room, 'kind' | 'shape' | 'level'> & { backRooms?: 'apart'; planV?: Room['planV'] } | undefined): ApartRooms | null {
  if (!room || room.kind !== 'shop' || room.backRooms !== 'apart') return null;
  return apartRoomsOf(room.shape ?? defaultShape(room.kind), room.level, room.planV);
}

/** KITCHEN APART: true if a shape has back-room data (a new tavern on it is built apart). */
export function shapeHasApart(shape: string): boolean {
  return (getRoomShape(shape).apart?.length ?? 0) > 0;
}

/** The plan version a new tavern on this shape gets. */
export function newPlanV(shape: string): 3 | 4 {
  return getRoomShape(shape).apartHall ? 4 : 3;
}

/** The hall of the tavern's own shape ('square_shop' before SAVE 92, 'tavern_hall' since): the dressed starter hall. */
export function isTavernHall(room: Pick<Room, 'kind' | 'shape'>): boolean {
  return room.kind === 'shop' && (room.shape === 'square_shop' || room.shape === 'tavern_hall');
}

/** Where the hall's built-in hearth stands on its wall line (px): in the west wall by the front door, or on the back wall (planV 4). */
export function hallHearthSpot(room: Room): { side: 'left' | 'back'; x: number; y: number } {
  const back = roomApart(room);
  if (back && back.hearthX !== null) return { side: 'back', x: back.hearthX, y: back.shift };
  return { side: 'left', x: 0, y: doorY(room) - 2.6 * BUILD_CELL };
}

/** OWNER 30 DEC: the hearth of the big tavern stands this far out of its wall (cells), on a real chimney breast. A hearth in the west wall (older taverns) stays flush: things stand before it. */
export const HEARTH_OUT = 0.6;

/** The floor under that chimney breast: three cells of the row along the back wall. Nobody walks or builds there. Null = the hearth is flush. */
export function hearthBreast(room: Room): Rect | null {
  const s = room.kind === 'shop' ? hallHearthSpot(room) : null;
  if (s?.side !== 'back') return null;
  const first = Math.floor(s.x / BUILD_CELL - 1.1);
  return { x: first * BUILD_CELL, y: s.y, w: 3 * BUILD_CELL, h: BUILD_CELL };
}

/**
 * OWNER 30 DEC (his drawing groter-kelder): what the vault of a cellar with planV 4 is built with, in px: the big stone stair along the left wall and the
 * two great pillars under the beam. Part of the house: nobody walks through, builds or stands there. Empty for every other room.
 */
export function vaultBlockers(room: Pick<Room, 'kind' | 'planV'>): Rect[] {
  if (room.kind !== 'cellar' || room.planV !== 4) return [];
  return VAULT_CELLS.map(([c, r, w, h]) => ({ x: c * BUILD_CELL, y: r * BUILD_CELL, w: w * BUILD_CELL, h: h * BUILD_CELL }));
}
/** [column, row, columns, rows]: the stair, the left and the right pillar. */
const VAULT_CELLS = [[0, 0, 3, 7], [5, 3, 1, 1], [12, 3, 1, 1]] as const;

/** SAVE 93: true where the big stair stands before the wall: a piece hung there would be inside the stone (px along the wall; `lift` = its foot above the floor). */
export function stairHides(room: Pick<Room, 'kind' | 'planV'>, side: 'back' | 'left' | 'right' | 'front', from: number, lift: number): boolean {
  if (room.kind !== 'cellar' || room.planV !== 4) return false;
  if (side === 'back') return from < 2.7 * BUILD_CELL; // the landing is as high as the wall band
  return side === 'left' && lift < 2.16 * BUILD_CELL * Math.min(1, (6.9 - from / BUILD_CELL) / 5.3); // build_cellar.py: STAIR_L, LAND_Z, LAND_H
}

/** The mushroom bed of this cellar: along the left wall, or (planV 4: the stair stands there) along the front. */
export const loamOf = (room: Pick<Room, 'level' | 'planV'>): readonly (readonly [number, number])[] => (room.planV === 4 ? CELLAR_LOAM_FRONT : CELLAR_LOAM_CELLS)[room.level - 1] ?? [];

/** Where a new tavern's start pieces stand: the shape's apartStart for an apart tavern, else its shopStart (px anchors), or undefined. */
export function startSpotsOf(room: Pick<Room, 'shape'> & { backRooms?: 'apart'; planV?: Room['planV'] }): Record<string, Point> | undefined {
  const s = getRoomShape(room.shape);
  if (room.backRooms === 'apart' && room.planV === 4 && s.apartHallStart) return s.apartHallStart;
  if (room.backRooms === 'apart' && room.planV === 3 && s.apartStart) return { ...s.apartStart, ...s.apartNookStart };
  return room.backRooms === 'apart' ? (s.apartStart ?? s.shopStart) : s.shopStart;
}

/** The room where the stoves belong: the apart kitchen room, else the open annex (null: no tavern). */
export function kitchenRoomRect(room: Room | undefined): Rect | null {
  const back = room ? roomApart(room) : null;
  return back ? back.kitchen : roomAnnex(room);
}

/** How many px the main floor of a room starts below y 0: the annex height of a tavern with its kitchen above, else 0. */
export function mainShiftOf(room: Pick<Room, 'kind' | 'shape' | 'level' | 'annexAbove'> & { backRooms?: 'apart'; planV?: Room['planV'] }): number {
  if (room.kind !== 'shop') return 0;
  const back = roomApart(room);
  if (back) return back.shift;
  if (room.annexAbove !== true) return 0;
  return annexRectOf(room.shape ?? defaultShape(room.kind), room.level, true)?.h ?? 0;
}

/** The bounding box of rectangles. */
export function boundsOf(rects: readonly Rect[]): Rect {
  const x0 = Math.min(...rects.map((r) => r.x));
  const y0 = Math.min(...rects.map((r) => r.y));
  const x1 = Math.max(...rects.map((r) => r.x + r.w));
  const y1 = Math.max(...rects.map((r) => r.y + r.h));
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

/** A new room of the given kind, level and shape, with the bare styles (the farm: grass and hedge). */
export function createRoom(id: number, kind: RoomKind, level: RoomLevel, ownerId: number, shape = defaultShape(kind)): Room {
  const above = kind === 'shop';
  // KITCHEN APART (SAVE 56): a new tavern on a shape with back-room data gets the kitchen room and the newest plan (newPlanV).
  const apart = above && shapeHasApart(shape);
  const planV = newPlanV(shape);
  const b = boundsOf(levelRects(shape, level, kind, above, apart, planV));
  return {
    ...(above ? { annexAbove: true } : {}),
    ...(apart ? { backRooms: 'apart' as const, planV } : {}),
    id,
    kind,
    level,
    shape,
    w: b.x + b.w,
    h: b.y + b.h,
    floorStyle: kind === 'farm' || kind === 'lakeside' ? FARM_FLOOR_STYLE : START_FLOOR_STYLE,
    wallStyle: kind === 'farm' || kind === 'lakeside' ? FARM_WALL_STYLE : START_WALL_STYLE,
    blocks: {},
    plants: {},
    drops: [],
    ownerId,
    private: false,
  };
}

/** The same room at another level of its shape (the size follows). */
export function roomAtLevel(room: Room, level: RoomLevel): Room {
  const b = boundsOf(planRects(room.plan) ?? levelRects(room.shape, level, room.kind, room.annexAbove === true, room.backRooms === 'apart', room.planV));
  return { ...room, level, w: b.x + b.w, h: b.y + b.h };
}

/** The floor's rectangles. */
export function floorRects(room: Room): Rect[] {
  return planRects(room.plan) ?? levelRects(room.shape ?? defaultShape(room.kind), room.level, room.kind, room.annexAbove === true, room.backRooms === 'apart', room.planV);
}

/** The floor's bounding box. */
export function floorRect(room: Room): Rect {
  return { x: 0, y: 0, w: room.w, h: room.h };
}

/** The x of the middle of the door. */
export function doorX(room: Room): number {
  return planDoorX(room.plan) ?? shapeLevel(room.shape ?? defaultShape(room.kind), room.level).door.x * BUILD_CELL;
}

/** True if the point lies on the floor (edges count). */
export function pointOnFloor(room: Room, p: Point): boolean {
  return floorRects(room).some((r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h);
}

/** The y of the floor's bottom edge under the door (the lowest floor y at the door's x). */
export function doorY(room: Room): number {
  const x = doorX(room);
  return Math.max(...floorRects(room).filter((r) => x >= r.x && x <= r.x + r.w).map((r) => r.y + r.h));
}

// ---------- The floor as cells (for the walls and borders) ----------

interface Cells {
  cols: number;
  rows: number;
  floor: boolean[];
}

function cells(room: Room): Cells {
  const g = ROOM_GRID;
  const cols = Math.ceil(room.w / g);
  const rows = Math.ceil(room.h / g);
  const floor: boolean[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) floor.push(rectInsideFloor(room, { x: c * g, y: r * g, w: g, h: g }));
  }
  return { cols, rows, floor };
}

const isFloor = (k: Cells, c: number, r: number): boolean => c >= 0 && r >= 0 && c < k.cols && r < k.rows && k.floor[r * k.cols + c] === true;

/** Joins 1-cell-high pieces in a row into runs: [start column, end column) per run. */
function runs(cols: number, on: (c: number) => boolean): [number, number][] {
  const out: [number, number][] = [];
  for (let c = 0; c < cols; c++) {
    if (!on(c)) continue;
    const start = c;
    while (c + 1 < cols && on(c + 1)) c++;
    out.push([start, c + 1]);
  }
  return out;
}

/** The back wall band pieces: WALL_BAND px tall, above every floor edge that faces up. */
export function wallBands(room: Room): Rect[] {
  const k = cells(room);
  const g = ROOM_GRID;
  const out: Rect[] = [];
  for (let r = 0; r < k.rows; r++) {
    for (const [a, b] of runs(k.cols, (c) => isFloor(k, c, r) && !isFloor(k, c, r - 1))) {
      out.push({ x: a * g, y: r * g - WALL_BAND, w: (b - a) * g, h: WALL_BAND });
    }
  }
  return out;
}

/** Kept for the old single-rectangle code: the first (top) wall band piece. */
export function wallBandRect(room: Room): Rect {
  return wallBands(room)[0] ?? { x: 0, y: -WALL_BAND, w: room.w, h: WALL_BAND };
}

/** The door opening: a gap in the border under the bottom edge at the door. */
export function doorRect(room: Room): Rect {
  return { x: doorX(room) - DOOR_WIDTH / 2, y: doorY(room), w: DOOR_WIDTH, h: SIDE_BORDER };
}

/**
 * The thin borders: a 16 px ring around the floor and the wall bands, except above the bands
 * and in the door opening. Inner corners join cleanly (the ring is built from 16 px cells).
 */
export function borderRects(room: Room): Rect[] {
  const g = ROOM_GRID;
  const k = cells(room);
  const bandRows = WALL_BAND / g;
  // Drawn cells (floor and bands) on a grid with a margin around the bounding box.
  const m = bandRows + 1;
  const cols = k.cols + 2 * m;
  const rows = k.rows + 2 * m;
  const drawn = new Array<boolean>(cols * rows).fill(false);
  const floorAt = (c: number, r: number): boolean => isFloor(k, c - m, r - m);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (floorAt(c, r)) drawn[r * cols + c] = true;
    }
  }
  for (const b of wallBands(room)) {
    for (let y = b.y; y < b.y + b.h; y += g) {
      for (let x = b.x; x < b.x + b.w; x += g) drawn[(y / g + m) * cols + (x / g + m)] = true;
    }
  }
  const on = (c: number, r: number): boolean => c >= 0 && r >= 0 && c < cols && r < rows && drawn[r * cols + c] === true;
  const door = doorRect(room);
  const inDoor = (c: number, r: number): boolean => {
    const x = (c - m) * g;
    const y = (r - m) * g;
    return y === door.y && x >= door.x && x + g <= door.x + door.w;
  };
  const ring = (c: number, r: number): boolean =>
    !on(c, r) && !inDoor(c, r) && (on(c - 1, r) || on(c + 1, r) || floorAt(c, r - 1) || floorAt(c - 1, r - 1) || floorAt(c + 1, r - 1));
  const out: Rect[] = [];
  for (let r = 0; r < rows; r++) {
    for (const [a, b] of runs(cols, (c) => ring(c, r))) out.push({ x: (a - m) * g, y: (r - m) * g, w: (b - a) * g, h: g });
  }
  return out;
}

/** The door zone: 2 x 2 cells on the floor just inside the door. Nothing can be placed here. */
export function doorZoneRect(room: Room): Rect {
  return { x: doorX(room) - DOOR_ZONE_W / 2, y: doorY(room) - DOOR_ZONE_H, w: DOOR_ZONE_W, h: DOOR_ZONE_H };
}

/** Everything that is drawn for the room: floor, wall bands and borders. */
export function roomBoundsRect(room: Room): Rect {
  return boundsOf([floorRect(room), ...wallBands(room), ...borderRects(room)]);
}

/** True if rect a lies fully inside rect b (touching the edges counts as inside). */
export function rectInside(a: Rect, b: Rect): boolean {
  return a.x >= b.x && a.y >= b.y && a.x + a.w <= b.x + b.w && a.y + a.h <= b.y + b.h;
}

function overlapArea(a: Rect, b: Rect): number {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? w * h : 0;
}

/**
 * True if the rectangle lies fully inside the floor (the union of its rectangles, which never
 * overlap each other: tested). An empty rectangle counts when its corner is on the floor.
 */
export function rectInsideFloor(room: Room, rect: Rect): boolean {
  const rects = floorRects(room);
  if (rect.w <= 0 || rect.h <= 0) return pointOnFloor(room, rect);
  if (rects.some((r) => rectInside(rect, r))) return true;
  const covered = rects.reduce((a, r) => a + overlapArea(rect, r), 0);
  return Math.abs(covered - rect.w * rect.h) < 1e-6;
}

/** True if two rectangles overlap or share an edge. */
export function rectsTouch(a: Rect, b: Rect): boolean {
  return a.x <= b.x + b.w && b.x <= a.x + a.w && a.y <= b.y + b.h && b.y <= a.y + a.h;
}

/** True if two rectangles overlap with some area (sharing only an edge does not count). */
export function rectsOverlap(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

// ---------- The build grid (step BG1) ----------

/** The cell (column, row) that contains a world point. */
export function cellOf(p: Point): { c: number; r: number } {
  return { c: Math.floor(p.x / BUILD_CELL), r: Math.floor(p.y / BUILD_CELL) };
}

/** The px rectangle of a cell. */
export function cellRectOf(c: number, r: number): Rect {
  return { x: c * BUILD_CELL, y: r * BUILD_CELL, w: BUILD_CELL, h: BUILD_CELL };
}

/** True if the whole cell lies on the floor. */
export function cellOnFloor(room: Room, c: number, r: number): boolean {
  return rectInsideFloor(room, cellRectOf(c, r));
}

/** Every floor cell of the room, row by row. */
export function floorCellList(room: Room): { c: number; r: number }[] {
  const out: { c: number; r: number }[] = [];
  for (let r = 0; r < Math.ceil(room.h / BUILD_CELL); r++) {
    for (let c = 0; c < Math.ceil(room.w / BUILD_CELL); c++) if (cellOnFloor(room, c, r)) out.push({ c, r });
  }
  return out;
}

/** True if the cell lies in the tavern's kitchen annex (KITCHEN APART: in the brewhouse, the kitchen, a gate or the pass; the staff strip is hall floor). */
export function cellInAnnex(room: Room, c: number, r: number): boolean {
  const back = roomApart(room);
  if (back) {
    const p = { x: c * BUILD_CELL + 1, y: r * BUILD_CELL + 1 };
    return back.floor.some((q) => p.x >= q.x && p.x < q.x + q.w && p.y >= q.y && p.y < q.y + q.h);
  }
  const a = roomAnnex(room);
  return a !== null && c * BUILD_CELL >= a.x && c * BUILD_CELL < a.x + a.w && r * BUILD_CELL >= a.y && r * BUILD_CELL < a.y + a.h;
}

/** The floor style id of one cell (a painted one, else the room's floor style). The tavern's kitchen annex always has stone tiles (owner 18 Nov). */
export function floorStyleAt(room: Room, c: number, r: number): string {
  if (cellInAnnex(room, c, r)) return KITCHEN_FLOOR_STYLE;
  return room.floorCells?.[`${c},${r}`] ?? room.floorStyle;
}

/** The style that covers most floor cells (used for the shop's appeal). */
export function dominantFloorStyle(room: Room): string {
  if (!room.floorCells) return room.floorStyle;
  const count = new Map<string, number>();
  for (const { c, r } of floorCellList(room)) {
    if (cellInAnnex(room, c, r)) continue; // the annex always has its own stone floor
    const id = floorStyleAt(room, c, r);
    count.set(id, (count.get(id) ?? 0) + 1);
  }
  let best = room.floorStyle;
  let bestN = -1;
  for (const [id, n] of count) {
    if (n > bestN || (n === bestN && id === room.floorStyle)) {
      best = id;
      bestN = n;
    }
  }
  return best;
}

/**
 * Paints the floor cells of a rectangle of cells (inclusive corners, any order) with a style.
 * Cells that are not floor are skipped. Painting the room's own floor style clears the cell.
 * Returns the room unchanged when nothing on the floor is in the rectangle.
 */
export function paintFloorCells(room: Room, a: { c: number; r: number }, b: { c: number; r: number }, styleId: string): Room {
  const painted: Record<string, string> = { ...room.floorCells };
  let any = false;
  for (let r = Math.min(a.r, b.r); r <= Math.max(a.r, b.r); r++) {
    for (let c = Math.min(a.c, b.c); c <= Math.max(a.c, b.c); c++) {
      if (!cellOnFloor(room, c, r) || cellInAnnex(room, c, r)) continue; // the kitchen annex keeps its stone floor
      any = true;
      if (styleId === room.floorStyle) delete painted[`${c},${r}`];
      else painted[`${c},${r}`] = styleId;
    }
  }
  if (!any) return room;
  const { floorCells: _old, ...rest } = room;
  return Object.keys(painted).length > 0 ? { ...rest, floorCells: painted } : rest;
}

/** The whole floor in one style: clears every painted cell. */
export function paintWholeFloor(room: Room, styleId: string): Room {
  const { floorCells: _old, ...rest } = room;
  return { ...rest, floorStyle: styleId };
}

// ---------- Blocks (step BG5) ----------

/** The key of a cell in Room.blocks. */
export function blockKey(c: number, r: number): string {
  return `${c},${r}`;
}

/** The blocks stacked in a cell, bottom first (empty = none). */
export function blockStack(room: Room, c: number, r: number): readonly BlockCell[] {
  return room.blocks[blockKey(c, r)] ?? [];
}

/** The block on TOP of the stack in a cell (the one a punch hits), or null. */
export function blockInCell(room: Room, c: number, r: number): BlockCell | null {
  const s = blockStack(room, c, r);
  return s.length > 0 ? s[s.length - 1]! : null;
}

/** Every block of the room with its cell and its level in the stack (0 = bottom), bottom first. */
export function blockList(room: Room): { c: number; r: number; block: BlockCell; level: number }[] {
  return Object.entries(room.blocks).flatMap(([k, stack]) => {
    const [c, r] = k.split(',').map(Number) as [number, number];
    return stack.map((block, level) => ({ c, r, block, level }));
  });
}

/** The plant growing in a cell, or null. */
export function plantInCell(room: Room, c: number, r: number): Plant | null {
  return room.plants[blockKey(c, r)] ?? null;
}

/** Every plant of the room with its cell. */
export function plantList(room: Room): { c: number; r: number; plant: Plant }[] {
  return Object.entries(room.plants).map(([k, plant]) => {
    const [c, r] = k.split(',').map(Number) as [number, number];
    return { c, r, plant };
  });
}

/** The cells of the blocks and the plants, as rectangles: they block walking (a plant is a small block). */
export function blockRects(room: Room): Rect[] {
  return [...Object.keys(room.blocks).map((k) => { const [c, r] = k.split(',').map(Number) as [number, number]; return cellRectOf(c, r); }), ...plantList(room).map((p) => cellRectOf(p.c, p.r))];
}

