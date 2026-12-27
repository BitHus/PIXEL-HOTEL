// BIG-LAND-4 SLICE 1 WILD FINDS (owner 18 Dec: your land is ONE world where you break everything and discover; nothing forced, no chores,
// no counters). The gen 2 island grows natural build pieces by BIOME: MEADOW (bushes, berry bushes, clover, wildflowers, a rare golden
// clover), SHORE (reeds, cattails, sea pebbles, driftwood, a rare pearl shell), HIGHLAND = the cold pine heights (pine shrubs, frost
// ferns, frosted stones, a rare ice crystal). The seed places every spot (nothing about a place is saved); a PUNCH takes one: one ledger
// entry 'wild_find' (a note), the find pops as a realm drop and is a BLOCK in the bag (wildFindTypes.ts), sometimes with an existing extra
// item. A taken spot grows back after WILD_FINDS_REGROW_MS (RealmState.wild, optional, no SAVE bump for the field). A find stands only
// while its ground block and the cell above are as the seed made them (dig or build there: it is gone, like a wild flower).
// THE MUSHROOM RING: one ring of mushrooms per island; standing in its middle glows (client) and, once a UTC day, may leave the ring's gift
// (RealmState.ringDay = the last day it was asked). Never gems or gold. Pure: time and rng passed in. Gen 1 lands have none.
import { dayUsed } from '../clockBack.ts';
import {
  WILD_FINDS_CLEARANCE,
  WILD_FINDS_DOOR_GAP,
  WILD_FINDS_MAX,
  WILD_FINDS_REGROW_MS,
  WILD_FINDS_SPACING,
  WILD_RING_DOOR_GAP,
  WILD_RING_R,
} from '../config/realmWild.ts';
import type { GameState } from '../gameState.ts';
import { applyChange } from '../ledger.ts';
import { seededRng } from '../rng.ts';
import type { MaterialId, Rng } from '../types.ts';
import { getWildFindDef, WILD_FIND_DEFS, WILD_RING, type WildBiome, type WildFindDef } from '../wildFindTypes.ts';
import { findSpots, utcDay } from './dailyFinds.ts';
import { popRealmBreakDrops } from './drops.ts';
import { forageSpots } from './forage.ts';
import { cell2, type World2, world2 } from './gen2/world.ts';
import { getCell, R2_HEATH, R2_MOSS, R2_SAND, R_AIR, R_GRASS, R_STONE, type RealmCell, type RealmGrid } from './grid.ts';
import { realmLandmarks } from './landmarks.ts';
import { lanternSpots } from './lanternHunt.ts';
import type { RealmPlot } from './plots.ts';

/** A wild find spot: id "x,z"; (x, y, z) = the GROUND block it grows on (the find stands on its top face). */
export interface WildSpot {
  id: string;
  x: number;
  y: number;
  z: number;
  kind: string;
  biome: Exclude<WildBiome, 'ring'>;
}

/** The mushroom ring: the middle column, its ground y, and the columns its mushrooms stand on. */
export interface MushroomRing {
  x: number;
  z: number;
  y: number;
  cells: { x: number; z: number }[];
}

const inRect = (r: RealmPlot, x: number, z: number): boolean => x >= r.x0 && x < r.x0 + r.w && z >= r.z0 && z < r.z0 + r.d;
const grown = (r: RealmPlot, m: number): RealmPlot => ({ x0: r.x0 - m, z0: r.z0 - m, w: r.w + 2 * m, d: r.d + 2 * m });
const cheb = (a: { x: number; z: number }, b: { x: number; z: number }): number => Math.max(Math.abs(a.x - b.x), Math.abs(a.z - b.z));

