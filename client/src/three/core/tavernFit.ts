// TAVERN FIT (T19-2, owner 19 Dec "the starter tavern must be exactly right"): the phone first view of the tavern. The room is a wide
// diamond on a tall screen, so the WIDTH decides the zoom: the picture uses the whole width (a small margin, no reserved right column:
// the corner stack hangs above the room top and the compass sits in the left column under the guide pill) and the room sits in the
// MIDDLE of the band between the top HUD and the hotbar (it sat low with about 45% empty sky above). Pure screen maths (CSS px);
// firstView3d.ts projects the points, zooms and pans by the result. No rules here.
import type { Rect, ScreenBox } from './arrivalFrame.ts';
import { FREE_BOTTOM, FREE_TOP, PHONE_MAX_W } from './freeArea.ts';

/** Side margin (CSS px) left and right of the tavern picture on a phone. */
export const TAVERN_SIDE_PAD = 4;
/** Room kept round what must be seen (px), so nothing touches an edge. */
export const TAVERN_KEEP_PAD = 4;
/**
 * The whole room (back rooms, kitchen side and the far floor corners) is shown when that zoom is at least this share of the zoom that
 * shows only what must be seen; otherwise the must-see zoom wins and the room's far corners may fall off.
 */
export const WHOLE_ROOM_SHARE = 0.95;

/** SMOOTH 23 DEC (playtest: back from the garden the player stood against the screen edge): the share of the width kept free on both sides of the player. */
export const PLAYER_SIDE_SHARE = 0.12;

/** The band above the hotbar where the order cards sit on a phone (px; ui/ordersStrip.css: a 48 px card and its gap). The player never stands behind it. */
export const ORDER_BAND = 58;
/** 1 JAN: the air between the player's feet and that band (px), now the door lies at the bottom of the tavern's first view. */
const FEET_GAP = 14;
export const orderBand = (width: number): number => (width <= PHONE_MAX_W ? ORDER_BAND : 0);

/** The player's screen box with that room round it (and the order cards under it), for tavernShift's `avatar`. */
export function roomyBody(b: ScreenBox, width: number): ScreenBox {
  const pad = width * PLAYER_SIDE_SHARE;
  return { ...b, x0: b.x0 - pad, x1: b.x1 + pad, y1: b.y1 + (width <= PHONE_MAX_W ? ORDER_BAND + FEET_GAP : 0) };
}

/** A tavern frame's area without the order cards' band: for a picture that is mostly the player. */
export function aboveOrders(a: Rect, width: number): Rect {
  return { ...a, h: Math.max(1, a.h - orderBand(width)) };
}

/**
 * Must the view ease over to an ordering guest? Only for a NEW order while no ordering guest is on screen: with something to serve in
 * view the picture stays still (a full house never makes it wander). Returns the nearest one, null = stay.
 */
export function orderToShow<T extends { id: number; dist: number; onScreen: boolean }>(orders: readonly T[], seen: ReadonlySet<number>): T | null {
  if (orders.some((o) => o.onScreen) || orders.every((o) => seen.has(o.id))) return null;
  return orders.reduce((a, b) => (b.dist < a.dist ? b : a));
}

/** The band the tavern is framed in: the full width minus a small margin, from under the top HUD to above the hotbar. */
export function tavernArea(width: number, height: number): Rect {
  return { x: TAVERN_SIDE_PAD, y: FREE_TOP, w: Math.max(120, width - 2 * TAVERN_SIDE_PAD), h: Math.max(120, height - FREE_TOP - FREE_BOTTOM) };
}

/** The same band shrunk by TAVERN_KEEP_PAD on every side: what must be seen is fitted into this. */
export function keepArea(a: Rect): Rect {
  return { x: a.x + TAVERN_KEEP_PAD, y: a.y + TAVERN_KEEP_PAD, w: Math.max(1, a.w - 2 * TAVERN_KEEP_PAD), h: Math.max(1, a.h - 2 * TAVERN_KEEP_PAD) };
}

/**
 * The tavern zoom from nested fits: `fits[0]` = the fit of what must be seen (avatar and bar line), each next one the fit
 * with more added (the nearest table, the door and other tables, the back rooms, then the whole room). As large as possible with fits[0] on screen; a wider set is taken while its
 * fit is at least WHOLE_ROOM_SHARE of fits[0] (it costs little); never above `cap` and never below `floor`.
 * `enough` (1 JAN): a zoom that is near enough anyway: a wider set that still fits at it always joins.
 */
export function tavernZoom(fits: readonly number[], cap: number, floor: number, enough = Infinity): number {
  const first = fits[0];
  if (first === undefined) return Math.max(floor, cap);
  let z = first;
  for (const f of fits.slice(1)) if (f >= Math.min(first * WHOLE_ROOM_SHARE, enough)) z = Math.min(z, f);
  return Math.max(floor, Math.min(cap, z));
}

/** Centre `c` of [lo, hi] clamped so the span [s0, s1] moved by the result stays in [lo, hi] (a span too wide is centred). */
function axisShift(lo: number, hi: number, room0: number, room1: number, s0: number, s1: number): number {
  const want = (lo + hi) / 2 - (room0 + room1) / 2;
  const min = lo - s0;
  const max = hi - s1;
  if (min > max) return (min + max) / 2;
  return Math.min(max, Math.max(min, want));
}

/**
 * The shift (px; the picture moves by it) that centres the room box in `area` on both axes, then slides it as little as needed so the
 * must-see box stays inside `area`. A must-see box wider (or taller) than the area is centred on that axis; `avatar` (optional) then still
 * comes wholly in (TAVERN VIEW 22 DEC: an arrival far from the bar at the zoom floor).
 */
export function tavernShift(area: Rect, room: ScreenBox, need: ScreenBox, avatar: ScreenBox = need): { dx: number; dy: number } {
  const x = axisShift(area.x, area.x + area.w, room.x0, room.x1, need.x0, need.x1);
  const y = axisShift(area.y, area.y + area.h, room.y0, room.y1, need.y0, need.y1);
  return { dx: keepSpan(area.x, area.x + area.w, avatar.x0, avatar.x1, x), dy: keepSpan(area.y, area.y + area.h, avatar.y0, avatar.y1, y) };
}

/** The shift `d` changed as little as needed so the span [a0, a1] moved by it lies in [lo, hi]; unchanged when the span does not fit. */
function keepSpan(lo: number, hi: number, a0: number, a1: number, d: number): number {
  return a1 - a0 > hi - lo ? d : Math.min(hi - a1, Math.max(lo - a0, d));
}
