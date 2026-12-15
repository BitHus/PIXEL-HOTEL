// D25 LITTLE SECRETS: THE CAT HUNTS THE PLUSH MOUSE (ROADMAP D25, IDEAS F5-8). PURE (tested in catHunt.test.ts): when a Cellar mouse
// plush (the claw prize claw_plush_mouse) stands on the floor near your cat, now and then she stalks up to it low and slow, wiggles,
// pounces onto it and bats it about, then goes back to her own life. Never advertised, nothing saved, nothing paid: the toy stays where it
// is (only the cat moves). Time and rng are passed in; the path finder is passed in.
import type { FurnitureItem, Point } from '@pixel-hotel/shared';

/** The toy's furniture id. */
export const HUNT_TOY = 'claw_plush_mouse';
/** She notices a toy within this many world px of her (5 cells). */
export const HUNT_RADIUS_PX = 160;
/** Her first hunt comes this long after she appears, then a rest between hunts (ms, a random point in each range). */
export const HUNT_FIRST_MS: readonly [number, number] = [6_000, 16_000];
export const HUNT_REST_MS: readonly [number, number] = [45_000, 90_000];
/** She crouches this far from the toy (px), stalks at this speed (px per second; she walks about 40), and a path longer than this gives up. */
export const HUNT_CROUCH_PX = 40;
export const HUNT_STALK_PX_S = 26;
export const HUNT_PATH_MAX_PX = 260;
/** The phases' lengths (ms): the bottom wiggle, the pounce, the batting. */
export const HUNT_WIGGLE_MS = 1100;
export const HUNT_POUNCE_MS = 380;
export const HUNT_BAT_MS = 1700;
/** She lands this far short of the toy's middle (px), so she sits on its front, not inside it. */
export const HUNT_LAND_PX = 10;

export type HuntPhase = 'rest' | 'stalk' | 'wiggle' | 'pounce' | 'bat';

export interface CatHunt {
  phase: HuntPhase;
  /** Phase start (ms on the brain clock); in 'rest' the clock time the next try may come. */
  since: number;
  nextMs: number;
  toy: { uid: number; x: number; y: number } | null;
  /** The stalk's way (px points still to walk) and the pounce's start. */
  path: Point[];
  from: Point;
}

export interface HuntInput {
  nowMs: number;
  dtMs: number;
  rng: () => number;
  /** Where the cat stands (px). */
  cat: Point;
  /** False while she is on a stool, in the basket, asleep, purring or just tapped: a hunt stops (and none starts). */
  free: boolean;
  toys: readonly { uid: number; x: number; y: number }[];
  /** A path (px points, first = from) on the room's grid, or null. */
  approach(from: Point, to: Point): Point[] | null;
  /** Reduced motion: no wiggle, no leap (she walks up and bats). */
  reduced: boolean;
}

export interface HuntStep {
  hunt: CatHunt;
  /** True while the hunt drives her (cat3d skips her own wander then). */
  active: boolean;
  x: number;
  y: number;
  moving: boolean;
  /** The toy she looks at, or null. */
  look: Point | null;
  /** Pose extras 0..1: crouch (low), wiggle (rear shake), leap (0..1 of the pounce, for the hop arc), bat (paw swats). */
  crouch: number;
  wiggle: number;
  leap: number;
  bat: number;
}

const between = (r: readonly [number, number], rng: () => number): number => r[0] + (r[1] - r[0]) * rng();

/** A fresh hunter: the first try comes a while after she appears. */
export function spawnHunt(nowMs: number, rng: () => number): CatHunt {
  return { phase: 'rest', since: nowMs, nextMs: nowMs + between(HUNT_FIRST_MS, rng), toy: null, path: [], from: { x: 0, y: 0 } };
}

/** The mouse plushes standing on the floor of this room (one on a table or a shelf is out of her reach). */
export function huntToys(items: readonly FurnitureItem[], roomId: number): { uid: number; x: number; y: number }[] {
  return items.filter((i) => i.typeId === HUNT_TOY && i.roomId === roomId && (i.onItemUid ?? null) === null).map((i) => ({ uid: i.uid, x: i.x, y: i.y }));
}

/** Where she crouches: on the line from the toy toward her, HUNT_CROUCH_PX from it. */
export function crouchSpot(cat: Point, toy: Point): Point {
  const dx = cat.x - toy.x;
  const dy = cat.y - toy.y;
  const d = Math.hypot(dx, dy) || 1;
  return { x: toy.x + (dx / d) * HUNT_CROUCH_PX, y: toy.y + (dy / d) * HUNT_CROUCH_PX };
}

const pathLength = (p: readonly Point[]): number => {
  let n = 0;
  for (let i = 1; i < p.length; i++) n += Math.hypot(p[i]!.x - p[i - 1]!.x, p[i]!.y - p[i - 1]!.y);
  return n;
};

const rest = (h: CatHunt, nowMs: number, rng: () => number): CatHunt => ({ ...h, phase: 'rest', since: nowMs, nextMs: nowMs + between(HUNT_REST_MS, rng), toy: null, path: [] });