/** A 32-bit hash of a column and a salt (the kind pick of a spot). */
function hash(x: number, z: number, salt: number): number {
  let h = Math.imul(x + 1, 0x27d4eb2d) ^ Math.imul(z + 1, 0x165667b1) ^ salt;
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

function shuffle<T>(list: readonly T[], seed: number): T[] {
  const out = [...list];
  const rng = seededRng(seed);
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/** True when a sea, lake or river column touches (x, z) (8 neighbours). */
function nearWater(w: World2, x: number, z: number): boolean {
  for (let dz = -1; dz <= 1; dz++)
    for (let dx = -1; dx <= 1; dx++) {
      const nx = x + dx;
      const nz = z + dz;
      if (nx < 0 || nz < 0 || nx >= w.w || nz >= w.d) continue;
      if (w.surface[nz * w.w + nx] !== 1) return true;
    }
  return false;
}

/** The biome of a dry land column, or null (a path, a stamp, lava, cobble ...). */
export function wildBiomeAt(w: World2, x: number, z: number): Exclude<WildBiome, 'ring'> | null {
  const i = z * w.w + x;
  if (w.surface[i] !== 1 || w.water[i] !== 0 || w.path[i] !== 0) return null;
  const top = w.topKind[i]!;
  const theme = w.regions[w.region[i]!]?.theme ?? 'meadow';
  if (top === R2_SAND) return 'shore';
  if (top === R2_MOSS && nearWater(w, x, z)) return 'shore';
  if (theme === 'pine' && (top === R_GRASS || top === R_STONE)) return 'highland';
  if (top === R_GRASS || top === R2_HEATH || top === R2_MOSS) return 'meadow';
  return null;
}

/** The kind a spot grows: a weighted pick among its biome's finds by a hash of the column. */
export function wildKindFor(biome: Exclude<WildBiome, 'ring'>, x: number, z: number, seed: number): WildFindDef {
  const list = WILD_FIND_DEFS.filter((f) => f.biome === biome && f.weight > 0);
  const total = list.reduce((s, f) => s + f.weight, 0);
  let r = hash(x, z, (seed ^ 0x3f1d) >>> 0) % total;
  for (const f of list) {
    if (r < f.weight) return f;
    r -= f.weight;
  }
  return list[list.length - 1]!;
}

/** Columns kept clear of finds: plots (grown), sites, landmarks, trees, stamps, pieces, forage, daily finds, lanterns. */
function blockedColumns(w: World2, s: number): { avoid: RealmPlot[]; blocked: Set<number> } {
  const avoid = [w.tavern, w.pond, w.shaft, w.field, w.claim, ...w.sites.map((x) => x.plot), ...realmLandmarks(2, s).map((l) => l.plot)].map((r) => grown(r, WILD_FINDS_CLEARANCE));
  const blocked = new Set<number>();
  const near = (x: number, z: number, r: number): void => {
    for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) blocked.add((z + dz) * w.w + (x + dx));
  };
  for (const t of w.trees) near(t.x, t.z, 0);
  for (const p of w.pieces) near(p.x, p.z, 0);
  for (const f of forageSpots(2, s)) near(f.x, f.z, 1);
  for (const f of findSpots(2, s)) near(f.x, f.z, 1);
  for (const l of lanternSpots(2, s)) near(l.x, l.z, 1);
  return { avoid, blocked };
}

function columnOpen(w: World2, avoid: RealmPlot[], blocked: Set<number>, x: number, z: number): boolean {
  if (x < 1 || z < 1 || x >= w.w - 1 || z >= w.d - 1) return false;
  const i = z * w.w + x;
  if (blocked.has(i) || avoid.some((r) => inRect(r, x, z))) return false;
  const y = w.top[i]!;
  return !w.over.has(((y + 1) * w.d + z) * w.w + x) && !w.over.has((y * w.d + z) * w.w + x);
}

const ringCache = new Map<number, MushroomRing | null>();

/** The island's mushroom ring (seed + generator): a flat grass circle of radius WILD_RING_R (meadow or pine heights); gen 1 or no room: null. */
export function mushroomRing(gen: number, seed: number): MushroomRing | null {
  if (gen !== 2) return null;
  const s = seed >>> 0;
  if (ringCache.has(s)) return ringCache.get(s)!;
  const w = world2(s);
  const { avoid, blocked } = blockedColumns(w, s);
  const R = WILD_RING_R;
  const cells: { dx: number; dz: number }[] = [];
  for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) if (Math.round(Math.hypot(dx, dz)) === R) cells.push({ dx, dz });
  const fits = (cx: number, cz: number): boolean => {
    if (Math.hypot(cx - w.door.x, cz - w.door.z) < WILD_RING_DOOR_GAP) return false;
    const y = w.top[cz * w.w + cx]!;
    for (let dz = -R - 1; dz <= R + 1; dz++)
      for (let dx = -R - 1; dx <= R + 1; dx++) {
        const x = cx + dx;
        const z = cz + dz;
        if (!columnOpen(w, avoid, blocked, x, z) || wildBiomeAt(w, x, z) === null) return false;
        // The ring itself (and its middle) is one flat grass level; the margin round it only has to be open land.
        if (Math.max(Math.abs(dx), Math.abs(dz)) <= R && (w.top[z * w.w + x] !== y || w.topKind[z * w.w + x] !== R_GRASS)) return false;
      }
    return true;
  };
  const cands: [number, number][] = [];
  for (let z = R + 2; z < w.d - R - 2; z++) for (let x = R + 2; x < w.w - R - 2; x++) cands.push([x, z]);
  let out: MushroomRing | null = null;
  for (const [x, z] of shuffle(cands, (s ^ 0x7a11) >>> 0)) {
    if (!fits(x, z)) continue;
    out = { x, z, y: w.top[z * w.w + x]!, cells: cells.map((c) => ({ x: x + c.dx, z: z + c.dz })) };
    break;
  }
  if (ringCache.size > 8) ringCache.clear();
  ringCache.set(s, out);
  return out;
}

