// GUIDE PEEK ONCE (owner bug 4 Dec: "the screen locks on the filled brewing barrel"). The guide peek eases a pointed-at target into the
// free area. It used to nudge EVERY frame the avatar stood still, so a target that stayed pointed (the ready barrel of the brew wait, a
// station the old guide points at) pulled the view back after every walk and every turn: the camera was stuck on it. Rule now:
// - only an EXPLICIT guide target may peek (the caller passes key null for a passive mark such as the brew-wait barrel);
// - one target key peeks ONCE: for PEEK_WINDOW_MS of standing time from the first still frame, then never again until the key changes;
// - any walk or press after the peek started ends it at once (the player took the camera).
// Scales to N stations: a station never peeks by being ready; only the one current guide target can, once. Pure: time is passed in.

/** How long (ms of standing still) one guide target may ease the view; the ease (rate 8/s) has settled well within it. */
export const PEEK_WINDOW_MS = 1500;

export interface PeekState {
  /** The target that peeks (or peeked); null = none. */
  key: string | null;
  /** First still frame of this key's peek; null = not started yet (the avatar was busy since the key arrived). */
  since: number | null;
  /** This key has had its peek: no more nudges until the key changes. */
  done: boolean;
  /** CAM 13 DEC: this key already had its ONE second peek (after a walk carried its target fully off screen). Absent = not yet. */
  again?: boolean;
}

export const PEEK_IDLE: PeekState = { key: null, since: null, done: false };

/**
 * One frame: `key` = the explicit guide target's key (null = nothing may peek), `busy` = the avatar walks, a finger or button is down or a
 * run is on. Returns the next state and whether this frame may nudge the view.
 */
export function peekStep(s: PeekState, key: string | null, now: number, busy: boolean, needed = true, offScreen = false): { state: PeekState; allow: boolean } {
  if (key === null) return { state: s.key === null ? s : PEEK_IDLE, allow: false };
  const base: PeekState = key === s.key ? s : { key, since: null, done: false };
  // CAM 13 DEC (412 trace h17): the cook step peeked while the avatar stood by the barrel, then the serve walk carried it to the table
  // and the stove sat off the right edge for good. A key whose target is FULLY off screen while the avatar stands gets ONE more peek
  // (never a third: the 4 Dec lock, where the view was pulled back after every walk, cannot come back).
  const cur: PeekState = base.done && !base.again && offScreen && !busy && needed ? { key, since: null, done: false, again: true } : base;
  if (cur.done) return { state: cur, allow: false };
  if (busy) return { state: cur.since === null ? cur : { ...cur, done: true }, allow: false };
  // CAM 13 DEC: a target already in view does not use up its one peek (the stove beside the barrel was "peeked" with no move, then the
  // serve walk carried the avatar away and the stove stayed off screen for the rest of the cook step). The window starts at the first
  // still frame that NEEDS a move.
  if (!needed && cur.since === null) return { state: cur, allow: false };
  const since = cur.since ?? now;
  if (now - since > PEEK_WINDOW_MS) return { state: { ...cur, since, done: true }, allow: false };
  return { state: cur.since === since ? cur : { ...cur, since }, allow: true };
}

/** The longest frame step (ms) one peek nudge eases over. */
export const PEEK_EASE_MAX_MS = 100;

/**
 * R3-5 (cold reader round 3, 9 Dec): the share (0..1) of the gap one frame of `dtMs` eases, at `rate` per second. dtMs is clamped to
 * 0..PEEK_EASE_MAX_MS: the first frame's rAF time can be EARLIER than the performance.now() the last time was set from, and a negative
 * step gave k = 1 - e^4 = -54, a nudge of hundreds of px the wrong way (a new player's avatar off screen left).
 */
export function peekEase(dtMs: number, rate: number): number {
  const dt = Math.min(PEEK_EASE_MAX_MS, Math.max(0, Number.isFinite(dtMs) ? dtMs : 0));
  return 1 - Math.exp((-dt / 1000) * rate);
}

// PEEK FRAME (TESTER 4 DEC DAY #1: the tavern-door mark sat half clipped on the right screen edge, under the HUD column, and the avatar
// was out of view). The peek now frames the target INSIDE a safe rect: below the top bar and the guide card (plus room for the arrow),
// above the bottom lane, PEEK_HUD_GAP px left of the right HUD column; and when the avatar and the target fit in that rect together it
// keeps both in view. Pure numbers (CSS px); the caller reads the DOM.

/** The target (and the avatar) stay at least this far left of the right HUD column's left edge. */
export const PEEK_HUD_GAP = 72;
/** Room kept round the avatar's middle point (half a body) when it is framed with the target. */
export const PEEK_AVATAR_PAD = 28;

/**
 * TAVERN VIEW 22 DEC: the avatar's middle may stand this far outside the rect while the target is already well inside it: no move (the walk
 * step's ring pulled the framed first view 30 px sideways and the bar's end off a 360 px screen).
 */
export const PEEK_AVATAR_SLACK = 12;

export interface PeekRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface PeekSafeInput {
  /** The free area (core/freeArea.ts). */
  free: PeekRect;
  /** The bottom of the guide card when it sits over the target's column (0 = none). */
  cardBottom: number;
  /** The left edge of the right HUD column (null = none on screen). */
  hudLeft: number | null;
  /** Room for the arrow above the target. */
  arrow: number;
  /** Side margin. */
  side: number;
}

/**
 * CAM 13 DEC (the stove off the right edge at 412 during the cook step): the right HUD column's left edge counts only its VISIBLE
 * buttons. While the guide runs, HUD REVEAL hides Catalog / Build / Worlds with visibility: hidden, but the column box kept its 60 px
 * width, so the safe rect still lost 60 + PEEK_HUD_GAP px on the right and a stove that could share the view with the avatar (after a
 * small zoom-out) never peeked. null = no visible button (no column on screen).
 */
