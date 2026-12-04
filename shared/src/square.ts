// THE CASTLE SQUARE (docs/PLAN-CASTLE-SQUARE.md, owner L3 3 Dec): a small walled market square with stalls and their NPC sellers.
// CS1 = the square room + The Seed Barrow + Plank & Peg (the other six stand covered), behind CASTLE_SQUARE_ENABLED.
// Pure: no Date.now, no Math.random. The square is DATA (shared/data/stalls.json): a public room (negative id, never saved, never in
// GameState.rooms) like the Grand Hotel lobby. A stall NEVER has its own prices: every row reads the catalog's own price function, and
// buying goes through the existing GameAPI buys (buyCatalog, buySeeds, ...) with their ledger reasons, so quests, the Book, xp and every
// balance gate count exactly as today. Nothing here is stored (no SAVE bump), nothing here pays (the square is a sink only).

import stallData from '../data/stalls.json';
import { getBlockType } from './blockTypes.ts';
import { getClothing, hatCatalogPrice, HATS } from './clothing.ts';
import { BUILD_CELL, SQUARE_FIXED_MAX, SQUARE_FRONT_TABLE, SQUARE_H, SQUARE_OPEN_SLICE, SQUARE_ROOM_ID, SQUARE_W } from './config.ts';
import { blockPrice, catalogBlocks, catalogPrice, catalogTypes } from './economy.ts';
import { seedsForSale } from './farm.ts';
import { getFurnitureType, poseAtCell, roomBlockers, type FurnitureLookup } from './furniture.ts';
import type { GameState } from './gameState.ts';
import { GEAR_TYPES } from './gear.ts';
import { getMaterialType } from './materials.ts';
import { dayCounts, dayLeft } from './stallCap.ts';
import { buildNavGrid, findPath, type NavGrid } from './nav.ts';
import { PACK_TYPES } from './packs.ts';
import { ROOM_SHAPES, type Room, type RoomKind, type RoomShape } from './room.ts';
import type { SquareFestival } from './squareFestival.ts';
import type { SquareBoard } from './squareLife.ts';
import { STYLE_TYPES, stylePrice } from './styles.ts';
import type { Facing, FurnitureItem, FurnitureType, Point, Rank, Rect } from './types.ts';

export type StallId = 'seed_barrow' | 'plank_peg' | 'hoop_stave' | 'chip_chisel' | 'loose_thread' | 'square_anvil' | 'odd_shelf' | 'parcel_counter' | 'hook_kettle' | 'tinker_rack' | 'bolt_bobbin';
/** What a stall row is: the GameAPI buy it goes through follows from it (seeds = buySeeds, furniture = buyCatalog, ...). */
export type GoodsKind = 'seeds' | 'furniture' | 'blocks' | 'styles' | 'hats' | 'gear' | 'packs';

export interface SellSpec {
  kind: GoodsKind;
  categories?: string[];
  ids?: string[];
}

export interface StallDef {
  id: StallId;
  /** The hanging sign's words. */
  sign: string;
  /** Palette name of the awning. */
  awning: string;
  /** The CS slice that opens it; later ones stand covered. */
  slice: number;
  seller: { name: string; role: string; line: string };
  /** The stall's TOP-LEFT cell (3 x 2 cells; customers stand in the row below). */
  cell: { c: number; r: number };
  sells: SellSpec[];
  opens?: 'forge' | 'packs';
  /** CS3 (Q4): the stall's FIXED rows ("Always here", at most SQUARE_FIXED_MAX ids of its own goods); the rest rotates as ONE weekly row.
   * A stall without it keeps the CS2 front table (a weekly spotlight of SQUARE_FRONT_TABLE). */
  fixed?: string[];
}

/** One good at a stall: everything the panel shows, priced by the catalog's own rule. */
export interface StallRow {
  kind: GoodsKind;
  /** The id the buy call takes (styles: "floor:wood_planks"). */
  id: string;
  name: string;
  price: number;
  rank: Rank;
  /** How many the player has now (bag pieces, seeds, potions; 1 for an unlocked hat or style). */
  owned: number;
  canAfford: boolean;
  /** Hats and styles: already yours (cannot be bought twice). */
  have: boolean;
  /** CS3 soft day cap (stallCap.ts): how many more you may buy today, or null (never capped: basics and one-time goods). */
  dayLeft: number | null;
}

