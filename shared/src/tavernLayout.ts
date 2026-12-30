// KITCHEN APART (owner 14 + 15 Dec, option 2; SAVE 56; docs/PLAN-KITCHEN-15DEC.md step 1): an OLD tavern (one open kitchen annex) becomes the
// tavern with a walled brewhouse and kitchen room ONLY when the player says so. Pure.
//
// - markApartOffer: migration 55 -> 56. Every old tavern on a shape with back-room data gets `apartOffer` (nothing moves, the floor stays).
// - chooseTavernLayout: the player's answer on the card. Both answers build the new floor (backRooms 'apart'); then
//   'keep' (Keep mine): every piece that still stands well stays exactly where it is; the BAR always moves (its old row is the new wall) to the
//     start bar row in the hall, the register and taps riding along; a station that no longer fits goes to the nearest free spot in its back
//     room (T15B-2: never a bagged stove while the kitchen has room); whatever else no longer fits goes to the bag.
//   'rearrange' (Rearrange for me): the bar is ALWAYS laid again on the start bar row, then the start pieces (first table, its chairs, bar
//     stools, barrel, stove, hatch) go to the spots a new tavern has them on, the other brewing barrels and cask racks into the brewhouse and
//     the other stoves, prep tables and hatches into the kitchen, AGAINST A WALL (stationSpot; owner 15 Dec: nothing floats 'in front');
//     a station with no spot left waits in the bag (never in the hall); other blocking pieces that no longer fit, or stand in the back rooms
//     or the staff strip, go to the nearest free spot in the hall (hallSpot), else the bag; then every hall chair and stool faces a table or
//     the bar front (seatTowardTables). Every spot keeps the stations, bar, gates, pass and doors reachable (apartLayoutCheck.ts).
//   Blocks and plants on cells that are no floor any more (or on a gate or door spot) come back to the bag through the ledger ('block_return',
//   'door_spot'); machines that went to the bag hand back their crops, casks and mugs (returnOrphan*). Nothing is ever lost.

import { backToWall, facedTable, isSingleSeat, serviceProblems, sideCells, stationHome } from './apartLayoutCheck.ts';
import { hallDown } from './bigTavern.ts';
import { BUILD_CELL, TAVERN_FULL_ITEMS } from './config.ts';
import { returnBlocks, returnPlants } from './economy.ts';
import { ovenCells } from './kitchenFixtures.ts';
import { canPlace, footprintRect, getFurnitureType, nearestValidPlacement, pickUpItem, poseAtCell, ridersOf, snapToWallSpot, wallItemRect } from './furniture.ts';
import type { GameState } from './gameState.ts';
import { clearDoorSpots } from './innDoorClear.ts';
import { innDoorSpotRects, innDoorSpots, innDoorwayRects } from './innDoors.ts';
import { edgeAdjacent } from './kitchen.ts';
import { returnOrphanBrews } from './brewing.ts';
import { returnOrphanCasks } from './casks.ts';
import { returnOrphanCooks } from './cooking.ts';
import { returnOrphanWorks } from './stations.ts';
import { returnOrphanStash } from './stash.ts';
import { returnOrphanTaps } from './taps.ts';
import { cellOnFloor, doorZoneRect, isTavernHall, rectInsideFloor, rectsOverlap, roomAnnex, roomApart, roomAtLevel, shapeHasApart, startSpotsOf, wallBands, type Room } from './room.ts';
import type { FurnitureItem, FurnitureType, Point, Rect } from './types.ts';
import { runOf, wallRuns, wallSpanOf } from './wallFaces.ts';

/** 'rearrange' / 'keep' answer the KITCHEN APART card; 'cellar' / 'sidedoor' answer the cellar door card (TAVERN 22 DEC). */
export type LayoutChoice = 'rearrange' | 'keep' | 'cellar' | 'sidedoor';

/** Which card the tavern waits for: the apart layout first, then (an apart tavern with its brewhouse wing) the cellar door. */
export function tavernOfferKind(state: Pick<GameState, 'rooms' | 'tavern'>): 'apart' | 'cellar' | null {
  if (layoutOfferRoom(state)) return 'apart';
  return cellarOfferRoom(state) ? 'cellar' : null;
}

/**
 * TAVERN 22 DEC: an apart tavern whose cellar door was never settled waits for 'Move the door / Keep my brewhouse': no plan version (made
 * before 21 Dec) or 2 (the stair arch behind the bar, retired: the owner found it in a strange place).
 */
export function cellarOfferRoom(state: Pick<GameState, 'rooms' | 'tavern'>): Room | null {
  const room = state.rooms.find((r) => r.id === state.tavern.roomId);
  return room && roomApart(room) && (room.planV === undefined || room.planV === 2) ? room : null;
}

/**
 * Where the opening pieces of the brewhouse wing stand without it (col, row, facing; innFurnishing.ts uses the same table): the mug shelf on
 * the west wall in the cask corner, the barrels and the crate as the kitchen's supplies in its south-east corner (a negative col counts from
 * the kitchen's right edge: -1 = its last column).
 */
