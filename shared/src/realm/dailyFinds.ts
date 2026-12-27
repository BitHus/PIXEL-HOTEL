// LW3 DAILY WILD FINDS (docs/PLAN-LIVELY-WORLDS-4DEC.md LW3; owner YES 4 Dec LW-Q3: items only, never a timer or a streak). Every gen 2
// island has a FIXED list of about DAILY_FINDS_SPOTS wild spots from its seed (nothing about the place is saved). Each UTC day the seed and
// the day pick DAILY_FINDS_PER_DAY of them, at least DAILY_FINDS_DAY_SPACING columns apart: a GLINT in the ground, a WASHED-UP CRATE on a
// beach, a NEST in a grove (by where the spot lies). Digging one up writes ONE ledger entry (reason 'wild_find', a note, plus the decor piece
// on every DAILY_FINDS_DECOR_EVERY-th find from a seeded shuffle without repeats) and pops its fixed bundle as realm drops (the pickup
// entries follow, roomDrops.ts). 0 gems, 0 gold (balanceRealm.test.ts). A day not visited costs nothing; there is no streak and no counter on
// screen. RealmState.dailyFinds (optional, no SAVE bump) keeps the day's taken spots and the count ever. Pure: time passed in, the seed is
// the rng. Gen 1 lands have none. LW5 FIRST FIND: on the realm's first find day (isFirstFindDay) one find is firstFindSpot, the free
// path-side column nearest the door (the claim is never a spot, so it lies just outside the claim: 27 to 29 columns out over 200 seeds).
import { dayUsed } from '../clockBack.ts';
import data from '../../data/dailyFinds.json';
import {
  DAILY_FINDS_CLEARANCE,
  DAILY_FINDS_DAY_SPACING,
  DAILY_FINDS_DECOR_EVERY,
  DAILY_FINDS_FIRST_R,
  DAILY_FINDS_FIRST_SLACK,
  DAILY_FINDS_GROVE_RADIUS,
  DAILY_FINDS_PER_DAY,
  DAILY_FINDS_SPOT_SPACING,
  DAILY_FINDS_SPOTS,
  DAILY_FINDS_SPOTS_MIN,
} from '../config/realmLife.ts';
import type { GameState } from '../gameState.ts';
import { applyChange } from '../ledger.ts';
import { seededRng } from '../rng.ts';
import { addSeen } from '../seen.ts';
import type { MaterialId } from '../types.ts';
import { popRealmBreakDrops } from './drops.ts';
import { forageSpots } from './forage.ts';
import { type World2, world2 } from './gen2/world.ts';
import { R2_HEATH, R2_MOSS, R2_SAND, R_DIRT, R_GRASS, type RealmCell } from './grid.ts';
import type { RealmPlot } from './plots.ts';

export type FindKind = 'glint' | 'crate' | 'nest';
export interface FindKindDef {
  id: FindKind;
  name: string;
  /** Fixed bundles (item -> qty); the seed + day + spot pick one. */
  bundles: Record<string, number>[];
}
const D = data as unknown as { kinds: FindKindDef[]; decor: string[] };
export const FIND_KINDS: readonly FindKindDef[] = D.kinds;
/** Existing common decor pieces a find can give (every DAILY_FINDS_DECOR_EVERY-th find). */
export const FIND_DECOR: readonly string[] = D.decor;
const kindDef = (k: FindKind): FindKindDef => FIND_KINDS.find((d) => d.id === k)!;

/** A find spot: id "x,z"; (x, y, z) = the GROUND block it lies on (the find stands on its top face). */
export interface FindSpot {
  id: string;
  x: number;
  y: number;
  z: number;
  kind: FindKind;
}

/** LW13 BOOK OF THE LAND: the Player.seen key of a find kind ('find:glint'; count = how many dug up). Written by claimDailyFind; no SAVE bump. */
export const findSeenKey = (kind: string): string => `find:${kind}`;

/** The UTC day number of a time (days since 1970-01-01 UTC). */
export const utcDay = (at: number): number => Math.floor(at / 86_400_000);

const GROUND_KINDS = new Set([R_GRASS, R_DIRT, R2_SAND, R2_MOSS, R2_HEATH]);
const grown = (r: RealmPlot, m: number): RealmPlot => ({ x0: r.x0 - m, z0: r.z0 - m, w: r.w + 2 * m, d: r.d + 2 * m });
const inRect = (r: RealmPlot, x: number, z: number): boolean => x >= r.x0 && x < r.x0 + r.w && z >= r.z0 && z < r.z0 + r.d;
const cheb = (a: { x: number; z: number }, b: { x: number; z: number }): number => Math.max(Math.abs(a.x - b.x), Math.abs(a.z - b.z));
/** A 32-bit mix of the seed and a number (a different stream per number). */
const mix = (seed: number, n: number, salt: number): number => (seed ^ Math.imul(n + 1, 0x9e3779b1) ^ salt) >>> 0;