export interface StallView {
  id: StallId;
  sign: string;
  awning: string;
  seller: { name: string; role: string; line: string };
  open: boolean;
  opens: 'forge' | 'packs' | null;
  /** This week's front table (a weekly spotlight, frontTable). Empty when closed. */
  front: StallRow[];
  /** Next week's front table (shown so nothing is a surprise or missed). Empty when closed. */
  next: StallRow[];
  /** Everything the stall sells (always complete). Empty when closed. */
  rows: StallRow[];
  /** CS3 (Q4) stalls with fixed rows: the fixed rows ("Always here"); empty for a front-table stall or when closed. */
  fixed: StallRow[];
  /** CS3: this week's ONE rotating row and next week's (null when every good is fixed). */
  weekly: StallRow | null;
  nextWeekly: StallRow | null;
  /** CS5 THE ODD SHELF (squareShelf.ts): this week's shelf of other stalls' goods (normal prices, a spotlight only) and next week's names.
   * Empty at every other stall. */
  odd?: OddRow[];
  nextOdd?: string[];
}

/** CS5: a good on the Odd Shelf, with the stall it always sells at. */
export interface OddRow extends StallRow {
  from: StallId;
  fromSign: string;
}

export interface SquareView {
  stalls: StallView[];
  gems: number;
  /** The notice board (CS2, squareLife.ts squareBoard). */
  board: SquareBoard;
  /** CS7 SQUARE EVENTS: the festival dressing of the day (squareFestival.ts), null = the plain square. Looks only. */
  festival: SquareFestival | null;
}

export interface SquareScene {
  place: 'square';
  room: Room;
  /** Every piece: the stalls, the well, the board (local types) and the registered benches. Negative, stable uids. */
  items: FurnitureItem[];
}

interface ItemSpec {
  typeId: string;
  col: number;
  row: number;
  facing: string;
}

/** TOWN MAP slice 1 (docs/PLAN-TOWN-MAP.md): the town around the market, in cells. Read by townMap.ts and the 3D square. */
export interface TownBuilding {
  typeId: string;
  col: number;
  row: number;
  roof: string;
  name: string;
  /** TM2: a hanging shop sign (townLook.ts ShopSign); looks only. */
  sign?: string;
}
export interface TownExit {
  /** Any id from the data (stalls.json town.exits): 'north' and 'south' have their own doors; a later slice adds more without code. */
  id: string;
  label: string;
  /** The exit's middle on the town edge, in cells (col 0..SQUARE_W, row 0..SQUARE_H). */
  col: number;
  row: number;
  dir: 'up' | 'down' | 'left' | 'right';
  /** False = a road for later (an arrow on the map, nothing happens yet). */
  open: boolean;
  /** Optional: where the road leads ('carnival' = the fair grounds, carnivalGrounds.ts; open on the map only while the carnival is on). */
  to?: string;
}
export interface TownData {
  plaza: { col: number; row: number; r: number };
  ring: { c0: number; r0: number; c1: number; r1: number; width: number };
  streets: { c: number; r: number; w: number; h: number }[];
  tavernDoor: { col: number; row: number; w: number };
  exits: TownExit[];
  buildings: TownBuilding[];
}

const data = stallData as unknown as {
  stalls: StallDef[];
  square: {
    door: number; hotelDoor: { col: number; w: number }; floorStyle: string; wallStyle: string; arrival: { col: number; row: number };
    board: { col: number; row: number }; errand: { col: number; row: number }; town: TownData; items: ItemSpec[]; types: FurnitureType[];
  };
};

/** The town layout (streets, plaza, ring road, buildings, exits), in cells. */
export const TOWN: Readonly<TownData> = data.square.town;
/** The notice board's top-left cell and the errand asker's cell. */
export const SQUARE_BOARD_CELL: Readonly<{ col: number; row: number }> = data.square.board;
export const SQUARE_ERRAND_CELL: Readonly<{ col: number; row: number }> = data.square.errand;
/** The Grand Hotel front door on the back wall, in cells. */
export const SQUARE_HOTEL_DOOR: Readonly<{ col: number; w: number }> = data.square.hotelDoor;
/** The south arch's middle column (the room's door). */
export const SQUARE_ARCH_COL: number = data.square.door;