export const NOOK_SPOTS: Readonly<Record<string, readonly (readonly [number, number, FurnitureItem['facing']])[]>> = {
  shelf: [[0, 6, 'right']],
  barrel: [[-1, 3, 'down'], [-2, 4, 'down']],
  crate: [[-1, 4, 'down']],
};

/**
 * The answer on the cellar door card.
 * - 'cellar' = planV 3: the brewhouse wing goes, the hall's back wall runs on to the west corner and carries the cellar door left of the
 *   bar. Only what stood in the wing (or on the new door spot) moves: brewing barrels and cask racks into the cask corner beside the door,
 *   else against a kitchen wall, else the nearest free spot; the opening shelf, barrels and crate to their new places (NOOK_SPOTS); any other
 *   piece to the nearest free spot in the hall. Nowhere free = the bag. Hall and kitchen pieces, the bar and the taps never move.
 * - 'sidedoor' = planV 1: the wing stays, the cellar door is the one in its west wall; only a tavern with the stair arch (planV 2) can have a
 *   piece on that door spot, which then moves aside.
 * Wall pieces that lost their wall go to the nearest free back wall spot, else the bag; blocks and plants off the floor or on the door spot
 * come back through the ledger. Null also when the new door could not be reached (nothing changes then). Machines keep what they hold (it hangs on the uid); a bagged one hands it back (returnOrphan*).
 */
function chooseCellarDoor(state: GameState, mode: 'cellar' | 'sidedoor', at: number): GameState | null {
  const old = cellarOfferRoom(state);
  if (!old) return null;
  const room: Room = roomAtLevel({ ...old, planV: mode === 'cellar' ? 3 : 1 }, old.level);
  const id = room.id;
  const withRoom = (items: FurnitureItem[]): GameState => ({ ...state, items, rooms: state.rooms.map((r) => (r.id === id ? room : r)) });
  if (mode === 'sidedoor' && old.planV === undefined) return withRoom(state.items.slice()); // the side door is where it was: nothing moves
  const back = roomApart(room)!;
  let items = state.items.slice();
  const doors = innDoorSpots(room);
  const cellar = doors.find((d) => d.id === 'tavern_to_cellar')!;
  const gone = (i: FurnitureItem): boolean => {
    const fp = footprintRect(i, getFurnitureType(i.typeId));
    return !rectInsideFloor(room, fp) || doors.some((d) => rectsOverlap(d.spot, fp));
  };
  /** Whether the player can still walk to the new cellar door. */
  const doorOpen = (list: readonly FurnitureItem[]): boolean => !serviceProblems(room, list).some((q) => q.startsWith('door tavern_to_cellar'));
  const floor = items.filter((i) => i.roomId === id && i.onItemUid === null && !getFurnitureType(i.typeId).wall);
  const wing = new Set(floor.filter(gone).map((i) => i.uid));
  // Only when the door would be walled in: the pieces right in front of it make room too (never the bar).
  if (!doorOpen(items.filter((i) => !wing.has(i.uid)))) {
    const front = { ...cellar.spot, y: cellar.spot.y + BUILD_CELL };
    for (const i of floor) if (!isBar(getFurnitureType(i.typeId)) && rectsOverlap(front, footprintRect(i, getFurnitureType(i.typeId)))) wing.add(i.uid);
  }
  const lost = floor
    .filter((i) => wing.has(i.uid))
    .sort((a, b) => Number(!homeOf(getFurnitureType(a.typeId))) - Number(!homeOf(getFurnitureType(b.typeId))) || a.uid - b.uid);
  const lift = (it: FurnitureItem): void => void (items = moveTo(items, it, { x: -10000, y: -10000, facing: it.facing }));
  for (const it of lost) lift(it);
  const lastCol = (back.kitchen.x + back.kitchen.w) / BUILD_CELL - 1;
  for (const was of lost) {
    const cur = items.find((i) => i.uid === was.uid)!;
    const t = getFurnitureType(cur.typeId);
    const rest = items.filter((o) => o.uid !== cur.uid && o.onItemUid !== cur.uid);
    let pose: { x: number; y: number; facing: FurnitureItem['facing'] } | null = null;
    const home = homeOf(t);
    if (home) pose = stationSpot(room, items, cur, back[home], back.nook) ?? (home === 'brewhouse' ? stationSpot(room, items, cur, back.kitchen, true) : null);
    else if (back.nook) {
      const before = new Set(serviceProblems(room, rest));
      for (const [c, r, facing] of NOOK_SPOTS[cur.typeId] ?? []) {
        const p = { ...poseAtCell(t, facing, c < 0 ? lastCol + 1 + c : c, r), facing };
        if (!canPlace(room, rest, t, p.x, p.y, facing) || serviceProblems(room, [...rest, { ...cur, ...p }]).some((q) => !before.has(q))) continue;
        pose = p;
        break;
      }
    }
    if (!pose && !home && t.blocks) pose = hallSpot(room, items, cur, { x: was.x, y: was.y });
    pose ??= nearestValidPlacement(room, rest, t, cur.facing, { x: was.x, y: was.y });
    items = pose ? moveTo(items, cur, pose) : toBag(room, items, cur);
  }
  // Wall pieces: the ones on a wall that is gone, or over the new doorway.
  const runs = wallRuns(room);
  for (const it of items.filter((i) => i.roomId === id && i.onItemUid === null && getFurnitureType(i.typeId).wall)) {
    const t = getFurnitureType(it.typeId);
    if (it.wallSide) {
      const span = wallSpanOf(room, it, t, runs);
      if (span && runOf(runs, span) && !innDoorSpots(room).some((d) => d.side === 'west' && it.wallSide === 'left' && span.from < d.doorway.y + d.doorway.h && span.to > d.doorway.y)) continue;
    } else {
      const wr = wallItemRect(it, t);
      if (wallBands(room).some((b) => inside(b, wr)) && !innDoorwayRects(room).some((d) => rectsOverlap(d, wr))) continue;
    }
    const { wallSide: _side, z: _z, ...plain } = it;
    const rest = items.filter((o) => o.uid !== it.uid);
    const p = snapToWallSpot(room, t, it.x, it.y);
    items = canPlace(room, rest, t, p.x, p.y, 'down')
      ? items.map((i) => (i.uid === it.uid ? { ...plain, x: p.x, y: p.y, facing: 'down' as const } : i))
      : pickUpItem(items, it.uid).map((i) => (i.uid === it.uid ? { ...plain, roomId: null } : i));
  }
  if (!doorOpen(items)) return null; // the player's own bar or furniture closes the corner off: nothing changes, the card says why
  return settleFloor(withRoom(items), id, at);
}

