// KITCHEN APART (owner 14 + 15 Dec, option 2; SAVE 56; docs/PLAN-KITCHEN-15DEC.md step 1): an OLD tavern (one open kitchen annex) becomes the
// tavern with a walled brewhouse and kitchen room ONLY when the player says so. Pure.
//
// - markApartOffer: migration 55 -> 56. Every old tavern on a shape with back-room data gets `apartOffer` (nothing moves, the floor stays).
// - chooseTavernLayout: the player's answer on the card. Both answers build the new floor (backRooms 'apart'); then
//   'keep' (Keep mine): every piece that still stands well stays exactly where it is; the BAR always moves (its old row is the new wall) to the
//     start bar row in the hall, the register and taps riding along; a station that no longer fits goes to the nearest free spot in its back
//     room (T15B-2: never a bagged stove while the kitchen has room); whatever else no longer fits goes to the bag.
//   'rearrange' (Rearrange for me): the same bar move, then the start pieces (first table, its chairs, bar stools, barrel, stove, hatch) go to
//     the spots a new tavern has them on, the other brewing barrels and cask racks into the brewhouse and the other stoves, prep tables and
//     hatches into the kitchen (nearest free spot in that room); other pieces that no longer fit go to the nearest free spot, else the bag.
//   Blocks and plants on cells that are no floor any more (or on a gate or door spot) come back to the bag through the ledger ('block_return',
//   'door_spot'); machines that went to the bag hand back their crops, casks and mugs (returnOrphan*). Nothing is ever lost.

import { BUILD_CELL, TAVERN_START_ITEMS } from './config.ts';
import { returnBlocks, returnPlants } from './economy.ts';
import { canPlace, footprintRect, getFurnitureType, nearestValidPlacement, pickUpItem, poseAtCell, ridersOf, roomBlockers, snapToWallSpot, standPointFor } from './furniture.ts';
import type { GameState } from './gameState.ts';
import { clearDoorSpots } from './innDoorClear.ts';
import { innDoorSpotRects } from './innDoors.ts';
import { returnOrphanBrews } from './brewing.ts';
import { returnOrphanCasks } from './casks.ts';
import { returnOrphanCooks } from './cooking.ts';
import { returnOrphanStash } from './stash.ts';
import { returnOrphanTaps } from './taps.ts';
import { cellOnFloor, doorZoneRect, rectInsideFloor, rectsOverlap, roomApart, roomAtLevel, shapeHasApart, startSpotsOf, type Room } from './room.ts';
import { standReachable } from './stashStart.ts';
import type { FurnitureItem, FurnitureType, Point, Rect } from './types.ts';

export type LayoutChoice = 'rearrange' | 'keep';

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
const START_FACING = new Map<string, FurnitureItem['facing']>([...TAVERN_START_ITEMS.map((s) => [s.key, s.facing] as const), ['serving_hatch', 'down']]);
/** Which back room a station belongs in (rearrange), or null for any other piece. */
function homeOf(t: FurnitureType): 'brewhouse' | 'kitchen' | null {
  if (t.brews === true || t.casks === true) return 'brewhouse';
  if (t.cooks === true || t.preps === true || t.stash === true) return 'kitchen';
  return null;
}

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

