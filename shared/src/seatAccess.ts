import { sideCells, stationHome } from './apartLayoutCheck.ts';
import { doorPoint, footprintRect, roomBlockers, type FurnitureLookup } from './furniture.ts';
import { reachable } from './guests.ts';
import { doorAt } from './innDoors.ts';
import { kitchenZone } from './kitchen.ts';
import { ovenCells } from './kitchenFixtures.ts';
import { buildNavGrid, cellAt, reachableCells, type NavGrid } from './nav.ts';
import { guestZones, npcGrid } from './npcNav.ts';
import type { Room } from './room.ts';
import { approachPoints, seatSpots } from './seats.ts';
import { seatKey, tavernSeats } from './tavern.ts';
import type { Facing, FurnitureItem, Rect } from './types.ts';

const opposite: Record<Facing, Facing> = { down: 'up', up: 'down', left: 'right', right: 'left' };

/** A chair may take its own cells, but must never isolate any other reachable floor.
 * This includes routes to doors and fixtures regardless of the room layout or item ids. */
export function keepsSeatAccess(room: Room, items: readonly FurnitureItem[], chair: Rect, types: FurnitureLookup): boolean {
  const blockers = roomBlockers(room, items, types);
  const before = buildNavGrid(room, blockers);
  const after = buildNavGrid(room, [...blockers, chair]);
  const door = doorPoint(room);
  const start = cellAt(before, door);
  const flood = (grid: NavGrid) => reachableCells(grid, start.r * grid.cols + start.c);
  const old = flood(before);
  const next = flood(after);
  if (old.some((open, i) => open && !after.blocked[i] && !next[i])) return false;

  // The chair itself may cover the last usable approach even without splitting the floor.
  const index = ([c, r]: [number, number]) => c < 0 || c >= before.cols ? -1 : r * before.cols + c;
  const lost = (cells: [number, number][]) => {
    const indices = cells.map(index);
    return indices.some(i => old[i]) && !indices.some(i => next[i]);
  };
  if (ovenCells(room).some(cell => lost([cell]))) return false;
  for (const item of items) {
    if (item.roomId !== room.id || item.onItemUid !== null) continue;
    const type = types(item.typeId);
    const fp = footprintRect(item, type);
    const back = sideCells(fp, opposite[item.facing]);
    // Each tap can have its own pouring position along the bar.
    if ((type.servedFromBehind || type.barExtension) && back.some(cell => lost([cell]))) return false;
    if (type.stash && lost(back)) return false;
    if (stationHome(type) || type.mills || type.bakes || type.use || type.show || type.claw || type.kitchen) {
      const front = sideCells(fp, item.facing).filter(([c, r]) => !doorAt(room, { c, r }));
      if (lost(front)) return false;
    }
    for (const seat of seatSpots(item, type)) {
      if (lost(approachPoints(item, type, seat).map(p => {
        const { c, r } = cellAt(before, p);
        return [c, r];
      }))) return false;
    }
  }

  // Guests cannot take a detour through staff areas, even when the player can.
  const seats = tavernSeats(items, room.id, kitchenZone(room));
  const zones = guestZones(items, room);
  const keys = (grid: NavGrid) => reachable(npcGrid(grid, zones), door, seats).map(seatKey);
  const remaining = new Set(keys(after));
  return keys(before).every(key => remaining.has(key));
}