/** Migration 55 -> 56: every old tavern (open annex) on a shape that has back rooms waits for the player's choice. Nothing moves. */
export function markApartOffer(rooms: readonly Room[]): Room[] {
  return rooms.map((r) => (r.kind === 'shop' && r.annexAbove === true && r.backRooms !== 'apart' && shapeHasApart(r.shape) ? { ...r, apartOffer: true as const } : r));
}

/** The tavern that waits for the choice, or null. */
export function layoutOfferRoom(state: Pick<GameState, 'rooms' | 'tavern'>): Room | null {
  const room = state.rooms.find((r) => r.id === state.tavern.roomId);
  return room && room.apartOffer === true && room.backRooms !== 'apart' && shapeHasApart(room.shape) ? room : null;
}

const isBar = (t: FurnitureType): boolean => t.autotile === 'bar';
/** Rearrange: the start spot keys per piece type (the first pieces of a type take them in uid order) and the facing of each spot. */
const START_KEYS: readonly (readonly [string, readonly string[]])[] = [
  ['table', ['table']],
  ['chair', ['chair_left', 'chair_right', 'chair_back', 'chair_front']],
  ['bar_stool', ['bar_stool_1', 'bar_stool_2']],
  ['brewing_barrel', ['brewing_barrel']],
  ['stove', ['stove']],
  ['serving_hatch', ['serving_hatch']],
];
const START_FACING = new Map<string, FurnitureItem['facing']>([...TAVERN_FULL_ITEMS.map((s) => [s.key, s.facing] as const), ['serving_hatch', 'down']]);
/** Which back room a station belongs in (rearrange), or null for any other piece. */
const homeOf = stationHome;

const inside = (outer: Rect, r: Rect): boolean => r.x >= outer.x && r.y >= outer.y && r.x + r.w <= outer.x + outer.w && r.y + r.h <= outer.y + outer.h;

/** True if a floor piece stands well in the room: on the floor, off the door zone, door spots and gates, not over another blocking piece. */
function standsWell(room: Room, items: readonly FurnitureItem[], it: FurnitureItem): boolean {
  const t = getFurnitureType(it.typeId);
  const fp = footprintRect(it, t);
  if (!rectInsideFloor(room, fp) || rectsOverlap(fp, doorZoneRect(room)) || innDoorSpotRects(room).some((r) => rectsOverlap(fp, r))) return false;
  if (!t.blocks) return true;
  return !items.some((o) => o.uid !== it.uid && o.roomId === room.id && o.onItemUid === null && !getFurnitureType(o.typeId).wall && getFurnitureType(o.typeId).blocks && rectsOverlap(fp, footprintRect(o, getFurnitureType(o.typeId))));
}

/** Moves a piece (and what rides on it) to a pose. */
function moveTo(items: FurnitureItem[], it: FurnitureItem, pose: { x: number; y: number; facing: FurnitureItem['facing'] }): FurnitureItem[] {
  const dx = pose.x - it.x;
  const dy = pose.y - it.y;
  const riders = new Set(ridersOf(items, it.uid).map((r) => r.uid));
  return items.map((i) => (i.uid === it.uid ? { ...i, x: pose.x, y: pose.y, facing: pose.facing } : riders.has(i.uid) ? { ...i, x: i.x + dx, y: i.y + dy } : i));
}

