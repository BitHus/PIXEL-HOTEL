// SQ10 THE CASTLE GREAT HALL (docs/PLAN-SQUARE-POLISH.md SQ10): the castle's inside as a DATA room (like the square, the carnival and the
// Grand Hotel lobby: negative id, never saved). Walk through the castle gate at the top of the square into a warm hall: the hearth, the dais
// with two thrones (decor, SQ-Q5), long tables with benches (sit), the STEWARD (Quests), the great NOTICE BOARD (cravings + your requests)
// with the ERRAND post, the HERALD (festivals and events) and the stamp LECTERN (the Book). Every one of them opens a panel that already
// exists; nothing here pays, sells or times anything (SQ-Q4). Pure: layout, nav, the doors, who opens what, and castleView (which ones
// have something for you), all from plain data passed in. The 3D is client/src/three/castle/.
import data from '../data/castle.json';
import { BUILD_CELL, CASTLE_HALL_ENABLED, CASTLE_ROOM_ID, DOOR_ZONE_H } from './config.ts';
import { townExitCells } from './carnivalGrounds.ts';
import { getFurnitureType, poseAtCell, roomBlockers, type FurnitureLookup } from './furniture.ts';
import { buildNavGrid, findPath, type NavGrid } from './nav.ts';
import { ROOM_SHAPES, doorX, doorY, doorZoneRect, type Room, type RoomKind, type RoomShape } from './room.ts';
import { TOWN } from './square.ts';
import type { StageId } from './staging.ts';
import type { Facing, FurnitureItem, FurnitureType, Point, Rect } from './types.ts';
import type { LobbyLook } from './grandHotel.ts';

/** What a tap on a hall piece or person opens (an existing panel each; nothing new). */
export type CastleOpens = 'quests' | 'board' | 'errand' | 'herald' | 'book';
export const CASTLE_OPENS: readonly CastleOpens[] = ['quests', 'board', 'errand', 'herald', 'book'];

interface CastleTypeSpec {
  id: string;
  name: string;
  w: number;
  d: number;
  height: number;
  opens?: CastleOpens;
  stage?: StageId;
  /** A seat piece (the hall benches): its facings and seats, as a registered bench. */
  facings?: Facing[];
  seats?: FurnitureType['seats'];
}
interface CastleItemSpec {
  typeId: string;
  col: number;
  row: number;
  facing?: Facing;
}
/** One person of the hall (looks only): where (cells, may be half cells), which way it faces, what it opens, what it says when tapped. */
export interface CastleFigure {
  id: string;
  name: string;
  role: string;
  col: number;
  row: number;
  face: Facing;
  opens?: CastleOpens;
  look: LobbyLook;
  lines: string[];
}

interface CastleData {
  w: number;
  h: number;
  door: number;
  floorStyle: string;
  wallStyle: string;
  types: CastleTypeSpec[];
  items: CastleItemSpec[];
  fronts: Record<string, { col: number; row: number }>;
  figures: CastleFigure[];
  lines: Record<'throne' | 'hearth' | 'armor' | 'noErrand' | 'noEvent' | 'bookLater', string>;
}

export const CASTLE = data as unknown as CastleData;
export const CASTLE_FIGURES: readonly CastleFigure[] = CASTLE.figures;
export const CASTLE_LINES: Readonly<CastleData['lines']> = CASTLE.lines;
/** Longest thing a hall figure says (a bubble at reading pace). */
export const CASTLE_LINE_MAX = 56;

/** THE FLAG for this page: ?hall=1 / ?hall=0 (or ?castle=) win, else the kill switch. */
export function castleOnOf(query: string | null, flag: boolean = CASTLE_HALL_ENABLED): boolean {
  if (query === '1' || query === 'on' || query === 'true') return true;
  if (query === '0' || query === 'off' || query === 'false') return false;
  return flag;
}

// ---------- hall-only piece types (never in a bag, the catalog, the Book or a save) ----------

