// GW-1 (owner 13 Dec): tavern guests never walk into each other. Pure: positions in, decisions out (no time, no rng).
//
// THE DOOR has two lanes: guests come IN on the right cell of the 2-cell doorway (enterSpot: the short hello pause stands there) and go OUT on
// the left one (leaveSpot). Outside, the members of a group wait in a column below the in-lane, a body apart, and walk in one by one.
// WALKING: every walker looks ahead along both paths (GUEST_LOOK_PX, GUEST_LOOK_MS, sampled every 0.1 s). Someone ahead going the same way:
// slow down and follow a body behind. Someone only I have ahead (walking across or away): I hold. Two who have each other ahead (head on, or
// merging onto one spot): the guest who came in first walks on, the later one holds, or steps aside when holding would not help
// (walkSpacing `side`, sidestepPoint). Who holds is seen standing still by the others (a second pass). A ring of guests holding for each
// other is broken (the earliest walks on), so nobody ever waits forever. STANDING guests (the door pause, the line, the bar) are walked AROUND:
// routeAround plans the way with their cells blocked, and keeps the plain way when there is no other (passing is unavoidable there).
// The 3D view calls walkSpacing on its drawn figures every frame (guests3d.ts) so the figures hold and follow the same way.

import { BUILD_CELL, CUSTOMER_OUTSIDE_PX, GUEST_BODY_PX, GUEST_DOOR_LANE_PX, GUEST_FOLLOW_EASE_PX, GUEST_GROUP_GAP_PX, GUEST_LOOK_MS, GUEST_LOOK_PX, GUEST_SIDESTEP_PX } from './config.ts';
import { cellAt, cellCenter, findPath, isCellFree, type NavGrid } from './nav.ts';
import { npcPath } from './npcNav.ts';
import { doorX, doorY, doorZoneRect, type Room } from './room.ts';
import type { Point } from './types.ts';

// ---------- The door lanes ----------

/** Where an entering guest pauses for the hello: the right cell of the doorway. */
export function enterSpot(room: Room): Point {
  return { x: doorX(room) + GUEST_DOOR_LANE_PX, y: doorY(room) - BUILD_CELL / 2 };
}

/** The cell a leaving guest walks out through: the left cell of the doorway. */
export function leaveSpot(room: Room): Point {
  return { x: doorX(room) - GUEST_DOOR_LANE_PX, y: doorY(room) - BUILD_CELL / 2 };
}

/** Outside, below the in-lane: place `slot` (0 = nearest the door) of the column of guests waiting to come in. */
export function waitOutside(room: Room, slot: number): Point {
  return { x: doorX(room) + GUEST_DOOR_LANE_PX, y: doorY(room) + CUSTOMER_OUTSIDE_PX + slot * GUEST_GROUP_GAP_PX };
}

/** Outside, below the out-lane: where a leaving guest disappears. */
export function exitOutside(room: Room): Point {
  return { x: doorX(room) - GUEST_DOOR_LANE_PX, y: doorY(room) + CUSTOMER_OUTSIDE_PX };
}

/** True while a point is outside the room, below the door. */
export function isOutside(room: Room, p: Point): boolean {
  return p.y > doorY(room);
}

// ---------- Walking: follow, give way, step aside ----------

/** One figure for the spacing rule. `path` = the points it still walks to (empty = standing); `seated` figures are never in the way. */
export interface SpacingBody {
  id: number;
  x: number;
  y: number;
  path: readonly Point[];
  /** px per second. */
  speed: number;
  seated: boolean;
}

/** What a walker does this moment: walk at `factor` of its speed (0 = hold); `by` = who it gives way to; `side` = it should step aside. */
export interface SpacingCall {
  factor: number;
  by: number | null;
  side: boolean;
}

const unit = (x: number, y: number): Point => {
  const d = Math.hypot(x, y);
  return d < 1e-6 ? { x: 0, y: 0 } : { x: x / d, y: y / d };
};

/** The direction a body walks now (zero when standing or at its point). */
export function walkDir(b: SpacingBody): Point {
  const n = b.path[0];
  return n ? unit(n.x - b.x, n.y - b.y) : { x: 0, y: 0 };
}

