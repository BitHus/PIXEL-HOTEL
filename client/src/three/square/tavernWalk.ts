// TW-NPC TOWNSFOLK TO YOUR TAVERN, the PURE part (ROADMAP TW-NPC; looks only: no rule, number, SAVE, GameAPI or server change).
// (1) GUESTS ON THE SQUARE: while your tavern's lanterns burn (open), the guests the tavern's own timer is about to let in (TavernView.arrival,
//     read-only, the same picture as the land road's walkers, realm/roadFolkPlan.ts) walk from a town way in (the south arch or the hotel
//     side) to your tavern's door and go in. Their id is the id the guest gets inside, so the look matches the guest you then find in the
//     tavern. Nothing is decided here: the timer, the guest rate and the money stay the rule's. Never more than TW_WALKERS_MAX at once,
//     never more than the places the rule could still fill.
// (2) A PASSER-BY AT THE CLOSED DOOR: while they are dark (closed), now and then a townsperson walks up to the door, looks at the dark lanterns, shrugs
//     and walks on. Pure in (seed, count): no rng, no clock.
import { roadGroupLook, type RoadTavern } from '../realm/roadFolkPlan.ts';
import { critterHash } from '../realm/critterPlan.ts';
import { tapGateToDoor, tapStreetToDoor, type Point } from '@pixel-hotel/shared';

/** Walk speed of a guest on the square (px/s; tavern guests walk 72 px/s). */
export const TW_WALK_PX_S = 72;
/** How often the square reads the tavern (ms). */
export const TW_POLL_MS = 2_500;
/** A walk longer than this (ms) is never shown (the way in is too far: the guest is simply inside). */
export const TW_WALK_MAX_MS = 30_000;
/** A walker may reach the door at most this long after its guest is inside (ms): a timer read late still shows the walk, a stale one not. */
export const TW_LATE_MAX_MS = 4_000;
/** At most this many guests of one group walk on the square (a group of 3 shows two; the third is 'already inside'). */
export const TW_WALKERS_MAX = 2;
/** GUEST RAMP D: a walker whose timer is shorter than its walk starts part way along (it still reaches the door as the guest goes in); under this many ms left nobody is shown. */
export const TW_SHOW_MIN_MS = 2_500;
/** GUEST RAMP D: at most this many tavern figures on the square at once (arrivals, leavers and the passer-by together); TW_OUTSIDE_MAX_PHONE on a narrow screen. */
export const TW_OUTSIDE_MAX = 4;
export const TW_OUTSIDE_MAX_PHONE = 3;
/** A screen this wide or narrower (CSS px) counts as a phone for TW_OUTSIDE_MAX_PHONE. */
export const TW_PHONE_MAX_W = 600;
/** GUEST RAMP D: a guest who leaves your tavern walks out on the square for at most this long (ms), then is gone. */
export const TW_LEAVE_MAX_MS = 12_000;
/** The members of a group start this far apart (ms of walking). */
export const TW_GROUP_GAP_MS = 900;
/** A passer-by comes by the closed door after this long on the square, then again after the next gap (ms, picked per visit and count). */
export const TW_PEEK_FIRST_MS: readonly [number, number] = [9_000, 18_000];
export const TW_PEEK_GAP_MS: readonly [number, number] = [35_000, 70_000];
/** How long a passer-by stands and reads the closed sign (ms). */
export const TW_PEEK_READ_MS = 2_800;
/** A passer-by only says its line while you are this near (px): far away the bubble would only take one of the three on screen. */
export const TW_PEEK_HEAR_PX = 12 * 32;
/** What a passer-by says at the closed door (calm, never a push to open). */
export const TW_PEEK_LINES: readonly string[] = ['Closed. Another time, then.', 'Shut today? I will come back.', 'Hm, the lanterns are out.', 'Next time, maybe.', 'Closed... I smelled the stew from the arch.'];

/** A guest group's walk on the square: the ids (= the guests' look seeds), and how far along each one starts (ms of walking skipped, 0 = at the way in). */
export interface GuestWalk {
  ids: number[];
  /** Start this many ms after now (each member; the first is 0 or more). */
  delays: number[];
  /** GUEST RAMP D: ms of the walk already behind them (they start that far along the way, 0 = at the way in). */
  skipMs: number;
}

/**
 * Whether the group the tavern timer is about to let in walks the square now. `walkMs` = the walk from the way in to the door; `sentId`
 * = the first id of the last group already sent (never twice). The group starts when the timer is down to the walk's length (the last
 * member reaches the door about when the rule lets them in). GUEST RAMP D: a timer already shorter than walkMs - TW_LATE_MAX_MS (the
 * clock restarted at GUEST_LEAD_MS after waiting at 0) starts the walkers part way along (skipMs); under TW_SHOW_MIN_MS nobody walks
 * (a clock parked at 0 never shows anyone).
 */