const TYPES = new Map<string, FurnitureType>(
  CASTLE.types.map((t) => [
    t.id,
    {
      id: t.id, name: t.name, icon: { shape: 'table', colors: ['slate', 'gold'] }, category: 'square', theme: 'tavern', placeIn: 'hotel', appeal: 0,
      w: t.w * BUILD_CELL, d: t.d * BUILD_CELL, height: t.height, blocks: true, sittable: (t.seats?.length ?? 0) > 0, surface: false, onSurface: false, wall: false,
      facings: t.facings ?? ['down'], standPoint: { dx: 0, dy: 24 }, seats: t.seats ?? [], baseValue: 1, rank: 'common', inCatalog: false,
    } as unknown as FurnitureType,
  ]),
);
const SPECS = new Map(CASTLE.types.map((t) => [t.id, t]));
export const isCastleType = (typeId: string): boolean => TYPES.has(typeId);
/** Hall types first, then the furniture registry (pass it to roomBlockers / the read-only guard). */
export const castleLookup: FurnitureLookup = (typeId) => TYPES.get(typeId) ?? getFurnitureType(typeId);
export const isCastleRoomId = (id: number): boolean => id === CASTLE_ROOM_ID;

/** What a tap on this piece opens (null = decor), and the staged step it waits for (null = always there). */
export const castleOpensOf = (typeId: string): CastleOpens | null => SPECS.get(typeId)?.opens ?? null;
export const castleStageOf = (typeId: string): StageId | null => SPECS.get(typeId)?.stage ?? null;

// ---------- the room ----------

function ensureShape(): void {
  if (ROOM_SHAPES.some((s) => s.id === 'castle_hall')) return;
  const level = { rects: [{ x: 0, y: 0, w: CASTLE.w, h: CASTLE.h }], door: { x: CASTLE.door } };
  const shape: RoomShape = { id: 'castle_hall', name: 'The great hall', kind: 'public' as unknown as RoomKind, levels: [level, level, level] };
  ROOM_SHAPES.push(shape);
}

/** The hall room (kind 'hotel' like the other public rooms; nothing of yours lives there). */
export function castleRoom(): Room {
  ensureShape();
  return {
    id: CASTLE_ROOM_ID, kind: 'hotel', level: 1, shape: 'castle_hall', w: CASTLE.w * BUILD_CELL, h: CASTLE.h * BUILD_CELL,
    floorStyle: CASTLE.floorStyle, wallStyle: CASTLE.wallStyle, blocks: {}, plants: {}, drops: [], ownerId: 0, private: false,
  };
}

export interface CastleScene {
  place: 'castle';
  room: Room;
  /** Every piece, hall types and registered furniture alike (negative, stable uids). */
  items: FurnitureItem[];
}

/** The uid of the n-th piece of the data (stable, negative). */
export const castleUid = (n: number): number => -5000 - n;

/**
 * The hall's pieces. `open` = the staged steps open for this save (null = everything, an older save): a piece that waits for a step
 * (the stamp lectern waits for the Book) is left out until it opens.
 */
export function castleScene(open: readonly StageId[] | null = null): CastleScene {
  const room = castleRoom();
  const items: FurnitureItem[] = [];
  CASTLE.items.forEach((s, n) => {
    const stage = castleStageOf(s.typeId);
    if (stage && open && !open.includes(stage)) return;
    const facing = s.facing ?? 'down';
    const p = poseAtCell(castleLookup(s.typeId), facing, s.col, s.row);
    items.push({ uid: castleUid(n), typeId: s.typeId, ownerId: 0, roomId: room.id, x: p.x, y: p.y, facing, onItemUid: null });
  });
  return { place: 'castle', room, items };
}

/** The pieces the room view draws: registered ones only (none today: every hall piece, tables and benches too, is drawn by the hall's own 3D). */
export const castleViewItems = (scene: CastleScene): FurnitureItem[] => scene.items.filter((i) => !isCastleType(i.typeId));

export function castleGrid(scene: CastleScene): NavGrid {
  return buildNavGrid(scene.room, roomBlockers(scene.room, scene.items, castleLookup));
}

export function castlePath(scene: CastleScene, from: Point, to: Point, grid = castleGrid(scene)): Point[] | null {
  return findPath(grid, from, to);
}

/** Seats in the hall (every seat of every piece: the hall benches). */
export function castleSeats(scene: CastleScene): number {
  return scene.items.reduce((n, i) => n + castleLookup(i.typeId).seats.length, 0);
}

const cellCentre = (c: number, r: number): Point => ({ x: c * BUILD_CELL + BUILD_CELL / 2, y: r * BUILD_CELL + BUILD_CELL / 2 });
const inRect = (p: Point, r: Rect): boolean => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;

/** Where you stand coming in through the gate: one cell clear above the door zone, facing the dais. */
export function castleArrival(): Point {
  const room = castleRoom();
  return { x: doorX(room), y: doorY(room) - DOOR_ZONE_H - BUILD_CELL / 2 };
}

