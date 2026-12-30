// G6 WILD PATCHES (ROADMAP G6, docs/RESEARCH-GAP-TR-CUBIC-HABBO.md 6): 6-8 forage spots on the gen 2 island, outside the claim, placed from
// the realm seed alone (nothing about the place is saved). Each spot regrows FORAGE_REGROW_MS after a pick (RealmState.forage: spot id ->
// time picked, optional, no SAVE bump). Banks grow mint. The season (UTC month) decides what the other spots grow (herbs, berries, mushrooms: existing
// crops leek / berry / brown_cap, inputs of dishes and brews). A pick gives only bag items (ledger 'pickup', note forage), never gems or
// gold; balanceRealm.test.ts holds the value per hour. Gen 1 lands have no spots. Pure: time passed in, no rng (the seed is the rng).
import data from '../../data/forage.json';
import { FORAGE_CLEARANCE, FORAGE_REGROW_MS, FORAGE_SPACING, FORAGE_SPOTS_MAX, FORAGE_SPOTS_MIN } from '../config/realmForage.ts';
import type { GameState } from '../gameState.ts';
import { applyChange } from '../ledger.ts';
import { seededRng } from '../rng.ts';
import type { MaterialId } from '../types.ts';
import { type World2, world2 } from './gen2/world.ts';
import { R_GRASS, type RealmCell } from './grid.ts';
import type { RealmPlot } from './plots.ts';

export type ForageKind = 'herb' | 'berry' | 'mushroom' | 'mint';
export interface ForageKindDef {
  id: ForageKind;
  name: string;
  item: string;
  qty: number;
}
export interface ForageSeason {
  id: string;
  months: number[];
  shift: number;
}
const D = data as unknown as { mint: ForageKindDef; kinds: ForageKindDef[]; seasons: ForageSeason[] };
export const FORAGE_KINDS: readonly ForageKindDef[] = [...D.kinds, D.mint];
export const FORAGE_SEASONS: readonly ForageSeason[] = D.seasons;

/** A spot: its id is "x,z"; (x, y, z) is the GROUND block it sits on (the patch stands on its top face). */
export interface ForageSpot {
  id: string;
  x: number;
  y: number;
  z: number;
  /** 0..2: where it sits in the season rotation. */
  slot: number;
  bank?: boolean;
}

/** The season of a UTC day (the data's month lists). */
export function forageSeason(dateUtcMs: number): ForageSeason {
  const m = new Date(dateUtcMs).getUTCMonth() + 1;
  return FORAGE_SEASONS.find((s) => s.months.includes(m)) ?? FORAGE_SEASONS[0]!;
}

/** The patch a spot grows in a season. */
export const forageKindOf = (spot: Pick<ForageSpot, 'slot' | 'bank'>, season: Pick<ForageSeason, 'shift'>): ForageKindDef => spot.bank ? D.mint : D.kinds[(spot.slot + season.shift) % D.kinds.length]!;

const cache = new Map<number, ForageSpot[]>();

const grown = (r: RealmPlot, m: number): RealmPlot => ({ x0: r.x0 - m, z0: r.z0 - m, w: r.w + 2 * m, d: r.d + 2 * m });
const inRect = (r: RealmPlot, x: number, z: number): boolean => x >= r.x0 && x < r.x0 + r.w && z >= r.z0 && z < r.z0 + r.d;

/** True when the column may hold a spot: wild land, dry, off the roads, clear of plots, sites and trees. */
function columnFree(w: World2, avoid: RealmPlot[], treeCols: Set<number>, x: number, z: number): boolean {
  const i = z * w.w + x;
  if (w.surface[i] !== 1 || w.water[i] !== 0 || w.path[i] !== 0) return false;
  if (treeCols.has(i)) return false;
  const y = w.top[i]!;
  if (w.over.has(((y + 1) * w.d + z) * w.w + x) || w.over.has((y * w.d + z) * w.w + x)) return false;
  return !avoid.some((r) => inRect(r, x, z));
}