/** The look-ahead moments (s): now and every 0.1 s up to GUEST_LOOK_MS; a step aside looks twice as far (it stands there a while). */
const MOMENTS = Array.from({ length: Math.floor(GUEST_LOOK_MS / 100) + 1 }, (_v, k) => k / 10);
const STAND_MOMENTS = Array.from({ length: Math.floor((2 * GUEST_LOOK_MS) / 100) + 1 }, (_v, k) => k / 10);

/** Where a body is after t seconds of walking its path at full speed (a standing body stays put). */
export function aheadAt(b: SpacingBody, t: number): Point {
  let left = b.speed * t;
  let at: Point = { x: b.x, y: b.y };
  for (const q of b.path) {
    const d = Math.hypot(q.x - at.x, q.y - at.y);
    if (d >= left) return d < 1e-9 ? at : { x: at.x + ((q.x - at.x) * left) / d, y: at.y + ((q.y - at.y) * left) / d };
    left -= d;
    at = q;
  }
  return at;
}

/** The closest two bodies come in the look-ahead, both walking on (or `a` standing still at its place when `aStill`). */
function closestAhead(a: SpacingBody, b: SpacingBody, aStill: boolean, moments = MOMENTS): number {
  let best = Infinity;
  for (const t of moments) {
    const p = aStill ? { x: a.x, y: a.y } : aheadAt(a, t);
    const q = aheadAt(b, t);
    best = Math.min(best, Math.hypot(p.x - q.x, p.y - q.y));
  }
  return best;
}

/** Who came in first walks on: guest ids count down (-1, -2, ...), so the larger id came earlier. */
const before = (a: SpacingBody, b: SpacingBody): boolean => a.id > b.id;

/**
 * GW-1: the spacing call of every walking body (standing and seated ones get none). Deterministic: the same bodies give the same calls,
 * in any order.
 */
export function walkSpacing(bodies: readonly SpacingBody[]): Map<number, SpacingCall> {
  // Twice: the second time everyone who holds still is seen standing (else the one behind would expect them to walk on).
  const first = spacingPass(bodies, bodies);
  return spacingPass(bodies, bodies.map((b) => (first.get(b.id)?.factor === 0 ? { ...b, speed: 0 } : b)));
}

function spacingPass(bodies: readonly SpacingBody[], seen: readonly SpacingBody[]): Map<number, SpacingCall> {
  const out = new Map<number, SpacingCall>();
  for (const me of bodies) {
    if (me.seated || me.path.length === 0) continue;
    const dm = walkDir(me);
    if (dm.x === 0 && dm.y === 0) continue;
    let call: SpacingCall = { factor: 1, by: null, side: false };
    for (const o of seen) {
      if (o.id === me.id || o.seated || o.path.length === 0) continue; // standing figures are walked around (routeAround), never waited for
      const p = { x: o.x - me.x, y: o.y - me.y };
      const dist = Math.hypot(p.x, p.y);
      if (dist > GUEST_LOOK_PX) continue;
      // Only what lies ahead is my business (someone behind me is theirs).
      if (p.x * dm.x + p.y * dm.y <= 0) continue;
      if (dist >= GUEST_BODY_PX && closestAhead(me, o, false) >= GUEST_BODY_PX) continue;
      const dO = walkDir(o);
      const sameWay = dO.x * dm.x + dO.y * dm.y > 0.3;
      // Both have the other ahead (coming at each other, or closing in on the same spot): the one who came in first walks on.
      // Only I have them ahead (they walk away or across in front of me): I give way.
      const mutual = -(p.x * dO.x + p.y * dO.y) > 0;
      if (mutual && before(me, o)) continue;
      let c: SpacingCall;
      if (sameWay) {
        // Ahead, going my way: follow at a body's distance.
        // (a crawl counts as standing still, so a ring of followers is found and broken below)
        const f = Math.min(1, (Math.min(dist, closestAhead(me, o, false)) - GUEST_BODY_PX) / GUEST_FOLLOW_EASE_PX);
        // Merging onto the same way: when they would brush me even while I wait, I step aside too.
        c = { factor: f < 0.1 ? 0 : f, by: o.id, side: f < 0.1 && closestAhead(me, o, true) < GUEST_BODY_PX };
      } else {
        // Coming at me or across: hold still, or step aside when standing still would not help (their way runs into me).
        c = { factor: 0, by: o.id, side: closestAhead(me, o, true) < GUEST_BODY_PX };
      }
      // (ties: a step aside first, then the earliest guest: the same call whatever the order of the list)
      const tie = c.factor === call.factor && (c.side !== call.side ? c.side : call.by === null || c.by! > call.by);
      if (c.factor < call.factor || tie) call = c;
    }
    out.set(me.id, call);
  }
  // A ring of guests holding for each other: the earliest of the ring walks on.
  for (const [id, call] of out) {
    if (call.factor > 0 || call.by === null) continue;
    const ring: number[] = [id];
    let at: number | null = call.by;
    while (at !== null && !ring.includes(at)) {
      const next = out.get(at);
      if (!next || next.factor > 0) break;
      ring.push(at);
      at = next.by;
    }
    if (at === null || !ring.includes(at)) continue;
    const loop = ring.slice(ring.indexOf(at));
    const first = Math.max(...loop);
    out.set(first, { factor: 1, by: null, side: false });
  }
  return out;
}

