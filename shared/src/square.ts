// THE CASTLE SQUARE (docs/PLAN-CASTLE-SQUARE.md, owner L3 3 Dec): a small walled market square with stalls and their NPC sellers.
// CS1 = the square room + The Seed Barrow + Plank & Peg (the other six stand covered), behind CASTLE_SQUARE_ENABLED.
// Pure: no Date.now, no Math.random. The square is DATA (shared/data/stalls.json): a public room (negative id, never saved, never in
// GameState.rooms) like the Grand Hotel lobby. A stall NEVER has its own prices: every row reads the catalog's own price function, and
// buying goes through the existing GameAPI buys (buyCatalog, buySeeds, ...) with their ledger reasons, so quests, the Book, xp and every
// balance gate count exactly as today. Nothing here is stored (no SAVE bump), nothing here pays (the square is a sink only).

import stallData from '../data/stalls.json';
import { getBlockType } from './blockTypes.ts';
import { getClothing, hatCatalogPrice, HATS } from './clothing.ts';
import { BUILD_CELL, SQUARE_ARRIVAL_CELLS, SQUARE_FIXED_MAX, SQUARE_FRONT_TABLE, SQUARE_H, SQUARE_OPEN_SLICE, SQUARE_ROOM_ID, SQUARE_W } from './config.ts';
import { WORLD_LOCK_ID, WORLDS_ENABLED } from './config/worlds.ts';
import { worldLockProblem } from './worlds.ts';
import { blockPrice, catalogBlocks, catalogPrice, catalogTypes } from './economy.ts';
import { seedsForSale } from './farm.ts';
import { getFurnitureType, poseAtCell, roomBlockers, type FurnitureLookup } from './furniture.ts';
import type { GameState } from './gameState.ts';
import { GEAR_TYPES } from './gear.ts';
import { CROP_TYPES, getMaterialType } from './materials.ts';
import { dayCounts, dayLeft } from './stallCap.ts';
import { buildNavGrid, findPath, type NavGrid } from './nav.ts';
import { PACK_TYPES } from './packs.ts';
import { ROOM_SHAPES, type Room, type RoomKind, type RoomShape } from './room.ts';
import type { SquareFestival } from './squareFestival.ts';
import type { SquareBoard } from './squareLife.ts';
import { STYLE_TYPES, stylePrice } from './styles.ts';
import { goodOpen, unlocked } from './staging.ts';
import type { Facing, FurnitureItem, FurnitureType, Point, Rank, Rect } from './types.ts';
import { clothingCount } from './wardrobe.ts';
import { TAILOR_GOODS, tailorPrice } from './tailorStall.ts';
import { bigRoadIds, bigSquareSize, roadCells } from './townRoads.ts';
import { tapBuildings, tapProps } from './tapstraat.ts';

export type StallId = 'seed_barrow' | 'plank_peg' | 'hoop_stave' | 'chip_chisel' | 'loose_thread' | 'square_anvil' | 'odd_shelf' | 'parcel_counter' | 'hook_kettle' | 'tinker_rack' | 'bolt_bobbin';
/** What a stall row is: the GameAPI buy it goes through follows from it (seeds = buySeeds, furniture = buyCatalog, ...). */
export type GoodsKind = 'seeds' | 'furniture' | 'blocks' | 'styles' | 'hats' | 'gear' | 'packs' | 'clothes';

export interface SellSpec {
  kind: GoodsKind;
  categories?: string[];
  ids?: string[];
}