/** A local square piece's footprint in cells (a house facade, the fountain ...); 0 x 0 for an unknown type. */
export function buildingCols(typeId: string): number {
  const t = data.square.types.find((x) => x.id === typeId);
  return t ? t.w / BUILD_CELL : 0;
}
export function buildingRows(typeId: string): number {
  const t = data.square.types.find((x) => x.id === typeId);
  return t ? t.d / BUILD_CELL : 0;
}

export const STALLS: readonly StallDef[] = data.stalls;
export const STALL_IDS: readonly StallId[] = STALLS.map((s) => s.id);
/** A stall's footprint in cells. */
export const STALL_W = 3;
export const STALL_D = 2;

export function getStall(id: string): StallDef | null {
  return STALLS.find((s) => s.id === id) ?? null;
}

export const stallOpen = (s: StallDef): boolean => s.slice <= SQUARE_OPEN_SLICE;

// ---------- local types (no catalog, no Book, no appeal) ----------

export const SQUARE_TYPES: readonly FurnitureType[] = data.square.types;
const SQUARE_BY_ID = new Map(SQUARE_TYPES.map((t) => [t.id, t]));
export const isSquareType = (typeId: string): boolean => SQUARE_BY_ID.has(typeId);
/** Square types first, then the furniture registry. */
export const squareLookup: FurnitureLookup = (typeId) => SQUARE_BY_ID.get(typeId) ?? getFurnitureType(typeId);

// ---------- goods ----------

/** Every catalog furniture id named explicitly by some stall (they win over a category). */
const EXPLICIT = new Map<string, StallId>();
for (const s of STALLS) for (const spec of s.sells) if (spec.kind === 'furniture') for (const id of spec.ids ?? []) EXPLICIT.set(id, s.id);

const styleKeyOf = (kind: string, id: string): string => `${kind}:${id}`;

/** Every id of a kind the game sells today (the catalog's own lists). */
function allOfKind(kind: GoodsKind): string[] {
  switch (kind) {
    case 'seeds':
      return seedsForSale().map((c) => c.seed);
    case 'furniture':
      return catalogTypes().map((t) => t.id);
    case 'blocks':
      return catalogBlocks().map((b) => b.id);
    case 'styles':
      return STYLE_TYPES.filter((s) => s.inCatalog).map((s) => styleKeyOf(s.kind, s.id));
    case 'hats':
      return HATS.filter((h) => hatCatalogPrice(h.id) !== null).map((h) => h.id);
    case 'gear':
      return GEAR_TYPES.map((g) => g.id);
    case 'packs':
      return PACK_TYPES.map((p) => p.id);
  }
}

/** The ids one spec of a stall sells, in the catalog's shelf order. */
function specIds(stall: StallId, spec: SellSpec): string[] {
  const all = allOfKind(spec.kind);
  if (spec.kind !== 'furniture') return all;
  if (spec.ids) return spec.ids.filter((id) => all.includes(id));
  const cats = spec.categories ?? [];
  return all.filter((id) => cats.includes(getFurnitureType(id).category) && (EXPLICIT.get(id) ?? stall) === stall);
}

/** Everything a stall sells, in shelf order (kind + id). */
export function stallGoods(id: StallId): { kind: GoodsKind; id: string }[] {
  const s = getStall(id);
  if (!s) return [];
  return s.sells.flatMap((spec) => specIds(s.id, spec).map((x) => ({ kind: spec.kind, id: x })));
}

/** The ONE stall that sells a thing, or null (not sold anywhere: dungeon, crafted, renown, claw prizes ...). */
export function stallOfItem(kind: GoodsKind, id: string): StallId | null {
  for (const s of STALLS) if (stallGoods(s.id).some((g) => g.kind === kind && g.id === id)) return s.id;
  return null;
}

/** Every thing the catalog sells today (kind + id): each one belongs to exactly one stall (square.test.ts). */
export function everythingForSale(): { kind: GoodsKind; id: string }[] {
  return (['seeds', 'furniture', 'blocks', 'styles', 'hats', 'gear', 'packs'] as const).flatMap((kind) => allOfKind(kind).map((id) => ({ kind, id })));
}

