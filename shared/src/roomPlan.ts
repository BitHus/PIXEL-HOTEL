// TILE BY TILE (SAVE 77, vault 'Tavern en kelder per vakje'): a room's own floor plan. Pure; imports no room rules (room.ts reads this).
// Step 1 (the big cellar) only stores `spare`, but every reader here already knows the whole plan, so the later steps (building tiles, moving
// the front door, a left wing) need no new save shape. A damaged plan counts as no plan: the room falls back to the fixed shape of its level.
import { BUILD_CELL } from './config.ts';
import type { Rect } from './types.ts';

export interface RoomPlan {
  v: 1;
  /** Cells of new floor left of the core: the core and its doors stand this many columns further right. */
  ox: number;
  /** The whole floor in cells: per row its stretches [from, to). Absent = the fixed shape of the level (only credit so far). */
  rows?: [number, number][][];
  /** Tiles the player built onto the core. */
  built: number;
  /** Tile credit: tiles paid for but not laid. */
  spare: number;
  /** Extra kitchen columns (a tavern). */
  kitchenCols: number;
  /** The front door's x as a cell boundary; absent = the door of the shape. */
  door?: number;
}

/** The largest plan side in cells (a guard against damaged saves; the real limits are per room, step 2). */
const PLAN_MAX = 64;

const whole = (x: unknown, max = PLAN_MAX): x is number => typeof x === 'number' && Number.isInteger(x) && x >= 0 && x <= max;

function isPlan(p: RoomPlan): boolean {
  if (typeof p !== 'object' || p === null || p.v !== 1 || !whole(p.ox) || !whole(p.built, PLAN_MAX * PLAN_MAX) || !whole(p.spare, PLAN_MAX * PLAN_MAX) || !whole(p.kitchenCols)) return false;
  if (p.door !== undefined && !whole(p.door)) return false;
  if (p.rows === undefined) return true;
  if (!Array.isArray(p.rows) || p.rows.length === 0 || p.rows.length > PLAN_MAX) return false;
  if (!p.rows.some((row) => Array.isArray(row) && row.length > 0)) return false;
  return p.rows.every((row) => {
    let at = -1; // stretches run left to right and never touch
    return Array.isArray(row) && row.every((s) => {
      if (!Array.isArray(s) || s.length !== 2 || !whole(s[0]) || !whole(s[1]) || s[0] <= at || s[1] <= s[0]) return false;
      at = s[1];
      return true;
    });
  });
}

/** Per plan object: null = damaged. The floor rules ask per cell, and state objects are never changed in place. */
const CACHE = new WeakMap<RoomPlan, { ok: boolean; rects: Rect[] | null }>();

function read(plan: RoomPlan): { ok: boolean; rects: Rect[] | null } {
  let hit = CACHE.get(plan);
  if (!hit) {
    const ok = isPlan(plan);
    hit = { ok, rects: ok && plan.rows ? rowRects(plan.rows) : null };
    CACHE.set(plan, hit);
  }
  return hit;
}

/** Rows as rectangles in px; the same stretch in the rows below it joins (rectangles never overlap). */
function rowRects(rows: readonly (readonly [number, number][])[]): Rect[] {
  const out: Rect[] = [];
  let open: Rect[] = [];
  rows.forEach((row, r) => {
    open = row.map(([a, b]) => {
      const up = open.find((o) => o.x === a * BUILD_CELL && o.w === (b - a) * BUILD_CELL);
      if (up) {
        up.h += BUILD_CELL;
        return up;
      }
      const rect = { x: a * BUILD_CELL, y: r * BUILD_CELL, w: (b - a) * BUILD_CELL, h: BUILD_CELL };
      out.push(rect);
      return rect;
    });
  });
  return out;
}

/** The plan when it is there and sound, else null. */
export function validPlan(plan: RoomPlan | undefined): RoomPlan | null {
  return plan && typeof plan === 'object' && read(plan).ok ? plan : null;
}

/** The planned floor in px, or null (no plan, a damaged one, or the fixed shape). */
export function planRects(plan: RoomPlan | undefined): Rect[] | null {
  return plan && typeof plan === 'object' ? read(plan).rects : null;
}

/** The front door's x in px, or null (the door of the shape). Only a planned floor has its own door. */
export function planDoorX(plan: RoomPlan | undefined): number | null {
  const p = validPlan(plan);
  return p?.rows && p.door !== undefined ? p.door * BUILD_CELL : null;
}

/** The plan with `n` more tiles of credit. */
export function addTileCredit(plan: RoomPlan | undefined, n: number): RoomPlan {
  const p = validPlan(plan) ?? { v: 1 as const, ox: 0, built: 0, spare: 0, kitchenCols: 0 };
  return { ...p, spare: p.spare + n };
}