export interface StallDef {
  id: StallId;
  /** The hanging sign's words. */
  sign: string;
  /** One short line of what the stall sells (shown in the stall panel under the seller). */
  wares: string;
  /** Palette name of the awning. */
  awning: string;
  /** The CS slice that opens it; later ones stand covered. */
  slice: number;
  seller: { name: string; role: string; line: string };
  /** The stall's TOP-LEFT cell. */
  cell: { c: number; r: number };
  /** TOWN MARKET 27 DEC: the cells it blocks, as it lies on the map (default STALL_W x STALL_D). */
  size?: { w: number; d: number };
  /** Where the seller stands, in cells from `cell` (free in front of the roof and the wares), `up` = on a deck. */
  stand: { x: number; z: number; up?: number };
  /** The side the customers stand on (default 'down' = the row below). */
  face?: 'down' | 'right';
  /** It lies in the canal: the water blocks already. */
  afloat?: boolean;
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
  /** How many the player has now (bag pieces, seeds, potions, hat and clothes copies; 1 for an unlocked style). */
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
  /** SQ5 YOUR TAVERN'S FRONT (looks only): the tavern's name for the plaque and its OPEN / CLOSED sign, mirrored on the front's board. */
  tavern: { name: string; open: boolean };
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

/** TOWN MAP slice 1 (docs/PLAN-TOWN-MAP.md): the town around the market, in cells. Read by townMap.ts and the 3D square.
 * TM6 TOWN CITY (docs/PLAN-TOWN-CITY.md): a house is a REAL footprint (w x d cells, 1 to 3 floors) that faces a street, in a block. */
export type HouseFront = 'down' | 'up' | 'left' | 'right';
/** The village's own house bodies: a thatched cottage, a corner shop, a plank barn, a turning windmill, a chapel, an open workshop. */
export type HouseShape = 'cottage' | 'shop' | 'barn' | 'windmill' | 'chapel' | 'workshop';
export interface TownBuilding {
  /** 'town_tavern' = YOUR TAVERN (the one door you walk in); every other house gets 'town_h_<w>x<d>' from its size. */
  typeId: string;
  col: number;
  row: number;
  /** The footprint in cells (as it lies on the map: w along the columns, d along the rows). */
  w: number;
  d: number;
  /** 1 to 3 floors (the roof comes on top). */
  floors: number;
  /** The side its door is on (default 'down' = south). */
  front: HouseFront;
  /** The roof tiles: a palette name ('crimson', 'red', 'rust', 'slate' ...). */
  roof: string;
  name: string;
  /** TM2: a hanging shop sign (townLook.ts ShopSign); looks only. */
  sign?: string;
  /** TM7: the block it bakes and fades with (docs/PLAN-TOWN-CITY.md 5); houses without one get their own. */
  block: string;
  /** True = the gable end faces the street (the ridge runs front to back). */
  gable?: boolean;
  /** VILLAGE 22 DEC: a body of its own (client townShapes3d.ts) instead of the timbered town house. Looks only. */
  shape?: HouseShape;
  /** Looks only: 'jetty', 'dormer', 'balcony', 'shed'. */
  extras?: string[];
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
/** TM6: a street = a bent line of points in cells (a point = a cell CORNER) with a width; its cells are a mask (townMap.ts streetCells). */
export interface TownStreet {
  id: string;
  name: string;
  w: number;
  pts: [number, number][];
}
/** TM6: the ground materials of the districts (the 3D ground texture and the map's tint). */
export type TownGround = 'cobble' | 'setts' | 'quay' | 'straw' | 'brick';
export interface TownDistrict {
  id: string;
  name: string;
  ground: TownGround;
  rects: { c: number; r: number; w: number; h: number }[];
}
/** TM6 / TM9: the canal = a street of water (never walked), its bridges (walkable decks over it), the water gate and the wheel. */
export interface TownCanal {
  w: number;
  pts: [number, number][];
  bridges: { id: string; name: string; kind: 'stone' | 'plank'; c: number; r: number; w: number; h: number }[];
  /** The water gate arch in the castle wall (the canal's first column, row 0). */
  gate?: { col: number };
  /** The mill wheel: the water cell it turns in and the side its house stands on. */
  wheel?: { col: number; row: number; side: 'left' | 'right' };
}
/** TM6+: a blocking street prop (docs/PLAN-TOWN-CITY.md 7): a planter, a hay stack, a log cart, crates ... `w x d` cells (default 1 x 1). */
export interface TownProp {
  kind: string;
  col: number;
  row: number;
  w?: number;
  d?: number;
  /** Looks only: a turn (quarter turns) or a colour pick. */
  turn?: number;
}
/** TM10: a washing line between two points (cells, looks only; hangs above head height). */
export interface TownLine {
  from: [number, number];
  to: [number, number];
}
/** SQ9 PLAZA LIFE BY THE HOUR: the cells of the two castle gate guards, the town crier and the evening busker (looks only). */
export interface TownHourLife {
  guards: [number, number][];
  crier: [number, number];
  busker: [number, number];
}
/** TM10: townsfolk who stand and talk (pairs) or idle (alone); looks only. `cells` = where each stands, `face` = the way a lone one looks. */
export interface TownStander {
  id: string;
  cells: [number, number][];
  face?: HouseFront;
}
export interface TownData {
  plaza: { col: number; row: number; r: number };
  streets: TownStreet[];
  districts: TownDistrict[];
  canal: TownCanal | null;
  tavernDoor: { col: number; row: number; w: number };
  exits: TownExit[];
  buildings: TownBuilding[];
  props: TownProp[];
  lines: TownLine[];
  standers: TownStander[];
  /** SQ9: where the hour roles stand (plazaHours.ts), cells; absent = none of those roles. */
  hourLife: TownHourLife | null;
}

interface RawBuilding extends Partial<TownBuilding> {
  col: number;
  row: number;
  roof: string;
  name: string;
}

const data = stallData as unknown as {
  stalls: StallDef[];
  square: {
    door: number; hotelDoor: { col: number; w: number }; floorStyle: string; wallStyle: string; arrival: { col: number; row: number };
    board: { col: number; row: number }; errand: { col: number; row: number };
    town: Omit<Partial<TownData>, 'buildings'> & Pick<TownData, 'plaza' | 'tavernDoor' | 'exits'> & { buildings: RawBuilding[] };
    items: ItemSpec[]; types: FurnitureType[];
  };
};

/** A house's type id from its size (the tavern keeps its own). */
export const houseTypeId = (w: number, d: number): string => `town_h_${w}x${d}`;

function readBuilding(b: RawBuilding, i: number): TownBuilding {
  const known = b.typeId ? data.square.types.find((t) => t.id === b.typeId) : undefined;
  const w = b.w ?? (known ? known.w / BUILD_CELL : 4);
  const d = b.d ?? (known ? known.d / BUILD_CELL : 3);
  const out: TownBuilding = {
    typeId: b.typeId === 'town_tavern' ? 'town_tavern' : houseTypeId(w, d), col: b.col, row: b.row, w, d, floors: Math.max(1, Math.min(3, Math.round(b.floors ?? 2))),
    front: b.front ?? 'down', roof: b.roof, name: b.name, block: b.block ?? `house${i}`,
  };
  if (b.sign) out.sign = b.sign;
  if (b.gable) out.gable = true;
  if (b.shape) out.shape = b.shape;
  if (b.extras && b.extras.length > 0) out.extras = [...b.extras];
  return out;
}

const rawTown = data.square.town;
/** The town layout (streets, plaza, districts, canal, buildings, props, exits), in cells. */
export const TOWN: Readonly<TownData> = {
  plaza: rawTown.plaza,
  streets: rawTown.streets ?? [],
  districts: rawTown.districts ?? [],
  canal: rawTown.canal ?? null,
  tavernDoor: rawTown.tavernDoor,
  exits: rawTown.exits,
  buildings: rawTown.buildings.map(readBuilding),
  props: rawTown.props ?? [],
  lines: rawTown.lines ?? [],
  standers: rawTown.standers ?? [],
  hourLife: rawTown.hourLife ?? null,
};
/** The notice board's top-left cell and the errand asker's cell. */
export const SQUARE_BOARD_CELL: Readonly<{ col: number; row: number }> = data.square.board;
export const SQUARE_ERRAND_CELL: Readonly<{ col: number; row: number }> = data.square.errand;
/** The Grand Hotel front door on the back wall, in cells. */
export const SQUARE_HOTEL_DOOR: Readonly<{ col: number; w: number }> = data.square.hotelDoor;
/** The south arch's middle column (the room's door). */
export const SQUARE_ARCH_COL: number = data.square.door;

// ---------- local types (no catalog, no Book, no appeal) ----------

/** A blocking local piece of w x d cells made in code (houses, canal water, street props): never in a bag, the catalog or the Book. */
function localType(id: string, w: number, d: number, height: number): FurnitureType {
  return {
    id, name: id.startsWith('town_h_') ? 'House' : id.startsWith('sq_water_') ? 'Canal' : 'Street piece', icon: { shape: 'table', colors: ['cream', 'crimson'] }, category: 'square', theme: 'tavern',
    placeIn: 'hotel', appeal: 0, w: w * BUILD_CELL, d: d * BUILD_CELL, height, blocks: true, sittable: false, surface: false, onSurface: false, wall: false,
    facings: ['down'], standPoint: { dx: 0, dy: 24 }, seats: [], baseValue: 1, rank: 'common', inCatalog: false,
  } as unknown as FurnitureType;
}

/** The type id of a canal water run (n cells in a row) and of a street prop's footprint. */
export const waterTypeId = (n: number): string => `sq_water_${n}x1`;
export const propTypeId = (w: number, d: number): string => `sq_prop_${w}x${d}`;

/** The canal's cells as "c,r" (a thick bent line like a street), bridges included. Empty without a canal. */
export function lineCells(pts: readonly (readonly [number, number])[], width: number): Set<string> {
  const out = new Set<string>();
  const half = width / 2 + 1e-6;
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, ay] = pts[i]!;
    const [bx, by] = pts[i + 1]!;
    const dx = bx - ax;
    const dy = by - ay;
    const len2 = dx * dx + dy * dy || 1;
    const c0 = Math.max(0, Math.floor(Math.min(ax, bx) - half));
    const c1 = Math.min(SQUARE_W - 1, Math.ceil(Math.max(ax, bx) + half));
    const r0 = Math.max(0, Math.floor(Math.min(ay, by) - half));
    const r1 = Math.min(SQUARE_H - 1, Math.ceil(Math.max(ay, by) + half));
    for (let r = r0; r <= r1; r++)
      for (let c = c0; c <= c1; c++) {
        const px = c + 0.5;
        const py = r + 0.5;
        const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
        if (Math.hypot(px - (ax + t * dx), py - (ay + t * dy)) <= half) out.add(`${c},${r}`);
      }
  }
  return out;
}

