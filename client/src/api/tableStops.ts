import { guestsTrayCanServe, kitchenZone, seatKey, takeMug, tavernSeats, type FurnitureItem, type Room, type TavernView } from '@pixel-hotel/shared';
import type { TableStop } from './apiShared.ts';

/** Eligible manual stops for the current load, or for what remains after a first delivery. */
export function tableStops(t: Pick<TavernView, 'tray' | 'guests' | 'roomId'>, items: readonly FurnitureItem[], room: Room | undefined, after?: TableStop): TableStop[] {
  if (!room || room.id !== t.roomId || t.tray.some(m => m.pitcher !== undefined)) return [];
  const tray = after ? takeMug(t.tray, after.item)?.tray : t.tray;
  if (!tray?.length) return [];
  const seats = tavernSeats(items, t.roomId, kitchenZone(room));
  const ready = guestsTrayCanServe({ guests: t.guests, tray });
  const stops: TableStop[] = [];
  for (const g of t.guests) {
    if (!g.seat || !g.seated || g.kind2 === 'bar' || !g.order || !ready.includes(g.id) || g.id === after?.guestId) continue;
    const seat = seats.find(s => seatKey(s) === seatKey(g.seat!));
    if (seat && seat.tableUid !== after?.tableUid) stops.push({ guestId: g.id, item: g.order.item, tableUid: seat.tableUid });
  }
  return stops;
}