/** The catalog's own price of a thing (a stall never has a price table). */
export function goodsPrice(kind: GoodsKind, id: string): number {
  switch (kind) {
    case 'seeds':
      return seedsForSale().find((c) => c.seed === id)?.seedPrice ?? 0;
    case 'furniture':
      return catalogPrice(id);
    case 'blocks':
      return blockPrice(id);
    case 'styles': {
      const s = STYLE_TYPES.find((x) => styleKeyOf(x.kind, x.id) === id);
      return s ? stylePrice(s) : 0;
    }
    case 'hats':
      return hatCatalogPrice(id) ?? 0;
    case 'gear':
      return GEAR_TYPES.find((g) => g.id === id)?.price ?? 0;
    case 'packs':
      return PACK_TYPES.find((p) => p.id === id)?.gemPrice ?? 0;
  }
}

/** A good's display name and rank (the catalog's own data). */
export function goodsName(kind: GoodsKind, id: string): { name: string; rank: Rank } {
  switch (kind) {
    case 'seeds': {
      const m = getMaterialType(id as never);
      return { name: m.name, rank: m.rank };
    }
    case 'furniture': {
      const t = getFurnitureType(id);
      return { name: t.name, rank: t.rank };
    }
    case 'blocks': {
      const b = getBlockType(id);
      return { name: b.name, rank: b.rank };
    }
    case 'styles': {
      const s = STYLE_TYPES.find((x) => styleKeyOf(x.kind, x.id) === id);
      return { name: s?.name ?? id, rank: 'common' };
    }
    case 'hats': {
      const c = getClothing(id);
      return { name: c?.name ?? id, rank: c?.rank ?? 'common' };
    }
    case 'gear':
      return { name: GEAR_TYPES.find((g) => g.id === id)?.name ?? id, rank: 'common' };
    case 'packs':
      return { name: PACK_TYPES.find((p) => p.id === id)?.name ?? id, rank: 'common' };
  }
}

function ownedOf(state: GameState, kind: GoodsKind, id: string): { owned: number; have: boolean } {
  const p = state.player;
  switch (kind) {
    case 'seeds':
      return { owned: p.materials[id as keyof typeof p.materials] ?? 0, have: false };
    case 'furniture':
      return { owned: state.items.filter((i) => i.roomId === null && i.typeId === id).length, have: false };
    case 'blocks':
      return { owned: p.materials[id as keyof typeof p.materials] ?? 0, have: false };
    case 'styles': {
      const have = p.unlockedStyles.includes(id);
      return { owned: have ? 1 : 0, have };
    }
    case 'hats': {
      const have = p.unlockedClothing.includes(id);
      return { owned: have ? 1 : 0, have };
    }
    case 'gear':
      return { owned: p.potions, have: false };
    case 'packs':
      return { owned: 0, have: false };
  }
}

/** A stall's full list for this state at a time: names, the catalog's prices, what you have, what you can afford, the soft day cap (CS3). */
export function stallStock(id: StallId, state: GameState, atMs = 0): StallRow[] {
  return goodsRows(stallGoods(id), state, atMs);
}

/** Rows for any goods (CS5 the Odd Shelf shows other stalls' goods): the same names, prices, owned counts and day cap as stallStock. */
export function goodsRows(goods: readonly { kind: GoodsKind; id: string }[], state: GameState, atMs = 0): StallRow[] {
  const gems = state.player.wallet.gems;
  const counts = dayCounts(state, atMs);
  return goods.map((g) => {
    const price = goodsPrice(g.kind, g.id);
    const o = ownedOf(state, g.kind, g.id);
    const left = dayLeft(state, g.kind, g.id, atMs, counts);
    return { kind: g.kind, id: g.id, ...goodsName(g.kind, g.id), price, owned: o.owned, have: o.have, canAfford: !o.have && gems >= price && left !== 0, dayLeft: left };
  });
}

function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** One cycle of a stall's goods in a seeded order (every good once; the same for every player). */
function frontCycle(id: StallId, ids: readonly string[], cycle: number): string[] {
  return ids
    .map((x) => ({ x, k: hashStr(`front|${id}|${cycle}|${x}`) }))
    .sort((a, b) => a.k - b.k || (a.x < b.x ? -1 : 1))
    .map((o) => o.x);
}