export function hudColumnLeft(buttons: readonly { left: number; width: number; height: number; visible: boolean }[]): number | null {
  let left: number | null = null;
  for (const b of buttons) if (b.visible && b.width > 0 && b.height > 0) left = left === null ? b.left : Math.min(left, b.left);
  return left;
}

/** The rect a peeked target must end inside (never narrower or lower than 40 px, so a tiny screen still has a spot). */
export function peekSafeRect(i: PeekSafeInput): PeekRect {
  const left = i.free.x + i.side;
  const top = Math.max(i.free.y, i.cardBottom) + i.arrow;
  let right = i.free.x + i.free.w - i.side;
  if (i.hudLeft !== null) right = Math.min(right, i.hudLeft - PEEK_HUD_GAP);
  const bottom = i.free.y + i.free.h;
  return { x: left, y: top, w: Math.max(40, right - left), h: Math.max(40, bottom - top) };
}

/** The least move on one axis that brings [lo, hi] inside [a, b] (a span wider than the room is centred). */
function axisShift(lo: number, hi: number, a: number, b: number): number {
  if (hi - lo > b - a) return (a + b) / 2 - (lo + hi) / 2;
  if (lo < a) return a - lo;
  if (hi > b) return b - hi;
  return 0;
}

/**
 * How far (dx, dy CSS px, like a finger drag) the view must move so the target ends inside `r`; with an avatar point given and both
 * fitting in `r` together, so that BOTH end inside (the avatar with PEEK_AVATAR_PAD round it). Already inside = { 0, 0 }.
 * keepAvatar: when they do not fit together, no move (the avatar never leaves the view for a peek).
 */
export function peekShift(target: { x: number; y: number }, avatar: { x: number; y: number } | null, r: PeekRect, keepAvatar = false): { dx: number; dy: number } {
  const x0 = r.x;
  const x1 = r.x + r.w;
  const y0 = r.y;
  const y1 = r.y + r.h;
  if (avatar) {
    const targetIn = target.x >= x0 && target.x <= x1 && target.y >= y0 && target.y <= y1;
    const k = PEEK_AVATAR_SLACK;
    if (targetIn && avatar.x >= x0 - k && avatar.x <= x1 + k && avatar.y >= y0 - k && avatar.y <= y1 + k) return { dx: 0, dy: 0 };
    const lo = { x: Math.min(target.x, avatar.x - PEEK_AVATAR_PAD), y: Math.min(target.y, avatar.y - PEEK_AVATAR_PAD) };
    const hi = { x: Math.max(target.x, avatar.x + PEEK_AVATAR_PAD), y: Math.max(target.y, avatar.y + PEEK_AVATAR_PAD) };
    if (hi.x - lo.x <= r.w && hi.y - lo.y <= r.h) return { dx: axisShift(lo.x, hi.x, x0, x1), dy: axisShift(lo.y, hi.y, y0, y1) };
    // TESTER 4 DEC DAY 2 #1/#2: the town peek left the avatar off screen (the door is far across the square): with keepAvatar a target
    // that cannot share the view with the avatar does not move the camera at all; the guide's edge arrow points the way instead.
    if (keepAvatar) return { dx: 0, dy: 0 };
  }
  return { dx: axisShift(target.x, target.x, x0, x1), dy: axisShift(target.y, target.y, y0, y1) };
}

// R2-2 (cold reader round 2, 8 Dec): at 360x780 after the first serve the brew step's barrel stayed off screen (x 387 of 360): the
// avatar and the barrel did not fit in the safe rect together, so the keepAvatar peek did not move at all. A tavern station target
// may now ZOOM OUT a little (once per target) so both fit, never below PEEK_ZOOM_MIN of the zoom it had. Pure numbers (CSS px).

/** The least zoom factor a peek may use (0.6 = the view shows at most 1 / 0.6 = 1.67x more). */
export const PEEK_ZOOM_MIN = 0.6;
/** Share of the safe rect the zoomed pair may fill (a little air round both). */
export const PEEK_ZOOM_FILL = 0.92;

/**
 * The zoom factor (PEEK_ZOOM_MIN..1) that lets the target and the avatar (with PEEK_AVATAR_PAD) fit in `r` together: 1 = they fit
 * already, or they would not fit even at PEEK_ZOOM_MIN (then the edge arrow points the way, as before).
 */
export function peekZoom(target: { x: number; y: number }, avatar: { x: number; y: number }, r: PeekRect, min = PEEK_ZOOM_MIN): number {
  const spanX = Math.abs(target.x - avatar.x) + PEEK_AVATAR_PAD;
  const spanY = Math.abs(target.y - avatar.y) + PEEK_AVATAR_PAD;
  if (spanX <= r.w && spanY <= r.h) return 1;
  const f = Math.min(r.w / spanX, r.h / spanY) * PEEK_ZOOM_FILL;
  return f >= min ? f : 1;
}

/**
 * SERVE 17 DEC (tester 17 Dec, 412 px: the garden door sat across the hall in the far kitchen, so the 'Go out' step never framed it and
 * only an edge arrow showed): a DOORWAY target (the guide's garden door) zooms out as far as both need but never below PEEK_ZOOM_MIN_DOOR;
 * when they still do not fit, the peek frames the door alone (the caller drops keepAvatar for it).
 */
export const PEEK_ZOOM_MIN_DOOR = 0.5;
export function peekZoomDoor(target: { x: number; y: number }, avatar: { x: number; y: number }, r: PeekRect): number {
  const f = peekZoom(target, avatar, r, 0);
  return f >= 1 ? 1 : Math.max(PEEK_ZOOM_MIN_DOOR, f);
}
