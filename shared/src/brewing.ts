// Brewing (step 9t): a brewing barrel (FurnitureType.brews) turns crops into mugs of a drink in
// real time (recipes in shared/data/drinks.json). Pure: the time is passed in. A brew only keeps
// the barrel's uid and the time it is ready, so it goes on while the game is closed and survives a
// save and reload. Crops in and mugs out go through applyChange (ledger reason 'brew').

import { knowsRecipe, type RecipeKnower } from './recipeKnown.ts';
import { noteFirstBrew, pacedBrewMs } from './firstBrew.ts';
import { getFurnitureType } from './furniture.ts';
import type { GameState } from './gameState.ts';
import { applyChange } from './ledger.ts';
import { grantXp } from './xp.ts';
import { bonusesOf, brewMsScaled, brewMugsOf, inputsKept, inputsSpent } from './skillRules.ts';
import type { Bonuses } from './stats.ts';
import { inRooms, kitchenRoomIds } from './workRooms.ts';
import { DRINK_TYPES, getDrinkType, isBaseDrinkId } from './materials.ts';
import type { DrinkId, FurnitureItem, MaterialId } from './types.ts';

/** What is in a barrel: the drink and when it is ready (ms, the same clock as `now`). */
export interface Brew {
  barrelUid: number;
  drink: DrinkId;
  readyAt: number;
  /** PACE 23 Dec: the full length (ms) when it was one of the short first brews (firstBrew.ts); absent = brewMs. For the progress marks only. */
  ms?: number;
  /** Thrifty cook: the inputs that stayed in the bag, so a refund never pays them twice. Missing = none (also every batch of an older save: a full refund). */
  kept?: Partial<Record<MaterialId, number>>;
}

/** How long a drink takes, ms. */
export function brewMs(drink: DrinkId, b?: Bonuses): number {
  return brewMsScaled(getDrinkType(drink).minutes * 60_000, b); // Brew sense
}

/** How long a brew started NOW takes this player (the first brews of a new save are short: firstBrew.ts). */
export function brewMsNow(state: { player: Pick<GameState['player'], 'seen' | 'staged'>; tavern: { renown?: number } }, drink: DrinkId, b?: Bonuses): number {
  return pacedBrewMs(brewMs(drink, b), { drink, seen: state.player.seen, staged: state.player.staged, renown: state.tavern.renown ?? 0 });
}

/** The full length of a running brew. */
export function brewLengthMs(brew: Brew, b?: Bonuses): number {
  return brew.ms ?? brewMs(brew.drink, b);
}

export function brewOf(brews: readonly Brew[], barrelUid: number): Brew | undefined {
  return brews.find((b) => b.barrelUid === barrelUid);
}

export function brewReady(brew: Brew, now: number): boolean {
  return now >= brew.readyAt;
}

/** ms until the brew is ready (0 when ready). */
export function brewReadyInMs(brew: Brew, now: number): number {
  return Math.max(0, brew.readyAt - now);
}

/** The barrels placed in the tavern, in uid order. */
export function barrels(items: readonly FurnitureItem[], roomId: number | readonly number[]): FurnitureItem[] {
  return items.filter((i) => inRooms(i.roomId, roomId) && getFurnitureType(i.typeId).brews === true).sort((a, b) => a.uid - b.uid);
}

function placedBarrel(state: GameState, uid: number): FurnitureItem | undefined {
  return barrels(state.items, kitchenRoomIds(state)).find((i) => i.uid === uid);
}

function withBrews(state: GameState, brews: Brew[]): GameState {
  return { ...state, tavern: { ...state.tavern, brews } };
}

/**
 * Starts a brew in an empty barrel that stands in the tavern: the crops leave the bag. Null if it
 * is not such a barrel, it is in use, it is not a drink, or the crops are short.
 */
export function startBrew(state: GameState, barrelUid: number, drink: string, at: number, rng?: () => number, eventOpen = false): GameState | null {
  if (!isBaseDrinkId(drink) || !knowsRecipe(state.player, drink) || !placedBarrel(state, barrelUid) || brewOf(state.tavern.brews, barrelUid)) return null;
  const type = getDrinkType(drink);
  // EV3-1: an event recipe (drinks.json `event`) brews only while its event runs (the caller passes events/midwinter.ts recipeOpen).
  if (type.event !== undefined && !eventOpen) return null;
  const used: Partial<Record<MaterialId, number>> = {};
  for (const [id, n] of Object.entries(type.inputs) as [MaterialId, number][]) {
    if ((state.player.materials[id] ?? 0) < n) return null;
    used[id] = -n;
  }
  // Thrifty cook: a unit of the crops is kept with the skill's chance (only with an rng and the skill).
  const b = bonusesOf(state.player);
  const kept = rng ? inputsKept(type.inputs, b, rng) : {};
  for (const [id, n] of Object.entries(kept)) used[id as MaterialId] = (used[id as MaterialId] ?? 0) + n;
  const paid = applyChange(state, { reason: 'brew', materials: used, note: `brewing ${drink}` }, at);
  if (!paid) return null;
  const ms = brewMsNow(state, drink, b);
  const seen = noteFirstBrew({ drink, seen: paid.player.seen, staged: paid.player.staged, renown: paid.tavern.renown ?? 0 }, at);
  const noted = seen === paid.player.seen ? paid : { ...paid, player: { ...paid.player, seen } };
  return withBrews(noted, [...noted.tavern.brews, { barrelUid, drink, readyAt: at + ms, ...(ms < brewMs(drink, b) ? { ms } : {}), ...(Object.keys(kept).length > 0 ? { kept } : {}) }]);
}

