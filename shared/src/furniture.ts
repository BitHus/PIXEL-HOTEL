// Furniture rules (brief section 7). Pure functions on plain data.
//
// - (x, y) is the anchor: the bottom center of the footprint. The footprint runs from
//   (x - fw/2, y - fd) to (x + fw/2, y); fw, fd are w, d facing down/up and d, w facing left/right.
// - BUILD GRID (step BG1): floor items are whole BUILD_CELL cells (type.w and type.d are multiples
//   of it) and stand on cell boundaries: the footprint's top-left corner is a cell corner. The
//   anchor CELL is the bottom-centre cell (even widths: the left of the two centre cells);
//   rotating keeps it. Wall items stay free (4 px snap in x and y inside the back wall band, OA-10).
// - Placement: footprint on floor cells, no overlap with another blocking item (non-blocking
//   items such as rugs overlap anything), not on the 2 x 2 cell door zone, and the door can still
//   reach the middle of the room. Wall items hang anywhere on a back wall band (anchor y between band top + height and the band foot; the stored y is the height).
// - onSurface items sit on the cells of a surface item (one level only) and move and return
//   together with the item under it ("riders").
// - Functions that need other items' types take a lookup (default: shared/data/furniture.json).

import furnitureData from '../data/furniture.json';
import carpentryData from '../data/furniture/carpentry.json';
import dungeon2Data from '../data/furniture/dungeon2.json';
import suiteData from '../data/furniture/suite.json';
import tavern2Data from '../data/furniture/tavern2.json';
import tavern3Data from '../data/furniture/tavern3.json';
import medievalData from '../data/furniture/medieval.json';
import spliceFurnitureData from '../data/furniture/splice.json';
import renownFurnitureData from '../data/furniture/renown.json';
import clawFurnitureData from '../data/furniture/claw.json';
import goldFurnitureData from '../data/furniture/gold.json';
import visitorsFurnitureData from '../data/furniture/visitors.json';
import eventFurnitureData from '../data/furniture/events.json';
import feastFurnitureData from '../data/furniture/feast.json';
import { APPROACH_REACH_PX, BUILD_CELL, CASHIER_BEHIND_PX, CELLAR_RACK_MAX_BY_LEVEL,
  STAFF_ZONE_DEPTH_PX,
  STAFF_ZONE_SIDE_PX, SNAP, WALL_BAND } from './config.ts';
import { barExtensionsConnected, canRemoveBarPiece, isBarPiece } from './barExtension.ts';
import { fixedBlockers } from './farmLayout.ts';
import { buildNavGrid, cellAt, isCellFree, nearestFreeCell, reachableCells } from './nav.ts';
import { innDoorSpotRects, innDoorwayRects } from './innDoors.ts';
import { blockRects, doorX, doorY, doorZoneRect, rectInsideFloor, rectsOverlap, wallBands, type Room } from './room.ts';
import type { Facing, FurnitureItem, FurnitureType, Point, Rect } from './types.ts';

/** All furniture types: shared/data/furniture.json (the base) plus the extra files in shared/data/furniture/ (P0 split; ids are unique across files). */
export const FURNITURE_TYPES = [
  ...(furnitureData as FurnitureType[]),
  ...(carpentryData as FurnitureType[]),
  ...(tavern2Data as FurnitureType[]),
  ...(tavern3Data as FurnitureType[]),
  ...(medievalData as FurnitureType[]),
  ...(spliceFurnitureData as FurnitureType[]),
  ...(suiteData as FurnitureType[]),
  ...(dungeon2Data as FurnitureType[]),
  ...(renownFurnitureData as FurnitureType[]),
  ...(clawFurnitureData as FurnitureType[]),
  ...(goldFurnitureData as FurnitureType[]),
  ...(visitorsFurnitureData as FurnitureType[]),
  // EV3-1: limited event pieces (inCatalog false, earned in play only; events/midwinter.ts).
  ...(eventFurnitureData as FurnitureType[]),
  ...(feastFurnitureData as FurnitureType[]),
];

const TYPES_BY_ID = new Map(FURNITURE_TYPES.map((t) => [t.id, t]));

export type FurnitureLookup = (typeId: string) => FurnitureType;

