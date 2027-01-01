import { sideCells, stationHome } from './apartLayoutCheck.ts';
import { doorPoint, footprintRect, roomBlockers, type FurnitureLookup } from './furniture.ts';
import { APPROACH_REACH_PX, GUEST_SEAT_REACH_PX } from './config.ts';
import { doorAt } from './innDoors.ts';
import { kitchenZone } from './kitchen.ts';
import { ovenCells } from './kitchenFixtures.ts';
import { buildNavGrid, cellAt, nearestFreeCell, type NavGrid } from './nav.ts';
import { guestZones, npcGrid } from './npcNav.ts';
import type { Room } from './room.ts';
import { approachPoints, seatSpots } from './seats.ts';
import { tavernSeats } from './tavern.ts';
import type { Facing, FurnitureItem, Point, Rect } from './types.ts';

const opposite: Record<Facing, Facing> = { down: 'up', up: 'down', left: 'right', right: 'left' };

// Flat furniture grids have no heights and diagonals cannot cut corners, so four
// neighbours give exactly the same connected component. Defer staff-only cells
// until the entire guest component is marked. Each floor cell is visited once
// unless a staff zone covers the door and guests start on a different cell.
function flood(grid: NavGrid, excluded: boolean[], door: Point) {
  const { blocked, cols } = grid;
  const { c, r } = cellAt(grid, door);
  const start = r * cols + c;
  const guestStart = excluded[start] ? nearestFreeCell(grid, door, i => !excluded[i]) : start;
  const player = new Uint8Array(blocked.length);
  const guest = new Uint8Array(blocked.length);
  const publicFloor: number[] = [];
  const staff: number[] = [];
  function visit(i: number, asGuest: boolean) {
    if (i < 0 || i >= blocked.length || blocked[i]) return;
    if (asGuest && !excluded[i]) {
      if (guest[i]) return;
      guest[i] = 1;
      if (guestStart === start) player[i] = 1;
      publicFloor.push(i);
    } else if ((!asGuest || guestStart === start) && !player[i]) {
      player[i] = 1;
      staff.push(i);
    }
  }
  if (guestStart !== null) visit(guestStart, true);
  visit(start, false);
  while (publicFloor.length || staff.length) {
    const asGuest = publicFloor.length > 0;
    const i = (asGuest ? publicFloor : staff).pop()!;
    if (i % cols) visit(i - 1, asGuest);
    if (i % cols !== cols - 1) visit(i + 1, asGuest);
    visit(i - cols, asGuest);
    visit(i + cols, asGuest);
  }
  return { player, guest, guestStart };
}

// A blocked seat's npcPath ends at the nearest reachable cell centre.
function within(grid: NavGrid, seen: Uint8Array, p: Point, distance: number) {
  const { cell, cols, rows } = grid;
  for (let r = Math.max(0, Math.floor((p.y - distance) / cell)); r < rows && r * cell <= p.y + distance; r++) {
    for (let c = Math.max(0, Math.floor((p.x - distance) / cell)); c < cols && c * cell <= p.x + distance; c++) {
      if (seen[r * cols + c] && Math.hypot((c + 0.5) * cell - p.x, (r + 0.5) * cell - p.y) <= distance) return true;
    }
  }
  return false;
}

export function seatAccess(room: Room, items: readonly FurnitureItem[], types: FurnitureLookup) {
  const before = buildNavGrid(room, roomBlockers(room, items, types));
  const excluded = npcGrid(before, guestZones(items, room)).blocked;
  const door = doorPoint(room);
  const initial = flood(before, excluded, door);
  const old = initial.player;
  const canSit = (map: ReturnType<typeof flood>, p: Point) => map.guestStart === null
    ? Math.hypot(door.x - p.x, door.y - p.y) <= GUEST_SEAT_REACH_PX
    : within(before, map.guest, p, GUEST_SEAT_REACH_PX);
  const seats = tavernSeats(items, room.id, kitchenZone(room)).filter(p => canSit(initial, p));

  // The chair itself may cover the last usable approach even without splitting the floor.
  const index = ([c, r]: [number, number]) => c < 0 || c >= before.cols ? -1 : r * before.cols + c;
  const required: number[][] = [];
  const protect = (cells: [number, number][]) => {
    const indices = cells.map(index).filter(i => old[i]);
    if (indices.length) required.push(indices);
  };
  ovenCells(room).forEach(cell => protect([cell]));
  for (const item of items) {
    if (item.roomId !== room.id || item.onItemUid !== null) continue;
    const type = types(item.typeId);
    const fp = footprintRect(item, type);
    const back = sideCells(fp, opposite[item.facing]);
    // Each tap can have its own pouring position along the bar.
    if (type.servedFromBehind || type.barExtension) back.forEach(cell => protect([cell]));
    if (type.stash) protect(back);
    if (stationHome(type) || type.mills || type.bakes || type.use || type.show || type.claw || type.kitchen) {
      const front = sideCells(fp, item.facing).filter(([c, r]) => !doorAt(room, { c, r }));
      protect(front);
    }
    for (const seat of seatSpots(item, type)) {
      protect(approachPoints(item, type, seat).map(p => {
        const { c, r } = cellAt(before, p);
        return [c, r];
      }));
    }
  }

  return (chair: Rect, bars: Point[], candidates?: readonly Point[]) => {
    const blocked = before.blocked.slice();
    const { cell, cols } = before;
    for (let r = Math.floor(chair.y / cell); r * cell < chair.y + chair.h; r++) {
      for (let c = Math.floor(chair.x / cell); c * cell < chair.x + chair.w; c++) blocked[r * cols + c] = true;
    }
    const after = { ...before, blocked };
    const map = flood(after, excluded, door);
    const next = map.player;
    const middle = nearestFreeCell(after, { x: room.w / 2, y: room.h / 2 });
    if (middle === null || !next[middle]) return false;
    if (old.some((open, i) => open && !blocked[i] && !next[i])) return false;
    return required.every(group => group.some(i => next[i]))
      && bars.every(p => within(after, next, p, APPROACH_REACH_PX))
      && seats.every(p => canSit(map, p))
      && (!candidates || candidates.some(p => canSit(map, p)));
  };
}
