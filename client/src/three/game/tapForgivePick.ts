// 3D TAP FORGIVENESS, the pure part (gap 3, PLAN-3D-BUILD): no three.js, no DOM. The 3D module (tapForgive3d.ts) projects each usable thing's
// bounding box to a screen rectangle; this file turns a 3D box into that rectangle, names each thing's state (shared/src/interact.ts), chooses
// what a tap uses (shared/src/tapPick.ts pickTap: a real hit first, then priority, then the nearest centre) and lists the screen points to aim at.

import { GUIDE_TAP_PRIORITY, interactPriority, isUsable, pickTap, type FurnitureType, type InteractState, type Point, type Rect, type TapTarget } from '@pixel-hotel/shared';

/** A 3D point as plain numbers (world units). */
export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/** The screen rectangle (CSS px) covered by an axis-aligned 3D box (its 8 corners projected); null for an empty box. */
export function boxScreenRect(min: Vec3, max: Vec3, toScreen: (p: Vec3) => Point): Rect | null {
  if (!(min.x <= max.x && min.y <= max.y && min.z <= max.z)) return null;
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const x of [min.x, max.x]) {
    for (const y of [min.y, max.y]) {
      for (const z of [min.z, max.z]) {
        const s = toScreen({ x, y, z });
        x0 = Math.min(x0, s.x);
        y0 = Math.min(y0, s.y);
        x1 = Math.max(x1, s.x);
        y1 = Math.max(y1, s.y);
      }
    }
  }
  return Number.isFinite(x0) && Number.isFinite(y0) ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : null;
}

/** What the tap rules need to know about a piece (the FurnitureType fields the 2D tapForgive reads). */
export type TapType = Pick<FurnitureType, 'servedFromBehind' | 'till' | 'taps' | 'stash' | 'cooks' | 'brews' | 'casks' | 'use' | 'seats'>;

/** The state of a piece for a tap (null = a tap has no use for it: a plain table, a rug, a wall picture). Same mapping as 2D game/tapForgive.ts. */
export function itemTapState(t: TapType, s: { ready?: boolean; pourWaiting?: boolean; needsLoad?: boolean } = {}): InteractState | null {
  if (t.cooks) return { kind: 'stove', ready: !!s.ready };
  if (t.brews) return { kind: 'barrel', ready: !!s.ready };
  if (t.casks) return { kind: 'cask' };
  if (t.stash) return { kind: 'stash' };
  // MISCLICK 21 DEC: a stand with a dry / low slot is urgent, so a tap near it beats the register and bar pieces beside it.
  if (t.taps) return s.pourWaiting ? { kind: 'pour' } : s.needsLoad ? { kind: 'taps', ready: true } : { kind: 'taps' };
  // SERVE 17 DEC (tester 17 Dec): open orders no longer make the bar URGENT: its big box swallowed taps on the tap stand, the barrel behind
  // it and the floor beside it (the Bar panel opened); the guests who order are urgent targets themselves.
  if (t.till) return { kind: 'register' };
  if (t.servedFromBehind) return { kind: 'bar' };
  if (t.seats.length > 0) return { kind: 'seat' };
  if (isUsable(t)) return { kind: 'use' };
  return null;
}

/** One usable thing on screen. */
export interface TapCandidate<T> {
  ref: T;
  /** Its projected bounding box, screen px. */
  bounds: Rect;
  /** Depth for ties: bigger = nearer the camera (in front). */
  depth: number;
  state: InteractState;
  /** SERVE 17 DEC: the piece the tutorial guide marks now (it beats every other target under the tap: GUIDE_TAP_PRIORITY). */
  guide?: boolean;
}

/** A candidate's priority: the guide's piece first, then the shared interact priority. */
export function candPriority(c: Pick<TapCandidate<unknown>, 'state' | 'guide'>): number {
  return c.guide ? GUIDE_TAP_PRIORITY : interactPriority(c.state);
}

/** A forgiving pick: the candidate, its priority and whether the tap was inside its (grown) box. */
export interface ForgivePick<T> {
  cand: TapCandidate<T>;
  priority: number;
  hit: boolean;
}

/** The best candidate for a tap at `at` (shared pickTap with the interact priorities), or null when the tap is far from everything. */
export function forgivePick<T>(at: Point, cands: readonly TapCandidate<T>[], opts: { tolerance: number; minSize: number }): ForgivePick<T> | null {
  const targets: TapTarget<number>[] = cands.map((c, i) => ({ ref: i, bounds: c.bounds, depth: c.depth, priority: candPriority(c) }));
  const p = pickTap(at, targets, opts);
  if (!p) return null;
  const cand = cands[p.target.ref]!;
  return { cand, priority: candPriority(cand), hit: p.hit };
}

/**
 * Which thing a tap uses, as the 2D chooseTap (game/interactAssist.ts):
 * - `exact` = the usable thing the ray really hit (null = nothing usable: the floor, a plain table, a wall picture); its priority.
 * - an urgent/higher-priority thing whose box holds the tap beats the exact hit; else the exact hit stays;
 * - else (not on a door) the forgiven near miss; else null (the tap walks).
 * Returns 'exact' (keep the tap as it is), the forgiven pick (aim at it), or null (nothing; the tap goes on as before).
 */
export function chooseTap3d<T>(exact: { priority: number } | null, pick: ForgivePick<T> | null, onDoor: boolean): 'exact' | ForgivePick<T> | null {
  if (pick?.hit && pick.priority > (exact?.priority ?? -1)) return pick;
  if (exact) return 'exact';
  if (!onDoor && pick) return pick;
  return null;
}

/** Screen points inside `r` (a `steps` x `steps` grid of cell centres plus the centre), nearest to `at` first: where to aim a re-targeted tap. */
export function aimSamples(r: Rect, at: Point, steps = 5): Point[] {
  const out: Point[] = [{ x: r.x + r.w / 2, y: r.y + r.h / 2 }];
  for (let i = 0; i < steps; i++) {
    for (let j = 0; j < steps; j++) out.push({ x: r.x + ((i + 0.5) / steps) * r.w, y: r.y + ((j + 0.5) / steps) * r.h });
  }
  return out.map((p, k) => ({ p, k, d: Math.hypot(p.x - at.x, p.y - at.y) })).sort((a, b) => a.d - b.d || a.k - b.k).map((x) => x.p);
}
