// TOWN MAP slice 1 (docs/PLAN-TOWN-MAP.md): the castle square grew into a walled town (48 x 36 cells). This is the pure layout the 3D
// town and the parchment TOWN MAP panel both read: the street cells (cobble lanes), the buildings, the stalls, the fountain, the pins
// (each with the point a tap walks to) and the four exits. Data lives in shared/data/stalls.json (square.town). Pure: no time, no rng.
import { CARNIVAL_EXIT_TO, townExitCells } from './carnivalGrounds.ts';
import { BUILD_CELL, CARNIVAL_ENABLED, SQUARE_H, SQUARE_W } from './config.ts';
import { PARK_EXIT_TO } from './townPark.ts';
import {
  buildingCols, buildingRows, getStall, isCanalWater, lineCells, onBridge, SQUARE_BOARD_CELL, squareArchRect, squareHotelDoorRect, squareScene, squareTavernDoorRect, STALL_D, STALL_W,
  STALLS, stallCells, stallFront, stallOpen, TOWN, type StallId, type TownCanal, type TownDistrict, type TownExit, type TownGround, type TownStreet,
} from './square.ts';
import { paletteColor } from './palette.ts';
import { festivalStallFront, type FestivalStall, type SquareFestival } from './squareFestival.ts';
import { townFacades, type ShopSign } from './townLook.ts';
import type { Point } from './types.ts';

/** A rectangle in cells (col, row = top-left). */
export interface CellRect {
  c: number;
  r: number;
  w: number;
  h: number;
}

export type TownPinKind = 'stall' | 'tavern' | 'fountain' | 'board' | 'hotel' | 'event';

export interface TownPin {
  /** Stable id: the stall id, or 'tavern' / 'fountain' / 'board' / 'hotel', or 'event:<event id>' (BIG-ALL-6: the festival's own stall). */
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
  /** BIG-ALL-6: the event whose card a tap opens (kind 'event' only). */
  event?: string;
}

export interface TownBuildingView {
  name: string;
  rect: CellRect;
  roof: string;
  tavern: boolean;
  /** TM6: 1 to 3 floors (the map draws a taller house a little darker under its roof). */
  floors: number;
  /** TM5: the house's trade sign (townLook.ts; null = none): the map draws its little mark. */
  sign: ShopSign | null;
}

/** TM5: an exit as the map reads it from the data: ANY id (a later slice adds exits in stalls.json town.exits without code here). */
export interface TownExitView extends TownExit {
  /** Optional data: the cell an open exit walks to (default: the cell just inside the town edge at the exit). */
  walk?: { col: number; row: number };
}

export interface TownMapView {
  w: number;
  h: number;
  /** TM6: the streets as bent lines (points = cell corners) with a width: the map strokes them, the 3D ground paves their cells. */
  streets: TownStreet[];
  /** TM6: the districts (a ground material each) as cell rectangles. */
  districts: TownDistrict[];
  /** TM6 / TM9: the canal (a bent line of water) and its bridges; null = none. */
  canal: TownCanal | null;
  plaza: { col: number; row: number; r: number };
  fountain: CellRect | null;
  buildings: TownBuildingView[];
  stalls: { id: StallId; rect: CellRect }[];
  /** TM6: the blocking street props (planters, carts, stacks), for small marks on the map. */
  props: { kind: string; rect: CellRect }[];
  pins: TownPin[];
  exits: TownExitView[];
}

let streetMemo: Set<string> | null = null;
/** TM6: every cell of every street as "c,r": a street is a thick bent line, so it leaves the plaza at an angle and bends in steps of
 * whole cells (organic by cell mask, no rotation maths; walking stays on the 32 px nav grid). */
export function streetCells(): ReadonlySet<string> {
  if (!streetMemo) {
    streetMemo = new Set<string>();
    for (const s of TOWN.streets) for (const k of lineCells(s.pts, s.w)) streetMemo.add(k);
  }
  return streetMemo;
}