let canalMemo: Set<string> | null = null;
/** Every cell of the canal's bed as "c,r" (the cells under a bridge too). */
export function canalCells(): ReadonlySet<string> {
  canalMemo ??= TOWN.canal ? lineCells(TOWN.canal.pts, TOWN.canal.w) : new Set<string>();
  return canalMemo;
}
/** True when a cell carries a bridge deck (walkable, over the canal). */
export function onBridge(c: number, r: number): boolean {
  return (TOWN.canal?.bridges ?? []).some((b) => c >= b.c && c < b.c + b.w && r >= b.r && r < b.r + b.h);
}
/** True when a cell is open canal water (never walked: a blocking run in the scene). */
export const isCanalWater = (c: number, r: number): boolean => canalCells().has(`${c},${r}`) && !onBridge(c, r);

/** The open water as runs along the rows: { c, r, n } = n cells from column c in row r. */
export function waterRuns(): { c: number; r: number; n: number }[] {
  const runs: { c: number; r: number; n: number }[] = [];
  for (let r = 0; r < SQUARE_H; r++) {
    let start = -1;
    for (let c = 0; c <= SQUARE_W; c++) {
      const wet = c < SQUARE_W && isCanalWater(c, r);
      if (wet && start < 0) start = c;
      else if (!wet && start >= 0) {
        runs.push({ c: start, r, n: c - start });
        start = -1;
      }
    }
  }
  return runs;
}

