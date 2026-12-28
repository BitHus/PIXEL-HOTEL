// THE KITCHEN CHAIN (owner 24 Dec: "bread first, a mill for flour"; vault 'Keuken en kelder opnieuw', Productieketen). Three work places beside
// the stove, each with its own short list: the hand MILL (grain -> flour, beet -> sugar), the PREP TABLE (flour -> dough, krokets) and the OVEN
// (dough -> bread and sweet loaves). Pure: the time is passed in.
// A station holds one batch (TavernState.works) in real time, also while the game is closed; nothing is collected by itself. The recipes are
// stationGoods.json plus every dish of food.json with `at: 'oven'`. Inputs out and goods in go through applyChange (ledger 'cook'), once each.
// The oven is the bread oven in the kitchen wall (kitchenFixtures.ts): it is no furniture, so it works under OVEN_UID while nothing stands in front
// of it. A crafted Brick oven (FurnitureType.bakes) bakes the same.

import goodsData from '../data/stationGoods.json';
import { getFurnitureType } from './furniture.ts';
import type { GameState } from './gameState.ts';
import { ovenCells, ovenClear } from './kitchenFixtures.ts';
import { applyChange } from './ledger.ts';
import { FOOD_TYPES } from './materials.ts';
import { knowsRecipe, type RecipeKnower } from './recipeKnown.ts';
import type { Room } from './room.ts';
import { bonusesOf, cookMsScaled, stoveBatchMaxOf } from './skillRules.ts';
import type { Bonuses } from './stats.ts';
import type { FurnitureItem, FurnitureType, MaterialId } from './types.ts';
import { inRooms, kitchenRoomIds } from './workRooms.ts';
import { grantXp } from './xp.ts';

export type StationKind = 'mill' | 'prep' | 'oven';

/** The oven in the kitchen wall: no furniture has a uid below 1. */
export const OVEN_UID = -1;

export interface StationRecipe {
  id: string;
  station: StationKind;
  /** The bag item it makes, one per portion. */
  makes: MaterialId;
  inputs: Partial<Record<MaterialId, number>>;
  /** One batch, whatever its size. */
  ms: number;
  /** A dish for the guests (gives cook xp); else an ingredient for the next station. */
  dish: boolean;
}

export const STATION_RECIPES: readonly StationRecipe[] = [
  ...(goodsData as Omit<StationRecipe, 'dish'>[]).map((r) => ({ ...r, dish: false })),
  ...FOOD_TYPES.filter((f) => f.at === 'oven').map((f): StationRecipe => ({ id: f.id, station: 'oven', makes: f.id, inputs: f.inputs, ms: f.cookMs!, dish: true })),
];
const BY_ID = new Map(STATION_RECIPES.map((r) => [r.id, r]));
export const stationRecipe = (id: string): StationRecipe | undefined => BY_ID.get(id);
/** The recipe that makes this bag item at a station (the first one), or undefined: a crop, a stove dish. */
export const stationMaking = (item: string): StationRecipe | undefined => STATION_RECIPES.find((r) => r.makes === item);

/** A batch on a station. `uid` = the furniture's uid, or OVEN_UID. */
export interface Work {
  uid: number;
  recipe: string;
  qty: number;
  readyAt: number;
}

export function stationKindOf(type: Pick<FurnitureType, 'mills' | 'preps' | 'bakes'>): StationKind | null {
  return type.mills ? 'mill' : type.preps ? 'prep' : type.bakes ? 'oven' : null;
}

/** Can the oven in the wall be used: a tavern kitchen that has one, with nothing standing in it. */
export const wallOvenWorks = (room: Room | undefined, items: readonly FurnitureItem[]): boolean => !!room && ovenCells(room).length > 0 && ovenClear(room, items);

/** What stands at `uid` in the tavern, or null. */
export function stationAt(state: Pick<GameState, 'items' | 'rooms' | 'tavern' | 'player'>, uid: number): StationKind | null {
  if (uid === OVEN_UID) return wallOvenWorks(state.rooms.find((r) => r.id === state.tavern.roomId), state.items) ? 'oven' : null;
  const item = state.items.find((i) => i.uid === uid);
  return item && inRooms(item.roomId, kitchenRoomIds(state)) ? stationKindOf(getFurnitureType(item.typeId)) : null;
}

/** The stations of a kind in the tavern's own room, the oven in the wall first. */
export function stationUids(room: Room | undefined, items: readonly FurnitureItem[], kind: StationKind): number[] {
  if (!room) return [];
  const placed = items.filter((i) => i.roomId === room.id && stationKindOf(getFurnitureType(i.typeId)) === kind).map((i) => i.uid);
  return kind === 'oven' && wallOvenWorks(room, items) ? [OVEN_UID, ...placed] : placed;
}