export function getFurnitureType(typeId: string): FurnitureType {
  const t = TYPES_BY_ID.get(typeId);
  if (!t) throw new Error(`unknown furniture type ${typeId}`);
  return t;
}

/** Where an item stands (the parts of FurnitureItem that footprints need). */
export interface Pose {
  x: number;
  y: number;
  facing: Facing;
}

/** Footprint size for a facing: w and d swap when the item faces left or right. */
export function footprintSize(type: FurnitureType, facing: Facing): { w: number; d: number } {
  return facing === 'left' || facing === 'right' ? { w: type.d, d: type.w } : { w: type.w, d: type.d };
}

/** The footprint rectangle on the floor, in world px. */
export function footprintRect(item: Pose & { typeId?: string }, type?: FurnitureType): Rect {
  const t = type ?? getFurnitureType(item.typeId ?? '');
  const { w, d } = footprintSize(t, item.facing);
  return { x: item.x - w / 2, y: item.y - d, w, h: d };
}

/**
 * OA-10: what a wall item covers on the wall, in world px: its sprite width and height (at most the band
 * height), bottom centre at the anchor (x, y). y is free inside the band (foot line up to the band top).
 */
export function wallItemRect(pose: Pose, type: FurnitureType): Rect {
  const h = Math.min(type.height, WALL_BAND);
  return { x: pose.x - type.w / 2, y: pose.y - h, w: type.w, h };
}

/** Snaps a coordinate to SNAP px, or to a whole px when snapping is off (Shift). Wall items only (floor items snap to cells). */
export function snapCoord(v: number, snap = true): number {
  return snap ? Math.round(v / SNAP) * SNAP : Math.round(v);
}

/** Whole cells of a footprint for a facing: { w, d } in cells. */
export function footprintCells(type: FurnitureType, facing: Facing): { w: number; d: number } {
  const f = footprintSize(type, facing);
  return { w: Math.round(f.w / BUILD_CELL), d: Math.round(f.d / BUILD_CELL) };
}

/** The pose whose footprint has its top-left cell at (col, row) (floor items). */
export function poseAtCell(type: FurnitureType, facing: Facing, col: number, row: number): Pose {
  const f = footprintSize(type, facing);
  return { x: col * BUILD_CELL + f.w / 2, y: row * BUILD_CELL + f.d, facing };
}

/** The footprint's top-left cell. Only meaningful for a pose on the grid (isOnGrid). */
export function topLeftCell(pose: Pose, type: FurnitureType): { col: number; row: number } {
  const r = footprintRect(pose, type);
  return { col: Math.round(r.x / BUILD_CELL), row: Math.round(r.y / BUILD_CELL) };
}

/** The anchor cell: the bottom-centre cell of the footprint (even widths: the left of the two centre cells). */
export function anchorCell(pose: Pose, type: FurnitureType): { col: number; row: number } {
  const { col, row } = topLeftCell(pose, type);
  const c = footprintCells(type, pose.facing);
  return { col: col + Math.floor((c.w - 1) / 2), row: row + c.d - 1 };
}

/** The pose with this anchor cell and facing (rotating an item keeps its anchor cell). */
export function poseForAnchorCell(type: FurnitureType, facing: Facing, col: number, row: number): Pose {
  const c = footprintCells(type, facing);
  return poseAtCell(type, facing, col - Math.floor((c.w - 1) / 2), row - c.d + 1);
}

/** True if the footprint's corners are on cell corners (floor items must be). */
export function isOnGrid(pose: Pose, type: FurnitureType): boolean {
  const r = footprintRect(pose, type);
  return r.x % BUILD_CELL === 0 && r.y % BUILD_CELL === 0 && r.w % BUILD_CELL === 0 && r.h % BUILD_CELL === 0;
}

/** The pose a floor item gets when its footprint's middle is dragged to `center`: the nearest cell footprint. */
export function snapToCells(type: FurnitureType, facing: Facing, center: Point): Pose {
  const f = footprintSize(type, facing);
  return poseAtCell(type, facing, Math.round((center.x - f.w / 2) / BUILD_CELL), Math.round((center.y - f.d / 2) / BUILD_CELL));
}

/** The next facing in the type's list (rotation cycles through them). */
export function nextFacing(type: FurnitureType, facing: Facing): Facing {
  const i = type.facings.indexOf(facing);
  return type.facings[(i + 1) % type.facings.length] ?? facing;
}