export const STALLS: readonly StallDef[] = data.stalls;
export const STALL_IDS: readonly StallId[] = STALLS.map((s) => s.id);
/** The footprint of a plain booth in cells (the festival's stall, a stall without a `size`). */
export const STALL_W = 3;
export const STALL_D = 2;
/** A stall's cells on the map. */
export function stallCells(s: StallDef): { c: number; r: number; w: number; d: number } {
  return { ...s.cell, w: s.size?.w ?? STALL_W, d: s.size?.d ?? STALL_D };
}
/** The seller's spot in cells (x along the columns, z along the rows). */
export const sellerSpot = (s: StallDef): { x: number; z: number; up: number } => ({ x: s.cell.c + s.stand.x, z: s.cell.r + s.stand.z, up: s.stand.up ?? 0 });
/** The cells along the side the customers stand on; the seller's own comes first, then the others from the farthest on. */
export function stallFrontCells(s: StallDef): { c: number; r: number }[] {
  const { c, r, w, d } = stallCells(s);
  const right = s.face === 'right';
  const at = Math.floor(right ? s.stand.z : s.stand.x);
  return Array.from({ length: right ? d : w }, (_, i) => i)
    .sort((a, b) => (a === at ? -1 : b === at ? 1 : Math.abs(b - at) - Math.abs(a - at)))
    .map((i) => (right ? { c: c + w, r: r + i } : { c: c + i, r: r + d }));
}
const stallTypeId = (w: number, d: number): string => (w === STALL_W && d === STALL_D ? 'square_stall' : `square_stall_${w}x${d}`);
export const isStallType = (typeId: string): boolean => typeId.startsWith('square_stall');