/** True when a cell lies on a street. */
export const onStreet = (c: number, r: number): boolean => streetCells().has(`${c},${r}`);

const inRect = (c: number, r: number, x: CellRect): boolean => c >= x.c && c < x.c + x.w && r >= x.r && r < x.r + x.h;

/** True when a cell lies on the fountain plaza (its centre within the plaza's radius). */
export function onPlaza(c: number, r: number): boolean {
  const p = TOWN.plaza;
  return Math.hypot(c + 0.5 - p.col, r + 0.5 - p.row) <= p.r;
}

/** True when a cell is paved (a street, a bridge deck or the plaza): the 3D town lays flagstones there. Water is never paved. */
export function townPaved(c: number, r: number): boolean {
  if (isCanalWater(c, r)) return false;
  return onPlaza(c, r) || onStreet(c, r) || onBridge(c, r);
}

/** What lies under a cell: the canal's water, a bridge deck, the round plaza, a street, else its district's ground (default cobbles). */
export type TownGroundAt = TownGround | 'water' | 'bridge' | 'plaza' | 'street';
export function townGround(c: number, r: number): TownGroundAt {
  if (isCanalWater(c, r)) return 'water';
  if (onBridge(c, r)) return 'bridge';
  if (onPlaza(c, r)) return 'plaza';
  if (onStreet(c, r)) return 'street';
  return districtAt(c, r)?.ground ?? 'cobble';
}

