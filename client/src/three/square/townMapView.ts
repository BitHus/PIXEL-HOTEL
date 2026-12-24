// TOWN MAP OPENING VIEW (TESTER 4 DEC DAY #1 + #4). Pure numbers (px), no DOM: square/townMap3d.ts reads the sizes and applies them.
// - The opening scroll centres 'You', then moves the least so the KEEP boxes (your tavern's pin and its word: the first target) are
//   fully inside the board too, when they fit together with 'You'; always clamped to the stage.

export interface ViewBox {
  x: number;
  y: number;
  w: number;
  h: number;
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

/** Do You and every box fit in one view together, with their free edge? */
export function townFits(view: { w: number; h: number }, me: { x: number; y: number }, boxes: readonly ViewBox[]): boolean {
  const span = (lo: number[], hi: number[]): number => Math.max(...hi) - Math.min(...lo) + 2 * TOWN_KEEP_PAD;
  return span([me.x, ...boxes.map((b) => b.x)], [me.x, ...boxes.map((b) => b.x + b.w)]) <= view.w && span([me.y, ...boxes.map((b) => b.y)], [me.y, ...boxes.map((b) => b.y + b.h)]) <= view.h;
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
export const TOWN_FONT = { min: 14, max: 18, bigMin: 15, bigMax: 20 } as const;
/** How much the pins and exit arrows grow at the largest zoom (1 = no growth). */
export const TOWN_PIN_GROW = 1.35;
/** TESTER 4 DEC DAY 2 #6: the opening view carried NO stall names (only aria labels), so a pin read as a blank dot. Now the opening
 *  zoom lets this share of the stall words ask for room (the label rule still drops a word that does not fit); more as you zoom in,
 *  all of them from TOWN_ALL_STALLS_T. (TOWN_OVERVIEW_T 0 = there is no wordless overview any more.) */
export const TOWN_OVERVIEW_T = 0;
export const TOWN_OPEN_STALL_SHARE = 1;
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

/** A box in px (x, y = top left). */
export interface PxRect { x: number; y: number; w: number; h: number }
const hits = (a: PxRect, b: PxRect): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
/**
 * TESTER 19 DEC T19-3 (360 wide): a word slid inside the visible edge (labelShift) landed on its own pin ('Grand Hotel' hid the hotel pin).
 * `box` = the word where the layout put it, (dx, dy) the slide that keeps it in view, `view` = the visible window, `obstacles` = pins and arrows.
 * Returns the slide to use: the plain one when it covers nothing; else the word hops to the free side of what it would cover (right, left,
 * below, above) while it still fits the window; null = no free place (the word waits hidden until a scroll gives room).
 */
export function slideClear(box: PxRect, dx: number, dy: number, view: PxRect, obstacles: readonly PxRect[]): { dx: number; dy: number } | null {
  const at = (x: number, y: number): PxRect => ({ x, y, w: box.w, h: box.h });
  const inView = (r: PxRect): boolean => r.x >= view.x && r.y >= view.y && r.x + r.w <= view.x + view.w && r.y + r.h <= view.y + view.h;
  const free = (r: PxRect): boolean => inView(r) && !obstacles.some((o) => hits(r, o));
  if (dx === 0 && dy === 0) return { dx, dy };
  const moved = at(box.x + dx, box.y + dy);
  const blocker = obstacles.find((o) => hits(moved, o));
  if (!blocker) return { dx, dy };
  const tries: [number, number][] = [
    [blocker.x + blocker.w + 2, moved.y], [blocker.x - box.w - 2, moved.y],
    [moved.x, blocker.y + blocker.h + 2], [moved.x, blocker.y - box.h - 2],
  ];
  for (const [x, y] of tries) if (free(at(x, y))) return { dx: x - box.x, dy: y - box.y };
  return null;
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

/** A name plaque's height for a font size (its 2 px frame included). */
export const townLabelH = (font: number): number => Math.round(font * 1.2) + 4;

/** Everything the map draws differently at this zoom. */
export function townZoomLook(zoom: number, open: number, max: number, stalls: number): TownZoomLook {
  const t = townZoomT(zoom, open, max);
  const font = Math.round(TOWN_FONT.min + (TOWN_FONT.max - TOWN_FONT.min) * t);
  const bigFont = Math.round(TOWN_FONT.bigMin + (TOWN_FONT.bigMax - TOWN_FONT.bigMin) * t);
  const pin = Math.round((1 + (TOWN_PIN_GROW - 1) * t) * 100) / 100;
  return { t, font, bigFont, labelH: townLabelH(font), bigLabelH: townLabelH(bigFont), pin, maxStalls: townStallCap(t, stalls) };
}
