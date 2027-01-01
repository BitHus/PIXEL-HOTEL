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
// - FP1 (owner 4 Dec): placeFree types (small decor, FurnitureType.placeFree) stand at ANY point of the floor or of any TOP (topRect), never block walking and
//   never sit inside a blocker; wall pieces also hang on the side and front walls (freePlace.ts, wallFaces.ts). Grid furniture is unchanged.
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
import trophyFurnitureData from '../data/furniture/trophies.json';
import regularsFurnitureData from '../data/furniture/regulars.json';
import rareFindsFurnitureData from '../data/furniture/rareFinds.json';
import bedchamberFurnitureData from '../data/furniture/bedchamber.json';
import levelRewardFurnitureData from '../data/furniture/levelRewards.json';
import showpieceFurnitureData from '../data/furniture/showpieces.json';
import minerLodgeFurnitureData from '../data/furniture/minerLodge.json';
import fishersRestFurnitureData from '../data/furniture/fishersRest.json';
import bardsCornerFurnitureData from '../data/furniture/bardsCorner.json';
import gardenBarnFurnitureData from '../data/furniture/gardenBarn.json';
import claw2FurnitureData from '../data/furniture/claw2.json';
import bloomsCuriosFurnitureData from '../data/furniture/bloomsCurios.json';
import hearthSupperFurnitureData from '../data/furniture/hearthSupper.json';
import bakehouseFurnitureData from '../data/furniture/bakehouse.json';
import rackSetFurnitureData from '../data/furniture/rackSets.json';
import parlourFurnitureData from '../data/furniture/parlour.json';
import colourSetFurnitureData from '../data/furniture/colourSets.json';
import aquariumFurnitureData from '../data/furniture/aquariums.json';
import { APPROACH_REACH_PX, BUILD_CELL, CASHIER_BEHIND_PX, CASK_SLOTS, CELLAR_RACK_MAX_BY_LEVEL, PLACE_FREE_GAP, WALL_WINDOWS_FREE_BACK,
  STAFF_ZONE_DEPTH_PX,
  STAFF_ZONE_SIDE_PX, SNAP, WALL_BAND } from './config.ts';
