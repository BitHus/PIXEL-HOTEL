// WORLD MARK FAMILY (owner 4 Dec: "rommelig, te groot of lelijk"): the ONE small, quiet family for everything that floats over the 3D
// world (station timers, taps, guest orders, the guide's station mark). Pure: no THREE, no DOM. The rules:
//   - ONE mark per thing at most, by tier: guide > ready > busy > info (oneMarkPerThing). The guide mark REPLACES a station's mark.
//   - state -> look: busy = a thin ring that fills clockwise (no dark middle); ready = a small gold tick badge (one gentle pulse, then
//     still); a low tap or hatch = a small amber dot, an empty one = a HOLLOW amber dot; a guest's order = a small icon disc; else NOTHING.
//   - a count shows only when it is low (<= MARK_LOW_COUNT), empty, or the avatar stands at the piece; a busy ring fades to 50% when the
//     avatar is far; nothing is drawn under the HUD (top bar, corner stack, compass): a small nudge, else hidden (placeMark).
//   - colour is never the only cue: fill amount, tick, hollow or filled, a digit. Reduced motion = no pulse, no bob (markMotion).
// Drawing: worldMarks3d.ts + worldMarks.css. The tokens (MARK) are exported so the realm / land marks can adopt the family later.

export type MarkTier = 'guide' | 'ready' | 'busy' | 'info';
export type MarkLook = 'pointer' | 'tick' | 'ring' | 'dot' | 'order';

/** Highest first. */
export const MARK_TIERS: readonly MarkTier[] = ['guide', 'ready', 'busy', 'info'];

export interface WorldMark {
  /** What it floats over: 'item:<uid>' or 'guest:<id>' (markThing). One mark per thing. */
  thing: string;
  tier: MarkTier;
  look: MarkLook;
  /** Kitchen ticks keep their check and use the vessel as their silhouette. */
  vessel?: 'pot' | 'mug';
  /** ring: 0..1, clockwise from the top. */
  fill?: number;
  /** dot: true = hollow (empty), false = filled (low or plain). */
  hollow?: boolean;
  /** dot: true = the amber warning dot (low or empty), false = the plain cream dot (a count the player asked to see by standing there). */
  warn?: boolean;
  /** dot: the digits beside it (null = none). */
  count?: number | `+${number}` | null;
  /** order or counted low hatch: the item's id (its small icon). */
  icon?: string | null;
  /** order: a mug or plate for this guest is on the tray (gold rim + a small tick). */
  served?: boolean;
  /** order: the matching card in the order strip says Next. */
  next?: boolean;
  /** order (SV1): the guest's patience left, 0..1, drawn as a rim that drains clockwise round the disc; `warn` = amber (calls out). */
  patience?: number;
  /** A tap on the mark counts as a tap on its thing (MARK.touch px box). */
  tappable: boolean;
  /** Words for a screen reader and the title. */
  label: string;
}

/** The family's tokens: sizes in CSS px, colours from the Endesga 32 palette (shared/palette.ts names in the comments). */
export const MARK = {
  /** The badge size (ring, tick, pointer width): about 60% of the 3 Dec ring (34 px on the owner's phone). */
  size: 20,
  /** The order disc (it holds a 16 px item icon). */
  order: 22,
  /** SV1: the order disc with its patience rim round it (the rim sits ON the disc edge, so the mark stays small). */
  orderRim: 24,
  /** SV1: the patience rim's stroke. */
  rimStroke: 2.5,
  /** The low / empty dot. */
  dot: 10,
  /** The invisible touch box of a tappable mark. */
  touch: 44,
  /** The gap between the top of the thing and the mark's bottom edge. */
  gap: 6,
  /** Ring: the progress stroke and the dim track under it. */
  stroke: 3,
  /** The ink outline of every mark. */
  outline: 1.5,
  /** The one ready pulse and the guide bob (ms). */
  pulseMs: 520,
  bobMs: 1400,
  color: {
    ink: '#181425',
    /** busy: soft cream. */
    busy: '#ead4aa',
    /** a ring's ink rim (it reads on a bright wall) and its dim cream track (it reads on a dark one); the middle is never filled. */
    rimAlpha: 0.9,
    trackAlpha: 0.66,
    /** ready: gold. */
    ready: '#feae34',
    /** Guide only: cyan, night, navy and white. */
    guide: '#2ce8f5',
    guideRim: '#262b44',
    guideShade: '#124e89',
    guideShine: '#ffffff',
    /** low and empty: amber. */
    warn: '#f77622',
    /** the plain disc and digits: cream. */
    plain: '#ead4aa',
  },
} as const;

/** A count at or under this is 'low' and always shown (shared REFILL_LOW_AT is 2). */
export const MARK_LOW_COUNT = 2;
/** The avatar 'stands at' a piece within this many world px (two build cells: the staff spot behind a bar piece is one cell away). */
export const MARK_NEAR_PX = 64;
/** A busy ring fades when the avatar is farther than this (world px, five cells). */
export const MARK_FAR_PX = 160;
export const MARK_FAR_OPACITY = 0.5;
/** A mark that would sit under the HUD moves at most this far (CSS px) to clear it; farther = hidden. */
export const MARK_NUDGE_MAX = 22;
/** Keep this much air between a mark and a HUD rectangle. */
export const MARK_HUD_PAD = 10;

