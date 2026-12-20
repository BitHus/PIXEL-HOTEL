// ARRIVAL FRAME (ROADMAP LF4 / LF14 / LF17, POLISH AUDIT 7 DEC #2): where the camera sits when you arrive in a room (tavern, hotel,
// farm, cellar, lakeside). It was a jump onto the avatar on the doormat: on a portrait phone the lower 40% was the dark outside strip
// and the bar and guests were cut at the top. Now the picture moves so the room's FLOOR covers as much of the free area (between the
// HUD bars) as it can and as much of what matters (the furniture, the farm's beds) is on screen, with the own avatar always inside.
// The floor is a turned rectangle on screen (a diamond at the usual yaw), so a bounding box is not enough: the shift is searched on a
// grid and scored by sampled coverage. Pure screen-space math (CSS px); firstView3d.ts projects the points and pans by the result.

/** A screen point, CSS px (x right, y down). */
export interface Pt {
  x: number;
  y: number;
}

/** A screen-space box, CSS px. */
export interface ScreenBox {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The bounding box of screen points; null when there are none. */
export function screenBox(pts: readonly Pt[]): ScreenBox | null {
  if (pts.length === 0) return null;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of pts) {
    x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x);
    y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y);
  }
  return { x0, y0, x1, y1 };
}

/** True when `p` lies inside (or on) the convex polygon `poly` (either winding). */
export function insideConvex(poly: readonly Pt[], p: Pt): boolean {
  let sign = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i] as Pt;
    const b = poly[(i + 1) % poly.length] as Pt;
    const c = (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
    if (Math.abs(c) < 1e-9) continue;
    const s = c > 0 ? 1 : -1;
    if (sign === 0) sign = s;
    else if (s !== sign) return false;
  }
  return poly.length >= 3;
}

/** Samples per side of the free area when the floor coverage is measured. */
const COVER_SAMPLES = 16;

/** The share (0..1) of the free area that the convex floor polygon, moved by (dx, dy), covers (sampled on a grid). */
export function floorCoverage(floor: readonly Pt[], free: Rect, dx: number, dy: number, n = COVER_SAMPLES): number {
  let inside = 0;
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      // The floor moves by (dx, dy): test the sample moved back instead.
      const p = { x: free.x + ((i + 0.5) / n) * free.w - dx, y: free.y + ((j + 0.5) / n) * free.h - dy };
      if (insideConvex(floor, p)) inside++;
    }
  }
  return inside / (n * n);
}

/** The share (0..1) of the interest points inside the free area after moving by (dx, dy); 1 when there are none. */
export function interestShare(interest: readonly Pt[], free: Rect, dx: number, dy: number): number {
  if (interest.length === 0) return 1;
  let n = 0;
  for (const p of interest) {
    const x = p.x + dx;
    const y = p.y + dy;
    if (x >= free.x && x <= free.x + free.w && y >= free.y && y <= free.y + free.h) n++;
  }
  return n / interest.length;
}

/**
 * fix/first-view 18 Dec (tester 412x915: the lower third empty outside, the room pushed up): the lowest third of the fill area is worth
 * this much extra floor; while the whole room is on screen a slide changes no plain coverage, and empty space reads better above the
 * far walls than under the near floor edge.
 */
export const LOW_THIRD_WEIGHT = 0.5;

/** The lowest third of a rect. */
export function lowThird(r: Rect): Rect {
  return { x: r.x, y: r.y + (r.h * 2) / 3, w: r.w, h: r.h / 3 };
}

/** The floor score of a slide: the coverage of `fill` plus `lowWeight` times the coverage of its lowest third. */
export function roomCover(floor: readonly Pt[], fill: Rect, dx: number, dy: number, lowWeight: number): number {
  const all = floorCoverage(floor, fill, dx, dy);
  return lowWeight > 0 ? all + lowWeight * floorCoverage(floor, lowThird(fill), dx, dy) : all;
}

/**
 * The empty ENDS of `fill` with the room moved by (dx, dy): the share of sample rows above the first row the room touches (`top`) and
 * below the last (`bottom`); both 0.5 when the room touches no row.
 */
export function emptyEnds(floor: readonly Pt[], fill: Rect, dx: number, dy: number, n = COVER_SAMPLES): { top: number; bottom: number } {
  let first = -1;
  let last = -1;
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const p = { x: fill.x + ((i + 0.5) / n) * fill.w - dx, y: fill.y + ((j + 0.5) / n) * fill.h - dy };
      if (!insideConvex(floor, p)) continue;
      if (first < 0) first = j;
      last = j;
      break;
    }
  }
  if (first < 0) return { top: 0.5, bottom: 0.5 };
  return { top: first / n, bottom: (n - 1 - last) / n };
}

