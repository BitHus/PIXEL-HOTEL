// HI3 NO ICON OVER TEXT: pure rectangle helpers shared by the unit test and the Playwright check (e2e/hi3-overlap.mjs). An icon + text
// row is a flex row (icon `flex: none`, text `min-width: 0`), so the two boxes must never share area; a toast lane holds at most 2 toasts.
export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** Overlap area in px squared; edges that only touch count as 0. `tol` ignores sub-pixel rounding. */
export function overlapArea(a: Box, b: Box, tol = 0.5): number {
  const w = Math.min(a.right, b.right) - Math.max(a.left, b.left) - tol;
  const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) - tol;
  return w > 0 && h > 0 ? w * h : 0;
}

/** The pairs (index a, index b) of boxes that overlap; used for "icon vs text" and "toast vs toast". */
export function overlappingPairs(boxes: readonly Box[], tol = 0.5): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) if (overlapArea(boxes[i]!, boxes[j]!, tol) > 0) out.push([i, j]);
  return out;
}

/** The toast lane shows at most this many toasts at once. */
export const TOAST_LANE_MAX = 2;