export const workOf = (works: readonly Work[], uid: number): Work | undefined => works.find((w) => w.uid === uid);
export const workReady = (work: Work, now: number): boolean => now >= work.readyAt;
export const workReadyInMs = (work: Work, now: number): number => Math.max(0, work.readyAt - now);
export const workMs = (r: StationRecipe, b?: Bonuses): number => cookMsScaled(r.ms, b);

/** What this player can make at a station, in data order (a dish only when its recipe is known). */
export const stationRecipes = (kind: StationKind, who?: RecipeKnower): StationRecipe[] =>
  STATION_RECIPES.filter((r) => r.station === kind && (!r.dish || knowsRecipe(who, r.makes)));

export function workInputs(r: StationRecipe, qty: number): Partial<Record<MaterialId, number>> {
  return Object.fromEntries(Object.entries(r.inputs).map(([id, n]) => [id, n * qty])) as Partial<Record<MaterialId, number>>;
}

/** How many portions the bag allows, 0 to max. */
export function maxWork(materials: Partial<Record<MaterialId, number>>, r: StationRecipe, max: number): number {
  return Math.min(max, ...(Object.entries(r.inputs) as [MaterialId, number][]).map(([id, n]) => Math.floor((materials[id] ?? 0) / n)));
}

const withWorks = (state: GameState, works: Work[]): GameState => ({ ...state, tavern: { ...state.tavern, works } });

/** Starts a batch on an empty station: the inputs leave the bag. Null = refused (no such station there, in use, wrong or unknown recipe, bad count, too little in the bag). */
export function startWork(state: GameState, uid: number, recipe: string, qty: number, at: number): GameState | null {
  const r = stationRecipe(recipe);
  const b = bonusesOf(state.player);
  if (!r || !Number.isInteger(qty) || qty < 1 || qty > stoveBatchMaxOf(b)) return null;
  if (stationAt(state, uid) !== r.station || workOf(state.tavern.works, uid) || (r.dish && !knowsRecipe(state.player, r.makes))) return null;
  const used = Object.fromEntries(Object.entries(workInputs(r, qty)).map(([id, n]) => [id, -n!]));
  const paid = applyChange(state, { reason: 'cook', materials: used, note: `${r.station} ${qty} x ${r.makes}` }, at);
  return paid && withWorks(paid, [...paid.tavern.works, { uid, recipe, qty, readyAt: at + workMs(r, b) }]);
}

/** Collects a ready batch into the bag; the station is empty again. Null = nothing ready there. */
export function collectWork(state: GameState, uid: number, at: number): { state: GameState; item: MaterialId; qty: number } | null {
  const work = workOf(state.tavern.works, uid);
  const r = work && stationRecipe(work.recipe);
  if (!work || !r || !workReady(work, at) || stationAt(state, uid) !== r.station) return null;
  const done = takeBatch(state, work, r, at);
  return done && { state: done, item: r.makes, qty: work.qty };
}

/** A ready batch goes into the bag (a dish gives its cooking xp). */
function takeBatch(state: GameState, work: Work, r: StationRecipe, at: number): GameState | null {
  const got = applyChange(state, { reason: 'cook', materials: { [r.makes]: work.qty }, note: `collected ${work.qty} x ${r.makes}` }, at);
  if (!got) return null;
  const done = withWorks(got, got.tavern.works.filter((w) => w.uid !== work.uid));
  return r.dish ? grantXp(done, { t: 'cook', dishes: work.qty }, at) : done;
}

/**
 * A batch whose station is gone gives its ingredients back (one that is ready: what it made): a sold piece, or something put in front of the oven in the wall. A piece in the bag keeps
 * its batch, like a stove (cooking.ts returnOrphanCooks). Run it when the items change.
 */
export function returnOrphanWorks(state: GameState, at: number): GameState {
  let next = state;
  for (const work of state.tavern.works ?? []) { // the migrations before SAVE 75 come here with a tavern that has no list yet
    if (work.uid === OVEN_UID ? stationAt(state, OVEN_UID) !== null : state.items.some((i) => i.uid === work.uid)) continue;
    const r = stationRecipe(work.recipe);
    if (!r) continue; // a recipe of a newer build stays as it is
    if (workReady(work, at)) {
      next = takeBatch(next, work, r, at) ?? next;
      continue;
    }
    const inputs = workInputs(r, work.qty);
    const back = applyChange(next, { reason: 'cook', materials: inputs, notFound: inputs, note: `station gone: ${r.makes}` }, at);
    if (back) next = withWorks(back, back.tavern.works.filter((w) => w.uid !== work.uid));
  }
  return next;
}
