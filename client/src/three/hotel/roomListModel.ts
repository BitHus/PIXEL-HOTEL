import { LIVE_ROOM_MAX, type OpenDoor } from '@pixel-hotel/shared';
import { EMPTY_LINES } from '../../ui/emptyLines.ts';

export interface RoomRow {
  id: string;
  /** What the room is: "Fisher's hut". */
  name: string;
  /** Who lives there. */
  owner: string;
  /** An example room of the hotel's townsfolk (always labelled, never shown as a player's: no stars, no counts). */
  townsfolk: boolean;
}

export interface RoomsView {
  rows: RoomRow[];
  /** Why the list is empty (null = it is not). */
  empty: string | null;
}

export const ROOMS_EMPTY = EMPTY_LINES.rooms;

/** Exact names win. Complete a fragment only when a single visible card matches. */
export function playerForGo(doors: readonly OpenDoor[], query: string, residents: readonly RoomRow[] = []): string | undefined {
  const q = query.trim().toLowerCase();
  if (!q) return;
  const exact = doors.find(r => r.name.toLowerCase() === q || (r.name + "'s room").toLowerCase() === q);
  if (exact) return exact.name;
  const matches = playerRooms(doors, q, null);
  if (matches.length === 1 && !roomsView(residents, q).rows.length) return matches[0]?.name;
}

/** Keep Go visits by player name when an open door and a resident share a name. */
export function residentForGo(all: readonly RoomRow[], doors: readonly OpenDoor[], query: string): string | undefined {
  const q = query.trim().toLowerCase();
  if (!q || playerForGo(doors, q, all)) return;
  const { rows } = roomsView(all, q);
  const exact = rows.find(r => r.name.toLowerCase() === q || r.owner.toLowerCase() === q);
  if (exact) return exact.id;
  if (rows.length === 1 && !playerRooms(doors, q, null).length) return rows[0]?.id;
}

/** Searches by room or resident (case, spaces ignored at the ends); the order stays the ladder of the data (cheap first). `all` is empty until the town's code is in. */
export function roomsView(all: readonly RoomRow[], query: string): RoomsView {
  const q = query.trim().toLowerCase();
  const rows = all.filter((r) => q === '' || r.name.toLowerCase().includes(q) || r.owner.toLowerCase().includes(q));
  if (rows.length > 0) return { rows, empty: null };
  return { rows, empty: q !== '' ? `No room named "${query.trim()}".` : ROOMS_EMPTY };
}


export function playerRooms(rows: readonly OpenDoor[], query: string, again: string | null) {
  const q = query.trim().toLowerCase();
  return rows.filter(r => (r.name + "'s room").toLowerCase().includes(q))
    .sort((a,b) => Number(b.name === again) - Number(a.name === again) || b.inside - a.inside || a.name.localeCompare(b.name))
    .map(r => ({
      ...r, full: r.inside >= LIVE_ROOM_MAX, again: r.name === again,
      badge: r.inside >= LIVE_ROOM_MAX ? 'Full' : r.inside ? String(r.inside) : '',
    }));
}

export function playerLine(member: boolean, here: boolean, available: boolean): string {
  if (!member) return "Go online to see players' rooms.";
  if (!here) return "Players' rooms show in the lobby and the square.";
  if (!available) return "Players' rooms are not available right now.";
  return 'No player has an open door right now.';
}

/** Keep the transition result even when town loading fails before the callback. */
export async function enterFromLand(toTown: (next: () => Promise<void>) => Promise<void>, visit: () => Promise<boolean>): Promise<boolean> {
  let entered = false;
  await toTown(async () => { entered = await visit(); });
  return entered;
}