/** True if the type may be placed in this kind of room (placeIn). */
export function fitsRoomKind(type: FurnitureType, room: Room): boolean {
  // The lakeside (step 9f) is not buildable in v1.
  if (room.kind === 'lakeside') return false;
  // The farm (step 9b) takes home decorations: everything that may go in the hotel room.
  if (room.kind === 'farm') return type.placeIn === 'both' || type.placeIn === 'hotel' || type.placeIn === 'farm';
  // CEL-2: the cellar takes keg racks and any piece that may go in the hotel room AND the tavern ('both': decor), never the tavern's own pieces (bar, tables, taps, register).
  if (room.kind === 'cellar') return type.placeIn === 'both' || type.casks === true;
  return type.placeIn === 'both' || type.placeIn === room.kind;
}

/** The kitchen pieces of the tavern (they stand in the kitchen annex behind the bar; the prep bonus needs the zone, nothing forces them in). */
const KITCHEN_PIECES: ReadonlySet<string> = new Set(['brewing_barrel', 'stove', 'prep_table', 'pantry', 'sink', 'serving_hatch']);
export function isKitchenPiece(typeId: string): boolean {
  return KITCHEN_PIECES.has(typeId);
}

/** Items standing on the item with this uid. */
export function ridersOf(items: readonly FurnitureItem[], uid: number): FurnitureItem[] {
  return items.filter((i) => i.onItemUid === uid && i.roomId !== null);
}

/** Items on the floor of the room (not in the inventory, not on a surface, not on the wall). */
function floorItems(items: readonly FurnitureItem[], roomId: number, types: FurnitureLookup): FurnitureItem[] {
  return items.filter((i) => i.roomId === roomId && i.onItemUid === null && !types(i.typeId).wall);
}

/** Footprints of the items in the room that block walking (the navigation blockers). */
export function itemBlockers(
  items: readonly FurnitureItem[],
  roomId: number,
  types: FurnitureLookup = getFurnitureType,
): Rect[] {
  return floorItems(items, roomId, types)
    .filter((i) => types(i.typeId).blocks)
    .map((i) => footprintRect(i, types(i.typeId)));
}

/** Everything that blocks walking in a room: the blocking furniture, the blocks (step BG5) and fixed things (the farm's pot). */
export function roomBlockers(room: Room, items: readonly FurnitureItem[], types: FurnitureLookup = getFurnitureType): Rect[] {
  return [...itemBlockers(items, room.id, types), ...fixedBlockers(room), ...blockRects(room)];
}

/**
 * A wall item dropped at (x, y) hangs on the nearest back wall band: the anchor goes to the band's
 * bottom edge (the floor edge it stands on), x kept (canPlace checks that it fits on the band).
 */
export function snapToWallBand(room: Room, x: number, y: number): Point {
  let best: Point = { x, y: 0 };
  let bestD = Infinity;
  for (const b of wallBands(room)) {
    const by = b.y + b.h;
    const cx = Math.min(Math.max(x, b.x), b.x + b.w);
    const d = (cx - x) ** 2 + (by - y) ** 2;
    if (d < bestD) {
      bestD = d;
      best = { x, y: by };
    }
  }
  return best;
}

/**
 * OA-10: a wall item dropped with anchor (x, y) hangs on the nearest back wall band; y is kept free
 * (clamped so the whole item stays inside the band: band top + item height ... band foot), x kept
 * (canPlace checks that it fits along the band).
 */
export function snapToWallSpot(room: Room, type: FurnitureType, x: number, y: number): Point {
  const h = Math.min(type.height, WALL_BAND);
  let best: Point = { x, y };
  let bestD = Infinity;
  for (const b of wallBands(room)) {
    const cy = Math.min(Math.max(y, b.y + h), b.y + b.h);
    const cx = Math.min(Math.max(x, b.x), b.x + b.w);
    const d = (cx - x) ** 2 + (cy - y) ** 2;
    if (d < bestD) {
      bestD = d;
      best = { x, y: cy };
    }
  }
  return best;
}

/** Where avatars come in: the middle of the door zone's bottom row of cells. */
export function doorPoint(room: Room): Point {
  return { x: doorX(room), y: doorY(room) - BUILD_CELL / 2 };
}