/** True if a straight walk from a to b stays on free cells (checked every 4 px). */
function clearLine(grid: NavGrid, a: Point, b: Point): boolean {
  const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 4));
  for (let k = 0; k <= n; k++) {
    const q = { x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n };
    const c = cellAt(grid, q);
    if (!isCellFree(grid, c.c, c.r)) return false;
  }
  return true;
}

/** The 8 ways to step, starting square to my walking direction (left, right), then the diagonals back, then straight back, then the rest. */
function stepWays(dm: Point): Point[] {
  const f = dm.x === 0 && dm.y === 0 ? { x: 0, y: -1 } : dm;
  const l = { x: f.y, y: -f.x };
  const r = { x: -f.y, y: f.x };
  const d = (a: Point, b: Point): Point => unit(a.x + b.x, a.y + b.y);
  const back = { x: -f.x, y: -f.y };
  return [l, r, d(l, back), d(r, back), back, d(l, f), d(r, f), f];
}

/**
 * GW-1: the point `me` steps to (GUEST_SIDESTEP_PX away, on free floor) so `o`'s way ahead passes a body apart, and clear of everyone
 * else (`others`: where they stand, or their way ahead). Null = no room (passing is unavoidable).
 */
export function sidestepPoint(grid: NavGrid, me: SpacingBody, o: SpacingBody, others: readonly SpacingBody[] = []): Point | null {
  for (const w of stepWays(walkDir(me))) {
    const to = { x: me.x + w.x * GUEST_SIDESTEP_PX, y: me.y + w.y * GUEST_SIDESTEP_PX };
    if (!clearLine(grid, me, to)) continue;
    const there = { ...me, x: to.x, y: to.y, path: [] };
    if ([o, ...others].some((b) => b.id !== me.id && !b.seated && closestAhead(there, b, true, STAND_MOMENTS) < GUEST_BODY_PX)) continue;
    return to;
  }
  return null;
}

/** True when `me` is already on the way to a place where `o`'s way ahead passes a body apart (a step aside is under way). */
export function steppingAside(me: SpacingBody, o: SpacingBody): boolean {
  const to = me.path[0];
  if (!to || Math.hypot(to.x - me.x, to.y - me.y) > GUEST_SIDESTEP_PX + 1) return false;
  return closestAhead({ ...me, x: to.x, y: to.y, path: [] }, o, true) >= GUEST_BODY_PX;
}

// ---------- Around standing guests ----------

/** The distance from point q to the segment a-b. */
function segDist(q: Point, a: Point, b: Point): number {
  const vx = b.x - a.x;
  const vy = b.y - a.y;
  const vv = vx * vx + vy * vy;
  const k = vv < 1e-9 ? 0 : Math.min(1, Math.max(0, ((q.x - a.x) * vx + (q.y - a.y) * vy) / vv));
  return Math.hypot(q.x - a.x - vx * k, q.y - a.y - vy * k);
}

/**
 * True if walking from `from` along `path` (at most `reach` px of it) passes closer than a body to one of `standing`. A standing guest on
 * the path's end (where the walk goes) does not count: that is the walker's own goal.
 */
