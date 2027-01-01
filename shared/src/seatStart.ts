// Where the ghost of a new chair starts in the tavern. A bought chair appeared at the middle of the view: behind the garden door that
// is the kitchen, where no guest can ever sit. Pure; the player can still drag it anywhere the placing rules allow.
import { BUILD_CELL, WAITING_BENCH_ID } from './config.ts';
import { canPlace, footprintRect, getFurnitureType, snapToCells, type FurnitureLookup } from './furniture.ts';
import { seatAccess } from './seatAccess.ts';
import { kitchenZone } from './kitchen.ts';
import { startNewPlacing, type PlacingSession } from './placing.ts';
import type { Room } from './room.ts';
import { isTable, tavernSeats } from './tavern.ts';
import type { FurnitureItem, Point } from './types.ts';

/** How far round a table a spot for the chair is looked for (px), and the step of that search. */
const ROUND = BUILD_CELL * 2;
const STEP = BUILD_CELL / 2;
const MAX_TABLES = 4;
const MAX_POSES = 64;
const MAX_ROUTE_CHECKS = 8;

/**
 * Try nearby spots in distance order for a guest facing a table. Keep the usual
 * start if it already works or the bounded search finds no suitable seat.
 */
export function seatStartSpot(
  room: Room,
  items: readonly FurnitureItem[],
  typeId: string,
  near: Point,
  types: FurnitureLookup = getFurnitureType,
): PlacingSession | null {
  const type = types(typeId);
  if (typeId === WAITING_BENCH_ID || room.kind !== 'shop' || !type.seats.some((s) => s.pose === 'sit')) return null;
  const zone = kitchenZone(room);
  // Only tables and staff zones affect which way the new guest faces.
  const surfaces = items.filter(i => {
    if (i.roomId !== room.id || i.onItemUid !== null) return false;
    const t = types(i.typeId);
    return isTable(t) || t.barExtension;
  });
  let checks = 0;
  let routes: ReturnType<typeof seatAccess> | undefined;
  const seen = new Set<string>();
  const seats = (s: PlacingSession): boolean => {
    const plan = snapToCells(type, s.facing, s.center);
    const key = `${plan.x},${plan.y},${plan.facing}`;
    if (seen.has(key)) return false;
    seen.add(key);
    const ghost: FurnitureItem = { uid: -1, ownerId: 0, typeId, x: plan.x, y: plan.y, facing: plan.facing, roomId: room.id, onItemUid: null };
    // The seat keeps its own facing only when that already looks at the table.
    const layout = [...surfaces, ghost];
    const candidates = tavernSeats(layout, room.id, zone);
    const matches = candidates.filter(t => t.uid === ghost.uid && t.facing === plan.facing);
    return matches.length > 0 && canPlace(room, items, type, plan.x, plan.y, plan.facing, types,
      (fp, bars) => {
        checks++;
        return (routes ??= seatAccess(room, items, types))(fp, bars, matches);
      });
  };
  if (seats(startNewPlacing(typeId, near, null, types))) return null;
  // A chair belongs at a table first; a stool may as well stand at the bar.
  const barLast = !typeId.includes('stool');
  const spots: { s: PlacingSession; d: number; bar: number }[] = [];
  const tables = surfaces.filter(table => isTable(types(table.typeId))).map(table => {
    const tableType = types(table.typeId);
    const r = footprintRect(table, tableType);
    const bar = barLast && (tableType.servedFromBehind || tableType.barExtension) ? 1 : 0;
    const d = Math.max(r.x - near.x, 0, near.x - r.x - r.w) ** 2 + Math.max(r.y - near.y, 0, near.y - r.y - r.h) ** 2;
    return { r, bar, d };
  });
  tables.sort((a, b) => a.bar - b.bar || a.d - b.d);
  for (const { r, bar } of tables.slice(0, MAX_TABLES)) {
    for (let x = r.x - ROUND; x <= r.x + r.w + ROUND; x += STEP) {
      for (let y = r.y - ROUND; y <= r.y + r.h + ROUND; y += STEP) {
        for (const facing of type.facings) {
          spots.push({ s: { ...startNewPlacing(typeId, { x, y }, null, types), facing }, d: (x - near.x) ** 2 + (y - near.y) ** 2, bar });
        }
      }
    }
  }
  spots.sort((a, b) => a.bar - b.bar || a.d - b.d);
  // This is a suggestion only. Leave manual placement available in crowded rooms.
  for (const p of spots) {
    if (seats(p.s)) return p.s;
    if (seen.size >= MAX_POSES || checks >= MAX_ROUTE_CHECKS) break;
  }
  return null;
}