/** Takes a piece (and its riders) out of the room, unless it can never be picked up: then it goes to the nearest free spot anywhere. */
function toBag(room: Room, items: FurnitureItem[], it: FurnitureItem): FurnitureItem[] {
  const t = getFurnitureType(it.typeId);
  if (t.noPickup) {
    const rest = items.filter((o) => o.uid !== it.uid && o.onItemUid !== it.uid);
    const pose = nearestValidPlacement(room, rest, t, it.facing, { x: it.x, y: it.y });
    if (pose) return moveTo(items, it, pose);
  }
  return pickUpItem(items, it.uid);
}

/** The cells the new bar is laid on: the start bar row first (left to right), then on to the right, then on to the left. */
function barCells(room: Room): Point[] {
  const spots = startSpotsOf(room) ?? {};
  const first = spots.bar;
  const last = spots.bar_end;
  if (!first || !last) return [];
  const out: Point[] = [];
  for (let x = first.x; x <= last.x; x += BUILD_CELL) out.push({ x, y: first.y });
  for (let x = last.x + BUILD_CELL; x < room.w; x += BUILD_CELL) out.push({ x, y: first.y });
  for (let x = first.x - BUILD_CELL; x > 0; x -= BUILD_CELL) out.push({ x, y: first.y });
  return out;
}

/**
 * A station's spot in its back room (owner 15 Dec: "the kitchen stands randomly in front; things must face the right way"): the spots
 * with the station's BACK TO A WALL of that room first (facing down on its back row; a piece that also turns 'right' along its west wall),
 * then a down-facing spot with a SIDE against its west or east wall, only then any spot; a prep table prefers a spot next to a stove (the
 * prep bonus); nearest to its start spot after that. `wallOnly` (rearrange, a piece beyond the start ones): no free-standing spot at all. A spot is taken only when it keeps every station's front cell, the bar's staff cells,
 * the gates, the pass and the door spots as free and reachable as they were (serviceProblems). Null = nowhere.
 */
function stationSpot(room: Room, items: readonly FurnitureItem[], it: FurnitureItem, area: Rect, wallOnly = false): { x: number; y: number; facing: FurnitureItem['facing'] } | null {
  const t = getFurnitureType(it.typeId);
  const spots = startSpotsOf(room) ?? {};
  const want = spots[t.stash ? 'serving_hatch' : t.cooks ? 'stove' : t.brews ? 'brewing_barrel' : t.preps ? 'stove' : ''] ?? { x: area.x + area.w / 2, y: area.y };
  // The hatch belongs on the pass (in the wall row), the rest inside the room.
  const back = roomApart(room)!;
  const target = t.stash ? { x: Math.min(area.x, back.pass.x), y: Math.min(area.y, back.pass.y), w: Math.max(area.x + area.w, back.pass.x + back.pass.w) - Math.min(area.x, back.pass.x), h: Math.max(area.y + area.h, back.pass.y + back.pass.h) - Math.min(area.y, back.pass.y) } : area;
  const rest = items.filter((o) => o.uid !== it.uid && o.onItemUid !== it.uid);
  const stoves = rest.filter((o) => o.roomId === room.id && o.onItemUid === null && getFurnitureType(o.typeId).cooks === true).map((o) => footprintRect(o, getFurnitureType(o.typeId)));
  // TAVERN CLUTTER 18 DEC: the bread oven's cells (kitchenFixtures.ts) only as a last resort: a piece there stands inside the oven.
  const oven = ovenCells(room);
  const inOven = (fp: Rect): boolean => oven.some(([c, r]) => fp.x < (c + 1) * BUILD_CELL && fp.x + fp.w > c * BUILD_CELL && fp.y < (r + 1) * BUILD_CELL && fp.y + fp.h > r * BUILD_CELL);
  const facings = t.facings.filter((f) => f === 'down' || f === 'right');
  const poses: { x: number; y: number; facing: FurnitureItem['facing']; rank: number; d: number }[] = [];
  for (const facing of facings) {
    for (let r = Math.floor(target.y / BUILD_CELL); r < (target.y + target.h) / BUILD_CELL; r++) {
      for (let c = Math.floor(target.x / BUILD_CELL); c < (target.x + target.w) / BUILD_CELL; c++) {
        const pose = poseAtCell(t, facing, c, r);
        const fp = footprintRect(pose, t);
        if (!inside(target, fp)) continue;
        const onPass = t.stash === true && inside(back.pass, fp);
        const backed = onPass || backToWall(fp, facing, area);
        const sideOn = facing === 'down' && (fp.x === area.x || (fp.x + fp.w === area.x + area.w && !(back.nook && area === back.brewhouse))); // (the cask corner has no east wall)
        if (facing !== 'down' && !backed) continue; // a turned piece only with its back to the west wall
        if (wallOnly && !backed && !sideOn) continue;
        const rank = (backed ? 0 : sideOn ? 2 : 4) + (t.preps === true && !stoves.some((s) => edgeAdjacent(fp, s)) ? 1 : 0) + (inOven(fp) ? 8 : 0);
        poses.push({ x: pose.x, y: pose.y, facing, rank, d: (pose.x - want.x) ** 2 + (pose.y - want.y) ** 2 });
      }
    }
  }
  poses.sort((a, b) => a.rank - b.rank || a.d - b.d || a.y - b.y || a.x - b.x);
  const before = new Set(serviceProblems(room, rest));
  for (const p of poses) {
    if (!canPlace(room, rest, t, p.x, p.y, p.facing)) continue;
    const placed = { ...it, roomId: room.id, onItemUid: null, x: p.x, y: p.y, facing: p.facing };
    if (serviceProblems(room, [...rest, placed]).some((q) => !before.has(q))) continue;
    return { x: p.x, y: p.y, facing: p.facing };
  }
  return null;
}