/** The hall's door (its door zone, bottom centre): stepping onto it walks you back out onto the square. */
export const castleExitRect = (): Rect => doorZoneRect(castleRoom());
export const onCastleExit = (p: Point): boolean => inRect(p, castleExitRect());

/** Where you stand to use a piece (the cell in front of it), or null for decor. */
export function castleFront(typeId: string): Point | null {
  const f = CASTLE.fronts[typeId];
  return f ? cellCentre(f.col, f.row) : null;
}

/** Where a figure stands (px; half cells allowed). */
export const castleFigureAt = (f: Pick<CastleFigure, 'col' | 'row'>): Point => ({ x: f.col * BUILD_CELL + BUILD_CELL / 2, y: f.row * BUILD_CELL + BUILD_CELL / 2 });
export const castleFigure = (id: string): CastleFigure | null => CASTLE_FIGURES.find((f) => f.id === id) ?? null;

/** The n-th thing a figure says when tapped (in order, round again); '' when it has none. */
export function castleLine(id: string, n: number): string {
  const lines = castleFigure(id)?.lines ?? [];
  if (lines.length === 0) return '';
  return lines[((Math.trunc(n) % lines.length) + lines.length) % lines.length]!;
}

/** The piece a figure works at (the steward at her desk, the herald at his stand), for the walk-to spot. */
export function castleFigureDesk(id: string): string | null {
  const f = castleFigure(id);
  if (!f?.opens) return null;
  return CASTLE.types.find((t) => t.opens === f.opens)?.id ?? null;
}

// ---------- the square side: the castle gate ----------

/** The castle gate's cells just inside the town's north wall (px): stepping on them walks you into the hall (the north exit of the data). */
export function castleGateRect(): Rect | null {
  const e = TOWN.exits.find((x) => x.id === 'north');
  return e ? townExitCells(e) : null;
}

export function onCastleGate(p: Point): boolean {
  const r = castleGateRect();
  return !!r && p.x >= r.x && p.x < r.x + r.w && p.y >= r.y && p.y < r.y + r.h;
}

/** Where you stand on the square coming out of the hall: two cells below the gate, on Castle walk. */
export function castleSquareArrival(): Point | null {
  const r = castleGateRect();
  return r ? { x: r.x + r.w / 2, y: r.y + r.h + 2 * BUILD_CELL - BUILD_CELL / 2 } : null;
}

/** The middle of the gate (px): a tap on the gate walks there. */
export function castleGateMid(): Point | null {
  const r = castleGateRect();
  return r ? { x: r.x + r.w / 2, y: r.y + r.h / 2 } : null;
}

// ---------- what has something for you (read only: dots over the steward, the board, the herald) ----------

/** Plain facts the API reads from its own getters (no clock inside: the caller already asked with the time it has). */
export interface CastleFacts {
  /** Staged steps open now (null = everything: an older save, or staging off). */
  open: readonly StageId[] | null;
  /** Quest rows ready to take (QuestBoard.ready). */
  questsReady: number;
  /** A commission request you can hand in now (from the bag, at your tavern's board). */
  requestReady: boolean;
  /** Today's errand is on offer. */
  errand: boolean;
  /** A festival dresses the square today, or a seasonal event card runs or waits to be taken. */
  event: boolean;
}

/** One thing in the hall: shown at all, and whether it has something for you (a small dot). No numbers of time, no rewards. */
export interface CastleSpot {
  shown: boolean;
  ready: boolean;
}

export interface CastleView {
  steward: CastleSpot;
  board: CastleSpot;
  errand: CastleSpot;
  herald: CastleSpot;
  lectern: CastleSpot;
}

const isOpen = (open: readonly StageId[] | null, id: StageId): boolean => open === null || open.includes(id);

/** THE RULE: which hall things show and which have something for you. Informs only (a dot), never pays, never counts down. */
export function castleView(f: CastleFacts): CastleView {
  return {
    steward: { shown: true, ready: f.questsReady > 0 },
    // The board shows cravings and your requests (each by its own stage inside the panel) and the house rules: always there.
    board: { shown: true, ready: isOpen(f.open, 'commissions') && f.requestReady },
    errand: { shown: true, ready: f.errand },
    herald: { shown: true, ready: f.event },
    lectern: { shown: isOpen(f.open, 'book'), ready: false },
  };
}