function shuffle<T>(list: readonly T[], rngSeed: number): T[] {
  const out = [...list];
  const rng = seededRng(rngSeed);
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/** True when the column may hold a find: dry wild land off the roads, clear of plots, sites, trees, forage patches and stamped blocks. */
function columnFree(w: World2, avoid: RealmPlot[], blocked: Set<number>, x: number, z: number): boolean {
  const i = z * w.w + x;
  if (w.surface[i] !== 1 || w.water[i] !== 0 || w.path[i] !== 0 || !GROUND_KINDS.has(w.topKind[i]!)) return false;
  if (blocked.has(i)) return false;
  const y = w.top[i]!;
  if (w.over.has(((y + 1) * w.d + z) * w.w + x) || w.over.has((y * w.d + z) * w.w + x)) return false;
  return !avoid.some((r) => inRect(r, x, z));
}

function kindAt(w: World2, x: number, z: number): FindKind {
  for (let dz = -1; dz <= 1; dz++)
    for (let dx = -1; dx <= 1; dx++) {
      const nx = x + dx;
      const nz = z + dz;
      if (nx < 0 || nz < 0 || nx >= w.w || nz >= w.d) continue;
      const s = w.surface[nz * w.w + nx];
      if (s === 0 || s === 2) return 'crate';
    }
  if (w.topKind[z * w.w + x] === R2_SAND) return 'crate';
  if (w.trees.some((t) => cheb(t, { x, z }) <= DAILY_FINDS_GROVE_RADIUS)) return 'nest';
  return 'glint';
}

const cache = new Map<number, FindSpot[]>();

/** Every column of a gen 2 island that may hold a find (columnFree with the island's plots, trees and forage patches). */
function freeColumns(s: number): { w: World2; cands: [number, number][] } {
  const w = world2(s);
  const avoid = [w.tavern, w.pond, w.shaft, w.field, w.claim, ...w.sites.map((x) => x.plot)].map((r) => grown(r, DAILY_FINDS_CLEARANCE));
  const blocked = new Set<number>();
  for (const t of w.trees) blocked.add(t.z * w.w + t.x);
  for (const f of forageSpots(2, s))
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) blocked.add((f.z + dz) * w.w + (f.x + dx));
  const cands: [number, number][] = [];
  for (let z = 0; z < w.d; z++) for (let x = 0; x < w.w; x++) if (columnFree(w, avoid, blocked, x, z)) cands.push([x, z]);
  return { w, cands };
}

/** True when a path or porch column touches (x, z) (the column itself is never a path: columnFree). */
function pathSide(w: World2, x: number, z: number): boolean {
  for (let dz = -1; dz <= 1; dz++)
    for (let dx = -1; dx <= 1; dx++) {
      const nx = x + dx;
      const nz = z + dz;
      if (nx >= 0 && nz >= 0 && nx < w.w && nz < w.d && w.path[nz * w.w + nx] !== 0) return true;
    }
  return false;
}

const firstCache = new Map<number, FindSpot | null>();

/**
 * LW5 FIRST FIND: the spot that stands in for one of the day's finds on a realm's first find day (isFirstFindDay). A seeded pick of the
 * free PATH-SIDE columns within DAILY_FINDS_FIRST_R (Chebyshev) of world2(seed).door (none path-side = any free column in that radius).
 * When no free column lies that near, the radius widens to the nearest free column + DAILY_FINDS_FIRST_SLACK. Same rules as every spot (columnFree: never on a path, water, a
 * tree, the claim, a plot, a site or a forage patch). Gen 1 / no free column: null.
 */
export function firstFindSpot(gen: number, seed: number): FindSpot | null {
  if (gen !== 2) return null;
  const s = seed >>> 0;
  if (firstCache.has(s)) return firstCache.get(s)!;
  const { w, cands } = freeColumns(s);
  const door = w.door;
  let nearest = Number.POSITIVE_INFINITY;
  for (const [x, z] of cands) nearest = Math.min(nearest, cheb({ x, z }, door));
  const r = Math.max(DAILY_FINDS_FIRST_R, nearest + DAILY_FINDS_FIRST_SLACK);
  const near = cands.filter(([x, z]) => cheb({ x, z }, door) <= r);
  const side = near.filter(([x, z]) => pathSide(w, x, z));
  const pick: [number, number] | undefined = shuffle(side.length > 0 ? side : near, mix(s, 0, 0xf125f))[0];
  const out = pick ? { id: `${pick[0]},${pick[1]}`, x: pick[0], y: w.top[pick[1] * w.w + pick[0]]!, z: pick[1], kind: kindAt(w, pick[0], pick[1]) } : null;
  if (firstCache.size > 8) firstCache.clear();
  firstCache.set(s, out);
  return out;
}