/** The district a cell lies in (the first one of the data whose rectangles hold it), or null. */
export function districtAt(c: number, r: number): TownDistrict | null {
  return TOWN.districts.find((d) => d.rects.some((x) => inRect(c, r, x))) ?? null;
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
 * Grand Hotel. A tap on a pin walks to its walkTo point. BIG-ALL-6: `event` = the festival's own stall while it stands on the square
 * (festivalWithStall), one more pin right after the stalls. */
export function townPins(event: FestivalStall | null = null): TownPin[] {
  const pins: TownPin[] = [];
  for (const s of STALLS) {
    pins.push({
      id: s.id, kind: 'stall', name: s.sign, sub: stallOpen(s) ? s.seller.name : `${s.seller.name} (setting up)`,
      col: s.cell.c + stallCells(s).w / 2, row: s.cell.r + stallCells(s).d / 2, walkTo: stallFront(s.id)!, stall: s.id,
    });
  }
  if (event)
    pins.push({ id: `event:${event.event}`, kind: 'event', name: event.name, sub: event.sub, col: event.col + STALL_W / 2, row: event.row + STALL_D / 2, walkTo: festivalStallFront(event), event: event.event });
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

/** Everything the TOWN MAP panel draws, in cells. `carnival` as in townExits (the carnival's road shows open only while it is on). */
export function townMap(carnival: boolean = CARNIVAL_ENABLED, park = false, event: FestivalStall | null = null): TownMapView {
  const stalls = STALLS.map((s) => ({ id: s.id, rect: { c: s.cell.c, r: s.cell.r, w: stallCells(s).w, h: stallCells(s).d } }));
  const looks = townFacades();
  const buildings = TOWN.buildings.map((b, i) => ({
    name: b.name, roof: b.roof, tavern: b.typeId === 'town_tavern', floors: b.floors, sign: looks[i]?.sign ?? null,
    rect: { c: b.col, r: b.row, w: b.w, h: b.d },
  }));
  const props = TOWN.props.map((p) => ({ kind: p.kind, rect: { c: p.col, r: p.row, w: p.w ?? 1, h: p.d ?? 1 } }));
  return {
    w: SQUARE_W, h: SQUARE_H, streets: TOWN.streets.map((x) => ({ ...x, pts: x.pts.map((q) => [q[0], q[1]] as [number, number]) })), districts: TOWN.districts.map((d) => ({ ...d, rects: d.rects.map((x) => ({ ...x })) })),
    canal: TOWN.canal ? { ...TOWN.canal, pts: TOWN.canal.pts.map((q) => [q[0], q[1]] as [number, number]), bridges: TOWN.canal.bridges.map((x) => ({ ...x })) } : null,
    plaza: { ...TOWN.plaza }, fountain: fountainRect(), buildings, stalls, props, pins: townPins(event), exits: townExits(TOWN.exits, carnival, park),
  };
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

const DIRS: readonly TownExit['dir'][] = ['up', 'down', 'left', 'right'];
const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

/** L2c: the word the carnival's road carries on the map while the carnival is on. */
export const CARNIVAL_EXIT_LABEL = 'Carnival';

/** L2c: true for the exit whose road leads to the carnival grounds (data: `to: 'carnival'`). */
export const isCarnivalExit = (e: Pick<TownExitView, 'to'>): boolean => e.to === CARNIVAL_EXIT_TO;

/** TM5: the exits of the data, made safe for the map: any number, any id; a missing / unknown `dir` becomes the nearest town edge, a
 * missing label the id, the spot is clamped onto the town. Entries without an id or a spot are dropped.
 * L2c: `carnival` = the carnival is on for this page (client: carnivalOn()): the exit with `to: 'carnival'` is then OPEN and reads
 * 'Carnival'; while off it stays exactly what the data says (a grey road for later).
 * L2e TOWN PARK: `park` = the park's road is open now (park on + staged step 'lake' open, townPark.ts parkRoadOpen): the exit with
 * `to: 'park'` is then OPEN; while false it stays exactly what the data says. */
export function townExits(list: readonly unknown[] = TOWN.exits, carnival: boolean = CARNIVAL_ENABLED, park = false): TownExitView[] {
  const out: TownExitView[] = [];
  const seen = new Set<string>();
  for (const raw of list) {
    const e = raw as Partial<TownExitView> | null;
    if (!e || typeof e.id !== 'string' || e.id === '' || seen.has(e.id)) continue;
    if (typeof e.col !== 'number' || typeof e.row !== 'number' || !Number.isFinite(e.col) || !Number.isFinite(e.row)) continue;
    seen.add(e.id);
    const col = clamp(e.col, 0, SQUARE_W);
    const row = clamp(e.row, 0, SQUARE_H);
    const near: [TownExit['dir'], number][] = [['up', row], ['down', SQUARE_H - row], ['left', col], ['right', SQUARE_W - col]];
    const dir = DIRS.includes(e.dir as TownExit['dir']) ? (e.dir as TownExit['dir']) : near.reduce((a, b) => (b[1] < a[1] ? b : a))[0];
    const w = e.walk;
    const walk = w && typeof w.col === 'number' && typeof w.row === 'number' ? { walk: { col: w.col, row: w.row } } : {};
    const to = typeof e.to === 'string' && e.to !== '' ? { to: e.to } : {};
    const fair = carnival && to.to === CARNIVAL_EXIT_TO;
    const label = fair ? CARNIVAL_EXIT_LABEL : typeof e.label === 'string' && e.label.trim() !== '' ? e.label.trim() : e.id;
    out.push({ id: e.id, label, col, row, dir, open: fair || (park && to.to === PARK_EXIT_TO) || e.open === true, ...walk, ...to });
  }
  return out;
}

/** Where one exit walks to (room px); null = closed (a road for later). South = onto the arch (South Beach), north = the Grand
 * Hotel door; the carnival's road = the middle of its road cells (carnivalTownExitRect: stepping there enters the grounds); any other
 * open exit = its `walk` cell from the data, else the cell just inside the town edge at the exit. */
export function exitWalk(e: TownExitView): Point | null {
  if (!e.open) return null;
  if (e.id === 'south') return rectMid(squareArchRect());
  if (e.id === 'north') return rectMid(squareHotelDoorRect());
  if (isCarnivalExit(e) && !e.walk) return rectMid(townExitCells(e));
  const c = e.walk ?? { col: e.col, row: e.row };
  return cellCentre(clamp(Math.floor(c.col), 0, SQUARE_W - 1), clamp(Math.floor(c.row), 0, SQUARE_H - 1));
}

/** Where an open exit walks to (room px), by id. Null = unknown or a road for later. `carnival` as in townExits. */
export function townExitWalk(id: string, carnival: boolean = CARNIVAL_ENABLED, park = false): Point | null {
  const e = townExits(TOWN.exits, carnival, park).find((x) => x.id === id);
  return e ? exitWalk(e) : null;
}

/** The stall a pin opens (null for the other pins). */
export const townPinStall = (id: string): StallId | null => (getStall(id) ? (id as StallId) : null);

// ---- TM5 MAP POLISH: label layout, festival marks (docs/PLAN-TOWN-MAP.md 4). Pure: the board's size and the text widths are passed in. ----

/** A box on the board in px (x, y = top-left). */
export interface PxBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface LabelOption {
  text: string;
  w: number;
  h: number;
}

/** One thing that wants a label: its anchor (px), how far the label keeps from it, and its texts (the preferred one first). */
export interface LabelAsk {
  id: string;
  x: number;
  y: number;
  /** Clearance from the anchor to the label's near edge (the dot's radius). */
  r: number;
  /** Lower = placed first (so it wins the room). Ties go by id. */
  priority: number;
  options: LabelOption[];
  /** How far a stall's board rises over its pin: a label above keeps clear of it. */
  rise?: number;
  /** A second anchor for the same word: the road arrow of the same place. */
  also?: { x: number; y: number; r: number };
}

export type LabelSide = 'below' | 'above' | 'right' | 'left';
export interface PlacedLabel extends PxBox {
  id: string;
  text: string;
  side: LabelSide;
}

const LABEL_SIDES: readonly LabelSide[] = ['below', 'above', 'right', 'left'];
/** Free px between a label and anything else (another label, a dot, the board's edge). */
export const LABEL_GAP = 2;
/** The second try of a label stands this much farther from its anchor. */
export const LABEL_STEP = 12;

/** True when two boxes overlap (touching edges do not). */
export const boxesOverlap = (a: PxBox, b: PxBox): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** THE LABEL RULE: in priority order every ask tries its texts (preferred first) on four sides (below, above, right, left; below and
 * above slide sideways, right and left up or down, to stay on the board), close by and then one step farther out. A label is placed only when its whole box is on the board and overlaps no obstacle and
 * no label placed before it; an ask that fits nowhere gets NO label (it hides: never clipped, never overlapping). Deterministic. */
export function layoutLabels(board: { w: number; h: number }, asks: readonly LabelAsk[], obstacles: readonly PxBox[] = []): PlacedLabel[] {
  const placed: PlacedLabel[] = [];
  const g = LABEL_GAP;
  const order = [...asks].sort((a, b) => a.priority - b.priority || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const grown = (b: PxBox): PxBox => ({ x: b.x - g, y: b.y - g, w: b.w + 2 * g, h: b.h + 2 * g });
  for (const a of order) {
    let done = false;
    for (const o of a.options) {
      if (done) break;
      if (!(o.w > 0) || !(o.h > 0) || o.w > board.w - 2 * g || o.h > board.h - 2 * g) continue;
      // Close to the anchor first; then one step farther out (a dot that stands on another dot still gets its word); then by its own road arrow.
      for (const [p, far] of [[a, 0], [a, LABEL_STEP], ...(a.also ? [[a.also, 0] as const] : [])] as const) {
        if (done) break;
        for (const side of LABEL_SIDES) {
          const d = p.r + g + far;
          let x = p.x - o.w / 2;
          let y = p.y - o.h / 2;
          if (side === 'below') y = p.y + d;
          else if (side === 'above') y = p.y - d - (a.rise ?? 0) - o.h;
          else if (side === 'right') x = p.x + d;
          else x = p.x - d - o.w;
          if (side === 'below' || side === 'above') x = clamp(x, g, board.w - g - o.w);
          else y = clamp(y, g, board.h - g - o.h);
          const box: PxBox = { x: Math.round(x), y: side === 'above' ? Math.floor(y) : side === 'below' ? Math.ceil(y) : Math.round(y), w: o.w, h: o.h };
          if (box.x < g || box.y < g || box.x + box.w > board.w - g || box.y + box.h > board.h - g) continue;
          const wide = grown(box);
          if (obstacles.some((b) => boxesOverlap(wide, b)) || placed.some((b) => boxesOverlap(wide, b))) continue;
          placed.push({ id: a.id, text: o.text, side, ...box });
          done = true;
          break;
        }
      }
    }
  }
  return placed;
}

/** A stall's short map word: its sign without a leading 'The'. */
export const stallShortLabel = (sign: string): string => sign.replace(/^The\s+/i, '').trim();

/** Map sizes in px (the CSS draws the same sizes: townMap3d.css). */
export const MAP_PX = {
  /** Half of a stall / fountain / board pin's dot, of a big place's dot, of an exit's arrow disc. */
  pin: 10, big: 13, exit: 13,
  /** A pin's or an exit's middle never comes closer to the board's edge than this (the dot stays whole). */
  pinEdge: 13, exitEdge: 16,
  /** Label line heights: small (stalls, exits) and big (your tavern, the Grand Hotel). */
  labelH: 13, bigLabelH: 15,
  /** The 'You' pointer (its tip on the avatar): half its width and its height. */
  here: 20, hereH: 34,
} as const;

/** TOWN MAP ZOOM (owner 4 Dec: the words did not zoom with the map): the board's sizes for one zoom. `labelH` / `bigLabelH` = the
 * label line heights in px (the CSS draws the same, townMap3d.css), `pin` = how much the pins, exit arrows and their edge margins grow
 * (1 = MAP_PX), `maxStalls` = at most this many stall words (data order; level of detail: the overview shows only the key places). */
export interface TownBoardSizes {
  labelH: number;
  bigLabelH: number;
  pin: number;
  maxStalls: number;
}

/** MAP_PX with the pin sizes grown by `pin` (rounded to whole px). */
export function mapPx(s: Partial<TownBoardSizes> = {}): { pin: number; big: number; exit: number; pinEdge: number; exitEdge: number; labelH: number; bigLabelH: number } {
  const k = s.pin !== undefined && s.pin > 0 ? s.pin : 1;
  const g = (n: number): number => Math.round(n * k);
  return {
    pin: g(MAP_PX.pin), big: g(MAP_PX.big), exit: g(MAP_PX.exit), pinEdge: g(MAP_PX.pinEdge), exitEdge: g(MAP_PX.exitEdge),
    labelH: s.labelH ?? MAP_PX.labelH, bigLabelH: s.bigLabelH ?? MAP_PX.bigLabelH,
  };
}

export interface MapSpot {
  id: string;
  x: number;
  y: number;
}

const BIG_KINDS: readonly TownPinKind[] = ['tavern', 'hotel'];
// BIG-ALL-6: the event stall's word comes right after the notice board (prizes first while an event runs), before the ways out.
const KIND_PRIORITY: Record<TownPinKind, number> = { tavern: 0, hotel: 1, fountain: 2, board: 3, event: 4, stall: 20 };

/** Where every pin and exit arrow stands on a board of this size (px, middles). Exits sit just inside their edge; a pin that would
 * cover an exit's arrow steps inward (away from that edge) until both show. */
export function townSpots(board: { w: number; h: number }, exits: readonly TownExitView[] = townExits(), sizes: Partial<TownBoardSizes> = {}, event: FestivalStall | null = null): { pins: MapSpot[]; exits: MapSpot[] } {
  const px = mapPx(sizes);
  const at = (col: number, row: number, edge: number): { x: number; y: number } => ({
    x: Math.round(clamp((col / SQUARE_W) * board.w, edge, Math.max(edge, board.w - edge))),
    y: Math.round(clamp((row / SQUARE_H) * board.h, edge, Math.max(edge, board.h - edge))),
  });
  const ex = exits.map((e) => ({ id: e.id, dir: e.dir, ...at(e.col, e.row, px.exitEdge) }));
  const pins = townPins(event).map((p) => {
    const s = at(p.col, p.row, px.pinEdge);
    const r = (BIG_KINDS.includes(p.kind) ? px.big : px.pin) + px.exit + LABEL_GAP;
    for (const e of ex) {
      if (Math.abs(s.x - e.x) >= r || Math.abs(s.y - e.y) >= r) continue;
      if (e.dir === 'up') s.y = e.y + r;
      else if (e.dir === 'down') s.y = e.y - r;
      else if (e.dir === 'left') s.x = e.x + r;
      else s.x = e.x - r;
    }
    return { id: p.id, x: s.x, y: s.y };
  });
  return { pins, exits: ex.map((e) => ({ id: e.id, x: e.x, y: e.y })) };
}

/** The word an exit shows: its label from the data; a closed one says so. */
export const exitText = (e: Pick<TownExitView, 'label' | 'open'>): string => (e.open ? e.label : `${e.label} (later)`);

export interface TownBoardLayout {
  pins: MapSpot[];
  exits: MapSpot[];
  /** Label ids: a pin's id or 'exit:<id>'. A missing id = that label hides at this size. */
  labels: PlacedLabel[];
  /** The 'You' pointer hangs under the avatar (a pin's sign is just above it) instead of standing over it. */
  hereUnder: boolean;
}

/** Your tavern's short map word. */
export const TAVERN_SHORT = 'Tavern';

/** What a stall covers on the map: its drawn booth (26 x 19 art px at `k` px each) and the upper half of the sign hanging over it. No word goes there. */
export const stallBox = (s: { x: number; y: number }, k: number): PxBox => ({ x: s.x - 13 * k, y: s.y - 9 * k - 15, w: 26 * k, h: 19 * k + 15 });

/** The whole board at one size: the spots and the labels that fit. `measure` = the width in px of a text INCLUDING its padding (big =
 * the larger type of your tavern / the Grand Hotel); `here` = the avatar (px): labels keep clear of its 'You' pointer.
 * Order of room: your tavern, the Grand Hotel, the fountain, the notice board, the event stall (BIG-ALL-6, `event`), the exits (data order; one named like a pin shows no
 * word of its own), then the stalls in data order (short sign words): on a narrow board the later stalls hide first. */
export function townBoardLayout(
  board: { w: number; h: number }, measure: (text: string, big: boolean) => number, here: { x: number; y: number } | null = null,
  exits: readonly TownExitView[] = townExits(),
  sizes: Partial<TownBoardSizes> = {},
  event: FestivalStall | null = null,
): TownBoardLayout {
  const px = mapPx(sizes);
  const spots = townSpots(board, exits, sizes, event);
  const pins = townPins(event);
  const asks: LabelAsk[] = [];
  const obstacles: PxBox[] = [];
  const disc = (s: MapSpot, r: number): PxBox => ({ x: s.x - r, y: s.y - r, w: 2 * r, h: 2 * r });
  // Level of detail: only the first `maxStalls` stalls (data order) ask for a word; every pin stays an obstacle.
  let stallWords = sizes.maxStalls ?? Number.POSITIVE_INFINITY;
  pins.forEach((p, i) => {
    const s = spots.pins[i]!;
    const big = BIG_KINDS.includes(p.kind);
    const r = big ? px.big : px.pin;
    obstacles.push(p.kind === 'stall' || p.kind === 'event' ? stallBox(s, px.pin / MAP_PX.pin) : disc(s, r));
    if (p.kind === 'stall' && stallWords-- <= 0) return;
    const text = p.kind === 'stall' ? stallShortLabel(p.name) : p.name;
    // TM6: in the denser town your tavern's word falls back to the short 'Tavern' where the long one finds no room (a narrow phone).
    const texts = p.kind === 'tavern' ? [text, TAVERN_SHORT] : p.kind === 'hotel' ? [text, 'Hotel'] : [text];
    const road = spots.exits[exits.findIndex((e) => e.label === p.name)];
    asks.push({ id: p.id, x: s.x, y: s.y, r, ...(road ? { also: { x: road.x, y: road.y, r: px.exit } } : {}), ...(p.kind === 'stall' ? { rise: 14 * (px.pin / MAP_PX.pin) } : {}), priority: KIND_PRIORITY[p.kind] + (p.kind === 'stall' ? i : 0), options: texts.map((tx) => ({ text: tx, w: Math.ceil(measure(tx, big)), h: big ? px.bigLabelH : px.labelH })) });
  });
  const names = new Set(pins.map((p) => p.name));
  exits.forEach((e, i) => {
    const s = spots.exits[i]!;
    obstacles.push(disc(s, px.exit));
    if (names.has(e.label)) return;
    const text = exitText(e);
    asks.push({ id: `exit:${e.id}`, x: s.x, y: s.y, r: px.exit, priority: 10 + i, options: [{ text, w: Math.ceil(measure(text, false)), h: px.labelH }] });
  });
  let hereUnder = false;
  if (here) {
    const over: PxBox = { x: here.x - MAP_PX.here, y: here.y - MAP_PX.hereH, w: 2 * MAP_PX.here, h: MAP_PX.hereH + 4 };
    const under: PxBox = { ...over, y: here.y - 4 };
    hereUnder = obstacles.some((b) => boxesOverlap(b, over)) && !obstacles.some((b) => boxesOverlap(b, under)) && under.y + under.h <= board.h;
    obstacles.push(hereUnder ? under : over);
  }
  return { pins: spots.pins, exits: spots.exits, labels: layoutLabels(board, asks, obstacles), hereUnder };
}

/** A house name's tooltip box for a house whose middle is at (x, y) px: on the board, never clipped; null when the board is too small. */
export function houseTipBox(board: { w: number; h: number }, x: number, y: number, w: number, h: number): PlacedLabel | null {
  return layoutLabels(board, [{ id: 'tip', x, y, r: 8, priority: 0, options: [{ text: '', w, h }] }])[0] ?? null;
}

export interface TownFestivalMarks {
  season: string;
  name: string;
  /** Snow: a pale tint over the town, snow on the roofs and these flakes (cells). */
  snow: boolean;
  flakes: { col: number; row: number }[];
  /** The dressed pine (cells: its foot), with its rope colours and bulbs as hex. */
  tree: { col: number; row: number } | null;
  garland: string[];
  bulbs: string[];
}

/** TM5: what the map shows while a festival dresses the square (squareFestivals.json through squareFestivalAt); null = the plain town.
 * Looks only. Marks off the town are dropped; the flakes are a fixed scatter (no rng). */
export function townFestivalMarks(f: SquareFestival | null): TownFestivalMarks | null {
  if (!f || f.stallOnly) return null;
  const on = (c: { col: number; row: number } | null | undefined): c is { col: number; row: number } =>
    !!c && typeof c.col === 'number' && typeof c.row === 'number' && c.col >= 0 && c.row >= 0 && c.col < SQUARE_W && c.row < SQUARE_H;
  const flakes: { col: number; row: number }[] = [];
  if (f.snow) for (let i = 0; i < 36; i++) flakes.push({ col: Math.round((((i * 29 + 7) % 47) + 0.5) * 10) / 10, row: Math.round((((i * 17 + 3) % 35) + 0.5) * 10) / 10 });
  return {
    season: f.season, name: f.name, snow: f.snow === true, flakes,
    tree: on(f.tree) ? { col: f.tree.col, row: f.tree.row } : null,
    garland: (f.garland ?? []).map((c) => paletteColor(c)),
    bulbs: (f.bulbs ?? []).map((c) => paletteColor(c)),
  };
}