export function pathPasses(from: Point, path: readonly Point[], standing: readonly Point[], reach = Infinity): boolean {
  if (path.length === 0 || standing.length === 0) return false;
  const end = path[path.length - 1]!;
  const near = standing.filter((s) => Math.hypot(s.x - end.x, s.y - end.y) >= GUEST_BODY_PX && Math.hypot(s.x - from.x, s.y - from.y) >= GUEST_BODY_PX * 0.5);
  if (near.length === 0) return false;
  let a = from;
  let left = reach;
  for (const b of path) {
    if (left <= 0) break;
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    const bb = len > left ? { x: a.x + ((b.x - a.x) * left) / len, y: a.y + ((b.y - a.y) * left) / len } : b;
    if (near.some((s) => segDist(s, a, bb) < GUEST_BODY_PX)) return true;
    left -= len;
    a = b;
  }
  return false;
}

/**
 * GW-1: a guest's way from `from` to `to` (npcPath, without the start) that goes round the cells of `standing` guests. Keeps the plain
 * way when it already passes them a body apart, or when the way round does not reach the same end (no room: passing is unavoidable).
 */
export function routeAround(grid: NavGrid, from: Point, to: Point, standing: readonly Point[]): Point[] {
  const plain = npcPath(grid, from, to);
  if (!pathPasses(from, plain, standing)) return plain;
  const blocked = grid.blocked.slice();
  const own = new Set([cellAt(grid, from), cellAt(grid, to)].map((c) => c.r * grid.cols + c.c));
  for (const s of standing) {
    const c = cellAt(grid, s);
    if (c.c < 0 || c.r < 0 || c.c >= grid.cols || c.r >= grid.rows) continue;
    const i = c.r * grid.cols + c.c;
    if (!own.has(i)) blocked[i] = true;
  }
  const alt = npcPath({ ...grid, blocked }, from, to);
  const a = alt[alt.length - 1];
  const b = plain[plain.length - 1];
  if (!a || !b || Math.hypot(a.x - b.x, a.y - b.y) > 1) return plain;
  return alt;
}

// ---------- Where the own avatar comes in ----------

/** T13B-10: how far (cells) round the door anchor the start spot is looked for. */
const START_SEARCH_CELLS = 5;

/**
 * T13B-10 (tester 13 Dec B: the avatar stood on the door mat and the first guest walked in on top of it): where the own avatar stands on
 * coming into the tavern. The free cell centre nearest `anchor` (the door spot) that is out of the door zone, reached from the anchor on
 * the player's `grid`, and a cell apart from every way a guest walks: in by the door's in-lane to each of `targets` (seats, bar spots)
 * and out again by the out-lane (`guestGrid` = the guests' grid). No such cell = `anchor` (as before). Pure.
 */
export function doorStartSpot(room: Room, grid: NavGrid, guestGrid: NavGrid, targets: readonly Point[], anchor: Point): Point {
  const zone = doorZoneRect(room);
  const inAt = enterSpot(room);
  const outAt = leaveSpot(room);
  const ways: Point[][] = [[waitOutside(room, 0), inAt], [outAt, exitOutside(room)]];
  for (const t of targets) {
    ways.push([inAt, ...npcPath(guestGrid, inAt, t), t]);
    ways.push([t, ...npcPath(guestGrid, t, outAt), outAt]);
  }
  const clear = (q: Point): boolean =>
    ways.every((w) => w.every((b, i) => i === 0 || segDist(q, w[i - 1]!, b) >= BUILD_CELL));
  const home = cellAt(grid, anchor);
  const cells: { p: Point; d: number }[] = [];
  for (let r = home.r - START_SEARCH_CELLS; r <= home.r + START_SEARCH_CELLS; r++) {
    for (let c = home.c - START_SEARCH_CELLS; c <= home.c + START_SEARCH_CELLS; c++) {
      if (!isCellFree(grid, c, r)) continue;
      const p = cellCenter(grid, c, r);
      if (p.x > zone.x && p.x < zone.x + zone.w && p.y > zone.y && p.y < zone.y + zone.h) continue;
      cells.push({ p, d: Math.hypot(p.x - anchor.x, p.y - anchor.y) });
    }
  }
  cells.sort((a, b) => a.d - b.d || a.p.y - b.p.y || a.p.x - b.p.x);
  for (const { p } of cells) if (clear(p) && findPath(grid, anchor, p)) return p;
  return anchor;
}