export const markThing = (kind: 'item' | 'guest', id: number): string => `${kind}:${id}`;

/** A station with a batch: busy = the filling ring, ready = the tick. */
export function stationMark(uid: number, state: 'working' | 'ready' | 'needs', fill: number): WorldMark | null {
  if (state === 'ready') return { thing: markThing('item', uid), tier: 'ready', look: 'tick', tappable: true, label: 'Ready: tap to collect' };
  if (state === 'working') return { thing: markThing('item', uid), tier: 'busy', look: 'ring', fill: clamp01(fill), tappable: true, label: 'Working' };
  return null;
}

/** How a stock piece (tap stand, serving hatch) stands: `count` = the lowest loaded slot (0 when empty). */
export interface StockLook {
  uid: number;
  level: 'ok' | 'low' | 'empty';
  count: number;
  /** The avatar stands at the piece (MARK_NEAR_PX) or pours there. */
  near: boolean;
  /** 'Tap' or 'Hatch'. */
  name: string;
}

/**
 * The mark of a tap stand or hatch. Empty = a hollow amber dot with '0'; low = a filled amber dot (its count when <= MARK_LOW_COUNT or
 * near); fine and the avatar stands there = a plain cream dot with the count; fine and away = NOTHING.
 */
export function stockMark(s: StockLook): WorldMark | null {
  const thing = markThing('item', s.uid);
  if (s.level === 'empty') return { thing, tier: 'info', look: 'dot', hollow: true, warn: true, count: null, tappable: true, label: `${s.name} is empty` };
  const showCount = s.near || s.count <= MARK_LOW_COUNT;
  if (s.level === 'low') return { thing, tier: 'info', look: 'dot', hollow: false, warn: true, count: showCount ? s.count : null, tappable: true, label: `${s.name} is low: ${s.count} left` };
  if (!s.near || s.count <= 0) return null;
  return { thing, tier: 'info', look: 'dot', hollow: false, warn: false, count: s.count, tappable: true, label: `${s.name}: ${s.count} left` };
}

/**
 * A guest who wants something: the item's small icon; `served` = the tray holds it (ready tier, gold rim + tick). SV1 `patience` (shared
 * tray.guestPatience) = a rim round the disc that drains clockwise as the guest waits, amber once the guest calls out (warn); the amount
 * left is the cue, the colour only repeats it. No patience given = the plain disc.
 */
export function orderMark(guestId: number, item: string, served: boolean, patience?: { frac: number; warn: boolean }): WorldMark {
  const m: WorldMark = { thing: markThing('guest', guestId), tier: served ? 'ready' : 'info', look: 'order', icon: item, served, tappable: true, label: served ? 'Tap to serve' : 'Wants an order' };
  if (!patience) return m;
  m.patience = clamp01(patience.frac);
  m.warn = patience.warn;
  if (patience.warn) m.label = served ? 'Tap to serve: waiting too long' : 'Waiting too long';
  return m;
}

/** SV1: the patience rim's draw step (the DOM is written only when this changes): 1/100 of the full patience. */
export const patienceStep = (frac: number): number => Math.round(clamp01(frac) * 100);

/** The guide's mark on a station: a cyan arrow. It replaces whatever the station shows. */
export function guideMark(uid: number): WorldMark {
  return { thing: markThing('item', uid), tier: 'guide', look: 'pointer', tappable: true, label: 'Next step: here' };
}

/** ONE mark per thing: the highest tier wins (guide > ready > busy > info), the first of equal tier stays. Order: by first appearance. */
export function oneMarkPerThing(marks: readonly WorldMark[]): WorldMark[] {
  const best = new Map<string, WorldMark>();
  for (const m of marks) {
    const had = best.get(m.thing);
    if (!had || MARK_TIERS.indexOf(m.tier) < MARK_TIERS.indexOf(had.tier)) best.set(m.thing, m);
  }
  return [...best.values()];
}

/**
 * How strong a mark draws: a busy ring is at MARK_FAR_OPACITY when the avatar is far (`distPx` world px; null = unknown, full).
 * CALM SCREEN 20 DEC (owner phone shot: too many badges): a far info DOT (a low or empty tap or hatch, a prep table's +1) is as quiet;
 * guest orders, ready ticks and the guide's pointer stay full.
 */
export function markOpacity(m: Pick<WorldMark, 'tier'> & { look?: MarkLook }, distPx: number | null): number {
  const quiet = m.tier === 'busy' || (m.tier === 'info' && m.look === 'dot');
  return quiet && distPx !== null && distPx > MARK_FAR_PX ? MARK_FAR_OPACITY : 1;
}