const cache = new Map<number, WildSpot[]>();

/** Every wild find spot of an island (seed + generator), sorted by id; gen 1 lands have none. */
export function wildFindSpots(gen: number, seed: number): WildSpot[] {
  if (gen !== 2) return [];
  const s = seed >>> 0;
  const hit = cache.get(s);
  if (hit) return hit;
  const w = world2(s);
  const { avoid, blocked } = blockedColumns(w, s);
  const ring = mushroomRing(2, s);
  const cands: [number, number][] = [];
  for (let z = 0; z < w.d; z++)
    for (let x = 0; x < w.w; x++) {
      if (!columnOpen(w, avoid, blocked, x, z) || wildBiomeAt(w, x, z) === null) continue;
      if (Math.hypot(x - w.door.x, z - w.door.z) < WILD_FINDS_DOOR_GAP) continue;
      if (ring && cheb(ring, { x, z }) <= WILD_RING_R + 1) continue;
      cands.push([x, z]);
    }
  const picked: [number, number][] = [];
  for (const c of shuffle(cands, (s ^ 0x91d5) >>> 0)) {
    if (picked.length >= WILD_FINDS_MAX) break;
    if (picked.every((p) => cheb({ x: p[0], z: p[1] }, { x: c[0], z: c[1] }) >= WILD_FINDS_SPACING)) picked.push(c);
  }
  const out = picked
    .map(([x, z]): WildSpot => {
      const biome = wildBiomeAt(w, x, z)!;
      return { id: `${x},${z}`, x, y: w.top[z * w.w + x]!, z, kind: wildKindFor(biome, x, z, s).id, biome };
    })
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  if (cache.size > 8) cache.clear();
  cache.set(s, out);
  return out;
}

/** True while a spot's ground block and the cell above it are as the seed made them, and nothing grows on it. */
export function wildSpotStanding(g: RealmGrid, realm: Pick<GameState['realm'], 'plants' | 'trees'>, spot: Pick<WildSpot, 'x' | 'y' | 'z'>): boolean {
  if (g.gen !== 2) return false;
  const w = world2(g.seed);
  const key = `${spot.x},${spot.y},${spot.z}`;
  if (realm.plants[key] || realm.trees?.[key]) return false;
  return getCell(g, spot.x, spot.y, spot.z) === cell2(w, spot.x, spot.y, spot.z) && getCell(g, spot.x, spot.y + 1, spot.z) === R_AIR;
}

/** Ms until a taken spot grows back (0 = it is there). */
export function wildLeftMs(realm: { wild?: Record<string, number> }, id: string, at: number): number {
  const t = realm.wild?.[id];
  return t === undefined ? 0 : Math.max(0, t + WILD_FINDS_REGROW_MS - at);
}

/** What the client draws: every spot that stands now, with its name and rank. */
export interface WildFindView {
  spot: WildSpot;
  name: string;
  rank: WildFindDef['rank'];
}

export function wildFindsView(state: Pick<GameState, 'realm'>, g: RealmGrid, at: number): WildFindView[] {
  return wildFindSpots(state.realm.gen ?? 1, state.realm.seed)
    .filter((p) => wildLeftMs(state.realm, p.id, at) === 0 && wildSpotStanding(g, state.realm, p))
    .map((spot) => {
      const d = getWildFindDef(spot.kind);
      return { spot, name: d.name, rank: d.rank };
    });
}