/**
 * True if an avatar walking in at the door can reach the middle of the room. When the middle
 * itself is covered, the free spot nearest to the middle must be reachable.
 */
export function doorReachesMiddle(room: Room, blockers: readonly Rect[]): boolean {
  const grid = buildNavGrid(room, blockers);
  const door = cellAt(grid, doorPoint(room));
  if (!isCellFree(grid, door.c, door.r)) return false;
  const reach = reachableCells(grid, door.r * grid.cols + door.c);
  const middle = nearestFreeCell(grid, { x: room.w / 2, y: room.h / 2 });
  return middle !== null && reach[middle] === true;
}

/**
 * True if an item of this type may stand on the floor (or the wall band) at (x, y). `items` are
 * the other items (leave out the one being moved); only those in this room count.
 */
export function canPlace(
  room: Room,
  items: readonly FurnitureItem[],
  type: FurnitureType,
  x: number,
  y: number,
  facing: Facing,
  types: FurnitureLookup = getFurnitureType,
): boolean {
  if (!fitsRoomKind(type, room) || !type.facings.includes(facing)) return false;
  // CEL-4: a cellar takes only so many keg racks per level (the others are in the list without the one being moved).
  if (room.kind === 'cellar' && type.casks && items.filter((o) => o.roomId === room.id && types(o.typeId).casks === true).length >= (CELLAR_RACK_MAX_BY_LEVEL[room.level - 1] ?? 0)) return false;
  if (type.wall) {
    // OA-10: anywhere on a back wall band (free x and y, the whole item inside one band).
    const wr = wallItemRect({ x, y, facing }, type);
    if (!wallBands(room).some((b) => wr.x >= b.x && wr.x + wr.w <= b.x + b.w && wr.y >= b.y && wr.y + wr.h <= b.y + b.h)) return false;
    // An Inn door (step MB-2): no wall item over the doorway.
    if (innDoorwayRects(room, true).some((d) => rectsOverlap(wr, d))) return false;
    return !items.some(
      (o) => o.roomId === room.id && types(o.typeId).wall && rectsOverlap(wr, wallItemRect(o, types(o.typeId))),
    );
  }
  const fp = footprintRect({ x, y, facing }, type);
  if (!isOnGrid({ x, y, facing }, type) || !rectInsideFloor(room, fp)) return false;
  if (rectsOverlap(fp, doorZoneRect(room))) return false;
  // The spots of the Inn doors stay free like the door zone (step MB-2).
  if (innDoorSpotRects(room).some((r) => rectsOverlap(fp, r))) return false;
  if (!type.blocks) return true;
  const blockers = roomBlockers(room, items, types);
  if (blockers.some((b) => rectsOverlap(fp, b))) return false;
  if (!doorReachesMiddle(room, [...blockers, fp])) return false;
  // OA-6: a bar piece (counter or extension) leaves every extension joined to the counter in a straight line.
  if (isBarPiece(type) && !barExtensionsConnected([...items, { typeId: type.id, x, y, facing, roomId: room.id, onItemUid: null }], room.id, types)) return false;
  // MODULAR BAR (19 Nov): every bar piece is served from behind. The staff spot behind each piece (this one too) must stay reachable from the door,
  // whatever is placed: a piece, a table or a stove may never shut the bar off.
  const bars = items.filter((o) => o.roomId === room.id && o.onItemUid === null && types(o.typeId).servedFromBehind === true).map((o) => behindPoint(o, types(o.typeId)));
  if (type.servedFromBehind) bars.push(behindPoint({ x, y, facing }, type));
  return bars.length === 0 || behindAllReachable(room, [...blockers, fp], bars);
}

/** True if the staff spot near every point is reachable from the door (one nav grid for all, like behindReachable). */
export function behindAllReachable(room: Room, blockers: readonly Rect[], points: readonly Point[]): boolean {
  const grid = buildNavGrid(room, blockers);
  const door = cellAt(grid, doorPoint(room));
  if (!isCellFree(grid, door.c, door.r)) return false;
  const reach = reachableCells(grid, door.r * grid.cols + door.c);
  return points.every((p) => {
    const i = nearestFreeCell(grid, p, (k) => reach[k] === true);
    if (i === null) return false;
    const col = i % grid.cols;
    const cc = { x: (col + 0.5) * grid.cell, y: ((i - col) / grid.cols + 0.5) * grid.cell };
    return Math.hypot(cc.x - p.x, cc.y - p.y) <= APPROACH_REACH_PX;
  });
}

