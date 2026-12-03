// DC15 LANTERN HUNT: LANTERN_HUNT_COUNT hidden glimmers on the gen 2 island, placed from the realm seed (nothing about the places is saved),
// found by walking within LANTERN_FIND_RADIUS columns. Pure COSMETIC: no xp, no gems, no gold, no items, no chance. Only the found indexes are
// saved (RealmState.lanternHunt, optional, no SAVE bump). Spots keep away from the home door, every site / plot of the island and every
// WG12 landmark (landmarks.ts realmLandmarks, find radius + margin), so a glimmer never sits where a landmark is found. Pure: time not needed.
import type { GameState } from '../gameState.ts';
import { world2 } from './gen2/world.ts';
import { LANDMARK_FIND_RADIUS, realmLandmarks } from './landmarks.ts';
import type { RealmPlot } from './plots.ts';

export const LANTERN_HUNT_COUNT = 5;
/** A glimmer is found when the avatar's column is within this many columns (Chebyshev). */
export const LANTERN_FIND_RADIUS = 2;
const MIN_DOOR = 14;
const MIN_APART = 18;
const MARGIN = 3;

export interface LanternSpot {
  /** Index 0..LANTERN_HUNT_COUNT-1 (what is saved). */
  i: number;
  x: number;
  z: number;
  /** The stand level of the column when the island was generated (the glimmer floats a little above it). */
  y: number;
}

const cache = new Map<number, LanternSpot[]>();

const plotDist = (r: RealmPlot, x: number, z: number): number => Math.max(r.x0 - x, x - (r.x0 + r.w - 1), r.z0 - z, z - (r.z0 + r.d - 1), 0);

/** A small seeded stream (mulberry32); only used here, from the seed. */
function stream(seed: number): () => number {
  let a = (seed ^ 0x1a47e2) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The hunt's glimmer spots of a realm (seed + generator): deterministic; gen 1 lands have none. */
export function lanternSpots(gen: number, seed: number): LanternSpot[] {
  if (gen !== 2) return [];
  const s = seed >>> 0;
  const hit = cache.get(s);
  if (hit) return hit;
  const w = world2(s);
  const plots: RealmPlot[] = [w.tavern, w.pond, w.shaft, w.field, w.claim, ...w.sites.map((x) => x.plot), ...realmLandmarks(2, s).map((l) => l.plot)];
  const keep = LANDMARK_FIND_RADIUS + LANTERN_FIND_RADIUS + MARGIN;
  const free = (x: number, z: number): boolean => {
    const c = z * w.w + x;
    if (w.surface[c] !== 1 || w.water[c] !== 0 || w.path[c] !== 0 || w.top[c]! <= 0) return false;
    if (Math.hypot(x - w.door.x, z - w.door.z) < MIN_DOOR) return false;
    if (plots.some((p) => plotDist(p, x, z) <= keep)) return false;
    return !w.trees.some((t) => Math.abs(t.x - x) <= 1 && Math.abs(t.z - z) <= 1);
  };
  const cand: [number, number][] = [];
  for (let z = 2; z < w.d - 2; z++) for (let x = 2; x < w.w - 2; x++) if (free(x, z)) cand.push([x, z]);
  const rnd = stream(s);
  const out: LanternSpot[] = [];
  for (const apart of [MIN_APART, MIN_APART / 2, 0]) {
    const pool = cand.filter(([x, z]) => !out.some((o) => Math.hypot(o.x - x, o.z - z) < apart));
    while (out.length < LANTERN_HUNT_COUNT && pool.length > 0) {
      const [x, z] = pool.splice(Math.floor(rnd() * pool.length), 1)[0]!;
      if (out.some((o) => Math.hypot(o.x - x, o.z - z) < apart)) continue;
      out.push({ i: out.length, x, z, y: w.top[z * w.w + x]! });
    }
    if (out.length >= LANTERN_HUNT_COUNT) break;
  }
  if (cache.size > 8) cache.clear();
  cache.set(s, out);
  return out;
}

/** The found glimmer indexes (sorted, valid, no repeats). */
export const lanternsFound = (realm: Pick<GameState['realm'], 'lanternHunt'>): number[] =>
  [...new Set(realm.lanternHunt ?? [])].filter((i) => Number.isInteger(i) && i >= 0 && i < LANTERN_HUNT_COUNT).sort((a, b) => a - b);

/** Marks every not yet found glimmer within reach of the avatar's column as found; `newly` = the indexes found on this call. */
export function discoverLanterns(state: GameState, stand: { x: number; z: number }): { state: GameState; newly: number[]; found: number } {
  const have = lanternsFound(state.realm);
  const sx = Math.floor(stand.x);
  const sz = Math.floor(stand.z);
  const newly = lanternSpots(state.realm.gen ?? 1, state.realm.seed)
    .filter((p) => !have.includes(p.i) && Math.max(Math.abs(p.x - sx), Math.abs(p.z - sz)) <= LANTERN_FIND_RADIUS)
    .map((p) => p.i);
  if (newly.length === 0) return { state, newly, found: have.length };
  const all = [...have, ...newly].sort((a, b) => a - b);
  return { state: { ...state, realm: { ...state.realm, lanternHunt: all } }, newly, found: all.length };
}

/** The toast line after a find. */
export const lanternLine = (found: number): string => `${found} of ${LANTERN_HUNT_COUNT} lanterns found${found >= LANTERN_HUNT_COUNT ? ': the island glows.' : '.'}`;
