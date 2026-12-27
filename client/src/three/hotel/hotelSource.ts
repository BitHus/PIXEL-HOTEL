// THE ONLINE SEAM of the Grand Hotel (docs/PLAN-GRAND-HOTEL.md 9): ONE interface for who lives where. Offline (now) LocalHotelSource reads the
// 12 townsfolk from shared grandHotel.ts (eight keep an example room, residentRooms.ts); RemoteHotelSource (H-S1 / H-S2) is the only thing the server swaps in later. The Rooms tab of
// the Travel map, the landings' door plates and the lift plate all read it. No rules here.
import { NEIGHBOURS, residentRows, type HotelFloor, type Neighbour } from '@pixel-hotel/shared';
import type { RoomRow } from '../game/travelMap3d.ts';

export interface HotelSource {
  /** Rooms of others for the Rooms tab (H1 RoomRow; townsfolk always labelled). */
  rows(): RoomRow[];
  /** Who has a door on the landings. */
  neighbours(): readonly Neighbour[];
  /** The landings there are. */
  floors(): readonly HotelFloor[];
  /** Other real people in the lobby (offline: none). */
  presence(): readonly { id: string; name: string }[];
  /** A like on a room (offline: nothing; online the H-S2 like). */
  like(id: string): void;
}

export function localHotelSource(): HotelSource {
  return {
    rows: () => residentRows(),
    neighbours: () => NEIGHBOURS,
    floors: () => [1, 2],
    presence: () => [],
    like: () => {},
  };
}