/** planV 3: the cask corner and the hall cells right in front of it (the barrel is worked from there), or null. */
function caskFront(room: Room): Rect | null {
  const back = roomApart(room);
  return back?.nook ? { x: back.brewhouse.x, y: back.brewhouse.y, w: back.brewhouse.w, h: back.brewhouse.h + BUILD_CELL } : null;
}

/**
 * Rearrange, any other blocking piece (a table, a chair, a cupboard): the free spot in the HALL (outside the staff zone: never in the
 * brewhouse, the kitchen, the wall row or the staff strip) nearest to `want`, that keeps the stations, the bar, the gates, the pass and
 * the doors as free and reachable as they were. Null = nowhere.
 */
function hallSpot(room: Room, items: readonly FurnitureItem[], it: FurnitureItem, want: Point): { x: number; y: number; facing: FurnitureItem['facing'] } | null {
  const t = getFurnitureType(it.typeId);
  const zone = roomAnnex(room);
  const front = caskFront(room);
  const rest = items.filter((o) => o.uid !== it.uid && o.onItemUid !== it.uid);
  const poses: { x: number; y: number; d: number }[] = [];
  for (let r = 0; r < room.h / BUILD_CELL; r++) {
    for (let c = 0; c < room.w / BUILD_CELL; c++) {
      const pose = poseAtCell(t, it.facing, c, r);
      const fp = footprintRect(pose, t);
      if ((zone && rectsOverlap(zone, fp)) || (front && rectsOverlap(front, fp))) continue;
      poses.push({ x: pose.x, y: pose.y, d: (pose.x - want.x) ** 2 + (pose.y - want.y) ** 2 });
    }
  }
  poses.sort((a, b) => a.d - b.d || a.y - b.y || a.x - b.x);
  let before: Set<string> | null = null;
  for (const p of poses) {
    if (!canPlace(room, rest, t, p.x, p.y, it.facing)) continue;
    before ??= new Set(serviceProblems(room, rest));
    const placed = { ...it, roomId: room.id, onItemUid: null, x: p.x, y: p.y };
    if (serviceProblems(room, [...rest, placed]).some((q) => !before!.has(q))) continue;
    return { x: p.x, y: p.y, facing: it.facing };
  }
  return null;
}

/** True when a station stands where the rearrange wants it: in its back room (the hatch: on the pass) with its back to a wall. */
function stationSettled(room: Room, back: NonNullable<ReturnType<typeof roomApart>>, items: readonly FurnitureItem[], it: FurnitureItem): boolean {
  const t = getFurnitureType(it.typeId);
  const home = stationHome(t);
  if (!home) return true;
  const fp = footprintRect(it, t);
  if (t.stash === true && inside(back.pass, fp)) return standsWell(room, items, it);
  return inside(back[home], fp) && backToWall(fp, it.facing, back[home]) && standsWell(room, items, it);
}

/**
 * Rearrange, the seats (owner 15 Dec: chairs and stools face the tables): a single-cell seat in the hall that faces no table or bar front
 * turns toward the table or bar front it stands beside; one beside none moves to the free spot beside a table (any side) or before a
 * bar piece nearest to where it stands, facing it; nowhere free = it stays. Seats are taken in uid order.
 */
