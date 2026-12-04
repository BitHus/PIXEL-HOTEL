// TOWN MAP OPENING VIEW (TESTER 4 DEC DAY #1 + #4). Pure numbers (px), no DOM: square/townMap3d.ts reads the sizes and applies them.
// - The smallest zoom FILLS the board (no empty parchment band above and below the town on a tall phone board).
// - The opening scroll centres 'You', then moves the least so the KEEP boxes (your tavern's pin and its word: the first target) are
//   fully inside the board too, when they fit together with 'You'; always clamped to the stage.

export interface ViewBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The zoom (relative to the whole town fitted in the board) at which the town fills the board both ways. */
export function townFillZoom(fit: { w: number; h: number }, board: { w: number; h: number }): number {
  if (fit.w <= 0 || fit.h <= 0) return 1;
  return Math.max(1, board.w / fit.w, board.h / fit.h);
}

/** Free px kept between a kept box and the board's edge. */
export const TOWN_KEEP_PAD = 8;

function axis(me: number, view: number, stage: number, lo: number | null, hi: number | null): number {
  let start = me - view / 2;
  if (lo !== null && hi !== null) {
    const a = Math.min(lo, me) - TOWN_KEEP_PAD;
    const b = Math.max(hi, me) + TOWN_KEEP_PAD;
    if (b - a <= view) {
      if (a < start) start = a;
      if (b > start + view) start = b - view;
    }
  }
  return Math.max(0, Math.min(Math.max(0, stage - view), start));
}

/** The scroll (left, top) of a board of `view` size over a stage of `stage` size (both px) that shows `me` and, when they fit, every keep box. */
export function townOpenScroll(view: { w: number; h: number }, stage: { w: number; h: number }, me: { x: number; y: number }, keep: readonly ViewBox[]): { left: number; top: number } {
  const lx = keep.length ? Math.min(...keep.map((k) => k.x)) : null;
  const hx = keep.length ? Math.max(...keep.map((k) => k.x + k.w)) : null;
  const ly = keep.length ? Math.min(...keep.map((k) => k.y)) : null;
  const hy = keep.length ? Math.max(...keep.map((k) => k.y + k.h)) : null;
  return { left: axis(me.x, view.w, stage.w, lx, hx), top: axis(me.y, view.h, stage.h, ly, hy) };
}