/**
 * PHONE VIEW 20 DEC (owner phone, tester 20 Dec #8 + #9: after a walk to the back of the tavern the room sat in the lower half under an
 * empty dark band 200 to 250 px tall): the score of a SETTLE (core/viewSettle.ts): the floor's coverage of `fill` plus BALANCE_WEIGHT for
 * an even split of the empty space above and below the room. A room shorter than the screen (on a phone the tavern is a wide slab) comes
 * to rest in the MIDDLE of the band, not under a band of sky; one taller than the screen is unchanged (no empty ends).
 */
export const BALANCE_WEIGHT = 1;
export function balancedCover(floor: readonly Pt[], fill: Rect, dx: number, dy: number): number {
  const e = emptyEnds(floor, fill, dx, dy);
  return floorCoverage(floor, fill, dx, dy) + BALANCE_WEIGHT * (1 - Math.abs(e.top - e.bottom));
}

/** Candidate steps per axis in the shift search. */
const SEARCH_STEPS = 20;

/** The shift range on one axis that keeps the avatar span [a0, a1] inside [f0, f1]; a single middle value when it cannot fit. */
function avatarRange(f0: number, f1: number, a0: number, a1: number): [number, number] {
  const lo = f0 - a0;
  const hi = f1 - a1;
  return lo <= hi ? [lo, hi] : [(lo + hi) / 2, (lo + hi) / 2];
}

/**
 * The arrival shift (px; the picture moves by it). Searched over every shift that keeps the own avatar inside the free area; the score
 * is the floor's coverage of the free area plus the share of the interest points on screen; a tie goes to the shift nearest the one
 * that centres the interest box (so an even room keeps the plain framing). `fill` (default `free`) = the screen part the floor
 * coverage is measured on: on a phone it runs down to the hotbar (the corner stack only holds the bottom-right), so no void band shows
 * there either, while the avatar and the interest keep to the free area. `lowWeight` (LOW_THIRD_WEIGHT) favours floor in the lowest third.
 */
export function arrivalShift(
  free: Rect,
  floor: readonly Pt[],
  interest: readonly Pt[],
  avatar: ScreenBox,
  fill: Rect = free,
  lowWeight = 0,
  /** PHONE VIEW 20 DEC: the settle's floor score (balancedCover) in place of roomCover. */
  cover: ((dx: number, dy: number) => number) | null = null,
): { dx: number; dy: number } {
  const ib = screenBox(interest) ?? avatar;
  const cx = free.x + free.w / 2 - (ib.x0 + ib.x1) / 2;
  const cy = free.y + free.h / 2 - (ib.y0 + ib.y1) / 2;
  const [xl, xh] = avatarRange(free.x, free.x + free.w, avatar.x0, avatar.x1);
  const [yl, yh] = avatarRange(free.y, free.y + free.h, avatar.y0, avatar.y1);
  const clampX = Math.min(xh, Math.max(xl, cx));
  const clampY = Math.min(yh, Math.max(yl, cy));
  const diag = Math.hypot(free.w, free.h);
  const score = (dx: number, dy: number): number =>
    (cover ? cover(dx, dy) : roomCover(floor, fill, dx, dy, lowWeight)) + interestShare(interest, free, dx, dy) - (1e-3 * Math.hypot(dx - clampX, dy - clampY)) / diag;
  let best = { dx: clampX, dy: clampY };
  let bestScore = score(clampX, clampY);
  for (let j = 0; j <= SEARCH_STEPS; j++) {
    for (let i = 0; i <= SEARCH_STEPS; i++) {
      const dx = xl + ((xh - xl) * i) / SEARCH_STEPS;
      const dy = yl + ((yh - yl) * j) / SEARCH_STEPS;
      const s = score(dx, dy);
      if (s > bestScore + 1e-9) {
        best = { dx, dy };
        bestScore = s;
      }
    }
  }
  return best;
}

/**
 * The arrival zoom: the interest box's fit, at most `cap`; a phone never sits below `phoneFloor` (VS 3: the avatar stays readable,
 * the floor search above shows as much of the room as the screen allows).
 */
export function arrivalZoom(phone: boolean, fit: number, cap: number, phoneFloor: number): number {
  const z = Math.min(cap, fit);
  return phone ? Math.max(phoneFloor, z) : z;
}
