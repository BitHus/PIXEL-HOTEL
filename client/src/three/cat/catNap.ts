// D25 LITTLE SECRETS: THE CAT PICKS THE WARMEST RUG (ROADMAP D25, IDEAS F5-8). PURE (tested in catNap.test.ts): now and then your cat
// walks to the rug lying nearest the room's fires and lamps (the stove, lamps, torches: every placed piece with a light, a bigger light
// counting more) and curls up on it for a nap. Move a rug next to the stove or a lamp and she changes her spot. Never advertised, nothing
// saved, nothing paid. A tap (purr) wakes her as before. Time and rng are passed in; the path finder is passed in.
import { BUILD_CELL, getFurnitureType, hallHearthSpot, type FurnitureItem, type Point, type Room } from '@pixel-hotel/shared';

/** Her first nap try comes this long after she appears, then a rest between naps (ms, a random point in each range). */
export const NAP_FIRST_MS: readonly [number, number] = [20_000, 40_000];
export const NAP_REST_MS: readonly [number, number] = [60_000, 120_000];
/** How long she sleeps on the rug (ms). */
export const NAP_SLEEP_MS: readonly [number, number] = [22_000, 38_000];
/** Her walk to the rug (px per second) and the longest way she takes (px). */
export const NAP_WALK_PX_S = 40;
export const NAP_PATH_MAX_PX = 480;
/** Heat falls off over this many px from a light (a light's warmth = k / (1 + d / NAP_HEAT_FALL_PX), k = its radius / 64, at least 0.25). */
export const NAP_HEAT_FALL_PX = 64;
/** A rug with less warmth than this is never picked (a room without fires or lamps). */
export const NAP_MIN_WARMTH = 0.15;

export type NapPhase = 'rest' | 'walk' | 'sleep';

export interface CatNap {
  phase: NapPhase;
  since: number;
  /** In 'rest' the clock time the next try may come; in 'sleep' the time she wakes. */
  nextMs: number;
  rug: { uid: number; x: number; y: number } | null;
  path: Point[];
}

export interface NapRug {
  uid: number;
  /** The rug's middle (px). */
  x: number;
  y: number;
  warmth: number;
}

export interface NapInput {
  nowMs: number;
  dtMs: number;
  rng: () => number;
  cat: Point;
  /** False while she is on a stool, in the basket, hunting, purring or just tapped: a nap stops (and none starts). */
  free: boolean;
  /** The rugs of the room (napRugs), the warmest first. */
  rugs: readonly NapRug[];
  approach(from: Point, to: Point): Point[] | null;
}

export interface NapStep {
  nap: CatNap;
  /** True while the nap drives her (cat3d skips her own wander then). */
  active: boolean;
  x: number;
  y: number;
  moving: boolean;
  /** True once she lies curled up on the rug. */
  asleep: boolean;
}

const between = (r: readonly [number, number], rng: () => number): number => r[0] + (r[1] - r[0]) * rng();

export function spawnNap(nowMs: number, rng: () => number): CatNap {
  return { phase: 'rest', since: nowMs, nextMs: nowMs + between(NAP_FIRST_MS, rng), rug: null, path: [] };
}

const isRug = (typeId: string): boolean => /(^|_)rug($|_)/.test(typeId);

/** Tester 18 Dec: the warmth of a built-in fire (the tavern's own hearth, part of the room, not a placed piece): a big fire. */
export const NAP_HEARTH_K = 2;
/** A placed piece that cooks (the stove) is a fire even without a light of its own: at least this warmth. */
export const NAP_STOVE_K = 1.5;

/** Where the tavern's built-in hearth warms (px): the floor half a cell before it (shared hallHearthSpot: the west wall, or the back wall). Pure. */
export function tavernHearthSpot(room: Room): Point {
  const h = hallHearthSpot(room);
  return h.side === 'back' ? { x: h.x, y: h.y + BUILD_CELL / 2 } : { x: BUILD_CELL / 2, y: h.y };
}