/** The forage spots of a realm (seed + generator), sorted by id; gen 1 lands have none. */
export function forageSpots(gen: number, seed: number): ForageSpot[] {
  if (gen !== 2) return [];
  const s = seed >>> 0;
  const hit = cache.get(s);
  if (hit) return hit;
  const w = world2(s);
  const avoid = [w.tavern, w.pond, w.shaft, w.field, w.claim, ...w.sites.map((x) => x.plot)].map((r) => grown(r, FORAGE_CLEARANCE));
  const treeCols = new Set(w.trees.map((t) => t.z * w.w + t.x));
  const cands: [number, number][] = [];
  const banks: [number, number][] = [];
  for (let z = 0; z < w.d; z++) for (let x = 0; x < w.w; x++) {
    if (!columnFree(w, avoid, treeCols, x, z)) continue;
    const i = z * w.w + x;
    if (w.topKind[i] === R_GRASS) cands.push([x, z]);
    // Mint also grows on moss and heath. Only fresh water counts (lake or river).
    if ([i - 1, i + 1, i - w.w, i + w.w].some(j => w.surface[j] === 2 || w.surface[j] === 3)) banks.push([x, z]);
  }
  const rng = seededRng((s ^ 0x6f0a6e) >>> 0);
  for (let i = cands.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [cands[i], cands[j]] = [cands[j]!, cands[i]!];
  }
  const bank = banks.length ? banks[s % banks.length] : undefined;
  const want = FORAGE_SPOTS_MIN + Math.floor(rng() * (FORAGE_SPOTS_MAX - FORAGE_SPOTS_MIN + 1));
  let picked: [number, number][] = [];
  for (let gap = FORAGE_SPACING; gap >= 2 && picked.length < FORAGE_SPOTS_MIN; gap -= 2) {
    picked = bank ? [bank] : [];
    for (const c of cands) {
      if (picked.length >= want) break;
      if (picked.every((p) => Math.max(Math.abs(p[0] - c[0]), Math.abs(p[1] - c[1])) >= gap)) picked.push(c);
    }
  }
  // Keep the seasonal rotation of the surviving grass patches.
  if (bank) picked.push(picked.shift()!);
  const out = picked
    .map(([x, z], n) => ({ id: `${x},${z}`, x, y: w.top[z * w.w + x]!, z, slot: n % D.kinds.length, bank: picked[n] === bank }))
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  if (cache.size > 8) cache.clear();
  cache.set(s, out);
  return out;
}

/** The spot whose ground block is `cell` (or the cell right above it, where the patch is drawn), or null. */
export function forageSpotAt(gen: number, seed: number, cell: RealmCell): ForageSpot | null {
  return forageSpots(gen, seed).find((p) => p.x === cell.x && p.z === cell.z && (cell.y === p.y || cell.y === p.y + 1)) ?? null;
}

/** Ms until a spot grows again (0 = ripe now). */
export function forageLeftMs(realm: { forage?: Record<string, number> }, spot: Pick<ForageSpot, 'id'>, at: number): number {
  const t = realm.forage?.[spot.id];
  return t === undefined ? 0 : Math.max(0, t + FORAGE_REGROW_MS - at);
}

/** What the client draws: every spot with its patch now and whether it is ripe. */
export interface ForageView {
  spot: ForageSpot;
  kind: ForageKind;
  name: string;
  item: string;
  qty: number;
  ready: boolean;
  leftMs: number;
}
export function forageView(state: Pick<GameState, 'realm'>, at: number): ForageView[] {
  const season = forageSeason(at);
  return forageSpots(state.realm.gen, state.realm.seed).map((spot) => {
    const k = forageKindOf(spot, season);
    const leftMs = forageLeftMs(state.realm, spot, at);
    return { spot, kind: k.id, name: k.name, item: k.item, qty: k.qty, ready: leftMs === 0, leftMs };
  });
}

export type ForageResult =
  | { ok: true; state: GameState; spot: ForageSpot; kind: ForageKind; name: string; item: string; qty: number }
  | { ok: false; problem: 'no_patch' | 'unripe' | 'bag'; leftMs?: number };

/** Picks the patch at `spot` (reach is the API's job): items into the bag (ledger 'pickup'), the spot rests until it regrows. */
export function pickForage(state: GameState, spot: Pick<ForageSpot, 'id'>, at: number): ForageResult {
  const known = forageSpots(state.realm.gen, state.realm.seed).find((p) => p.id === spot.id);
  if (!known) return { ok: false, problem: 'no_patch' };
  const left = forageLeftMs(state.realm, known, at);
  if (left > 0) return { ok: false, problem: 'unripe', leftMs: left };
  const k = forageKindOf(known, forageSeason(at));
  const paid = applyChange(state, { reason: 'pickup', materials: { [k.item]: k.qty } as Partial<Record<MaterialId, number>>, note: `forage ${k.id}` }, at);
  if (!paid) return { ok: false, problem: 'bag' };
  const next: GameState = { ...paid, realm: { ...paid.realm, forage: { ...(paid.realm.forage ?? {}), [known.id]: at } } };
  return { ok: true, state: next, spot: known, kind: k.id, name: k.name, item: k.item, qty: k.qty };
}
