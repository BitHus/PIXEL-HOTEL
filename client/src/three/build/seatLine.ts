// K1 slice 2 look: what a tap on a table seat says in build mode ("Cosy: 9. Lovely at 16"). Pure (tested); build3d.ts toasts it.
// A tapped chair or stool speaks for its own seat; a tapped table speaks for its best seat. Nothing outside the tavern.
import { comfortLine, kitchenZone, seatComfort, tavernSeats, type FurnitureItem, type Room } from '@pixel-hotel/shared';

/** The seat line for the tapped item, or null when it is not a guest seat (or its table) in the tavern. */
export function seatLineFor(room: Room, items: readonly FurnitureItem[], uid: number): string | null {
  if (room.kind !== 'shop') return null;
  const seats = tavernSeats(items, room.id, kitchenZone(room)).filter((s) => s.uid === uid || s.tableUid === uid);
  if (seats.length === 0) return null;
  return comfortLine(Math.max(...seats.map((s) => seatComfort(items, room.id, s))));
}
