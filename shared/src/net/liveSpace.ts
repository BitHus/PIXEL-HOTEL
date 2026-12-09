// LIVE SPACES (S1, owner 4 Dec scope): every shared space (the castle square, the Grand Hotel lobby, later a visited room) is ONE
// generic definition: a room + its furniture + a lookup + the nav grid + the arrival point. The server walks members on it (path checks,
// seats); the client may build the same grid to draw. Pure; built from data every time (never saved). Visited rooms (`room:<key>`) are
// built from the host's RoomView in S2 (liveRoomSpace below takes the room and items the S2 adapter makes).

import { BUILD_CELL } from '../config.ts';
import { getFurnitureType, roomBlockers, type FurnitureLookup } from '../furniture.ts';
import { hotelLookup, lobbyScene, publicArrival, publicGrid } from '../grandHotel.ts';
import { buildNavGrid, findPath, type NavGrid } from '../nav.ts';
import { buildWalkGrid } from '../navHeights.ts';
import { parkSeatPx, parkSeats, type ParkSeatPx } from '../parkSeats.ts';
import { createRoom, type Room } from '../room.ts';
import { approaches, bestApproach, seatSpots, type SeatSpot } from '../seats.ts';
import { squareArrival, squareGrid, squareLookup, squareScene } from '../square.ts';
import { parkArrival } from '../townPark.ts';
import type { FurnitureItem, Point } from '../types.ts';
import type { LiveSpaceId } from './live.ts';

export interface LiveSpaceDef {
  id: LiveSpaceId;
  room: Room;
  items: FurnitureItem[];
  lookup: FurnitureLookup;
  grid: NavGrid;
  /** Where a member appears on join (and after a reconnect). */
  arrival: Point;
  /** FIXED SEATS (L2e S2 park benches, no furniture): sit { uid: LIVE_FIXED_SEAT_UID, index } walks to the seat's stand point, then
   * onto the seat; a walk from a seat starts at its stand point. Absent = seats come from the items. */
  seats?: readonly ParkSeatPx[];
}

/** The uid a sit on a FIXED seat carries (no furniture piece has it in a fixed-seat space: those have no items). */
export const LIVE_FIXED_SEAT_UID = 0;

/** The live town park (L2e S2): the lakeside room as every save has it (level 1, nothing built: the lakeside is not buildable), walked on
 * the player's own walk grid (water and tree trunks block; felled trees still block, as in the game), arrival on the path by the gate,
 * the ten bench seats. */
function parkSpaceDef(): LiveSpaceDef {
  const room = createRoom(0, 'lakeside', 1, 0);
  const seats = parkSeats(room.w / BUILD_CELL, room.h / BUILD_CELL).map(parkSeatPx);
  return { id: 'park', room, items: [], lookup: getFurnitureType, grid: buildWalkGrid(room, []), arrival: parkArrival(room), seats };
}

/** The square and the hotel are data scenes (one shared copy each, built on first use). */
const cache = new Map<string, LiveSpaceDef>();

/** The space for a fixed id; `room:<key>` spaces are made by the caller from the host's view (liveRoomSpace), so this answers null. */
export function liveSpaceDef(id: LiveSpaceId): LiveSpaceDef | null {
  const hit = cache.get(id);
  if (hit) return hit;
  let def: LiveSpaceDef | null = null;
  if (id === 'square') {
    const s = squareScene();
    def = { id, room: s.room, items: s.items, lookup: squareLookup, grid: squareGrid(s), arrival: squareArrival() };
  } else if (id === 'hotel') {
    const s = lobbyScene();
    def = { id, room: s.room, items: s.items, lookup: hotelLookup, grid: publicGrid(s), arrival: publicArrival('lobby', 'door') };
  } else if (id === 'park') {
    def = parkSpaceDef();
  }
  if (def) cache.set(id, def);
  return def;
}

/** A visited room as a live space (S2): the room and items from the host's view, the registered furniture lookup, arrival = `arrival`. */
export function liveRoomSpace(id: LiveSpaceId, room: Room, items: FurnitureItem[], arrival: Point, lookup: FurnitureLookup = getFurnitureType): LiveSpaceDef {
  return { id, room, items, lookup, grid: buildNavGrid(room, roomBlockers(room, items, lookup)), arrival };
}

/** A walk on the space (A*, smoothed). Null = no route. The path starts at `from`. */
export function liveWalk(def: LiveSpaceDef, from: Point, to: Point): Point[] | null {
  if (to.x < 0 || to.y < 0 || to.x > def.room.w || to.y > def.room.h) return null;
  const p = findPath(def.grid, from, to);
  if (!p || p.length === 0) return null;
  const first = p[0]!;
  return first.x === from.x && first.y === from.y ? p : [from, ...p];
}

/** The seat spot of a piece in the space (null = no such piece or seat). */
export function liveSeat(def: LiveSpaceDef, uid: number, index: number): SeatSpot | null {
  if (def.seats) {
    const f = uid === LIVE_FIXED_SEAT_UID ? def.seats[index] : undefined;
    return f ? { x: f.x, y: f.y, facing: f.facing, pose: 'sit', index } : null;
  }
  const item = def.items.find((i) => i.uid === uid);
  if (!item) return null;
  return seatSpots(item, def.lookup(item.typeId))[index] ?? null;
}

/** The walk onto a seat: the shortest reachable approach, then the slide onto the seat spot. Null = unreachable. */
export function liveSitWalk(def: LiveSpaceDef, from: Point, uid: number, index: number): { path: Point[]; spot: SeatSpot } | null {
  if (def.seats) {
    const spot = liveSeat(def, uid, index);
    const stand = def.seats[index]?.stand;
    const walk = spot && stand ? liveWalk(def, from, stand) : null;
    const end = walk?.[walk.length - 1];
    // The stand cell itself must be reached (a nearest-free-cell stand-in is not in front of the bench).
    if (!spot || !walk || !end || !stand || Math.hypot(end.x - stand.x, end.y - stand.y) > 1) return null;
    return { path: [...walk, { x: spot.x, y: spot.y }], spot };
  }
  const item = def.items.find((i) => i.uid === uid);
  const spot = liveSeat(def, uid, index);
  if (!item || !spot) return null;
  const best = bestApproach(approaches(def.grid, from, item, def.lookup(item.typeId), spot), null);
  if (!best) return null;
  const head = best.path[0];
  const path = head && head.x === from.x && head.y === from.y ? best.path : [from, ...best.path];
  return { path: [...path, { x: spot.x, y: spot.y }], spot };
}

/** Where a member's next walk starts on the floor: a FIXED seat's stand point while seated there (the seat is off the walk grid), else
 * where it is. */
export function liveFloorFrom(def: LiveSpaceDef, at: Point, seat: { uid: number; index: number } | null): Point {
  const f = seat && def.seats && seat.uid === LIVE_FIXED_SEAT_UID ? def.seats[seat.index] : undefined;
  return f ? { x: f.stand.x, y: f.stand.y } : at;
}
