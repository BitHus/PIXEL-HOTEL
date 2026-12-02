// D-TR1 WAITING BENCH + DOOR LINE (docs/RESEARCH-DEEP-TRAVELLERS-REST.md D-TR1). Pure: time is passed in.
//
// A guest who walks in and finds no free seat no longer turns round at once: while the line has room they wait by the door (phase 'line',
// guests.ts), first on the seats of a WAITING BENCH, then standing on the free cells nearest the door (never in the door zone). The first in
// line takes the first seat that frees up and orders as usual. Line time runs at DOOR_LINE_WAIT_RATE of real time and only while the player
// is in the tavern (the AWAY RULE); after DOOR_LINE_LIMIT_MS of it the guest gives up and leaves (no money, the night card counts a 'seat').
// The line pays NOTHING itself (no tip, no price change): it only keeps guests who would have left. GUEST_MAX still caps everyone.

import { DOOR_LINE_BASE, DOOR_LINE_LIMIT_MS, DOOR_LINE_MAX, DOOR_LINE_PER_BENCH, DOOR_LINE_WAIT_RATE, WAITING_BENCH_ID } from './config.ts';
import { doorPoint, getFurnitureType } from './furniture.ts';
import { cellAt, cellCenter, cellRect, isCellFree, nearestFreeCell, pathCosts, type NavGrid } from './nav.ts';
import { doorZoneRect, rectsOverlap, type Room } from './room.ts';
import { seatSpots } from './seats.ts';
import type { Facing, FurnitureItem } from './types.ts';

/** One place in the line: a bench seat (sit) or a standing cell. */
export interface LineSpot {
  x: number;
  y: number;
  facing: Facing;
  seated: boolean;
  /** The bench seat, when it is one. */
  bench?: { uid: number; index: number };
}

export const isWaitingBench = (typeId: string): boolean => typeId === WAITING_BENCH_ID;

/** The waiting benches standing on the floor of a room. */
export function waitingBenches(items: readonly FurnitureItem[], roomId: number): FurnitureItem[] {
  return items.filter((i) => i.roomId === roomId && i.onItemUid === null && isWaitingBench(i.typeId));
}

/** How many guests may wait in line: DOOR_LINE_BASE + DOOR_LINE_PER_BENCH per bench, at most DOOR_LINE_MAX. */
export function lineCap(items: readonly FurnitureItem[], roomId: number): number {
  return Math.min(DOOR_LINE_MAX, DOOR_LINE_BASE + DOOR_LINE_PER_BENCH * waitingBenches(items, roomId).length);
}

const SPOTS = new WeakMap<NavGrid, { items: readonly FurnitureItem[]; roomId: number; spots: LineSpot[] }>();

/**
 * The places of the line, first place first (at most lineCap): the bench seats a guest can reach from the door (nearest the door first), then
 * the free cells nearest the door by walking cost, outside the door zone. `grid` = the guests' nav grid (npcGrid). Cached per grid and items.
 */
export function lineSpots(items: readonly FurnitureItem[], room: Room, grid: NavGrid): LineSpot[] {
  const hit = SPOTS.get(grid);
  if (hit && hit.items === items && hit.roomId === room.id) return hit.spots;
  const cap = lineCap(items, room.id);
  const door = doorPoint(room);
  const dc = cellAt(grid, door);
  const start = isCellFree(grid, dc.c, dc.r) ? dc.r * grid.cols + dc.c : nearestFreeCell(grid, door);
  const cost = start === null ? null : pathCosts(grid, start);
  /** The walking cost to the free cell next to a point (Infinity = out of reach). */
  const reachCost = (p: { x: number; y: number }): number => {
    if (!cost) return Infinity;
    const c = cellAt(grid, p);
    let best = Infinity;
    for (let dr = -1; dr <= 1; dr++) for (let dcol = -1; dcol <= 1; dcol++) if (isCellFree(grid, c.c + dcol, c.r + dr)) best = Math.min(best, cost[(c.r + dr) * grid.cols + c.c + dcol]!);
    return best;
  };
  const bench: (LineSpot & { cost: number })[] = waitingBenches(items, room.id)
    .flatMap((b) => seatSpots(b, getFurnitureType(b.typeId)).map((s) => ({ x: s.x, y: s.y, facing: s.facing, seated: true, bench: { uid: b.uid, index: s.index }, cost: reachCost(s) })))
    .filter((s) => s.cost < Infinity)
    .sort((a, b) => a.cost - b.cost || a.bench.uid - b.bench.uid || a.bench.index - b.bench.index);
  const spots: LineSpot[] = bench.slice(0, cap).map(({ cost: _c, ...s }) => s);
  if (cost && spots.length < cap) {
    const zone = doorZoneRect(room);
    const cells: number[] = [];
    for (let i = 0; i < cost.length; i++) {
      if (cost[i] === Infinity || grid.blocked[i]) continue;
      const c = i % grid.cols;
      if (rectsOverlap(cellRect(grid, c, (i - c) / grid.cols), zone)) continue;
      cells.push(i);
    }
    cells.sort((a, b) => cost[a]! - cost[b]! || a - b);
    for (const i of cells.slice(0, cap - spots.length)) {
      const c = i % grid.cols;
      spots.push({ ...cellCenter(grid, c, (i - c) / grid.cols), facing: 'up', seated: false });
    }
  }
  SPOTS.set(grid, { items, roomId: room.id, spots });
  return spots;
}

/** Line time after dtMs: it runs slower than real time (DOOR_LINE_WAIT_RATE) and only while the player is in the tavern. */
export function lineWaitStep(lineMs: number, dtMs: number, playerHere: boolean): number {
  return playerHere ? lineMs + dtMs * DOOR_LINE_WAIT_RATE : lineMs;
}

/** True once a line guest has waited DOOR_LINE_LIMIT_MS of line time: they give up and leave. */
export function lineGivesUp(lineMs: number): boolean {
  return lineMs >= DOOR_LINE_LIMIT_MS;
}