/** Collects the mugs of a ready brew into the bag; the barrel is empty again. Null if not ready. */
export function collectBrew(state: GameState, barrelUid: number, at: number): { state: GameState; drink: DrinkId; mugs: number } | null {
  const brew = brewOf(state.tavern.brews, barrelUid);
  if (!brew || !brewReady(brew, at) || !placedBarrel(state, barrelUid)) return null;
  const mugs = brewMugsOf(getDrinkType(brew.drink).mugs, bonusesOf(state.player)); // Extra mug
  const got = applyChange(state, { reason: 'brew', materials: { [brew.drink]: mugs }, note: `collected ${brew.drink}` }, at);
  if (!got) return null;
  return { state: grantXp(withBrews(got, got.tavern.brews.filter((b) => b.barrelUid !== barrelUid)), { t: 'brew' }, at), drink: brew.drink, mugs };
}

/**
 * A brew whose barrel the player no longer owns (it was sold at the stall) gives the crops it used back.
 * A barrel in the bag keeps its brew. Run it when the items change.
 */
export function returnOrphanBrews(state: GameState, at: number): GameState {
  let next = state;
  for (const brew of state.tavern.brews) {
    if (state.items.some((i) => i.uid === brew.barrelUid)) continue;
    const inputs = inputsSpent(getDrinkType(brew.drink).inputs, brew.kept);
    const r = applyChange(next, { reason: 'brew', materials: inputs, notFound: inputs, note: `barrel gone: ${brew.drink}` }, at);
    if (r) next = withBrews(r, r.tavern.brews.filter((b) => b.barrelUid !== brew.barrelUid));
  }
  return next;
}

export interface BrewInputRow {
  id: MaterialId;
  need: number;
  have: number;
  short: boolean;
}

export interface BrewCard {
  id: DrinkId;
  inputs: BrewInputRow[];
  minutes: number;
  mugs: number;
  /** The value of one mug. */
  value: number;
  /** All inputs are in the bag. */
  can: boolean;
}

/** One card per drink recipe for the Brewing panel: inputs with what the player owns, time, mugs, value. Event recipes only with `eventOpen` (EV3-1). */
export function brewCards(materials: Partial<Record<MaterialId, number>>, eventOpen = false, who?: RecipeKnower): BrewCard[] {
  return DRINK_TYPES.filter((d) => (d.event === undefined || eventOpen) && knowsRecipe(who, d.id)).map((d) => {
    const inputs = (Object.entries(d.inputs) as [MaterialId, number][]).map(([id, need]) => {
      const have = materials[id] ?? 0;
      return { id, need, have, short: have < need };
    });
    return { id: d.id, inputs, minutes: d.minutes, mugs: d.mugs, value: d.baseValue, can: inputs.every((i) => !i.short) };
  });
}

/**
 * I2 FIRST 10 MINUTES: the guide's brew step never dead-ends. The starter crops (START_CROPS) are exactly one root ale brew, but the stove
 * offers roasted turnip and roast potato from the same bag, so a player who cooks first could not brew at all. When the brew step is up,
 * nothing can be brewed and no barrel is busy, this tops the bag up to one root ale brew ONCE per save (ledger reason 'start', note
 * 'tutorial brew'). Null = nothing to give.
 */
export const TUTORIAL_BREW_NOTE = 'tutorial brew';
export function tutorialBrewSupplies(state: GameState, at: number): GameState | null {
  if (state.tavern.brews.length > 0) return null;
  if (brewCards(state.player.materials, false, state.player).some((c) => c.can)) return null;
  if (state.ledger.some((e) => e.note === TUTORIAL_BREW_NOTE)) return null;
  const need: Partial<Record<MaterialId, number>> = {};
  for (const [id, n] of Object.entries(getDrinkType('root_ale').inputs) as [MaterialId, number][]) {
    const short = n - (state.player.materials[id] ?? 0);
    if (short > 0) need[id] = short;
  }
  return applyChange(state, { reason: 'start', materials: need, note: TUTORIAL_BREW_NOTE }, at);
}
