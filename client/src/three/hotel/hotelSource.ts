// THE ONLINE SEAM of the Grand Hotel (docs/PLAN-GRAND-HOTEL.md 9): ONE interface for who lives where. Offline (now) LocalHotelSource reads the
// 12 townsfolk stubs from shared grandHotel.ts; RemoteHotelSource (H-S1 / H-S2) is the only thing the server swaps in later. The Rooms tab of
// the Travel map, the landings' door plates and the lift plate all read it. No rules here; GH5 adds the residents' looks, lines and rooms.
import { NEIGHBOURS, neighbourRows, type HotelFloor, type Neighbour } from '@pixel-hotel/shared';
import type { RoomRow } from '../game/travelMap3d.ts';

export interface HotelSource {
  /** Rooms of others for the Rooms tab (H1 RoomRow; townsfolk always labelled). */
  rows(): RoomRow[];
  /** Who has a door on the landings. */
  neighbours(): readonly Neighbour[];
  /** The landings there are. */
  floors(): readonly HotelFloor[];
  /** The four rooms on the portrait wall today (ids). */
  portraits(dayIndex: number): string[];
  /** Other real people in the lobby (offline: none). */
  presence(): readonly { id: string; name: string }[];
  /** A like on a room (offline: nothing; online the H-S2 like). */
  like(id: string): void;
}

/** Four neighbours a day, rotating through all twelve; highest stars first within the day's four. */
export function portraitsOf(dayIndex: number, all: readonly Neighbour[] = NEIGHBOURS): string[] {
  if (all.length === 0) return [];
  const n = Math.min(4, all.length);
  const start = (((Math.floor(dayIndex) * n) % all.length) + all.length) % all.length;
  const pick = Array.from({ length: n }, (_, i) => all[(start + i) % all.length]!);
  return pick.sort((a, b) => b.starsTarget - a.starsTarget || a.name.localeCompare(b.name)).map((x) => x.id);
}

export function localHotelSource(): HotelSource {
  return {
    rows: () => neighbourRows(),
    neighbours: () => NEIGHBOURS,
    floors: () => [1, 2],
    portraits: (day) => portraitsOf(day),
    presence: () => [],
    like: () => {},
  };
}