/**
 * Where the shopkeeper stands to serve at the counter: CASHIER_BEHIND_PX behind its back edge
 * (the side opposite to where customers stand), in the middle.
 */
export function behindPoint(item: Pose, type: FurnitureType): Point {
  const turns = TURN_ORDER.indexOf(item.facing);
  const c = footprintCenter(item, type);
  const off = rotateQuarter({ x: 0, y: -(type.d / 2 + CASHIER_BEHIND_PX) }, turns);
  return { x: c.x + off.x, y: c.y + off.y };
}

/**
 * Staff only (owner, after 9d): the strip behind an item that is served from behind (the counter),
 * STAFF_ZONE_DEPTH_PX deep and STAFF_ZONE_SIDE_PX wider than the item on each side. Customers never
 * walk or stand there; the player does.
 */
export function staffZone(item: Pose, type: FurnitureType): Rect {
  const f = footprintRect(item, type);
  const b = behindPoint(item, type);
  const c = footprintCenter(item, type);
  const side = STAFF_ZONE_SIDE_PX;
  const depth = STAFF_ZONE_DEPTH_PX;
  if (Math.abs(b.y - c.y) >= Math.abs(b.x - c.x)) {
    return { x: f.x - side, y: b.y < c.y ? f.y - depth : f.y + f.h, w: f.w + 2 * side, h: depth };
  }
  return { x: b.x < c.x ? f.x - depth : f.x + f.w, y: f.y - side, w: depth, h: f.h + 2 * side };
}

/** True if a free nav cell close to p (within APPROACH_REACH_PX) can be reached from the door. */
export function behindReachable(room: Room, blockers: readonly Rect[], p: Point): boolean {
  const grid = buildNavGrid(room, blockers);
  const door = cellAt(grid, doorPoint(room));
  if (!isCellFree(grid, door.c, door.r)) return false;
  const reach = reachableCells(grid, door.r * grid.cols + door.c);
  const i = nearestFreeCell(grid, p, (k) => reach[k] === true);
  if (i === null) return false;
  const col = i % grid.cols;
  const cc = { x: (col + 0.5) * grid.cell, y: ((i - col) / grid.cols + 0.5) * grid.cell };
  return Math.hypot(cc.x - p.x, cc.y - p.y) <= APPROACH_REACH_PX;
}

export interface SurfaceSpot {
  x: number;
  y: number;
  onItemUid: number;
}

/**
 * For an onSurface item: the nearest free spot on top of the surface item under the footprint
 * center at (x, y). One level only: an item that stands on a surface is never a surface itself.
 * Returns null when there is no surface under that point, or no free spot on it.
 */
export function snapToSurface(
  room: Room,
  items: readonly FurnitureItem[],
  type: FurnitureType,
  x: number,
  y: number,
  facing: Facing,
  types: FurnitureLookup = getFurnitureType,
  snap = true,
): SurfaceSpot | null {
  if (!type.onSurface || type.wall || !fitsRoomKind(type, room)) return null;
  const { w: fw, d: fd } = footprintSize(type, facing);
  const cx = x;
  const cy = y - fd / 2;
  const surface = floorItems(items, room.id, types).find((s) => {
    if (!types(s.typeId).surface) return false;
    const r = footprintRect(s, types(s.typeId));
    return cx >= r.x && cx <= r.x + r.w && cy >= r.y && cy <= r.y + r.h;
  });
  if (!surface) return null;
  const top = footprintRect(surface, types(surface.typeId));
  if (fw > top.w || fd > top.h) return null;
  if (type.freeOnSurface) {
    // Small decor: any point on the top (SNAP px, whole px with snap off), kept inside the top rect; no overlap rule between free pieces, only the structural riders (register, taps) are kept clear.
    const fx = clamp(snapCoord(x, snap), top.x + fw / 2, top.x + top.w - fw / 2);
    const fy = clamp(snapCoord(y, snap), top.y + fd, top.y + top.h);
    const fp = footprintRect({ x: fx, y: fy, facing }, type);
    const blocked = ridersOf(items, surface.uid).some((r) => !types(r.typeId).freeOnSurface && rectsOverlap(fp, footprintRect(r, types(r.typeId))));
    return blocked ? null : { x: fx, y: fy, onItemUid: surface.uid };
  }
  const others = ridersOf(items, surface.uid).map((r) => footprintRect(r, types(r.typeId)));
  const free =(px: number, py: number): boolean =>
    !others.some((o) => rectsOverlap(footprintRect({ x: px, y: py, facing }, type), o));
  // The rider sits on the surface's own cells: its corner is a cell corner of the surface.
  let best: SurfaceSpot | null = null;
  let bestD = Infinity;
  for (let px = top.x + fw / 2; px <= top.x + top.w - fw / 2; px += BUILD_CELL) {
    for (let py = top.y + fd; py <= top.y + top.h; py += BUILD_CELL) {
      const d = (px - x) ** 2 + (py - y) ** 2;
      if (d < bestD && free(px, py)) {
        bestD = d;
        best = { x: px, y: py, onItemUid: surface.uid };
      }
    }
  }
  return best;
}