function seatTowardTables(room: Room, items: FurnitureItem[]): FurnitureItem[] {
  const zone = roomAnnex(room);
  const tableLike = (o: FurnitureItem): boolean => {
    const ot = getFurnitureType(o.typeId);
    return o.roomId === room.id && o.onItemUid === null && (ot.surface || ot.servedFromBehind === true) && !stationHome(ot) && !(zone && inside(zone, footprintRect(o, ot)));
  };
  const seats = items.filter((i) => i.roomId === room.id && i.onItemUid === null && isSingleSeat(getFurnitureType(i.typeId))).sort((a, b) => a.uid - b.uid);
  for (const s0 of seats) {
    const s = items.find((i) => i.uid === s0.uid)!;
    const t = getFurnitureType(s.typeId);
    if (zone && inside(zone, footprintRect(s, t))) continue;
    if (facedTable(room, items, s, t)) continue;
    const turned = t.facings.find((f) => facedTable(room, items, { ...s, facing: f }, t) !== null);
    if (turned) {
      items = items.map((i) => (i.uid === s.uid ? { ...i, facing: turned } : i));
      continue;
    }
    const rest = items.filter((o) => o.uid !== s.uid);
    const cands: { x: number; y: number; facing: FurnitureItem['facing']; d: number }[] = [];
    for (const tb of rest.filter(tableLike)) {
      const tt = getFurnitureType(tb.typeId);
      const fp = footprintRect(tb, tt);
      const sides: FurnitureItem['facing'][] = tt.servedFromBehind === true ? [tb.facing] : ['down', 'up', 'left', 'right'];
      for (const side of sides) {
        const face = ({ down: 'up', up: 'down', left: 'right', right: 'left' } as const)[side];
        if (!t.facings.includes(face)) continue;
        for (const [c, r] of sideCells(fp, side)) {
          const pose = poseAtCell(t, face, c, r);
          if (zone && inside(zone, footprintRect(pose, t))) continue;
          cands.push({ x: pose.x, y: pose.y, facing: face, d: (pose.x - s.x) ** 2 + (pose.y - s.y) ** 2 });
        }
      }
    }
    cands.sort((a, b) => a.d - b.d || a.y - b.y || a.x - b.x);
    const before = new Set(serviceProblems(room, rest));
    for (const p of cands) {
      if (!canPlace(room, rest, t, p.x, p.y, p.facing)) continue;
      const moved = { ...s, x: p.x, y: p.y, facing: p.facing };
      if (serviceProblems(room, [...rest, moved]).some((q) => !before.has(q))) continue;
      items = moveTo(items, s, p);
      break;
    }
  }
  return items;
}

/**
 * Keep mine, a piece that no longer stands well (T15B-2, tester 15 Dec B: the stove, the hatch and on old saves the barrel went to the bag, so
 * a player could not cook or brew until he found and placed them): a STATION (barrel, cask rack, stove, prep table, hatch) goes to the free
 * spot nearest its start spot in its own back room, else the nearest free spot anywhere (from where it stood); only when nothing is free, or
 * for any other piece, it goes to the bag.
 */
function keepStation(room: Room, back: NonNullable<ReturnType<typeof roomApart>>, items: FurnitureItem[], it: FurnitureItem): FurnitureItem[] {
  const t = getFurnitureType(it.typeId);
  const home = homeOf(t);
  if (!home) return toBag(room, items, it);
  const spot = stationSpot(room, items, it, back[home]);
  if (spot) return moveTo(items, it, spot);
  const rest = items.filter((o) => o.uid !== it.uid && o.onItemUid !== it.uid);
  const pose = nearestValidPlacement(room, rest, t, it.facing, { x: it.x, y: it.y });
  return pose ? moveTo(items, it, pose) : toBag(room, items, it);
}

/**
 * The player's answer on the 'Rearrange for me / Keep mine' card (see the file head). Null when the tavern does not wait for it.
 * `at` = the game clock (ledger entries, machines handing back their contents).
 */