/**
 * True on a realm's FIRST find day: nothing dug up ever, or every find ever was dug up today (so the day's set stays the same after the
 * first dig). Read from the optional RealmState.dailyFinds record; no SAVE bump.
 */
export function isFirstFindDay(realm: { dailyFinds?: { day: number; taken: string[]; count: number } }, day: number): boolean {
  const f = realm.dailyFinds;
  return !f || f.count === 0 || (f.day === day && f.count === f.taken.length);
}

/** The island's fixed find spots (seed + generator), sorted by id; gen 1 lands have none. */
export function findSpots(gen: number, seed: number): FindSpot[] {
  if (gen !== 2) return [];
  const s = seed >>> 0;
  const hit = cache.get(s);
  if (hit) return hit;
  const { w, cands } = freeColumns(s);
  const order = shuffle(cands, mix(s, 0, 0x1f1d5));
  let picked: [number, number][] = [];
  for (let gap = DAILY_FINDS_SPOT_SPACING; gap >= 2 && picked.length < DAILY_FINDS_SPOTS_MIN; gap -= 2) {
    picked = [];
    for (const c of order) {
      if (picked.length >= DAILY_FINDS_SPOTS) break;
      if (picked.every((p) => cheb({ x: p[0], z: p[1] }, { x: c[0], z: c[1] }) >= gap)) picked.push(c);
    }
  }
  const out = picked
    .map(([x, z]) => ({ id: `${x},${z}`, x, y: w.top[z * w.w + x]!, z, kind: kindAt(w, x, z) }))
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  if (cache.size > 8) cache.clear();
  cache.set(s, out);
  return out;
}

/** One walk over a seeded order from `start`: takes spots at least DAILY_FINDS_DAY_SPACING apart until the day has enough. */
function walkPick(order: readonly FindSpot[], start: number, lead?: FindSpot): FindSpot[] {
  const out: FindSpot[] = lead ? [lead] : [];
  for (let k = 0; k < order.length && out.length < DAILY_FINDS_PER_DAY; k++) {
    const c = order[(start + k) % order.length]!;
    if (out.every((p) => cheb(p, c) >= DAILY_FINDS_DAY_SPACING)) out.push(c);
  }
  return out;
}

/** The day's picks before the boundary check: the spot list in a seeded order per cycle, each day of the cycle starting further on. */
function rawPick(spots: readonly FindSpot[], seed: number, day: number, shift = 0, lead?: FindSpot): FindSpot[] {
  const cycleDays = Math.max(1, Math.floor(spots.length / DAILY_FINDS_PER_DAY));
  const cycle = Math.floor(day / cycleDays);
  const k = day - cycle * cycleDays;
  return walkPick(shuffle(spots, mix(seed, cycle, 0x5eed1)), k * DAILY_FINDS_PER_DAY + shift, lead);
}

const sameSet = (a: readonly FindSpot[], b: readonly FindSpot[]): boolean => a.length === b.length && a.every((p) => b.some((q) => q.id === p.id));

/**
 * The finds of one UTC day (DAILY_FINDS_PER_DAY spots, at least DAILY_FINDS_DAY_SPACING apart), in pick order. The same seed and day always
 * give the same finds; the next day never gives the same set. Gen 1: none. `first` (LW5, the realm's first find day: isFirstFindDay) =
 * the first pick is firstFindSpot (near the door), the rest come from the day's walk, still DAILY_FINDS_DAY_SPACING apart.
 */
export function dailyFinds(gen: number, seed: number, day: number, first = false): FindSpot[] {
  const spots = findSpots(gen, seed);
  if (spots.length === 0) return [];
  const s = seed >>> 0;
  const lead = first ? firstFindSpot(gen, s) : null;
  if (lead) return rawPick(spots, s, day, 0, lead);
  const raw = rawPick(spots, s, day);
  if (!sameSet(raw, rawPick(spots, s, day - 1))) return raw;
  for (let shift = 1; shift < spots.length; shift++) {
    const next = rawPick(spots, s, day, shift);
    if (!sameSet(next, raw)) return next;
  }
  return raw;
}

/** The fixed bundle a find gives on a day (one of its kind's bundles, by seed + day + spot). */
export function findBundle(seed: number, day: number, spot: Pick<FindSpot, 'id' | 'kind'>): Partial<Record<MaterialId, number>> {
  const list = kindDef(spot.kind).bundles;
  let h = mix(seed >>> 0, day, 0xb0d1e);
  for (let i = 0; i < spot.id.length; i++) h = Math.imul(h ^ spot.id.charCodeAt(i), 16777619) >>> 0;
  return { ...list[h % list.length]! } as Partial<Record<MaterialId, number>>;
}