export function guestWalkNow(seed: number, t: RoadTavern | null, walkMs: number, sentId: number | null): GuestWalk | null {
  if (!t || !t.open || !t.arrival || t.room <= 0) return null;
  if (!(walkMs > 0) || walkMs > TW_WALK_MAX_MS) return null;
  const { inMs, nextId } = t.arrival;
  if (nextId === sentId || !(inMs >= 0)) return null;
  // The timer is still longer than the walk (+ the group's spread): not yet.
  const n = Math.min(roadGroupLook(seed, nextId), Math.floor(t.room), TW_WALKERS_MAX);
  const spread = (n - 1) * TW_GROUP_GAP_MS;
  if (inMs > walkMs + spread) return null;
  if (inMs < TW_SHOW_MIN_MS) return null;
  const skipMs = Math.max(0, Math.round(walkMs - TW_LATE_MAX_MS - inMs));
  const ids: number[] = [];
  const delays: number[] = [];
  for (let k = 0; k < n; k++) {
    ids.push(nextId - k);
    delays.push(k * TW_GROUP_GAP_MS);
  }
  return { ids, delays, skipMs };
}

/** GUEST RAMP D: the guests who stepped out of your tavern since the last reading (on their way out before, gone from that list now). */
export function leaversOf(before: readonly number[], now: readonly number[]): number[] {
  const still = new Set(now);
  return before.filter((id) => !still.has(id));
}

/** GUEST RAMP D: how many tavern figures the square may show at once on a screen this wide. */
export const outsideMaxFor = (width: number): number => (width <= TW_PHONE_MAX_W ? TW_OUTSIDE_MAX_PHONE : TW_OUTSIDE_MAX);

/** The part of a path between fromMs and toMs of walking (px points; the cut points are on the path). */
export function pathSlice(path: readonly { x: number; y: number }[], fromMs: number, toMs = Infinity, speed = TW_WALK_PX_S): { x: number; y: number }[] {
  const a = (Math.max(0, fromMs) / 1000) * speed;
  const b = (toMs / 1000) * speed;
  const out: { x: number; y: number }[] = [];
  let d = 0;
  for (let i = 1; i < path.length; i++) {
    const p = path[i - 1]!;
    const q = path[i]!;
    const len = Math.hypot(q.x - p.x, q.y - p.y);
    const at = (s: number) => ({ x: p.x + ((q.x - p.x) * (s - d)) / (len || 1), y: p.y + ((q.y - p.y) * (s - d)) / (len || 1) });
    if (out.length === 0 && a <= d + len) out.push(a <= d ? { ...p } : at(a));
    if (out.length > 0) {
      if (b <= d + len) {
        out.push(at(Math.max(b, a)));
        return out;
      }
      out.push({ ...q });
    }
    d += len;
  }
  if (out.length === 0 && path.length > 0) out.push({ ...path[path.length - 1]! });
  return out;
}

const between = (r: readonly [number, number], u: number): number => Math.round(r[0] + (r[1] - r[0]) * u);

/** When the k-th passer-by of this visit comes by (ms after the previous one, or after arriving for k = 0). */
export function peekGapMs(seed: number, k: number): number {
  return between(k === 0 ? TW_PEEK_FIRST_MS : TW_PEEK_GAP_MS, critterHash(seed, k, 0x7e1c));
}

/** The k-th passer-by's look seed (a plain town look, never a guest id: guests have negative ids) and its line. */
export function peekWho(seed: number, k: number): { look: number; line: string } {
  const look = 7000 + Math.floor(critterHash(seed, k, 0x51ed) * 40_000);
  const line = TW_PEEK_LINES[Math.floor(critterHash(seed, k, 0x11e5) * TW_PEEK_LINES.length) % TW_PEEK_LINES.length]!;
  return { look, line };
}

/** Which way in a walker uses (index into the ways, by its id): never the same order for everyone. */
export function wayIndex(id: number, ways: number): number {
  return ways <= 1 ? 0 : Math.floor(critterHash(id, ways, 0x3a7) * ways) % ways;
}

/**
 * W1c BIG WORLD (?world=big): the tavern walkers' ways along the Tapstraat (shared tapstraat.ts). One per way into town: the square's path
 * to the street's start at the fountain ring, then the street line down to the point in front of your door; then ONE way in from the land
 * bridge under the Tappoort. With two ways into town that is two in three from the town and one in three from outside (wayIndex).
 * A way into town without a path to the fountain ring is dropped.
 */
export function tapRoutes(ways: readonly Point[], path: (a: Point, b: Point) => Point[] | null): Point[][] {
  const street = tapStreetToDoor();
  const out: Point[][] = [];
  for (const w of ways) {
    const p = path(w, street[0]!);
    if (p && p.length >= 1) out.push([{ ...w }, ...p.slice(1), ...street.slice(1)]);
  }
  out.push(tapGateToDoor());
  return out;
}

/** The walk time (ms) of a path of points (px). */
export function pathMs(path: readonly { x: number; y: number }[], speed = TW_WALK_PX_S): number {
  let d = 0;
  for (let i = 1; i < path.length; i++) d += Math.hypot(path[i]!.x - path[i - 1]!.x, path[i]!.y - path[i - 1]!.y);
  return (d / speed) * 1000;
}