/** The rugs on this room's floor with their warmth (the room's lights, a bigger light more; a stove and the built-in hearth `fires`
 *  count as fires: tester 18 Dec, the default tavern's hearth rug was never picked), the warmest first; ties by uid. */
export function napRugs(items: readonly FurnitureItem[], roomId: number, fires: readonly Point[] = []): NapRug[] {
  const here = items.filter((i) => i.roomId === roomId && (i.onItemUid ?? null) === null);
  const heat = here
    .map((i) => {
      const t = safeType(i.typeId);
      const k = Math.max(t?.light ? Math.max(0.25, t.light.radius / 64) : 0, t?.cooks ? NAP_STOVE_K : 0);
      return { x: i.x, y: i.y, k };
    })
    .filter((h) => h.k > 0);
  for (const f of fires) heat.push({ x: f.x, y: f.y, k: NAP_HEARTH_K });
  return here
    .filter((i) => isRug(i.typeId))
    .map((i) => {
      const d = safeType(i.typeId)?.d ?? 32;
      const x = i.x;
      const y = i.y - d / 2;
      let warmth = 0;
      for (const h of heat) warmth += h.k / (1 + Math.hypot(h.x - x, h.y - y) / NAP_HEAT_FALL_PX);
      return { uid: i.uid, x, y, warmth };
    })
    .sort((a, b) => b.warmth - a.warmth || a.uid - b.uid);
}

function safeType(id: string): ReturnType<typeof getFurnitureType> | null {
  try {
    return getFurnitureType(id);
  } catch {
    return null;
  }
}

const pathLength = (p: readonly Point[]): number => {
  let n = 0;
  for (let i = 1; i < p.length; i++) n += Math.hypot(p[i]!.x - p[i - 1]!.x, p[i]!.y - p[i - 1]!.y);
  return n;
};

const rest = (n: CatNap, nowMs: number, rng: () => number): CatNap => ({ phase: 'rest', since: nowMs, nextMs: nowMs + between(NAP_REST_MS, rng), rug: null, path: [] });
const idle = (n: CatNap, cat: Point): NapStep => ({ nap: n, active: false, x: cat.x, y: cat.y, moving: false, asleep: false });

/** One frame of the nap. */
export function stepNap(n: CatNap, inp: NapInput): NapStep {
  const { nowMs, rng, cat } = inp;
  if (n.phase === 'rest') {
    if (!inp.free || nowMs < n.nextMs) return idle(n, cat);
    const rug = inp.rugs[0];
    if (!rug || rug.warmth < NAP_MIN_WARMTH) return idle(rest(n, nowMs, rng), cat);
    const path = inp.approach(cat, rug);
    if (!path || path.length === 0 || pathLength(path) > NAP_PATH_MAX_PX) return idle(rest(n, nowMs, rng), cat);
    return stepNap({ phase: 'walk', since: nowMs, nextMs: 0, rug: { uid: rug.uid, x: rug.x, y: rug.y }, path: path.slice(1) }, { ...inp, dtMs: 0 });
  }
  const rug = n.rug;
  // Disturbed (tapped, the rug moved or gone): back to her own life at once.
  if (!inp.free || !rug || !inp.rugs.some((r) => r.uid === rug.uid && r.x === rug.x && r.y === rug.y)) return idle(rest(n, nowMs, rng), cat);
  if (n.phase === 'walk') {
    let x = cat.x;
    let y = cat.y;
    let left = (NAP_WALK_PX_S * Math.max(0, inp.dtMs)) / 1000;
    const path = [...n.path];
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
    if (path.length > 0) return { nap: { ...n, path }, active: true, x, y, moving: true, asleep: false };
    return { nap: { ...n, phase: 'sleep', since: nowMs, nextMs: nowMs + between(NAP_SLEEP_MS, rng), path: [] }, active: true, x, y, moving: false, asleep: true };
  }
  // 'sleep'
  if (nowMs >= n.nextMs) return idle(rest(n, nowMs, rng), cat);
  return { nap: n, active: true, x: cat.x, y: cat.y, moving: false, asleep: true };
}