export interface Placement extends Pose {
  onItemUid: number | null;
  /** True if the item may be put here. */
  ok: boolean;
}

/**
 * Where an item would go if dropped at (x, y): on a surface if it is an onSurface item over a
 * surface (and carries nothing itself: one level only), else on the floor or the wall band.
 * `carrying` is true when the item being moved has items standing on it.
 */
export function planPlacement(
  room: Room,
  items: readonly FurnitureItem[],
  type: FurnitureType,
  x: number,
  y: number,
  facing: Facing,
  carrying = false,
  types: FurnitureLookup = getFurnitureType,
  snap = true,
): Placement {
  if (type.wall) ({ x, y } = snapToWallSpot(room, type, x, y));
  if (!carrying) {
    const spot = snapToSurface(room, items, type, x, y, facing, types, snap);
    if (spot) return { ...spot, facing, ok: true };
  }
  return { x, y, facing, onItemUid: null, ok: canPlace(room, items, type, x, y, facing, types) };
}

const TURN_ORDER: readonly Facing[] = ['down', 'right', 'up', 'left'];

/** Rotates a floor vector by quarter turns (one turn takes 'down' to 'right'). */
export function rotateQuarter(p: Point, turns: number): Point {
  let { x, y } = p;
  for (let i = 0; i < ((turns % 4) + 4) % 4; i++) [x, y] = [y, -x];
  return { x: x + 0, y: y + 0 };
}

function turnsBetween(from: Facing, to: Facing): number {
  return TURN_ORDER.indexOf(to) - TURN_ORDER.indexOf(from);
}

function footprintCenter(item: Pose, type: FurnitureType): Point {
  return { x: item.x, y: item.y - footprintSize(type, item.facing).d / 2 };
}

export interface MoveTo extends Pose {
  roomId: number | null;
  onItemUid: number | null;
}

/**
 * Moves (or places) an item. Items standing on it move and turn with it; one that no longer
 * fits on top goes back to the inventory.
 */