/** The standing find whose ground block is `cell` (or the cell right above it, where the find is drawn), or null. */
export function wildFindAt(state: Pick<GameState, 'realm'>, g: RealmGrid, at: number, cell: RealmCell): WildSpot | null {
  return wildFindsView(state, g, at).find((v) => v.spot.x === cell.x && v.spot.z === cell.z && (cell.y === v.spot.y || cell.y === v.spot.y + 1))?.spot ?? null;
}

export type WildTakeResult =
  | { ok: true; state: GameState; spot: WildSpot; name: string; items: Partial<Record<MaterialId, number>> }
  | { ok: false; problem: 'no_find' | 'taken' };

/** Keeps only the taken records that have not grown back yet (the record never grows without end). */
function pruneTaken(taken: Record<string, number> | undefined, at: number): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [id, t] of Object.entries(taken ?? {})) if (t + WILD_FINDS_REGROW_MS > at) out[id] = t;
  return out;
}

/**
 * Takes the wild find at `spotId` (reach is the API's job): one ledger entry 'wild_find' (a note), the find (+ its extra by chance) pops
 * as realm drops on the spot (stand level y + 1). Refused: no_find (no standing spot there), taken (still growing back).
 */
export function takeWildFind(state: GameState, g: RealmGrid, spotId: string, at: number, rng: Rng): WildTakeResult {
  const spot = wildFindSpots(state.realm.gen ?? 1, state.realm.seed).find((p) => p.id === spotId);
  if (!spot || !wildSpotStanding(g, state.realm, spot)) return { ok: false, problem: 'no_find' };
  if (wildLeftMs(state.realm, spot.id, at) > 0) return { ok: false, problem: 'taken' };
  const def = getWildFindDef(spot.kind);
  const items: Partial<Record<MaterialId, number>> = { [spot.kind as MaterialId]: 1 };
  if (def.extra && rng() < def.extra.chance) items[def.extra.item as MaterialId] = 1;
  const logged = applyChange(state, { reason: 'wild_find', note: `wild ${spot.kind} @realm@${spot.id}` }, at);
  if (!logged) return { ok: false, problem: 'no_find' };
  const marked: GameState = { ...logged, realm: { ...logged.realm, wild: { ...pruneTaken(logged.realm.wild, at), [spot.id]: at } } };
  return { ok: true, state: popRealmBreakDrops(marked, { x: spot.x, y: spot.y + 1, z: spot.z }, items, 'wild_find', at), spot, name: def.name, items };
}

/** True when a body stands in the ring's middle (the 3 x 3 inside the circle) on the ring's level (within one block). */
export function inMushroomRing(ring: MushroomRing | null, body: { x: number; y: number; z: number }): boolean {
  if (!ring) return false;
  const x = Math.floor(body.x);
  const z = Math.floor(body.z);
  return cheb(ring, { x, z }) <= WILD_RING_R - 1 && Math.abs(Math.floor(body.y) - (ring.y + 1)) <= 1;
}

export interface RingVisit {
  state: GameState;
  inRing: boolean;
  /** The gift that popped on this visit (once a UTC day at most, by chance), else null. */
  gift: string | null;
}

/**
 * A step of the mushroom ring: standing in it asks once a UTC day (RealmState.ringDay) whether the ring leaves its gift (WILD_RING.chance):
 * a ledger note 'wild_find' and the gift pops as a realm drop in the middle. Out of the ring, or already asked today: the state as it was.
 */
export function visitMushroomRing(state: GameState, body: { x: number; y: number; z: number }, at: number, rng: Rng): RingVisit {
  const ring = mushroomRing(state.realm.gen ?? 1, state.realm.seed);
  if (!inMushroomRing(ring, body)) return { state, inRing: false, gift: null };
  const day = utcDay(at);
  if (dayUsed(state.realm.ringDay, day)) return { state, inRing: true, gift: null };
  const asked: GameState = { ...state, realm: { ...state.realm, ringDay: day } };
  if (rng() >= WILD_RING.chance) return { state: asked, inRing: true, gift: null };
  const logged = applyChange(asked, { reason: 'wild_find', note: `mushroom ring ${WILD_RING.gift} @realm@${ring!.x},${ring!.z}` }, at);
  if (!logged) return { state: asked, inRing: true, gift: null };
  const popped = popRealmBreakDrops(logged, { x: ring!.x, y: ring!.y + 1, z: ring!.z }, { [WILD_RING.gift as MaterialId]: 1 }, 'wild_find', at);
  return { state: popped, inRing: true, gift: WILD_RING.gift };
}