export const SQUARE_TYPES: readonly FurnitureType[] = [
  ...data.square.types,
  ...[...new Set(TOWN.buildings.filter((b) => b.typeId !== 'town_tavern').map((b) => `${b.w}x${b.d}`))].map((k) => {
    const [w, d] = k.split('x').map(Number) as [number, number];
    return localType(houseTypeId(w, d), w, d, 140);
  }),
  ...[...new Set(STALLS.filter((s) => !s.afloat).map((s) => `${stallCells(s).w}x${stallCells(s).d}`))].filter((k) => k !== `${STALL_W}x${STALL_D}`).map((k) => {
    const [w, d] = k.split('x').map(Number) as [number, number];
    return localType(stallTypeId(w, d), w, d, 80);
  }),
  ...[...new Set(waterRuns().map((x) => x.n))].map((n) => localType(waterTypeId(n), n, 1, 8)),
  ...[...new Set([...TOWN.props.map((p) => `${p.w ?? 1}x${p.d ?? 1}`), '1x2'])].map((k) => {
    const [w, d] = k.split('x').map(Number) as [number, number];
    return localType(propTypeId(w, d), w, d, 40);
  }),
];
const SQUARE_BY_ID = new Map(SQUARE_TYPES.map((t) => [t.id, t]));
export const isSquareType = (typeId: string): boolean => SQUARE_BY_ID.has(typeId);
/** Square types first, then the furniture registry. */
export const squareLookup: FurnitureLookup = (typeId) => SQUARE_BY_ID.get(typeId) ?? getFurnitureType(typeId);

/** A local square piece's footprint in cells (a house, the fountain ...); 0 x 0 for an unknown type. */
export function buildingCols(typeId: string): number {
  const t = SQUARE_BY_ID.get(typeId);
  return t ? t.w / BUILD_CELL : 0;
}
export function buildingRows(typeId: string): number {
  const t = SQUARE_BY_ID.get(typeId);
  return t ? t.d / BUILD_CELL : 0;
}

export function getStall(id: string): StallDef | null {
  return STALLS.find((s) => s.id === id) ?? null;
}

/** The one-line trade of a stall ('' for an unknown id). */
export const stallWares = (id: string): string => getStall(id)?.wares ?? '';

export const stallOpen = (s: StallDef): boolean => s.slice <= SQUARE_OPEN_SLICE;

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
      return [...catalogBlocks().map((b) => b.id), ...(WORLDS_ENABLED ? [WORLD_LOCK_ID] : [])]; // OWN WORLDS: the lock is no catalog block (worlds.ts buyWorldLock)
    case 'styles':
      return STYLE_TYPES.filter((s) => s.inCatalog).map((s) => styleKeyOf(s.kind, s.id));
    case 'hats':
      return HATS.filter((h) => hatCatalogPrice(h.id) !== null).map((h) => h.id);
    case 'gear':
      return GEAR_TYPES.map((g) => g.id);
    case 'packs':
      return PACK_TYPES.map((p) => p.id);
    case 'clothes':
      return [...TAILOR_GOODS];
  }
}