export function moveItem(
  items: readonly FurnitureItem[],
  uid: number,
  to: MoveTo,
  types: FurnitureLookup = getFurnitureType,
): FurnitureItem[] {
  const item = items.find((i) => i.uid === uid);
  if (!item) return [...items];
  const type = types(item.typeId);
  const moved: FurnitureItem = { ...item, ...to };
  const oldCenter = footprintCenter(item, type);
  const newCenter = footprintCenter(moved, type);
  const top = footprintRect(moved, type);
  const turns = turnsBetween(item.facing, to.facing);
  const placed: Rect[] = [];
  const riders = new Map<number, FurnitureItem>();
  for (const r of ridersOf(items, uid)) {
    const rt = types(r.typeId);
    const { w: rw, d: rd } = footprintSize(rt, r.facing);
    const off = rotateQuarter({ x: r.x - oldCenter.x, y: r.y - rd / 2 - oldCenter.y }, turns);
    if (rt.freeOnSurface) {
      // Free decor keeps its place on the top (turned with it), clamped inside the top rect; no cell snapping, no overlap rule.
      const fx = clamp(Math.round(newCenter.x + off.x), top.x + rw / 2, top.x + top.w - rw / 2);
      const fy = clamp(Math.round(newCenter.y + off.y + rd / 2), top.y + rd, top.y + top.h);
      if (rw <= top.w && rd <= top.h && to.roomId !== null) riders.set(r.uid, { ...r, x: fx, y: fy, roomId: to.roomId });
      else riders.set(r.uid, { ...r, roomId: null, onItemUid: null });
      continue;
    }
    // Riders stay on the cells of the surface (step BG1).
    const cellOf = (v: number, lo: number, size: number, hi: number): number => clamp(lo + Math.round((v - lo) / BUILD_CELL) * BUILD_CELL, lo, hi - size);
    const rx = cellOf(newCenter.x + off.x - rw / 2, top.x, rw, top.x + top.w) + rw / 2;
    const ry = cellOf(newCenter.y + off.y - rd / 2, top.y, rd, top.y + top.h) + rd;
    const fp = footprintRect({ x: rx, y: ry, facing: r.facing }, rt);
    const fits = rw <= top.w && rd <= top.h && !placed.some((p) => rectsOverlap(p, fp));
    if (fits && to.roomId !== null) {
      placed.push(fp);
      riders.set(r.uid, { ...r, x: rx, y: ry, roomId: to.roomId });
    } else {
      riders.set(r.uid, { ...r, roomId: null, onItemUid: null });
    }
  }
  return items.map((i) => (i.uid === uid ? moved : (riders.get(i.uid) ?? i)));
}

/** False for the shop counter (noPickup): it is moved and rotated, never picked up or sold. */
export function canPickUp(item: FurnitureItem, items?: readonly FurnitureItem[]): boolean {
  if (getFurnitureType(item.typeId).noPickup === true) return false;
  // OA-6: a bar extension piece in the middle of the bar cannot go while pieces hang on it (pass `items` to check).
  return items === undefined || canRemoveBarPiece(items, item.uid);
}

/** Picks an item up into the inventory; the items standing on it go back with it. */
export function pickUpItem(items: readonly FurnitureItem[], uid: number): FurnitureItem[] {
  const back = new Set([uid, ...ridersOf(items, uid).map((r) => r.uid)]);
  return items.map((i) => (back.has(i.uid) ? { ...i, roomId: null, onItemUid: null } : i));
}

/** Where a shop customer stands in front of the item (standPoint, turned with the item). Seats: seats.ts. */
export function standPointFor(item: Pose, type: FurnitureType): Point {
  const turns = TURN_ORDER.indexOf(item.facing);
  const off = rotateQuarter({ x: type.standPoint.dx, y: type.standPoint.dy + type.d / 2 }, turns);
  const c = footprintCenter(item, type);
  return { x: c.x + off.x, y: c.y + off.y };
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

/**
 * The nearest valid cell footprint for a floor item (BG1 migration, rotating, start furniture):
 * tries the footprint whose middle is closest to `want`, then rings of cells around it, up to
 * `maxRing` cells away. Returns the pose, or null when nothing fits. Wall items are not moved:
 * use canPlace on their own spot.
 */
export function nearestValidPlacement(
  room: Room,
  items: readonly FurnitureItem[],
  type: FurnitureType,
  facing: Facing,
  want: Point,
  maxRing = 40,
  types: FurnitureLookup = getFurnitureType,
): Pose | null {
  const f = footprintSize(type, facing);
  const col0 = Math.round((want.x - f.w / 2) / BUILD_CELL);
  const row0 = Math.round((want.y - f.d / 2) / BUILD_CELL);
  for (let ring = 0; ring <= maxRing; ring++) {
    let best: Pose | null = null;
    let bestD = Infinity;
    for (let dr = -ring; dr <= ring; dr++) {
      for (let dc = -ring; dc <= ring; dc++) {
        if (Math.max(Math.abs(dc), Math.abs(dr)) !== ring) continue;
        const pose = poseAtCell(type, facing, col0 + dc, row0 + dr);
        const d = (pose.x - want.x) ** 2 + (pose.y - f.d / 2 - want.y) ** 2;
        if (d < bestD && canPlace(room, items, type, pose.x, pose.y, facing, types)) {
          best = pose;
          bestD = d;
        }
      }
    }
    if (best) return best;
  }
  return null;
}