/** The FRONT TABLE of a week (CS2, owner CQ3: a weekly spotlight, the same for everyone, next week shown too): SQUARE_FRONT_TABLE goods of the
 * stall, a seeded rotation by week index where one cycle of ceil(n / 6) weeks shows every good at least once. A stall with 6 goods or fewer
 * shows all of them. Everything stays in the Everything list at its normal price: the front table is only a spotlight. */
export function frontTable(id: StallId, week = 0): string[] {
  const ids = stallGoods(id).map((g) => g.id);
  const k = SQUARE_FRONT_TABLE;
  if (ids.length <= k) return ids;
  const weeks = Math.ceil(ids.length / k);
  const cycle = Math.floor(week / weeks);
  const j = week - cycle * weeks;
  const order = frontCycle(id, ids, cycle);
  const out = order.slice(j * k, j * k + k);
  // The last week of a cycle may be short: top it up from the start of the cycle (still distinct goods).
  for (const x of order) {
    if (out.length >= k) break;
    if (!out.includes(x)) out.push(x);
  }
  return out;
}

/** CS3 (Q4): a stall's FIXED rows, in its data order (only goods it really sells; at most SQUARE_FIXED_MAX). Empty = a front-table stall. */
export function fixedGoods(id: StallId): string[] {
  const own = new Set(stallGoods(id).map((g) => g.id));
  return (getStall(id)?.fixed ?? []).filter((x) => own.has(x)).slice(0, SQUARE_FIXED_MAX);
}

/** CS3 (Q4): the ONE weekly row of a fixed-row stall: a seeded rotation over its other goods (the same for everyone, Monday UTC weeks as
 * cravings.ts; every one of them comes once per cycle). Null for a front-table stall or when every good is fixed. */
export function weeklyPick(id: StallId, week = 0): string | null {
  const fixed = fixedGoods(id);
  if (fixed.length === 0) return null;
  const rest = stallGoods(id).map((g) => g.id).filter((x) => !fixed.includes(x));
  if (rest.length === 0) return null;
  const cycle = Math.floor(week / rest.length);
  return frontCycle(id, rest, cycle)[week - cycle * rest.length]!;
}

// ---------- the room ----------

export const isSquareRoomId = (id: number): boolean => id === SQUARE_ROOM_ID;

/** The square's shape joins ROOM_SHAPES the first time it is built (kind 'public': shapesFor never offers it to a player). */
function ensureShape(): void {
  if (ROOM_SHAPES.some((s) => s.id === 'castle_square')) return;
  const level = { rects: [{ x: 0, y: 0, w: SQUARE_W, h: SQUARE_H }], door: { x: data.square.door } };
  const shape: RoomShape = { id: 'castle_square', name: 'Castle Square', kind: 'public' as unknown as RoomKind, levels: [level, level, level] };
  ROOM_SHAPES.push(shape);
}

/** The square room (kind 'hotel' like the other public rooms; nothing of yours lives there). */
export function squareRoom(): Room {
  ensureShape();
  const d = data.square;
  return { id: SQUARE_ROOM_ID, kind: 'hotel', level: 1, shape: 'castle_square', w: SQUARE_W * BUILD_CELL, h: SQUARE_H * BUILD_CELL, floorStyle: d.floorStyle, wallStyle: d.wallStyle, blocks: {}, plants: {}, drops: [], ownerId: 0, private: false };
}

/** The stall piece uid of a stall (stable, negative). */
export const stallUid = (id: StallId): number => -3000 - STALL_IDS.indexOf(id);

/** The square scene: one stall piece per stall (3 x 2 cells), then the fountain, the board, the benches, beds, lamps and the house facades. */
export function squareScene(): SquareScene {
  const room = squareRoom();
  const items: FurnitureItem[] = [];
  const add = (uid: number, typeId: string, col: number, row: number, facing: Facing): void => {
    const p = poseAtCell(squareLookup(typeId), facing, col, row);
    items.push({ uid, typeId, ownerId: 0, roomId: room.id, x: p.x, y: p.y, facing, onItemUid: null });
  };
  for (const s of STALLS) add(stallUid(s.id), 'square_stall', s.cell.c, s.cell.r, 'down');
  data.square.items.forEach((s, i) => add(-3100 - i, s.typeId, s.col, s.row, s.facing as Facing));
  // TOWN MAP slice 1: the house facades (blocking local pieces; never entered, only the tavern's door is a way in).
  TOWN.buildings.forEach((b, i) => add(-3300 - i, b.typeId, b.col, b.row, 'down'));
  return { place: 'square', room, items };
}

