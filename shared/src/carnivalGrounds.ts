// L2c THE CARNIVAL GROUNDS (owner L14): the fair field beside the town as a DATA ROOM (like the castle square: negative id, never saved).
// Pure layout only: the room, its pieces (booths, fence, the gate while closed, the sign post), the nav grid, where you arrive, the road
// back to town, and which TOWN EXIT leads here (stalls.json square.town.exits, the exit with to 'carnival': data, easy to move).
// The 3D look is client/src/three/carnival/. No time, no rng: `open` is passed in (carnival.ts isCarnivalOpen).
import data from '../data/carnival.json';
import { BUILD_CELL, CARNIVAL_ROOM_ID, SQUARE_H, SQUARE_W } from './config.ts';
import { getFurnitureType, poseAtCell, roomBlockers, type FurnitureLookup } from './furniture.ts';
import { buildNavGrid, findPath, type NavGrid } from './nav.ts';
import { ROOM_SHAPES, type Room, type RoomKind, type RoomShape } from './room.ts';
import type { PaletteName } from './palette.ts';
import { TOWN, type TownExit } from './square.ts';
import type { Facing, FurnitureItem, FurnitureType, Point, Rect } from './types.ts';

export type CarnivalGameId = 'darts' | 'claw' | 'bard_beat' | 'mug_tower' | 'bowling';
export const CARNIVAL_GAME_IDS: readonly CarnivalGameId[] = ['darts', 'claw', 'bard_beat', 'mug_tower', 'bowling'];

export interface CarnivalBooth {
  id: string;
  game: CarnivalGameId;
  name: string;
  keeper: string;
  blurb: string;
  col: number;
  row: number;
  /** The tent's two stripe colours. */
  tent: [PaletteName, PaletteName];
  /** False = still setting up: drawn covered, no game. */
  open: boolean;
}

export interface CarnivalData {
  w: number;
  h: number;
  floorStyle: string;
  wallStyle: string;
  door: number;
  arrival: { col: number; row: number };
  exit: { col: number; row: number; w: number; h: number };
  gate: { col: number; row: number };
  sign: { col: number; row: number };
  fences: { col: number; row: number }[];
  path: { c: number; r: number; w: number; h: number }[];
  types: { id: string; name: string; w: number; d: number }[];
  booths: CarnivalBooth[];
  prizeBooth: { id: string; name: string; keeper: string; col: number; row: number; tent: [PaletteName, PaletteName] };
}

export const CARNIVAL = data as unknown as CarnivalData;
export const CARNIVAL_BOOTHS: readonly CarnivalBooth[] = CARNIVAL.booths;
export const CARNIVAL_PRIZE_BOOTH_ID = CARNIVAL.prizeBooth.id;

export const getCarnivalBooth = (id: string): CarnivalBooth | null => CARNIVAL_BOOTHS.find((b) => b.id === id) ?? null;
export const isCarnivalRoomId = (id: number): boolean => id === CARNIVAL_ROOM_ID;

// ---------- local piece types (never in a bag or the catalog) ----------

const TYPES = new Map<string, FurnitureType>(
  CARNIVAL.types.map((t) => [
    t.id,
    {
      id: t.id, name: t.name, icon: { shape: 'table', colors: ['crimson', 'cream'] }, category: 'square', theme: 'tavern', placeIn: 'hotel', appeal: 0,
      w: t.w * BUILD_CELL, d: t.d * BUILD_CELL, height: 80, blocks: true, sittable: false, surface: false, onSurface: false, wall: false,
      facings: ['down'], standPoint: { dx: 0, dy: 24 }, seats: [], baseValue: 1, rank: 'common', inCatalog: false,
    } as unknown as FurnitureType,
  ]),
);
export const isCarnivalType = (typeId: string): boolean => TYPES.has(typeId);
/** Carnival types first, then the furniture registry. */
export const carnivalLookup: FurnitureLookup = (typeId) => TYPES.get(typeId) ?? getFurnitureType(typeId);
const cellsOf = (typeId: string): { w: number; d: number } => {
  const t = TYPES.get(typeId)!;
  return { w: t.w / BUILD_CELL, d: t.d / BUILD_CELL };
};

// ---------- the room ----------