/** The mark's motion: ready = ONE pulse then still, guide = a slow small bob, the rest none. Reduced motion = none at all. */
export function markMotion(m: Pick<WorldMark, 'tier' | 'look'>, reduced: boolean): 'pulse-once' | 'bob' | 'none' {
  if (reduced) return 'none';
  if (m.tier === 'guide') return 'bob';
  return m.tier === 'ready' ? 'pulse-once' : 'none';
}

/** The visible box of a mark (CSS px): digits widen a dot to the right. */
export function markSize(m: Pick<WorldMark, 'look' | 'count' | 'patience' | 'icon'>): { w: number; h: number } {
  if (m.look === 'order') {
    const s = m.patience === undefined ? MARK.order : MARK.orderRim;
    return { w: s, h: s };
  }
  if (m.look === 'pointer') return { w: MARK.size, h: MARK.size + 4 };
  if (m.look === 'dot') {
    const size = m.icon ? MARK.order : MARK.dot;
    return { w: size + (m.count === null || m.count === undefined ? 0 : 4 + 7 * String(m.count).length), h: Math.max(size, 12) };
  }
  return { w: MARK.size, h: MARK.size };
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const overlaps = (a: Rect, b: Rect): boolean => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

/**
 * Where a mark sits on screen. `top` = the projected top of its thing (CSS px): the mark's bottom edge floats MARK.gap above it. `hud` =
 * the HUD rectangles nothing may be drawn under (top bar, corner stack, compass). A mark that overlaps one is nudged out the short way
 * (at most MARK_NUDGE_MAX px); if that is not enough, or its thing is off the screen, it is hidden (null). Returns the mark's CENTRE.
 */
export function placeMark(top: { x: number; y: number }, size: { w: number; h: number }, screen: { w: number; h: number }, hud: readonly Rect[]): { x: number; y: number } | null {
  let cx = top.x;
  let cy = top.y - MARK.gap - size.h / 2;
  const box = (): Rect => ({ x: cx - size.w / 2, y: cy - size.h / 2, w: size.w, h: size.h });
  const b0 = box();
  if (b0.x < 0 || b0.y < 0 || b0.x + b0.w > screen.w || b0.y + b0.h > screen.h) return null;
  for (const raw of hud) {
    const r = { x: raw.x - MARK_HUD_PAD, y: raw.y - MARK_HUD_PAD, w: raw.w + 2 * MARK_HUD_PAD, h: raw.h + 2 * MARK_HUD_PAD };
    const b = box();
    if (!overlaps(b, r)) continue;
    // The four ways out; the mark never moves up (it would leave its thing) unless that is the short way and it stays on screen.
    const moves: [number, number][] = [
      [r.x - (b.x + b.w), 0],
      [r.x + r.w - b.x, 0],
      [0, r.y + r.h - b.y],
      [0, r.y - (b.y + b.h)],
    ];
    const best = moves.sort((p, q) => Math.abs(p[0]) + Math.abs(p[1]) - (Math.abs(q[0]) + Math.abs(q[1])))[0]!;
    if (Math.abs(best[0]) + Math.abs(best[1]) > MARK_NUDGE_MAX) return null;
    cx += best[0];
    cy += best[1];
  }
  // A nudge may have pushed it under another rectangle or off the screen: then it hides.
  const b = box();
  if (b.x < 0 || b.y < 0 || b.x + b.w > screen.w || b.y + b.h > screen.h) return null;
  for (const raw of hud) {
    if (overlaps(b, raw)) return null;
  }
  return { x: cx, y: cy };
}

/** A mark as drawn: its thing and centre (CSS px). */
export interface PlacedMark {
  thing: string;
  x: number;
  y: number;
  tappable: boolean;
}

/** The invisible touch box of a mark: MARK.touch px square on its centre. */
export function markTouchBox(p: { x: number; y: number }): Rect {
  return { x: p.x - MARK.touch / 2, y: p.y - MARK.touch / 2, w: MARK.touch, h: MARK.touch };
}

/** The tappable mark whose touch box holds the point (the nearest centre when boxes overlap), or null. */
export function markHit(placed: readonly PlacedMark[], x: number, y: number): PlacedMark | null {
  let best: PlacedMark | null = null;
  let bestD = Infinity;
  for (const p of placed) {
    if (!p.tappable) continue;
    const b = markTouchBox(p);
    if (x < b.x || x > b.x + b.w || y < b.y || y > b.y + b.h) continue;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

/** The union of a thing's own screen box and its mark's touch box (tap forgiveness: a tap on the mark is a tap on the thing). */
export function withTouchBox(bounds: Rect, mark: { x: number; y: number } | null): Rect {
  if (!mark) return bounds;
  const t = markTouchBox(mark);
  const x = Math.min(bounds.x, t.x);
  const y = Math.min(bounds.y, t.y);
  return { x, y, w: Math.max(bounds.x + bounds.w, t.x + t.w) - x, h: Math.max(bounds.y + bounds.h, t.y + t.h) - y };
}

function clamp01(v: number): number {
  return v <= 0 || Number.isNaN(v) ? 0 : v >= 1 ? 1 : v;
}
