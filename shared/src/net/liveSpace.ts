// LIVE SPACES (S1, owner 4 Dec scope): every shared space (the castle square, the Grand Hotel lobby, later a visited room) is ONE
// generic definition: a room + its furniture + a lookup + the nav grid + the arrival point. The server walks members on it (path checks,
// seats); the client may build the same grid to draw. Pure; built from data every time (never saved). Visited rooms (`room:<key>`) are
// built from the host's RoomView in S2 (liveRoomSpace below takes the room and items the S2 adapter makes).

import { getFurnitureType, roomBlockers, type FurnitureLookup } from '../furniture.ts';
import { hotelLookup, lobbyScene, publicArrival, publicGrid } from '../grandHotel.ts';
import { buildNavGrid, findPath, type NavGrid } from '../nav.ts';
import type { Room } from '../room.ts';
import { approaches, bestApproach, seatSpots, type SeatSpot } from '../seats.ts';
import { squareArrival, squareGrid, squareLookup, squareScene } from '../square.ts';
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
  const item = def.items.find((i) => i.uid === uid);
  if (!item) return null;
  return seatSpots(item, def.lookup(item.typeId))[index] ?? null;
}

/** The walk onto a seat: the shortest reachable approach, then the slide onto the seat spot. Null = unreachable. */
export function liveSitWalk(def: LiveSpaceDef, from: Point, uid: number, index: number): { path: Point[]; spot: SeatSpot } | null {
  const item = def.items.find((i) => i.uid === uid);
  const spot = liveSeat(def, uid, index);
  if (!item || !spot) return null;
  const best = bestApproach(approaches(def.grid, from, item, def.lookup(item.typeId), spot), null);
  if (!best) return null;
  const head = best.path[0];
  const path = head && head.x === from.x && head.y === from.y ? best.path : [from, ...best.path];
  return { path: [...path, { x: spot.x, y: spot.y }], spot };
}