const idle = (h: CatHunt, cat: Point): HuntStep => ({ hunt: h, active: false, x: cat.x, y: cat.y, moving: false, look: null, crouch: 0, wiggle: 0, leap: 0, bat: 0 });

/** One frame of the hunt. */
export function stepHunt(h: CatHunt, inp: HuntInput): HuntStep {
  const { nowMs, rng, cat } = inp;
  if (h.phase === 'rest') {
    if (!inp.free || nowMs < h.nextMs) return idle(h, cat);
    // A try: the nearest toy in reach with a short way to its crouch spot; none = rest again (a short while, she may wander nearer).
    let toy: { uid: number; x: number; y: number } | null = null;
    let near = HUNT_RADIUS_PX;
    for (const t of inp.toys) {
      const d = Math.hypot(t.x - cat.x, t.y - cat.y);
      if (d < near) {
        near = d;
        toy = t;
      }
    }
    if (!toy) return idle({ ...h, nextMs: nowMs + between(HUNT_FIRST_MS, rng) }, cat);
    const path = inp.approach(cat, crouchSpot(cat, toy));
    if (!path || path.length === 0 || pathLength(path) > HUNT_PATH_MAX_PX) return idle(rest(h, nowMs, rng), cat);
    return stepHunt({ phase: 'stalk', since: nowMs, nextMs: h.nextMs, toy, path: path.slice(1), from: { ...cat } }, { ...inp, dtMs: 0 });
  }
  const toy = h.toy;
  // Disturbed (tapped, picked up, the toy gone): she drops it at once.
  if (!inp.free || !toy || !inp.toys.some((t) => t.uid === toy.uid && t.x === toy.x && t.y === toy.y)) return idle(rest(h, nowMs, rng), cat);
  const look = { x: toy.x, y: toy.y };
  const base = { active: true, look, crouch: 0, wiggle: 0, leap: 0, bat: 0 };
  if (h.phase === 'stalk') {
    let x = cat.x;
    let y = cat.y;
    let left = (HUNT_STALK_PX_S * Math.max(0, inp.dtMs)) / 1000;
    const path = [...h.path];
    while (left > 0 && path.length > 0) {
      const to = path[0]!;
      const d = Math.hypot(to.x - x, to.y - y);
      if (d <= left) {
        x = to.x;
        y = to.y;
        left -= d;
        path.shift();
      } else {
        x += ((to.x - x) / d) * left;
        y += ((to.y - y) / d) * left;
        left = 0;
      }
    }
    if (path.length > 0) return { ...base, hunt: { ...h, path }, x, y, moving: true, crouch: 0.6 };
    const next: HuntPhase = inp.reduced ? 'bat' : 'wiggle';
    return { ...base, hunt: { ...h, phase: next, since: nowMs, path: [], from: { x, y } }, x, y, moving: false, crouch: 1 };
  }
  const age = nowMs - h.since;
  if (h.phase === 'wiggle') {
    if (age >= HUNT_WIGGLE_MS) return stepHunt({ ...h, phase: 'pounce', since: nowMs, from: { ...cat } }, inp);
    return { ...base, hunt: h, x: cat.x, y: cat.y, moving: false, crouch: 1, wiggle: Math.min(1, age / 250) };
  }
  if (h.phase === 'pounce') {
    const dx = toy.x - h.from.x;
    const dy = toy.y - h.from.y;
    const d = Math.hypot(dx, dy) || 1;
    const land = { x: toy.x - (dx / d) * HUNT_LAND_PX, y: toy.y - (dy / d) * HUNT_LAND_PX };
    const k = Math.min(1, age / HUNT_POUNCE_MS);
    const x = h.from.x + (land.x - h.from.x) * k;
    const y = h.from.y + (land.y - h.from.y) * k;
    if (k >= 1) return { ...base, hunt: { ...h, phase: 'bat', since: nowMs }, x, y, moving: false, crouch: 0.4, bat: 1 };
    return { ...base, hunt: h, x, y, moving: true, crouch: 1 - k, leap: k };
  }
  // 'bat'
  if (age >= HUNT_BAT_MS) return idle(rest(h, nowMs, rng), cat);
  return { ...base, hunt: h, x: cat.x, y: cat.y, moving: false, crouch: 0.4, bat: 1 };
}

/** The hunt's pose extras for the 3D body at clock t (seconds): torso drop (units), rear roll (radians), front paw swing, tail swish,
 *  and the hop lift (units). All 0 when nothing is on. */
export function huntPose(s: Pick<HuntStep, 'crouch' | 'wiggle' | 'leap' | 'bat'>, t: number): { drop: number; roll: number; paw: number; tail: number; lift: number } {
  const lift = s.leap > 0 ? Math.sin(Math.min(1, s.leap) * Math.PI) * 0.22 : 0;
  return {
    drop: 0.05 * s.crouch,
    roll: Math.sin(t * 22) * 0.09 * s.wiggle,
    paw: s.bat > 0 ? Math.max(0, Math.sin(t * 11)) * -1.1 * s.bat : 0,
    tail: (Math.sin(t * 7) * 0.5 * s.crouch) + (Math.sin(t * 16) * 0.3 * s.wiggle),
    lift,
  };
}
