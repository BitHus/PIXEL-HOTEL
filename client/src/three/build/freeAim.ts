// FP1 (owner 4 Dec): the small pure helpers of free placement in 3D build mode: the finger offset on touch (the piece shows above the thumb), the
// hold-to-spin timing of the Rotate button, and the device setting 'Snap to grid'. No three.js, no DOM (holdSpin3d.ts and build3d.ts wire them).
import type { FurnitureType } from '@pixel-hotel/shared';

/** A dragged free piece shows this far above the finger (CSS px), so the thumb does not cover it. Mouse and pen: 0. */
export const FINGER_LIFT_PX = 56;
/** The lift is smaller near the top edge, so the piece can still reach the far wall and the back of the room. */
export const FINGER_LIFT_TOP_PX = 120;

/** The screen point a dragged piece aims at: the pointer itself, or (touch, small decor and wall pieces only) a point above the finger. */
export function liftedPoint(s: { x: number; y: number }, touch: boolean, type: Pick<FurnitureType, 'placeFree'>): { x: number; y: number } {
  if (!touch || type.placeFree !== true) return { x: s.x, y: s.y };
  const lift = Math.min(FINGER_LIFT_PX, Math.max(0, (s.y / FINGER_LIFT_TOP_PX) * FINGER_LIFT_PX));
  return { x: s.x, y: s.y - lift };
}

/** Hold the Rotate button this long (ms) and the piece starts to spin; then one step every SPIN_EVERY_MS. A shorter press is one step (the click). */
export const SPIN_HOLD_MS = 350;
export const SPIN_EVERY_MS = 110;

/** How many spin steps are due `heldMs` after the press went down (0 while it is still a tap). */
export function spinSteps(heldMs: number): number {
  return heldMs < SPIN_HOLD_MS ? 0 : 1 + Math.floor((heldMs - SPIN_HOLD_MS) / SPIN_EVERY_MS);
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
