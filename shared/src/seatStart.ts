// Where the ghost of a new chair starts in the tavern. A bought chair appeared at the middle of the view: behind the garden door that
// is the kitchen, where no guest can ever sit. Pure; the player can still drag it anywhere the placing rules allow.
import { BUILD_CELL } from './config.ts';
import { footprintRect, getFurnitureType, type FurnitureLookup } from './furniture.ts';
import { kitchenZone } from './kitchen.ts';
import { planGhost, startNewPlacing, type PlacingSession } from './placing.ts';
import type { Room } from './room.ts';
import { isTable, tavernSeats } from './tavern.ts';
import type { FurnitureItem, Point } from './types.ts';

/** How far round a table a spot for the chair is looked for (px), and the step of that search. */
const ROUND = BUILD_CELL * 2;
const STEP = BUILD_CELL / 2;

/**
 * The spot nearest `near` where a new piece of this seat type seats a guest (at a table, facing it). null = keep the usual start:
 * not a seat, not a tavern, the spot at `near` seats a guest already, or no table has room.
 */
export function seatStartSpot(
  room: Room,
  items: readonly FurnitureItem[],
  typeId: string,
  near: Point,
  types: FurnitureLookup = getFurnitureType,
): PlacingSession | null {
  const type = types(typeId);
  if (room.kind !== 'shop' || !type.seats.some((s) => s.pose === 'sit')) return null;
  const zone = kitchenZone(room);
  const seats = (s: PlacingSession): boolean => {
    const plan = planGhost(room, items, s, true, types);
    if (!plan.ok) return false;
    const ghost: FurnitureItem = { uid: -1, ownerId: 0, typeId, x: plan.x, y: plan.y, facing: plan.facing, roomId: room.id, onItemUid: plan.onItemUid };
    // The seat keeps its own facing only when that already looks at the table.
    return tavernSeats([...items, ghost], room.id, zone).some((t) => t.uid === -1 && t.facing === plan.facing);
  };
  if (seats(startNewPlacing(typeId, near, null, types))) return null;
  // A chair belongs at a table first; a stool may as well stand at the bar.
  const barLast = !typeId.includes('stool');
  const spots: { s: PlacingSession; d: number; bar: number }[] = [];
  for (const table of items) {
    if (table.roomId !== room.id || table.onItemUid !== null || !isTable(types(table.typeId))) continue;
    const tableType = types(table.typeId);
    const r = footprintRect(table, tableType);
    const bar = barLast && (tableType.servedFromBehind || tableType.barExtension) ? 1 : 0;
    for (let x = r.x - ROUND; x <= r.x + r.w + ROUND; x += STEP) {
      for (let y = r.y - ROUND; y <= r.y + r.h + ROUND; y += STEP) {
        for (const facing of type.facings) {
          spots.push({ s: { ...startNewPlacing(typeId, { x, y }, null, types), facing }, d: (x - near.x) ** 2 + (y - near.y) ** 2, bar });
        }
      }
    }
  }
  spots.sort((a, b) => a.bar - b.bar || a.d - b.d);
  return spots.find((p) => seats(p.s))?.s ?? null;
}