function ensureShape(): void {
  if (ROOM_SHAPES.some((s) => s.id === 'carnival_grounds')) return;
  const level = { rects: [{ x: 0, y: 0, w: CARNIVAL.w, h: CARNIVAL.h }], door: { x: CARNIVAL.door } };
  const shape: RoomShape = { id: 'carnival_grounds', name: 'Carnival Grounds', kind: 'public' as unknown as RoomKind, levels: [level, level, level] };
  ROOM_SHAPES.push(shape);
}

/** The grounds room (kind 'hotel' like the other public rooms; nothing of yours lives there). */
export function carnivalRoom(): Room {
  ensureShape();
  return {
    id: CARNIVAL_ROOM_ID, kind: 'hotel', level: 1, shape: 'carnival_grounds', w: CARNIVAL.w * BUILD_CELL, h: CARNIVAL.h * BUILD_CELL,
    floorStyle: CARNIVAL.floorStyle, wallStyle: CARNIVAL.wallStyle, blocks: {}, plants: {}, drops: [], ownerId: 0, private: false,
  };
}

export interface CarnivalScene {
  place: 'carnival';
  room: Room;
  /** The fair is open: the gate piece is not in `items` (you walk through). */
  open: boolean;
  items: FurnitureItem[];
}

const GATE_UID = -4100;
export const carnivalBoothUid = (id: string): number => (id === CARNIVAL_PRIZE_BOOTH_ID ? -4050 : -4000 - CARNIVAL_BOOTHS.findIndex((b) => b.id === id));

/** The scene: the booths, the prize booth, the fence, the sign post and (only while CLOSED) the shut gate. */
export function carnivalScene(open: boolean): CarnivalScene {
  const room = carnivalRoom();
  const items: FurnitureItem[] = [];
  const add = (uid: number, typeId: string, col: number, row: number): void => {
    const p = poseAtCell(carnivalLookup(typeId), 'down' as Facing, col, row);
    items.push({ uid, typeId, ownerId: 0, roomId: room.id, x: p.x, y: p.y, facing: 'down', onItemUid: null });
  };
  for (const b of CARNIVAL_BOOTHS) add(carnivalBoothUid(b.id), 'carnival_booth', b.col, b.row);
  add(carnivalBoothUid(CARNIVAL_PRIZE_BOOTH_ID), 'carnival_prize_booth', CARNIVAL.prizeBooth.col, CARNIVAL.prizeBooth.row);
  CARNIVAL.fences.forEach((f, i) => add(-4200 - i, 'carnival_fence', f.col, f.row));
  add(-4300, 'carnival_sign', CARNIVAL.sign.col, CARNIVAL.sign.row);
  if (!open) add(GATE_UID, 'carnival_gate', CARNIVAL.gate.col, CARNIVAL.gate.row);
  return { place: 'carnival', room, open, items };
}

/** The pieces the room view may draw: none (everything here is a local type drawn by the carnival's own world). */
export const carnivalViewItems = (scene: CarnivalScene): FurnitureItem[] => scene.items.filter((i) => !isCarnivalType(i.typeId));

export function carnivalGrid(scene: CarnivalScene): NavGrid {
  return buildNavGrid(scene.room, roomBlockers(scene.room, scene.items, carnivalLookup));
}

export function carnivalPath(scene: CarnivalScene, from: Point, to: Point, grid = carnivalGrid(scene)): Point[] | null {
  return findPath(grid, from, to);
}

const cellCentre = (c: number, r: number): Point => ({ x: c * BUILD_CELL + BUILD_CELL / 2, y: r * BUILD_CELL + BUILD_CELL / 2 });
const cellRect = (c: number, r: number, w: number, h: number): Rect => ({ x: c * BUILD_CELL, y: r * BUILD_CELL, w: w * BUILD_CELL, h: h * BUILD_CELL });
const inRect = (p: Point, r: Rect): boolean => p.x >= r.x && p.x < r.x + r.w && p.y >= r.y && p.y < r.y + r.h;

/** Where you arrive from the town: on the road in the forecourt, facing the gate. */
export function carnivalArrival(): Point {
  return { x: CARNIVAL.arrival.col * BUILD_CELL + BUILD_CELL / 2, y: CARNIVAL.arrival.row * BUILD_CELL };
}

