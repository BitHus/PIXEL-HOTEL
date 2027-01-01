// WG8 POND STOCKING (docs/PLAN-WORLD-GAMEPLAY.md 3.4): release a caught fish from the bag into a realm water body. It swims there (the 3D
// shadows) and its kind bites more in THAT body, within its own rank. Stock only changes the bite table (waterFish.ts frontOf), never the
// value per hour: regionWaitMult stretches the bite wait by exactly the value the front list adds, so stocking is taste, not a faucet
// (balanceWorld.test.ts gates it). Lossless: the fish goes out of the bag (ledger 'stock', -1) and comes back the same way (+1), nothing is
// found, paid or lost. One fish per kind (a release does not count heads), at most min(REALM_STOCK_KINDS_MAX, surface / REALM_STOCK_PER_SURFACE)
// kinds; legendary fish, things and ranks the pond's tier cannot bite never go in. Pure: time passed in; no rng.
import { REALM_STOCK_KINDS_MAX, REALM_STOCK_PER_SURFACE } from '../config/realmWater.ts';
import { CATCH_TYPES, getCatchType } from '../fish.ts';
import { sizesGone } from '../fishMarket.ts';
import type { GameState } from '../gameState.ts';
import { applyChange } from '../ledger.ts';
import type { MaterialId } from '../types.ts';
import type { RealmProblem } from './place.ts';
import { realmKey, type RealmState } from './state.ts';
import { fishable, type WaterBody } from './water.ts';
import { factsOf, WATER_TIERS, waterTierOf, type BodyFacts } from './waterFish.ts';

/** The kinds that may be stocked at all: caught fish below legendary; never a WA4 place / weather / night fish (`only`: it lives only in its own water). */
export const STOCKABLE_FISH: readonly string[] = CATCH_TYPES.filter((c) => c.kind === 'fish' && c.rank !== 'legendary' && !c.only).map((c) => c.id);
export const isStockable = (id: string): boolean => STOCKABLE_FISH.includes(id);

/** How many kinds a body holds: one per REALM_STOCK_PER_SURFACE surface columns, at most REALM_STOCK_KINDS_MAX. */
export const stockCap = (surface: number): number => Math.min(REALM_STOCK_KINDS_MAX, Math.floor(surface / REALM_STOCK_PER_SURFACE));

/** The kinds stocked in `body` (sorted, no repeats): the entries whose release cell is a cell of the body. */
export function stockedIn(realm: Pick<RealmState, 'pondStock'>, body: Pick<WaterBody, 'cells'>): string[] {
  const out = new Set<string>();
  for (const [k, kinds] of Object.entries(realm.pondStock ?? {})) if (body.cells.has(k)) for (const f of kinds) out.add(f);
  return [...out].sort();
}

/** Entries whose release cell is no water any more (a drained pond): "adrift" fish, takeable back. `isWater` reads the live grid. */
export function adriftStock(realm: Pick<RealmState, 'pondStock'>, isWater: (cell: string) => boolean): string[] {
  const out: string[] = [];
  for (const [k, kinds] of Object.entries(realm.pondStock ?? {})) if (!isWater(k)) out.push(...kinds);
  return out.sort();
}

/** Why `fish` cannot be stocked in `body` now (null = it can). */
export function stockProblem(state: Pick<GameState, 'player' | 'realm'>, body: WaterBody, fish: string): RealmProblem | null {
  if (!isStockable(fish)) return 'not_fish';
  if (!fishable(body)) return 'too_small';
  const tier = waterTierOf(factsOf(body));
  if (!tier || !tier.ranks.includes(getCatchType(fish).rank)) return 'wrong_water';
  const have = stockedIn(state.realm, body);
  if (have.includes(fish)) return 'already_stocked';
  if (have.length >= stockCap(body.surface.length)) return 'pond_full';
  if ((state.player.materials[fish as MaterialId] ?? 0) < 1) return 'empty';
  return null;
}

export type StockResult = { ok: true; state: GameState; kinds: string[] } | { ok: false; problem: RealmProblem };

/** The anchor cell of a release: the first surface cell in key order (stable while the body keeps that cell). */
const anchorOf = (body: Pick<WaterBody, 'surface'>): string => body.surface.map(realmKey).sort()[0]!;