/** A station's spot in its back room: its start spot when free, else the free cell nearest to it inside the room (stand point reachable). */
function stationSpot(room: Room, items: readonly FurnitureItem[], it: FurnitureItem, area: Rect): { x: number; y: number; facing: 'down' } | null {
  const t = getFurnitureType(it.typeId);
  const spots = startSpotsOf(room) ?? {};
  const want = spots[t.stash ? 'serving_hatch' : t.cooks ? 'stove' : t.brews ? 'brewing_barrel' : ''] ?? { x: area.x + area.w / 2, y: area.y + area.h };
  // The hatch belongs on the pass (in the wall row), the rest inside the room.
  const back = roomApart(room)!;
  const target = t.stash ? { x: Math.min(area.x, back.pass.x), y: Math.min(area.y, back.pass.y), w: Math.max(area.x + area.w, back.pass.x + back.pass.w) - Math.min(area.x, back.pass.x), h: Math.max(area.y + area.h, back.pass.y + back.pass.h) - Math.min(area.y, back.pass.y) } : area;
  const poses: { x: number; y: number; d: number }[] = [];
  for (let r = Math.floor(target.y / BUILD_CELL); r < (target.y + target.h) / BUILD_CELL; r++) {
    for (let c = Math.floor(target.x / BUILD_CELL); c < (target.x + target.w) / BUILD_CELL; c++) {
      const pose = poseAtCell(t, 'down', c, r);
      if (!inside(target, footprintRect(pose, t))) continue;
      poses.push({ x: pose.x, y: pose.y, d: (pose.x - want.x) ** 2 + (pose.y - want.y) ** 2 });
    }
  }
  poses.sort((a, b) => a.d - b.d || a.y - b.y || a.x - b.x);
  const rest = items.filter((o) => o.uid !== it.uid && o.onItemUid !== it.uid);
  for (const p of poses) {
    if (!canPlace(room, rest, t, p.x, p.y, 'down')) continue;
    const blockers = [...roomBlockers(room, rest), footprintRect({ ...p, facing: 'down' }, t)];
    if (!standReachable(room, blockers, standPointFor({ ...p, facing: 'down' }, t))) continue;
    return { x: p.x, y: p.y, facing: 'down' };
  }
  return null;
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
  const old = layoutOfferRoom(state);
  if (!old) return null;
  const { apartOffer: _offer, ...plain } = old;
  const room: Room = roomAtLevel({ ...plain, backRooms: 'apart' }, old.level);
  const back = roomApart(room);
  if (!back) return null;
  const id = room.id;
  let items: FurnitureItem[] = state.items.slice();
  const floorOf = (): FurnitureItem[] => items.filter((i) => i.roomId === id && i.onItemUid === null && !getFurnitureType(i.typeId).wall).sort((a, b) => a.uid - b.uid);

  // 1. The bar: if a piece of it no longer stands well, the whole bar is laid again on the start bar row (riders along).
  const bars = floorOf().filter((i) => isBar(getFurnitureType(i.typeId)));
  const barOk = bars.every((b) => standsWell(room, items, b));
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
    for (const it of floorOf()) {
      const t = getFurnitureType(it.typeId);
      const home = homeOf(t);
      if (!home) continue;
      const area = back[home];
      const cur = items.find((i) => i.uid === it.uid)!;
      const fp = footprintRect(cur, t);
      if ((inside(area, fp) || (t.stash === true && inside(back.pass, fp))) && standsWell(room, items, cur)) continue;
      const spot = stationSpot(room, items, cur, area);
      if (spot) items = moveTo(items, cur, spot);
      else items = moveTo(items, cur, { x: -10000, y: -10000, facing: cur.facing }); // placed again (or bagged) in step 3
    }
  }

  // 3. Everything else that no longer stands well: keep -> the bag; rearrange -> the nearest free spot (from where it stood), else the bag.
  const before = new Map(state.items.map((i) => [i.uid, i] as const));
  for (const it of floorOf()) {
    const cur = items.find((i) => i.uid === it.uid)!;
    if (cur.roomId !== id || standsWell(room, items, cur)) continue;
    if (mode === 'keep') {
      items = keepStation(room, back, items, cur);
      continue;
    }
    const t = getFurnitureType(cur.typeId);
    const was = before.get(cur.uid) ?? cur;
    const rest = items.filter((o) => o.uid !== cur.uid && o.onItemUid !== cur.uid);
    const pose = nearestValidPlacement(room, rest, t, cur.facing, { x: was.x, y: was.y });
    items = pose ? moveTo(items, cur, pose) : toBag(room, items, cur);
  }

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

  let next: GameState = { ...state, items, rooms: state.rooms.map((r) => (r.id === id ? room : r)), tavern: { ...state.tavern, guests } };
  // 6. Blocks and plants on cells that are no floor any more come back (ledger 'block_return'); door spots and gates are cleared ('door_spot').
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
  return returnOrphanStash(returnOrphanTaps(returnOrphanCasks(returnOrphanCooks(returnOrphanBrews(next, at), at), at), at), at);
}