/** The road back to town (the west edge of the road): stepping on it walks you back. */
export const carnivalExitRect = (): Rect => cellRect(CARNIVAL.exit.col, CARNIVAL.exit.row, CARNIVAL.exit.w, CARNIVAL.exit.h);
export const onCarnivalExit = (p: Point): boolean => inRect(p, carnivalExitRect());

/** The gate's footprint (px) and the cell in front of it on the forecourt side. */
export const carnivalGateRect = (): Rect => cellRect(CARNIVAL.gate.col, CARNIVAL.gate.row, 1, cellsOf('carnival_gate').d);
export const carnivalGateFront = (): Point => ({ x: (CARNIVAL.gate.col - 1) * BUILD_CELL + BUILD_CELL / 2, y: (CARNIVAL.gate.row + 1) * BUILD_CELL });
/** True behind the fence (the fair itself); false on the forecourt. */
export const insideCarnival = (p: Point): boolean => p.x >= (CARNIVAL.gate.col + 1) * BUILD_CELL;

/** A booth's footprint in px ('prizes' = the prize booth). */
export function carnivalBoothRect(id: string): Rect | null {
  if (id === CARNIVAL_PRIZE_BOOTH_ID) return cellRect(CARNIVAL.prizeBooth.col, CARNIVAL.prizeBooth.row, cellsOf('carnival_prize_booth').w, cellsOf('carnival_prize_booth').d);
  const b = getCarnivalBooth(id);
  return b ? cellRect(b.col, b.row, cellsOf('carnival_booth').w, cellsOf('carnival_booth').d) : null;
}

/** Where a player stands to talk at a booth: the middle cell in front of its counter. */
export function carnivalBoothFront(id: string): Point | null {
  const r = carnivalBoothRect(id);
  if (!r) return null;
  const cols = r.w / BUILD_CELL;
  return cellCentre(r.x / BUILD_CELL + Math.floor((cols - 1) / 2), (r.y + r.h) / BUILD_CELL);
}

/** True when a cell lies on a trodden path (the 3D ground lays straw-coloured earth there). */
export function carnivalPathCell(c: number, r: number): boolean {
  return CARNIVAL.path.some((x) => c >= x.c && c < x.c + x.w && r >= x.r && r < x.r + x.h);
}

// ---------- the town side: which exit leads here ----------

/** The town exit that leads to the carnival (data), or null when no exit names it. */
export function carnivalTownExit(): TownExit | null {
  return TOWN.exits.find((e) => e.to === CARNIVAL_EXIT_TO) ?? null;
}

/** The `to` value (stalls.json town.exits) that marks the road to the grounds. */
export const CARNIVAL_EXIT_TO = 'carnival';

/** The cells of a town exit just inside the town edge (px). A side road is 2 cells wide. */
export function townExitCells(e: Pick<TownExit, 'col' | 'row' | 'dir'>): Rect {
  if (e.dir === 'right') return cellRect(SQUARE_W - 1, e.row - 1, 1, 2);
  if (e.dir === 'left') return cellRect(0, e.row - 1, 1, 2);
  if (e.dir === 'down') return cellRect(e.col - 1, SQUARE_H - 1, 2, 1);
  return cellRect(e.col - 1, 0, 2, 1);
}

/** The cells of the carnival's exit just inside the town edge (px): stepping on them walks you to the grounds. */
export function carnivalTownExitRect(): Rect | null {
  const e = carnivalTownExit();
  return e ? townExitCells(e) : null;
}

export function onCarnivalTownExit(p: Point): boolean {
  const r = carnivalTownExitRect();
  return !!r && inRect(p, r);
}

/** Where you stand in town when you come back from the grounds: three cells in from that exit, on its road. */
export function carnivalTownArrival(): Point | null {
  const e = carnivalTownExit();
  const r = carnivalTownExitRect();
  if (!e || !r) return null;
  const mid = { x: r.x + r.w / 2, y: r.y + r.h / 2 };
  const step = 3 * BUILD_CELL;
  if (e.dir === 'right') return { x: mid.x - step, y: mid.y };
  if (e.dir === 'left') return { x: mid.x + step, y: mid.y };
  if (e.dir === 'down') return { x: mid.x, y: mid.y - step };
  return { x: mid.x, y: mid.y + step };
}