export function chooseTavernLayout(state: GameState, mode: LayoutChoice, at: number): GameState | null {
  if (mode === 'cellar' || mode === 'sidedoor') return chooseCellarDoor(state, mode, at);
  const offer = layoutOfferRoom(state);
  if (!offer) return null;
  // THE BIG TAVERN (SAVE 92): its apart kitchen is two rows deeper, so Keep mine takes the hall along: nothing ends up on the staff strip.
  if (mode === 'keep' && isTavernHall(offer)) state = hallDown(state, offer, offer);
  const old = layoutOfferRoom(state)!;
  const { apartOffer: _offer, ...plain } = old;
  // TAVERN 22 DEC: one card only. Rearrange = like a new tavern (planV 3: the cellar door left of the bar, no brewhouse wing); Keep mine = the
  // plan with the wing (planV 1): it has the most floor, so the most pieces stay where they are.
  const room: Room = roomAtLevel({ ...plain, backRooms: 'apart', planV: mode === 'rearrange' ? 3 : 1 }, old.level);
  const back = roomApart(room);
  if (!back) return null;
  const id = room.id;
  let items: FurnitureItem[] = state.items.slice();
  const floorOf = (): FurnitureItem[] => items.filter((i) => i.roomId === id && i.onItemUid === null && !getFurnitureType(i.typeId).wall).sort((a, b) => a.uid - b.uid);

  // 1. The bar: if a piece of it no longer stands well, the whole bar is laid again on the start bar row (riders along).
  const bars = floorOf().filter((i) => isBar(getFurnitureType(i.typeId)));
  // Rearrange lays the bar again on the start bar row always (like a new tavern: the bar stools and the staff strip belong to it).
  const barOk = mode === 'keep' && bars.every((b) => standsWell(room, items, b));
  if (!barOk && bars.length > 0) {
    const cells = barCells(room);
    const used = cells.slice(0, bars.length);
    // Pieces in the way of the new bar or the staff cell behind it make room (keep: the bag; rearrange: placed again below).
    // (the bar cell and the staff strip behind it, down from the wall row)
    const clear = used.map((p) => ({ x: p.x - BUILD_CELL / 2, y: back.shift, w: BUILD_CELL, h: p.y - back.shift }));
    for (const it of floorOf()) {
      const t = getFurnitureType(it.typeId);
      if (isBar(t) || !t.blocks) continue;
      if (clear.some((c) => rectsOverlap(c, footprintRect(it, t)))) items = mode === 'keep' && !homeOf(t) ? toBag(room, items, it) : moveTo(items, it, { x: -10000, y: -10000, facing: it.facing });
    }
    const sorted = bars.slice().sort((a, b) => a.y - b.y || a.x - b.x);
    sorted.forEach((b, k) => {
      const cur = items.find((i) => i.uid === b.uid)!;
      const p = used[k];
      items = p ? moveTo(items, cur, { x: p.x, y: p.y, facing: 'down' }) : toBag(room, items, cur);
    });
  }

  // 2. Rearrange: the start pieces (the first table, its chairs, the bar stools, the barrel, the stove, the hatch) go to the start spots of a
  // new tavern (a spot that is taken: the nearest free one); then the other stations go into their back rooms (already there = they stay).
  if (mode === 'rearrange') {
    const spots = startSpotsOf(room) ?? {};
    const lifted: { uid: number; key: string; facing: FurnitureItem['facing'] }[] = [];
    for (const [typeId, keys] of START_KEYS) {
      const pieces = floorOf().filter((i) => i.typeId === typeId);
      keys.forEach((key, k) => {
        const it = pieces[k];
        if (!it || !spots[key]) return;
        lifted.push({ uid: it.uid, key, facing: START_FACING.get(key) ?? it.facing });
        items = moveTo(items, it, { x: -10000, y: -10000, facing: it.facing });
      });
    }
    // The other stations are lifted too (an old prep table must not hold the start stove's spot); they come back in their rooms below.
    for (const it of floorOf()) if (homeOf(getFurnitureType(it.typeId))) items = moveTo(items, it, { x: -10000, y: -10000, facing: it.facing });
    // So is anything that stands in the staff zone or the cask corner (an old chair on the hatch's spot): step 3 gives it a place in the hall.
    const staff = [roomAnnex(room), caskFront(room)];
    for (const it of floorOf()) {
      const t = getFurnitureType(it.typeId);
      if (it.x >= 0 && t.blocks && !isBar(t) && staff.some((z) => z !== null && rectsOverlap(z, footprintRect(it, t)))) items = moveTo(items, it, { x: -10000, y: -10000, facing: it.facing });
    }
    for (const l of lifted) {
      const cur = items.find((i) => i.uid === l.uid)!;
      const t = getFurnitureType(cur.typeId);
      const at = spots[l.key]!;
      const rest = items.filter((o) => o.uid !== cur.uid && o.onItemUid !== cur.uid);
      if (canPlace(room, rest, t, at.x, at.y, l.facing)) items = moveTo(items, cur, { x: at.x, y: at.y, facing: l.facing });
      else {
        const home = homeOf(t);
        const spot = home ? stationSpot(room, items, cur, back[home]) : nearestValidPlacement(room, rest, t, l.facing, { x: at.x, y: at.y });
        if (spot) items = moveTo(items, cur, spot);
      }
    }
    // Stoves, barrels and racks before prep tables (a prep table looks for a stove to stand by), the hatch last.
    const order = (t: FurnitureType): number => (t.stash ? 2 : t.preps ? 1 : 0);
    for (const it of floorOf().sort((a, b) => order(getFurnitureType(a.typeId)) - order(getFurnitureType(b.typeId)) || a.uid - b.uid)) {
      const t = getFurnitureType(it.typeId);
      const home = homeOf(t);
      if (!home) continue;
      const area = back[home];
      const cur = items.find((i) => i.uid === it.uid)!;
      if (stationSettled(room, back, items, cur)) continue;
      items = moveTo(items, cur, { x: -10000, y: -10000, facing: cur.facing }); // lifted, so it never stands in its own way
      const up = items.find((i) => i.uid === it.uid)!;
      const spot = stationSpot(room, items, up, area, !lifted.some((l) => l.uid === it.uid))
        ?? (home === 'brewhouse' ? stationSpot(room, items, up, back.kitchen, true) : null); // the cask corner is small: more barrels line the kitchen walls
      if (spot) items = moveTo(items, items.find((i) => i.uid === it.uid)!, spot); // else: the bag in step 3 (its room has no wall spot left)
    }
  }

  // 3. Everything else that no longer stands well: keep -> the bag; rearrange -> the nearest free spot (from where it stood), else the bag.
  const before = new Map(state.items.map((i) => [i.uid, i] as const));
  const zone = roomAnnex(room);
  const front = caskFront(room);
  for (const it of floorOf()) {
    const cur = items.find((i) => i.uid === it.uid)!;
    const ct = getFurnitureType(cur.typeId);
    // Rearrange: a blocking piece that is no station leaves the staff zone (a table in the brewhouse, a chair in the kitchen) for the hall.
    const inBack = mode === 'rearrange' && ct.blocks && !homeOf(ct) && !isBar(ct) && [zone, front].some((z) => z !== null && rectsOverlap(z, footprintRect(cur, ct)));
    if (cur.roomId !== id || (standsWell(room, items, cur) && !inBack)) continue;
    if (mode === 'keep') {
      items = keepStation(room, back, items, cur);
      continue;
    }
    const t = getFurnitureType(cur.typeId);
    if (homeOf(t)) {
      items = toBag(room, items, cur); // a station never ends up in the hall: its back room is full, so it waits in the bag
      continue;
    }
    const was = before.get(cur.uid) ?? cur;
    items = moveTo(items, cur, { x: -10000, y: -10000, facing: cur.facing });
    const lifted = items.find((i) => i.uid === cur.uid)!;
    const rest = items.filter((o) => o.uid !== cur.uid && o.onItemUid !== cur.uid);
    const pose = t.blocks ? hallSpot(room, items, lifted, { x: was.x, y: was.y }) : nearestValidPlacement(room, rest, t, cur.facing, { x: was.x, y: was.y });
    items = pose ? moveTo(items, lifted, pose) : toBag(room, items, lifted);
  }
  // 3b. Rearrange: every chair and stool in the hall faces a table or the bar front (turned, or moved beside one).
  if (mode === 'rearrange') items = seatTowardTables(room, items);

  // 4. Wall pieces: the ones that still hang well stay; keep -> the bag; rearrange -> the nearest wall spot, else the bag.
  for (const it of items.filter((i) => i.roomId === id && i.onItemUid === null && getFurnitureType(i.typeId).wall && !i.wallSide)) {
    const t = getFurnitureType(it.typeId);
    const rest = items.filter((o) => o.uid !== it.uid);
    if (canPlace(room, rest, t, it.x, it.y, it.facing)) continue;
    const p = mode === 'rearrange' ? snapToWallSpot(room, t, it.x, it.y) : null;
    items = p && canPlace(room, rest, t, p.x, p.y, it.facing) ? moveTo(items, it, { x: p.x, y: p.y, facing: it.facing }) : pickUpItem(items, it.uid);
  }

  // 5. Seated guests move with their seat (the bar and stations moved; a chair that stayed keeps its guests where they are).
  const moved = new Map<number, Point>();
  for (const i of items) {
    const w = before.get(i.uid);
    if (w && i.roomId === id && w.roomId === id && (w.x !== i.x || w.y !== i.y)) moved.set(i.uid, { x: i.x - w.x, y: i.y - w.y });
  }
  const guests = state.tavern.roomId === id
    ? state.tavern.guests.map((g) => {
        const d = g.seat ? moved.get(g.seat.uid) : undefined;
        return d ? { ...g, x: g.x + d.x, y: g.y + d.y, path: g.path.map((p) => ({ x: p.x + d.x, y: p.y + d.y })) } : g;
      })
    : state.tavern.guests;

  const next: GameState = { ...state, items, rooms: state.rooms.map((r) => (r.id === id ? room : r)), tavern: { ...state.tavern, guests } };
  // 6. Blocks, plants and bagged machines.
  return settleFloor(next, id, at);
}