/** The decor piece of the n-th find ever (1-based), or null: every DAILY_FINDS_DECOR_EVERY-th, the next of a seeded shuffle (no repeats per pass). */
export function findDecor(seed: number, n: number): string | null {
  if (n < 1 || n % DAILY_FINDS_DECOR_EVERY !== 0 || FIND_DECOR.length === 0) return null;
  const j = n / DAILY_FINDS_DECOR_EVERY - 1;
  const pass = Math.floor(j / FIND_DECOR.length);
  return shuffle(FIND_DECOR, mix(seed >>> 0, pass, 0xdec0))[j % FIND_DECOR.length]!;
}

/** The spot ids dug up on `day` (an older saved day = none). */
export function findsTaken(realm: { dailyFinds?: { day: number; taken: string[] } }, day: number): string[] {
  const f = realm.dailyFinds;
  return f && f.day === day ? f.taken : [];
}

/** True when finds of a (little) later day were already dug up: the clock ran back, and this day must not pay again (only one day is remembered). */
const findsDayPast = (realm: GameState['realm'], day: number): boolean => realm.dailyFinds !== undefined && realm.dailyFinds.day !== day && dayUsed(realm.dailyFinds.day, day);

/** What the client draws: today's finds that are still in the ground (the taken ones are gone until tomorrow's new spots). */
export interface DailyFindView {
  spot: FindSpot;
  name: string;
}
/** The day's finds of this realm (dailyFinds with `first` from the realm's record: the LW5 near-door find on its first find day). */
export function realmDayFinds(realm: GameState['realm'], day: number): FindSpot[] {
  return dailyFinds(realm.gen, realm.seed, day, isFirstFindDay(realm, day));
}

export function dailyFindsView(state: Pick<GameState, 'realm'>, at: number): DailyFindView[] {
  const day = utcDay(at);
  if (findsDayPast(state.realm, day)) return [];
  const taken = findsTaken(state.realm, day);
  return realmDayFinds(state.realm, day)
    .filter((p) => !taken.includes(p.id))
    .map((spot) => ({ spot, name: kindDef(spot.kind).name }));
}

/** Today's open find whose ground block is `cell` (or the cell right above it, where the find is drawn), or null. */
export function dailyFindAt(state: Pick<GameState, 'realm'>, at: number, cell: RealmCell): FindSpot | null {
  return dailyFindsView(state, at).find((v) => v.spot.x === cell.x && v.spot.z === cell.z && (cell.y === v.spot.y || cell.y === v.spot.y + 1))?.spot ?? null;
}

export type DailyFindResult =
  | { ok: true; state: GameState; spot: FindSpot; name: string; items: Partial<Record<MaterialId, number>>; decor: string | null }
  | { ok: false; problem: 'no_find' | 'taken' };

/**
 * Digs up today's find at `spotId` (reach is the API's job): one ledger entry 'wild_find' (note; + the decor piece on every Nth find), the
 * bundle pops as realm drops on the spot (stand level y + 1). Refused: no_find (not one of today's spots), taken (already dug up today).
 */
export function claimDailyFind(state: GameState, spotId: string, at: number): DailyFindResult {
  const day = utcDay(at);
  const spot = realmDayFinds(state.realm, day).find((p) => p.id === spotId);
  if (!spot || findsDayPast(state.realm, day)) return { ok: false, problem: 'no_find' };
  const taken = findsTaken(state.realm, day);
  if (taken.includes(spot.id)) return { ok: false, problem: 'taken' };
  const count = (state.realm.dailyFinds?.count ?? 0) + 1;
  const decor = findDecor(state.realm.seed, count);
  const items = findBundle(state.realm.seed, day, spot);
  const logged = applyChange(state, { reason: 'wild_find', ...(decor ? { addFurniture: [decor] } : {}), note: `wild find ${spot.kind} @realm@${spot.id}` }, at);
  if (!logged) return { ok: false, problem: 'no_find' };
  const seen = addSeen(logged.player.seen, findSeenKey(spot.kind), 1, at); // LW13: the Book's Land tab knows which kinds were dug up
  const marked: GameState = { ...logged, player: { ...logged.player, seen }, realm: { ...logged.realm, dailyFinds: { day, taken: [...taken, spot.id], count } } };
  const popped = popRealmBreakDrops(marked, { x: spot.x, y: spot.y + 1, z: spot.z }, items, 'wild_find', at);
  return { ok: true, state: popped, spot, name: kindDef(spot.kind).name, items, decor };
}