import { barExtensionsConnected, canRemoveBarPiece, isBarPiece } from './barExtension.ts';
import { fixedBlockers } from './farmLayout.ts';
import { buildNavGrid, cellAt, isCellFree, nearestFreeCell, reachableCells } from './nav.ts';
import { innDoorSpotRects, innDoorwayRects } from './innDoors.ts';
import { blockRects, cellOf, cellRectOf, doorX, doorY, doorZoneRect, hearthBreast, rectInsideFloor, rectsOverlap, stairHides, wallBands, type Room } from './room.ts';
import { normRot, softFoot } from './placeFreeRule.ts';
import { overWindow, runOf, wallRuns, wallSpanOf, type WallSide } from './wallFaces.ts';
import { FISH_TROPHY_TYPES } from './fishTrophyTypes.ts';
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
  // TP1 TROPHIES: one bound decor piece per collection set + 3 Pocket Barrels (inCatalog false, noDrop, appeal 0, baseValue 0; trophies.ts).
  ...(trophyFurnitureData as FurnitureType[]),
  // RG2 REGULARS: one bound keepsake per finished regular story (inCatalog false, noDrop, appeal 0, baseValue 0; regularsStory.ts).
  ...(regularsFurnitureData as FurnitureType[]),
  // RF RARE FINDS (docs/PLAN-RARE-FINDS-10DEC.md): 12 crafted decor pieces, each with one rare find as its star (inCatalog false; rareFinds.ts).
  ...(rareFindsFurnitureData as FurnitureType[]),
  // MI-1 SNUG BEDCHAMBER (docs/PLAN-MORE-ITEMS-10DEC.md): 12 hotel-room pieces, 3 new beds (stalls, workshop, one splice seed; bedchamber.ts).
  ...(bedchamberFurnitureData as FurnitureType[]),
  // MI-5 MINER'S LODGE: 12 workshop pieces that eat ore, bars and coal (recipesMinerLodge.json; models/minerLodge.ts).
  ...(minerLodgeFurnitureData as FurnitureType[]),
  // MI-7 FISHER'S REST: 12 workshop pieces that eat flotsam (driftwood, old boot, shell, glass bottle, pearl; recipesFishersRest.json; models/fishersRest.ts).
  ...(fishersRestFurnitureData as FurnitureType[]),
  // MI-14 BARD'S CORNER: 9 stage and music pieces (3 at the stalls, 5 workshop, the hurdy-gurdy by splice; recipesBardsCorner.json; models/bardsCorner.ts).
  ...(bardsCornerFurnitureData as FurnitureType[]),
  // MI-11 GARDEN AND BARN: 12 garden and yard pieces (4 at Plank & Peg, 8 workshop; recipesGardenBarn.json; models/gardenBarn.ts).
  ...(gardenBarnFurnitureData as FurnitureType[]),
  // MI-9 CLAW PILE, SECOND SHELF: 12 more claw prizes (clawPrizes.json; skill only, earned tokens only; models/clawShelf2.ts).
  ...(claw2FurnitureData as FurnitureType[]),
  // MI-13 PRESSED BLOOMS (19 wall frames, one per crop, workshop: crop + glass + wood; recipesBlooms.json) AND WILD CURIOS (8 pieces from
  // the daily wild finds, dailyFinds.json decor; models/bloomsCurios.ts).
  ...(bloomsCuriosFurnitureData as FurnitureType[]),
  // MI-15 HEARTH SUPPER: 8 winter-supper tavern pieces (4 at the stalls, 4 workshop; recipesHearthSupper.json; models/hearthSupper.ts).
  ...(hearthSupperFurnitureData as FurnitureType[]),
  // LEVEL REWARDS: pieces only a level gift gives (levelGifts.json; no stall, no recipe). great_hearth = level 75 (models/greatHearth.ts).
  ...(levelRewardFurnitureData as FurnitureType[]),
  // SHOWPIECES: earned in the Book's Trophies (trophies.json showpieces), bound, appeal 0 (inCatalog false, noDrop; client models/showpieces.ts).
  ...(showpieceFurnitureData as unknown as FurnitureType[]),
  // THE OLD BAKEHOUSE: the first item set, 8 pieces, only from kitchen orders (recipesBakehouse.json; client models/bakehouse.ts, showpieces.ts).
  ...(bakehouseFurnitureData as FurnitureType[]),
  // THE RACK SETS: hunter's lodge, armoury, alchemist: 24 pieces, only from Workshop orders (recipesRackSets.json; client models/showpieces.ts).
  ...(rackSetFurnitureData as FurnitureType[]),
  // THE VELVET PARLOUR: the rich red set, 8 pieces, only from Workshop orders (recipesParlour.json; client models/parlour.ts).
  ...(parlourFurnitureData as FurnitureType[]),
  // THE COLOUR SETS: smithy, sea, lord's table, lamps, wizard, ruins: 36 pieces, only from Workshop orders (recipesColourSets.json; client models/showpieces.ts).
  ...(colourSetFurnitureData as FurnitureType[]),
  // THE AQUARIUMS: four more fish tanks, only from Workshop orders (recipesAquariums.json; client models/aquariums.ts); the first fish_tank stays in furniture.json.
  ...(aquariumFurnitureData as FurnitureType[]),
  // THE WALL TROPHIES: one per species of fish, only from a catch of nearly its full length (fishTrophy.ts; client models/showcase.ts).
  ...FISH_TROPHY_TYPES,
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
    .filter((i) => types(i.typeId).blocks && !types(i.typeId).placeFree)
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
export function snapToWallSpot(room: Room, type: FurnitureType, x: number, y: number, bands: readonly Rect[] = wallBands(room)): Point {
  const h = Math.min(type.height, WALL_BAND);
  let best: Point = { x, y };
  let bestD = Infinity;
  for (const b of bands) {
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

/** How many casks a cellar of this level holds in all: its keg racks x CASK_SLOTS (config CELLAR_RACK_MAX_BY_LEVEL). A loose cellar cask counts as one. */
export function cellarCaskCap(level: number): number {
  return (CELLAR_RACK_MAX_BY_LEVEL[level - 1] ?? 0) * CASK_SLOTS;
}

/** CEL-4: a cellar takes only so many casks per level (`items` = the others, without the one being moved). Then no spot of it fits. */
export function rackLimitReached(room: Room, items: readonly FurnitureItem[], type: FurnitureType, types: FurnitureLookup = getFurnitureType): boolean {
  if (room.kind !== 'cellar' || !type.casks) return false;
  const holds = (t: FurnitureType): number => (t.casks ? t.caskSlots ?? CASK_SLOTS : 0);
  return items.reduce((n, o) => (o.roomId === room.id ? n + holds(types(o.typeId)) : n), holds(type)) > cellarCaskCap(room.level);
}

/**
 * True if an item of this type may stand on the floor (or the wall band) at (x, y). `items` are
 * the other items (leave out the one being moved); only those in this room count.
 * A custom route check must include the middle and all bar points in its flood.
 */
export function canPlace(
  room: Room,
  items: readonly FurnitureItem[],
  type: FurnitureType,
  x: number,
  y: number,
  facing: Facing,
  types: FurnitureLookup = getFurnitureType,
  checkRoutes?: (fp: Rect, bars: Point[]) => boolean,
): boolean {
  if (!fitsRoomKind(type, room) || !type.facings.includes(facing)) return false;
  if (rackLimitReached(room, items, type, types)) return false;
  if (type.wall) {
    // OA-10: anywhere on a back wall band (free x and y, the whole item inside one band).
    const wr = wallItemRect({ x, y, facing }, type);
    if (!wallBands(room).some((b) => wr.x >= b.x && wr.x + wr.w <= b.x + b.w && wr.y >= b.y && wr.y + wr.h <= b.y + b.h)) return false;
    // An Inn door (step MB-2): no wall item over the doorway.
    if (innDoorwayRects(room, true).some((d) => rectsOverlap(wr, d))) return false;
    if (stairHides(room, 'back', wr.x, 0)) return false;
    // SAVE 92: nor on the chimney breast of the big tavern.
    const breast = hearthBreast(room);
    if (breast && rectsOverlap(wr, { x: breast.x, y: breast.y - 2 * BUILD_CELL, w: breast.w, h: 2 * BUILD_CELL })) return false;
    // FP1: only pieces on a back wall count here (side and front walls: freePlace.ts). The window rule on back walls is behind WALL_WINDOWS_FREE_BACK.
    if (WALL_WINDOWS_FREE_BACK && !type.overWindow) {
      const runs = wallRuns(room);
      const span = wallSpanOf(room, { x, y }, type, runs);
      const run = span ? runOf(runs, span) : null;
      if (span && run && overWindow(run, span)) return false;
    }
    return !items.some(
      (o) => o.roomId === room.id && types(o.typeId).wall && !o.wallSide && rectsOverlap(wr, wallItemRect(o, types(o.typeId))),
    );
  }
  if (type.placeFree) return canStandFree(room, items, type, { x, y: y - footprintSize(type, facing).d / 2 }, types);
  const fp = footprintRect({ x, y, facing }, type);
  if (!isOnGrid({ x, y, facing }, type) || !rectInsideFloor(room, fp)) return false;
  if (rectsOverlap(fp, doorZoneRect(room))) return false;
  // The spots of the Inn doors stay free like the door zone (step MB-2).
  if (innDoorSpotRects(room).some((r) => rectsOverlap(fp, r))) return false;
  // RUG STACK 19 DEC (owner: nothing stands inside another thing): a rug still goes under and over furniture and other rugs (IDEAS
  // E12), but never on a cell with a block stack or a plant, nor on the farm's fixed pieces: it would sit inside them.
  if (!type.blocks) return ![...fixedBlockers(room), ...blockRects(room)].some((b) => rectsOverlap(fp, b));
  const blockers = roomBlockers(room, items, types);
  if (blockers.some((b) => rectsOverlap(fp, b))) return false;
  // FP1: furniture never lands on small decor that stands on the floor (move the candle first).
  if (freeFloorPieces(items, room.id, types).some((o) => pointInside(fp, freeCentre(o, types(o.typeId))))) return false;
  if (!checkRoutes && !doorReachesMiddle(room, [...blockers, fp])) return false;
  // OA-6: a bar piece (counter or extension) leaves every extension joined to the counter in a straight line.
  if (isBarPiece(type) && !barExtensionsConnected([...items, { typeId: type.id, x, y, facing, roomId: room.id, onItemUid: null }], room.id, types)) return false;
  // MODULAR BAR (19 Nov): every bar piece is served from behind. The staff spot behind each piece (this one too) must stay reachable from the door,
  // whatever is placed: a piece, a table or a stove may never shut the bar off.
  const bars = items.filter((o) => o.roomId === room.id && o.onItemUid === null && types(o.typeId).servedFromBehind === true).map((o) => behindPoint(o, types(o.typeId)));
  if (type.servedFromBehind) bars.push(behindPoint({ x, y, facing }, type));
  if (checkRoutes) return checkRoutes(fp, bars);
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

// ---------- FP1: free small decor (owner 4 Dec) ----------

function pointInside(r: Rect, p: Point): boolean {
  return p.x > r.x && p.x < r.x + r.w && p.y > r.y && p.y < r.y + r.h;
}

/** The middle of a placed free piece (its anchor is the bottom centre of its data footprint, like every item). */
export function freeCentre(item: Pose, type: FurnitureType): Point {
  return { x: item.x, y: item.y - footprintSize(type, item.facing).d / 2 };
}

/** The placeFree pieces standing on the floor of the room. */
export function freeFloorPieces(items: readonly FurnitureItem[], roomId: number, types: FurnitureLookup = getFurnitureType): FurnitureItem[] {
  return floorItems(items, roomId, types).filter((i) => types(i.typeId).placeFree === true);
}

/** The cells where staff stand behind the bar pieces: small decor keeps them free. */
export function staffSpotRects(items: readonly FurnitureItem[], roomId: number, types: FurnitureLookup = getFurnitureType): Rect[] {
  return floorItems(items, roomId, types)
    .filter((o) => types(o.typeId).servedFromBehind === true)
    .map((o) => {
      const cell = cellOf(behindPoint(o, types(o.typeId)));
      return cellRectOf(cell.c, cell.r);
    });
}

/**
 * The usable TOP of a placed piece, world px (turned with the piece), or null when it has none: the type's `top` rectangle, else (a `surface` type or a top
 * without a rectangle) the whole footprint. A piece that stands on something has no top (one level only).
 */
export function topRect(item: Pose & { onItemUid?: number | null }, type: FurnitureType): Rect | null {
  if ((!type.top && !type.surface) || type.wall || (item.onItemUid ?? null) !== null) return null;
  const fp = footprintRect(item, type);
  const t = type.top;
  if (!t || t.dx === undefined || t.dy === undefined || t.w === undefined || t.d === undefined) return fp;
  // The rectangle is given from the anchor for 'down': its corners relative to the footprint centre, turned with the facing.
  const turns = TURN_ORDER.indexOf(item.facing);
  const a = rotateQuarter({ x: t.dx, y: t.dy + type.d / 2 }, turns);
  const b = rotateQuarter({ x: t.dx + t.w, y: t.dy + t.d + type.d / 2 }, turns);
  const cx = fp.x + fp.w / 2;
  const cy = fp.y + fp.h / 2;
  return { x: cx + Math.min(a.x, b.x), y: cy + Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) };
}

/** A middle kept on a top: its small foot inside the rectangle (a top smaller than the foot: its middle line). */
export function clampToTop(top: Rect, c: Point): Point {
  const half = softFoot(c).w / 2;
  const axis = (v: number, lo: number, size: number): number => (size <= 2 * half ? lo + size / 2 : clamp(v, lo + half, lo + size - half));
  return { x: axis(c.x, top.x, top.w), y: axis(c.y, top.y, top.h) };
}

/** True when another free piece on the same floor or top has its middle closer than PLACE_FREE_GAP to c. */
function crowded(c: Point, others: readonly FurnitureItem[], types: FurnitureLookup): boolean {
  return others.some((o) => {
    const oc = freeCentre(o, types(o.typeId));
    return Math.hypot(oc.x - c.x, oc.y - c.y) < PLACE_FREE_GAP;
  });
}

/**
 * FP1: true if a placeFree piece may stand on the FLOOR with its middle at c: its small foot on the floor, off the door zone, the Inn door spots and the staff spots,
 * its middle not inside anything that blocks walking, and not in the middle of another free piece. It never blocks anything itself.
 */
export function canStandFree(room: Room, items: readonly FurnitureItem[], _type: FurnitureType, c: Point, types: FurnitureLookup = getFurnitureType): boolean {
  const foot = softFoot(c);
  if (!rectInsideFloor(room, foot)) return false;
  if (rectsOverlap(foot, doorZoneRect(room))) return false;
  if (innDoorSpotRects(room).some((r) => rectsOverlap(foot, r))) return false;
  if (staffSpotRects(items, room.id, types).some((r) => rectsOverlap(foot, r))) return false;
  if (roomBlockers(room, items, types).some((b) => pointInside(b, c))) return false;
  return !crowded(c, freeFloorPieces(items, room.id, types), types);
}

/**
 * FP1: a placeFree piece dropped with its anchor at (x, y): the spot on the TOP of the piece under its middle (any piece with a top: tables, bar pieces, shelves,
 * the mantel), the middle kept inside the top. Null when no top is under it, or the spot is taken by a structural rider (register, taps) or by the middle of another free piece.
 */
export function snapToTop(
  room: Room,
  items: readonly FurnitureItem[],
  type: FurnitureType,
  x: number,
  y: number,
  facing: Facing,
  types: FurnitureLookup = getFurnitureType,
  _snap = true,
): SurfaceSpot | null {
  const fd = footprintSize(type, facing).d;
  const want = { x, y: y - fd / 2 };
  const under = floorItems(items, room.id, types).find((s) => {
    const st = types(s.typeId);
    if (!st.top && !st.surface) return false;
    const r = footprintRect(s, st);
    return want.x >= r.x && want.x <= r.x + r.w && want.y >= r.y && want.y <= r.y + r.h;
  });
  const top = under ? topRect(under, types(under.typeId)) : null;
  if (!under || !top) return null;
  const c = clampToTop(top, want);
  const foot = softFoot(c);
  const riders = ridersOf(items, under.uid);
  if (riders.some((r) => !types(r.typeId).placeFree && rectsOverlap(foot, footprintRect(r, types(r.typeId))))) return null;
  if (crowded(c, riders.filter((r) => types(r.typeId).placeFree === true), types)) return null;
  return { x: c.x, y: c.y + fd / 2, onItemUid: under.uid };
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
  if (type.placeFree) return type.wall || !fitsRoomKind(type, room) ? null : snapToTop(room, items, type, x, y, facing, types, snap);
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
  /** FP1: the turn of a placeFree piece (degrees); absent = 0. */
  rot?: number;
  /** FP1: a wall piece on a side or front wall: the side and the height of its bottom (px). Absent = a back wall. */
  wallSide?: Exclude<WallSide, 'back'>;
  z?: number;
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
  checkRoutes?: (fp: Rect, bars: Point[]) => boolean,
): Placement {
  if (type.wall) ({ x, y } = snapToWallSpot(room, type, x, y));
  if (!carrying || type.placeFree) {
    const spot = snapToSurface(room, items, type, x, y, facing, types, snap);
    if (spot) return { ...spot, facing, ok: true };
  }
  return { x, y, facing, onItemUid: null, ok: canPlace(room, items, type, x, y, facing, types, checkRoutes) };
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
  /** FP1: the turn of a placeFree piece (absent = it keeps its turn). */
  rot?: number;
  /** FP1: a wall piece on a side or front wall (absent = a back wall). */
  wallSide?: Exclude<WallSide, 'back'>;
  z?: number;
}

/** The item at its new place: the FP1 fields follow `to` (a wall piece's side always; the turn when given), and are dropped when they say nothing. */
function settle(item: FurnitureItem, to: MoveTo, type: FurnitureType): FurnitureItem {
  const { rot: oldRot, wallSide: _side, z: _z, ...rest } = item;
  const rot = type.placeFree && !type.wall ? normRot(to.rot ?? oldRot ?? 0) : 0;
  return {
    ...rest, x: to.x, y: to.y, facing: to.facing, roomId: to.roomId, onItemUid: to.onItemUid,
    ...(rot !== 0 ? { rot } : {}),
    ...(type.wall && to.wallSide ? { wallSide: to.wallSide, z: to.z ?? 0 } : {}),
  };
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
  const moved = settle(item, to, type);
  const oldCenter = footprintCenter(item, type);
  const newCenter = footprintCenter(moved, type);
  const top = footprintRect(moved, type);
  const freeTop = topRect(moved, type);
  const turns = turnsBetween(item.facing, to.facing);
  const placed: Rect[] = [];
  const riders = new Map<number, FurnitureItem>();
  for (const r of ridersOf(items, uid)) {
    const rt = types(r.typeId);
    const { w: rw, d: rd } = footprintSize(rt, r.facing);
    const off = rotateQuarter({ x: r.x - oldCenter.x, y: r.y - rd / 2 - oldCenter.y }, turns);
    if (rt.placeFree || rt.freeOnSurface) {
      // Free decor keeps its place on the top (turned with it), its middle kept inside the top; no cell snapping. No top any more (or the bag): back to the bag.
      if (!freeTop || to.roomId === null) {
        riders.set(r.uid, { ...r, roomId: null, onItemUid: null });
        continue;
      }
      const c = clampToTop(freeTop, { x: Math.round(newCenter.x + off.x), y: Math.round(newCenter.y + off.y) });
      const rot = normRot((r.rot ?? 0) + 90 * turns);
      const { rot: _old, ...rider } = r;
      riders.set(r.uid, { ...rider, x: c.x, y: c.y + rd / 2, roomId: to.roomId, ...(rot !== 0 ? { rot } : {}) });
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
