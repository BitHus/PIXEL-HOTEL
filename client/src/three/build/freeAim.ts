// Small pure helpers for dragging, the Rotate button and Snap to grid.
import type { Point } from '@pixel-hotel/shared';

/** Keep the grabbed part under the pointer. Project the foot (wall: hook centre) before picking a floor, tabletop or wall. */
export function grabAim(press: Point, anchor: Point): (pointer: Point) => Point {
  const dx = anchor.x - press.x;
  const dy = anchor.y - press.y;
  return (pointer) => ({ x: pointer.x + dx, y: pointer.y + dy });
}

/** Hold the Rotate button this long (ms) and the piece starts to spin; then one step every SPIN_EVERY_MS. A shorter press is one step (the click). */
export const SPIN_HOLD_MS = 350;
export const SPIN_EVERY_MS = 110;

/** How many spin steps are due `heldMs` after the press went down (0 while it is still a tap). */
export function spinSteps(heldMs: number): number {
  return heldMs < SPIN_HOLD_MS ? 0 : 1 + Math.floor((heldMs - SPIN_HOLD_MS) / SPIN_EVERY_MS);
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * TESTER 7 DEC MED-1: the screen shift (CSS px, + = the room moves right / down) that brings a ghost's screen box inside the free view
 * with `edge` px to spare; null = it already is. A box bigger than the free view is centred on that axis.
 */
export function ghostIntoView(ghost: Rect, free: Rect, edge: number): { dx: number; dy: number } | null {
  const axis = (g0: number, gs: number, f0: number, fs: number): number => {
    const lo = f0 + edge;
    const hi = f0 + fs - edge;
    if (gs > hi - lo) return f0 + fs / 2 - (g0 + gs / 2);
    if (g0 < lo) return lo - g0;
    if (g0 + gs > hi) return hi - (g0 + gs);
    return 0;
  };
  const dx = axis(ghost.x, ghost.w, free.x, free.w);
  const dy = axis(ghost.y, ghost.h, free.y, free.h);
  return Math.abs(dx) < 1 && Math.abs(dy) < 1 ? null : { dx, dy };
}

const KEY = 'pb_snap_grid';

/** 'Snap to grid' as stored on this device: only the exact '1' is on (default off: free placement is the point). */
export function parseSnapGrid(raw: string | null): boolean {
  return raw === '1';
}

export function loadSnapGrid(storage: Pick<Storage, 'getItem'> | null = safeStorage()): boolean {
  try {
    return parseSnapGrid(storage?.getItem(KEY) ?? null);
  } catch {
    return false;
  }
}

export function saveSnapGrid(on: boolean, storage: Pick<Storage, 'setItem'> | null = safeStorage()): void {
  try {
    storage?.setItem(KEY, on ? '1' : '0');
  } catch {
    // Private mode: the toggle still works for this visit.
  }
}

function safeStorage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}
