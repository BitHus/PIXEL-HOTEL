// D-TR14 AISLE CHECK (build-mode advice): where guests' routes to their seats and the staff's routes behind the bar are cut or pinched.
// Pure, no save, no money. It only REPORTS; placing is never refused for it (the placing rules in furniture.ts stay the only gate).
// Uses the same grids the game walks on: roomBlockers + buildNavGrid, the guests' npcGrid (staff zones and kitchen blocked).
// Bar guest spots are not a separate list: the bar counts as a table in tavernSeats, so its stools / front seats are checked as seats.
import { getFurnitureType, behindPoint, doorPoint, roomBlockers } from './furniture.ts';
import { buildNavGrid, cellAt, isCellFree, reachableCells, type NavGrid } from './nav.ts';
import { guestZones, npcGrid } from './npcNav.ts';
import { doorZoneRect, rectsOverlap, type Room } from './room.ts';
import { kitchenZone } from './kitchen.ts';
import { tavernSeats } from './tavern.ts';
import type { FurnitureItem, Point } from './types.ts';

/** A free cell that, if blocked, would cut off at least this many seats from the door counts as a pinch. */
export const AISLE_NARROW_SEATS = 3;

export type AisleReason = 'seat_cut_off' | 'narrow' | 'staff_cut_off';

export interface AisleCell {
  c: number;
  r: number;
  reason: AisleReason;
}

export interface AisleReport {
  cells: AisleCell[];
  /** One short line for a toast (the worst problem first), or null when all is fine. */
  line: string | null;
}

/** The cells (indices) around a point: its own cell and the 8 neighbours, on the grid. */
function around(grid: NavGrid, p: Point): number[] {
  const { c, r } = cellAt(grid, p);
  const out: number[] = [];
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      const cc = c + dc;
      const rr = r + dr;
      if (cc >= 0 && rr >= 0 && cc < grid.cols && rr < grid.rows && isCellFree(grid, cc, rr)) out.push(rr * grid.cols + cc);
    }
  }
  return out;
}

const reachFromDoor = (grid: NavGrid, door: number): boolean[] => (isCellFree(grid, door % grid.cols, Math.floor(door / grid.cols)) ? reachableCells(grid, door) : []);

/** Finds the problem cells of a tavern layout. Other room kinds have no guests: an empty report. */
export function aisleCheck(room: Room, items: readonly FurnitureItem[]): AisleReport {
  const none: AisleReport = { cells: [], line: null };
  if (room.kind !== 'shop') return none;
  const blockers = roomBlockers(room, items);
  const base = buildNavGrid(room, blockers);
  const guest = npcGrid(base, guestZones(items, room));
  const dc = cellAt(base, doorPoint(room));
  const doorIdx = dc.r * base.cols + dc.c;
  const cells: AisleCell[] = [];
  const seen = new Set<string>();
  const add = (i: number, reason: AisleReason): void => {
    const c = i % base.cols;
    const r = (i - c) / base.cols;
    const k = `${c},${r}`;
    if (seen.has(k)) return;
    seen.add(k);
    cells.push({ c, r, reason });
  };

  // 1. Staff: the spot behind every bar piece must be reachable on the room grid from the door.
  const reach = reachFromDoor(base, doorIdx);
  for (const it of items) {
    if (it.roomId !== room.id || it.onItemUid !== null) continue;
    const type = getFurnitureType(it.typeId);
    if (!type.servedFromBehind) continue;
    const pts = around(base, behindPoint(it, type));
    if (!pts.some((i) => reach[i])) {
      const p = behindPoint(it, type);
      const cc = cellAt(base, p);
      add(cc.r * base.cols + cc.c, 'staff_cut_off');
    }
  }

  // 2. Guests: every seat needs a free cell next to it that the door reaches.
  const seats = tavernSeats(items, room.id, kitchenZone(room));
  const access = seats.map((s) => ({ s, cells: around(guest, { x: s.x, y: s.y }) }));
  const gReach = reachFromDoor(guest, doorIdx);
  const lost = new Set<number>();
  access.forEach((a, k) => {
    if (!a.cells.some((i) => gReach[i])) {
      lost.add(k);
      const c = cellAt(guest, { x: a.s.x, y: a.s.y });
      add(c.r * guest.cols + c.c, 'seat_cut_off');
    }
  });

  // 3. Pinch: a free reached cell outside the door zone whose loss would cut off AISLE_NARROW_SEATS or more more seats.
  const live = access.filter((_, k) => !lost.has(k));
  if (live.length >= AISLE_NARROW_SEATS && gReach.length > 0) {
    const doorZone = doorZoneRect(room);
    for (let i = 0; i < gReach.length; i++) {
      if (!gReach[i] || i === doorIdx) continue;
      const c = i % guest.cols;
      const r = (i - c) / guest.cols;
      const cr = { x: c * guest.cell, y: r * guest.cell, w: guest.cell, h: guest.cell };
      if (rectsOverlap(cr, doorZone)) continue;
      const blocked = guest.blocked.slice();
      blocked[i] = true;
      const r2 = reachableCells({ ...guest, blocked }, doorIdx);
      const cut = live.filter((a) => !a.cells.some((j) => r2[j])).length;
      if (cut >= AISLE_NARROW_SEATS) add(i, 'narrow');
    }
  }

  return { cells, line: aisleLine(cells) };
}

/** The toast line for a set of problem cells (worst first); null for none. */
export function aisleLine(cells: readonly AisleCell[]): string | null {
  const n = (reason: AisleReason): number => cells.filter((c) => c.reason === reason).length;
  if (n('seat_cut_off') > 0) return n('seat_cut_off') === 1 ? 'A seat has no way in from the door.' : `${n('seat_cut_off')} seats have no way in from the door.`;
  if (n('staff_cut_off') > 0) return 'You cannot reach the spot behind the bar.';
  if (n('narrow') > 0) return 'A narrow aisle: one cell leads to 3 or more seats.';
  return null;
}