/** The pieces the room view may draw (registered furniture only: the benches). The stalls, well and board are drawn by the square scene. */
export const squareViewItems = (scene: SquareScene): FurnitureItem[] => scene.items.filter((i) => !isSquareType(i.typeId));

/** The nav grid of the square (stalls, fountain, board, benches, beds, lamps and houses block). */
export function squareGrid(scene: SquareScene): NavGrid {
  return buildNavGrid(scene.room, roomBlockers(scene.room, scene.items, squareLookup));
}

export function squarePath(scene: SquareScene, from: Point, to: Point, grid = squareGrid(scene)): Point[] | null {
  return findPath(grid, from, to);
}

const cellCentre = (c: number, r: number): Point => ({ x: c * BUILD_CELL + BUILD_CELL / 2, y: r * BUILD_CELL + BUILD_CELL / 2 });

/** Where you arrive: just inside the south arch, facing the fountain. */
export function squareArrival(): Point {
  const a = data.square.arrival;
  return { x: a.col * BUILD_CELL, y: a.row * BUILD_CELL + BUILD_CELL / 2 };
}

/** Where a customer stands to talk to a stall's seller: the middle cell in front of its counter. */
export function stallFront(id: StallId): Point | null {
  const s = getStall(id);
  return s ? cellCentre(s.cell.c + 1, s.cell.r + STALL_D) : null;
}

/** The stall's footprint in px. */
export function stallRect(id: StallId): Rect | null {
  const s = getStall(id);
  return s ? { x: s.cell.c * BUILD_CELL, y: s.cell.r * BUILD_CELL, w: STALL_W * BUILD_CELL, h: STALL_D * BUILD_CELL } : null;
}

/** The south arch (px): stepping onto it opens the Travel map (back home). */
export function squareArchRect(): Rect {
  return { x: (data.square.door - 1) * BUILD_CELL, y: (SQUARE_H - 1) * BUILD_CELL, w: 2 * BUILD_CELL, h: BUILD_CELL };
}

export function onSquareArch(p: Point): boolean {
  const r = squareArchRect();
  return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
}

/** CS2 THE GRAND HOTEL FRONT DOOR on the square's back wall (px): stepping onto it walks into the lobby. */
export function squareHotelDoorRect(): Rect {
  const d = data.square.hotelDoor;
  return { x: d.col * BUILD_CELL, y: 0, w: d.w * BUILD_CELL, h: BUILD_CELL };
}

export function onSquareHotelDoor(p: Point): boolean {
  const r = squareHotelDoorRect();
  return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
}

/** Where you appear coming out of the lobby's front door: one cell clear in front of the hotel door, facing the well. */
export function squareHotelArrival(): Point {
  const r = squareHotelDoorRect();
  return { x: r.x + r.w / 2, y: r.y + r.h + BUILD_CELL + BUILD_CELL / 2 };
}

/** TOWN MAP slice 1: the doorstep of YOUR TAVERN's facade on the square (px): stepping onto it walks into your tavern. */
export function squareTavernDoorRect(): Rect {
  const d = TOWN.tavernDoor;
  return { x: d.col * BUILD_CELL, y: d.row * BUILD_CELL, w: d.w * BUILD_CELL, h: BUILD_CELL };
}

export function onSquareTavernDoor(p: Point): boolean {
  const r = squareTavernDoorRect();
  return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
}

/** I5 WEEKLY SMALL THING: one calm line for the chalkboard, "At the market this week: <good> is up front at <Stall>". One stall per week in a fixed rotation (the same for
 * everyone), its first front-table / weekly good. No price, no timer, no push to buy. Null when the stall has nothing to show. */
export function marketNote(week: number): { stall: string; good: string } | null {
  const n = STALL_IDS.length;
  const id = STALL_IDS[((Math.floor(week) % n) + n) % n]!;
  const stall = getStall(id);
  if (!stall) return null;
  const pick = weeklyPick(id, week) ?? frontTable(id, week)[0];
  const g = pick ? stallGoods(id).find((x) => x.id === pick) : undefined;
  return g ? { stall: stall.sign, good: goodsName(g.kind, g.id).name } : null;
}