/** The ids one spec of a stall sells, in the catalog's shelf order. */
function specIds(stall: StallId, spec: SellSpec): string[] {
  const all = allOfKind(spec.kind);
  if (spec.ids) return spec.ids.filter((id) => all.includes(id));
  if (spec.kind !== 'furniture') return all;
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
  return (['seeds', 'furniture', 'blocks', 'styles', 'hats', 'gear', 'packs', 'clothes'] as const).flatMap((kind) => allOfKind(kind).map((id) => ({ kind, id })));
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
    case 'clothes':
      return tailorPrice(id) ?? 0;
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
    case 'hats':
    case 'clothes': {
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
      // The world lock: one spare at most, none when every place for a kept world is taken.
      return { owned: p.materials[id as keyof typeof p.materials] ?? 0, have: id === WORLD_LOCK_ID && ['spare', 'kept_max'].includes(worldLockProblem(state, true) ?? '') };
    case 'styles': {
      const have = p.unlockedStyles.includes(id);
      return { owned: have ? 1 : 0, have };
    }
    // AU-6: hats are counted copies like clothes (a second copy can always be bought).
    case 'hats':
      return { owned: clothingCount(p, id), have: false };
    case 'gear':
      return { owned: p.potions, have: false };
    case 'packs':
      return { owned: 0, have: false };
    // EI-R2: clothes are counted items: buy as many copies as you like (each one tradeable later).
    case 'clothes':
      return { owned: clothingCount(p, id), have: false };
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
  // STAGED DISCOVERY (staging.ts): the claw cabinet and showcase pieces wait until their thing is open.
  const open = unlocked(state);
  return goods.filter((g) => goodOpen(g.kind, g.id, open)).map((g) => {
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

/** The goods a weekly spotlight may pick (R21-PACK-1: loose goods only, a pack has its own rows; a stall with nothing but packs shows those). */
export function spotlightIds(id: StallId): string[] {
  const all = stallGoods(id);
  // THE KITCHEN CHAIN: the wheat seed and the mill open later: up front they would leave an empty place for a new player. They stay in the whole list.
  const loose = all.filter((g) => g.kind !== 'packs' && g.id !== 'grain_mill' && !CROP_TYPES.some((c) => c.seed === g.id && c.stage));
  return (loose.length > 0 ? loose : all).map((g) => g.id);
}

/** The FRONT TABLE of a week (CS2, owner CQ3: a weekly spotlight, the same for everyone, next week shown too): SQUARE_FRONT_TABLE goods of the
 * stall, a seeded rotation by week index where one cycle of ceil(n / 6) weeks shows every good at least once. A stall with 6 goods or fewer
 * shows all of them. Everything stays in the Everything list at its normal price: the front table is only a spotlight. */
export function frontTable(id: StallId, week = 0): string[] {
  const ids = spotlightIds(id);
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
  const rest = spotlightIds(id).filter((x) => !fixed.includes(x));
  if (rest.length === 0) return null;
  const cycle = Math.floor(week / rest.length);
  return frontCycle(id, rest, cycle)[week - cycle * rest.length]!;
}

// ---------- the room ----------

export const isSquareRoomId = (id: number): boolean => id === SQUARE_ROOM_ID;

/** W1a: the big world's shape id (the town + the walked roads out of its gates, townRoads.ts); dev word ?world=big only. */
export const BIG_SQUARE_SHAPE = 'castle_square_big';

/** The square's shape joins ROOM_SHAPES the first time it is built (kind 'public': shapesFor never offers it to a player). */
function ensureShape(big = false): void {
  const id = big ? BIG_SQUARE_SHAPE : 'castle_square';
  if (ROOM_SHAPES.some((s) => s.id === id)) return;
  // W1a: the big shape = the town's rectangle + one cell rectangle per walked road cell (the gate's gap in the wall is the only way out).
  const roads = big ? bigRoadIds().flatMap((r) => roadCells(r).map(([x, y]) => ({ x, y, w: 1, h: 1 }))) : [];
  const level = { rects: [{ x: 0, y: 0, w: SQUARE_W, h: SQUARE_H }, ...roads], door: { x: data.square.door } };
  const shape: RoomShape = { id, name: 'Castle Square', kind: 'public' as unknown as RoomKind, levels: [level, level, level] };
  ROOM_SHAPES.push(shape);
}

/** The square room (kind 'hotel' like the other public rooms; nothing of yours lives there). W1a `big`: the room also holds the walked
 *  roads (its w / h grow to bigSquareSize; the town itself stays 0..SQUARE_W x 0..SQUARE_H, every town cell and helper unchanged). */
export function squareRoom(big = false): Room {
  ensureShape(big);
  const d = data.square;
  const size = big ? bigSquareSize() : { cols: SQUARE_W, rows: SQUARE_H };
  return { id: SQUARE_ROOM_ID, kind: 'hotel', level: 1, shape: big ? BIG_SQUARE_SHAPE : 'castle_square', w: size.cols * BUILD_CELL, h: size.rows * BUILD_CELL, floorStyle: d.floorStyle, wallStyle: d.wallStyle, blocks: {}, plants: {}, drops: [], ownerId: 0, private: false };
}

/** The stall piece uid of a stall (stable, negative). */
export const stallUid = (id: StallId): number => -3000 - STALL_IDS.indexOf(id);

/** The square scene: one stall piece per stall (its own size; the boat lies in the water, which blocks already), then the fountain, the board, the benches, beds, lamps and the house facades. */
export function squareScene(big = false): SquareScene {
  const room = squareRoom(big);
  const items: FurnitureItem[] = [];
  const add = (uid: number, typeId: string, col: number, row: number, facing: Facing): void => {
    const p = poseAtCell(squareLookup(typeId), facing, col, row);
    items.push({ uid, typeId, ownerId: 0, roomId: room.id, x: p.x, y: p.y, facing, onItemUid: null });
  };
  for (const s of STALLS) if (!s.afloat) add(stallUid(s.id), stallTypeId(stallCells(s).w, stallCells(s).d), s.cell.c, s.cell.r, 'down');
  data.square.items.forEach((s, i) => add(-3100 - i, s.typeId, s.col, s.row, s.facing as Facing));
  // TOWN MAP slice 1: the houses (blocking local pieces; never entered, only the tavern's door is a way in).
  // W1b (big only, tapstraat.ts): the Watch house keeps its north rows (the road passes under the Tappoort), the street props move aside.
  (big ? tapBuildings(TOWN.buildings) : TOWN.buildings).forEach((b, i) => add(-3300 - i, b.typeId, b.col, b.row, 'down'));
  // TM6 TOWN CITY: the canal's open water (runs along the rows), the blocking street props.
  waterRuns().forEach((x, i) => add(-3500 - i, waterTypeId(x.n), x.c, x.r, 'down'));
  (big ? tapProps(TOWN.props) : TOWN.props).forEach((p, i) => add(-3700 - i, propTypeId(p.w ?? 1, p.d ?? 1), p.col, p.row, 'down'));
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

/**
 * SQ2 ARRIVALS SPREAD (ready for presence): SQUARE_ARRIVAL_CELLS spots on the arrival line, one cell apart, in the order they are handed
 * out: squareArrival() first, then one cell east, one west, two east, two west ... skipping a cell that is blocked or on the arch (a prop
 * by the lane), never further than SQUARE_ARRIVAL_CELLS cells out. Players who come in by the arch together stand side by side.
 */
export function squareArrivalSpots(grid: NavGrid = squareGrid(squareScene())): Point[] {
  const a = squareArrival();
  const out: Point[] = [];
  for (let n = 0; n <= SQUARE_ARRIVAL_CELLS * 2 && out.length < SQUARE_ARRIVAL_CELLS; n++) {
    const d = Math.ceil(n / 2) * (n % 2 === 1 ? 1 : -1);
    const p = { x: a.x + d * BUILD_CELL, y: a.y };
    const c = Math.floor(p.x / BUILD_CELL);
    const r = Math.floor(p.y / BUILD_CELL);
    if (c < 0 || c >= grid.cols || r < 0 || grid.blocked[r * grid.cols + c] || onSquareArch(p)) continue;
    out.push(p);
  }
  return out;
}

/** The spot of the k-th arrival (any integer, e.g. a member count): squareArrivalSpots in order, and round again. */
export function squareArrivalFor(k: number, grid?: NavGrid): Point {
  const spots = squareArrivalSpots(grid);
  if (spots.length === 0) return squareArrival();
  return spots[((Math.trunc(k) % spots.length) + spots.length) % spots.length]!;
}

/** Where a customer stands to talk to a stall's seller: the cell right in front of the seller. */
export function stallFront(id: StallId): Point | null {
  const s = getStall(id);
  const at = s && stallFrontCells(s)[0]!;
  return at ? cellCentre(at.c, at.r) : null;
}

/** The stall's footprint in px. */
export function stallRect(id: StallId): Rect | null {
  const s = getStall(id);
  if (!s) return null;
  const { c, r, w, d } = stallCells(s);
  return { x: c * BUILD_CELL, y: r * BUILD_CELL, w: w * BUILD_CELL, h: d * BUILD_CELL };
}

/** The south arch (px): exit to South Beach. */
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

/**
 * R3-7 (cold reader round 3): where you appear coming out of YOUR TAVERN's front door: one cell clear in front of the facade's door strip
 * (squareTavernDoorRect; its middle is squareStart.ts squareTavernDoorSpot), facing the street; never on the strip itself.
 */
export function squareTavernArrival(): Point {
  const r = squareTavernDoorRect();
  return { x: r.x + r.w / 2, y: r.y + r.h + BUILD_CELL + BUILD_CELL / 2 };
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
