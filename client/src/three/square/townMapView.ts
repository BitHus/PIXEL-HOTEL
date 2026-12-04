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

// TOWN MAP ZOOM (owner 4 Dec: the words did not zoom with the map). The words and pins follow the zoom with a CLAMPED scale (the font
// changes, never a scaled bitmap: crisp), and the level of detail picks how many stall words may ask for room (the overview shows only
// the key places). `t` = where the zoom stands between the opening zoom (0) and the largest (1), on a log scale (zoom steps multiply).

/** Label font px at the opening zoom and at the largest zoom (small words: stalls, exits, You; big words: your tavern, the Grand Hotel). */
export const TOWN_FONT = { min: 11, max: 18, bigMin: 13, bigMax: 20 } as const;
/** How much the pins and exit arrows grow at the largest zoom (1 = no growth). */
export const TOWN_PIN_GROW = 1.35;
/** TESTER 4 DEC DAY 2 #6: the opening view carried NO stall names (only aria labels), so a pin read as a blank dot. Now the opening
 *  zoom lets this share of the stall words ask for room (the label rule still drops a word that does not fit); more as you zoom in,
 *  all of them from TOWN_ALL_STALLS_T. (TOWN_OVERVIEW_T 0 = there is no wordless overview any more.) */
export const TOWN_OVERVIEW_T = 0;
export const TOWN_OPEN_STALL_SHARE = 0.5;
export const TOWN_ALL_STALLS_T = 0.55;

/** Free px a word keeps from the board's visible edge when it is slid inside. */
export const TOWN_LABEL_EDGE = 2;
/** How far (px) to slide a word [at, at + size] so it sits inside the visible window [view, view + viewSize]; 0 = it already does
 *  (or it is wholly out of view: a word far off the board is not dragged along). */
export function labelShift(at: number, size: number, view: number, viewSize: number): number {
  const lo = view + TOWN_LABEL_EDGE;
  const hi = view + viewSize - TOWN_LABEL_EDGE;
  if (at + size <= lo || at >= hi || size > hi - lo) return 0;
  if (at < lo) return lo - at;
  if (at + size > hi) return hi - (at + size);
  return 0;
}

/** 0 at the opening zoom (or below), 1 at the largest zoom (or above). */
export function townZoomT(zoom: number, open: number, max: number): number {
  if (!(zoom > 0) || !(open > 0) || !(max > open)) return 0;
  return Math.max(0, Math.min(1, Math.log(zoom / open) / Math.log(max / open)));
}

/** How many stall words may ask for room at `t` (data order; the label rule still hides a word that does not fit). */
export function townStallCap(t: number, stalls: number): number {
  if (t < TOWN_OVERVIEW_T) return 0;
  if (t >= TOWN_ALL_STALLS_T) return stalls;
  const share = TOWN_OPEN_STALL_SHARE + ((1 - TOWN_OPEN_STALL_SHARE) * (t - TOWN_OVERVIEW_T)) / (TOWN_ALL_STALLS_T - TOWN_OVERVIEW_T);
  return Math.min(stalls, Math.max(1, Math.ceil(stalls * share)));
}

export interface TownZoomLook {
  t: number;
  /** Whole px (crisp; and few distinct sizes, so the measured widths cache well). */
  font: number;
  bigFont: number;
  /** Label line heights px (the shared label rule gets the same numbers). */
  labelH: number;
  bigLabelH: number;
  /** Pin and arrow growth (1 at the opening zoom). */
  pin: number;
  /** At most this many stall words. */
  maxStalls: number;
}

/** The label line height for a font size. */
export const townLabelH = (font: number): number => Math.round(font * 1.2);

/** Everything the map draws differently at this zoom. */
export function townZoomLook(zoom: number, open: number, max: number, stalls: number): TownZoomLook {
  const t = townZoomT(zoom, open, max);
  const font = Math.round(TOWN_FONT.min + (TOWN_FONT.max - TOWN_FONT.min) * t);
  const bigFont = Math.round(TOWN_FONT.bigMin + (TOWN_FONT.bigMax - TOWN_FONT.bigMin) * t);
  const pin = Math.round((1 + (TOWN_PIN_GROW - 1) * t) * 100) / 100;
  return { t, font, bigFont, labelH: townLabelH(font), bigLabelH: townLabelH(bigFont), pin, maxStalls: townStallCap(t, stalls) };
}