/** Releases one fish of the bag into `body` (ledger 'stock', -1). */
export function stockFish(state: GameState, body: WaterBody, fish: string, at: number): StockResult {
  const problem = stockProblem(state, body, fish);
  if (problem) return { ok: false, problem };
  const paid = applyChange(state, { reason: 'stock', materials: { [fish]: -1 }, note: `stock ${fish}` }, at);
  if (!paid) return { ok: false, problem: 'empty' };
  const key = anchorOf(body);
  const pondStock = { ...(state.realm.pondStock ?? {}) };
  pondStock[key] = [...(pondStock[key] ?? []), fish];
  const size = sizesGone(state.player, paid.player)?.[fish];
  const next: GameState = { ...paid, realm: { ...paid.realm, pondStock, ...(size ? { pondSizes: { ...state.realm.pondSizes, [`${key}|${fish}`]: size } } : {}) } };
  return { ok: true, state: next, kinds: stockedIn(next.realm, body) };
}

/** Takes `fish` out of `body` again: back into the bag (ledger 'stock', +1, no find). `body` null = the adrift fish (any entry off the water). */
export function unstockFish(state: GameState, body: Pick<WaterBody, 'cells'> | null, fish: string, at: number, isWater?: (cell: string) => boolean): StockResult {
  const stock = { ...(state.realm.pondStock ?? {}) };
  const key = Object.keys(stock).find((k) => (body ? body.cells.has(k) : isWater ? !isWater(k) : false) && stock[k]!.includes(fish));
  if (!key) return { ok: false, problem: 'not_stocked' };
  const list = [...stock[key]!];
  list.splice(list.indexOf(fish), 1);
  if (list.length === 0) delete stock[key];
  else stock[key] = list;
  const { [`${key}|${fish}`]: size, ...pondSizes } = state.realm.pondSizes ?? {};
  const back = applyChange(state, { reason: 'stock', materials: { [fish]: 1 }, notFound: { [fish]: 1 }, ...(size ? { fishSizes: { [fish]: size } } : {}), note: `unstock ${fish}` }, at);
  if (!back) return { ok: false, problem: 'empty' };
  const next: GameState = { ...back, realm: { ...back.realm, pondStock: stock, ...(size ? { pondSizes } : {}) } };
  return { ok: true, state: next, kinds: body ? stockedIn(next.realm, body) : [] };
}

/** What the Pond panel shows for the body the avatar stands at (api.getPondStock). */
export interface PondStockView extends BodyFacts {
  tier: string;
  cap: number;
  /** Stocked kinds (sorted ids). */
  kinds: string[];
  /** Fish of the bag with their answer: null = can go in now, else why not (a RealmProblem). */
  bag: { id: string; count: number; problem: RealmProblem | null }[];
  /** Fish of drained ponds, takeable back. */
  adrift: string[];
}

/** The panel's view of a body (pure). `isWater` reads the live grid for the adrift list. */
export function pondStockView(state: Pick<GameState, 'player' | 'realm'>, body: WaterBody, isWater: (cell: string) => boolean): PondStockView {
  const tier = waterTierOf(factsOf(body));
  const bag = STOCKABLE_FISH.filter((id) => (state.player.materials[id as MaterialId] ?? 0) > 0).map((id) => ({
    id,
    count: state.player.materials[id as MaterialId] ?? 0,
    problem: stockProblem(state, body, id),
  }));
  return { tier: tier?.name ?? 'Puddle', ...factsOf(body), cap: stockCap(body.surface.length), kinds: stockedIn(state.realm, body), bag, adrift: adriftStock(state.realm, isWater) };
}

/** What a refused release still needs. At equal surface, natural water may need less depth. */
export function stockExpansion(v: PondStockView, fish: string) {
  const rank = getCatchType(fish).rank;
  const tier = WATER_TIERS.filter(t => (!t.naturalOnly || v.natural) && t.ranks.includes(rank))
    .sort((a, b) => a.minSurface - b.minSurface || a.minDepth - b.minDepth)[0];
  if (!tier || v.kinds.length >= REALM_STOCK_KINDS_MAX || v.kinds.includes(fish)) return null;
  const surface = Math.max(tier.minSurface, (v.kinds.length + 1) * REALM_STOCK_PER_SURFACE);
  return { surface: Math.max(0, surface - v.surface), depth: Math.max(0, tier.minDepth - v.depth) };
}

/** One stocked pond for the 3D cue: its surface columns and the kinds swimming in it. */
export interface StockedPond {
  columns: { x: number; y: number; z: number }[];
  kinds: string[];
}