/** After a floor change: blocks and plants on cells that are no floor any more come back (ledger 'block_return'), door spots and gates are
 * cleared ('door_spot'), machines that went to the bag hand back what they held. */
function settleFloor(state: GameState, id: number, at: number): GameState {
  const room = state.rooms.find((r) => r.id === id)!;
  let next = state;
  const offFloor = (k: string): boolean => {
    const [c, r] = k.split(',').map(Number) as [number, number];
    return !cellOnFloor(room, c, r);
  };
  next = returnBlocks(next, id, Object.entries(room.blocks).filter(([k]) => offFloor(k)).flatMap(([k, stack]) => {
    const [c, r] = k.split(',').map(Number) as [number, number];
    return stack.map((b, level) => ({ c, r, id: b.id as string, level }));
  }), at);
  const room2 = next.rooms.find((r) => r.id === id) ?? room;
  next = returnPlants(next, id, Object.entries(room2.plants).filter(([k]) => offFloor(k)).map(([k, p]) => {
    const [c, r] = k.split(',').map(Number) as [number, number];
    return { c, r, seed: p.seed as string };
  }), at);
  next = clearDoorSpots(next, id, at).state;
  return returnOrphanWorks(returnOrphanStash(returnOrphanTaps(returnOrphanCasks(returnOrphanCooks(returnOrphanBrews(next, at), at), at), at), at), at);
}
