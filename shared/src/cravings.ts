// K1 slice 6: WEEKLY CRAVINGS, shown ahead (docs/PLAN-TAVERN-DEEP.md slice 6; owner 30 Nov Q11 = the recommendation).
// Every week guests crave one drink and one dish. A pure seeded rotation of week indexes (hash as in questBoard.ts): each full cycle of a pool
// uses every item once, so every craving comes round again. The chalkboard shows this week and the next two (no countdown, nothing is missed).
// Weeks start Monday 00:00 UTC (the tavern step has no time zone; the board and the rule use the same clock). From renown rank CRAVING_FROM_RANK:
// a craved sale pays CRAVING_BONUS of the price more (rounded, at least 1, outside the house-bonus cap) and with CRAVING_WANT_CHANCE a guest wants
// a craved thing first (the rng is only used when one is on the menu). Pure.

import { CRAVING_BONUS, CRAVING_FROM_RANK, CRAVING_TASTE_EVERY, CRAVING_TASTES, CRAVING_WANT_CHANCE, CRAVING_WEEKS_SHOWN, FARM_ORDER_ENABLED, WEIGH_IN_ENABLED } from './config.ts';
import { farmBoxOf } from './farmOrders.ts';
import { weighInTarget } from './weighIn.ts';
import { menuFamily } from './houseBonus.ts';
import { CROP_TYPES, DRINK_TYPES, FIXED_FOOD_TYPES, FOOD_TYPES } from './materials.ts';
import { isNewRecipe, knowsRecipe, recipesOn, recipeTastes, type RecipeKnower, type Taste } from './recipeKnown.ts';
import { slotShadowed } from './slotRecipes.ts';
import { renownRankOf } from './renown.ts';
import type { MenuOffer } from './tavern.ts';
import type { Rng } from './types.ts';

const DAY_MS = 86_400_000;
const WEEK_MS = 7 * DAY_MS;
/** 1970-01-01 was a Thursday: the first Monday is 4 days later. */
const FIRST_MONDAY_MS = 4 * DAY_MS;

/** The week index (0 = the week of Monday 5 Jan 1970, UTC) of a time. Monday 00:00 UTC starts a week. */
export function weekIndexOf(atMs: number): number {
  return Math.floor((atMs - FIRST_MONDAY_MS) / WEEK_MS);
}

/** The Monday 00:00 UTC (ms) a week index starts. */
export function weekStartMs(week: number): number {
  return FIRST_MONDAY_MS + week * WEEK_MS;
}

const PLAIN_CROPS = new Set(CROP_TYPES.filter((c) => !c.spliceOnly).map((c) => c.id as string));
const fromPlainCrops = (inputs: Partial<Record<string, number>>): boolean => Object.keys(inputs).every((id) => PLAIN_CROPS.has(id));

/** The craving pools: plain base drinks (no aged tier) and fixed dishes made only from plain (non-splice) crops, in data order.
 *  The recipes of SAVE 74 stay out: the rotation of every old week stays what it was (a taste week can ask for them). */
export const CRAVING_DRINKS: readonly string[] = DRINK_TYPES.filter((d) => d.tier === undefined && !isNewRecipe(d.id) && fromPlainCrops(d.inputs)).map((d) => d.id);
export const CRAVING_DISHES: readonly string[] = FIXED_FOOD_TYPES.filter((f) => !isNewRecipe(f.id) && fromPlainCrops(f.inputs)).map((f) => f.id);

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** One cycle of a pool in a seeded order (every item once). */
function cycleOrder(pool: readonly string[], salt: string, cycle: number): string[] {
  return pool
    .map((id) => ({ id, k: hash(`${salt}|${cycle}|${id}`) }))
    .sort((a, b) => a.k - b.k || (a.id < b.id ? -1 : 1))
    .map((x) => x.id);
}

/** A cycle's order that never starts with the item the cycle before ended with (no craving two weeks running across a cycle edge). */
function cycleNoRepeat(pool: readonly string[], salt: string, cycle: number): string[] {
  const order = cycleOrder(pool, salt, cycle);
  if (order.length < 2) return order;
  const prev = cycleOrder(pool, salt, cycle - 1);
  if (order[0] === prev[prev.length - 1]) [order[0], order[1]] = [order[1]!, order[0]!];
  return order;
}

/** The week's thing, or the next one in the cycle this player can make (a start recipe is in each pool, so there always is one). */
function pick(pool: readonly string[], salt: string, week: number, ok: (id: string) => boolean): string {
  const n = pool.length;
  const cycle = Math.floor(week / n);
  const order = cycleNoRepeat(pool, salt, cycle);
  const from = week - cycle * n;
  return [...order.slice(from), ...order.slice(0, from)].find(ok) ?? order[from]!;
}

export interface WeekCravings {
  week: number;
  /** Monday 00:00 UTC of the week (ms). */
  startMs: number;
  drink: string;
  dish: string;
  /** LEARNING RECIPES: a taste week, guests crave every dish with this taste (`dish` is one of them this player can make). */
  taste?: Taste;
}

/** The dish recipes a player can make with a taste. */
const tasty = (taste: Taste, who?: RecipeKnower): string[] => FOOD_TYPES.filter(f => recipeTastes(f.id).includes(taste) && knowsRecipe(who, f.id)).map(f => f.id);

/** On the taste-week cadence, when there's no broad taste wish, one local alternative
 * counts towards the same craving. Keep the full seeded rotation on the board. */
export function seasonalAlternative(c: WeekCravings, who?: RecipeKnower): string | undefined {
  if (c.taste || c.week % CRAVING_TASTE_EVERY !== 0) return;
  const harvest = (c.week / CRAVING_TASTE_EVERY) % 2 === 0;
  if (harvest ? !FARM_ORDER_ENABLED : !WEIGH_IN_ENABLED) return;
  const ingredients = harvest ? Object.keys(farmBoxOf(c.week).ask) : [weighInTarget(c.week).id];
  const dishes = FOOD_TYPES.filter(f => f.id !== c.dish && !f.at && !isNewRecipe(f.id)
    && (!harvest || fromPlainCrops(f.inputs)) && ingredients.some(id => Object.hasOwn(f.inputs, id))
    && knowsRecipe(who, f.id) && !slotShadowed(f.id));
  return dishes.length ? dishes[Math.abs(c.week) % dishes.length]!.id : undefined;
}

/** The craved drink and dish of a week index: only things this player can make. Pure: the same week and the same recipes give the same pair. */
export function cravings(week: number, who?: RecipeKnower): WeekCravings {
  const ok = (id: string): boolean => knowsRecipe(who, id);
  const plain = { week, startMs: weekStartMs(week), drink: pick(CRAVING_DRINKS, 'drink', week, ok), dish: pick(CRAVING_DISHES, 'dish', week, ok) };
  if (!recipesOn() || week % CRAVING_TASTE_EVERY !== 0) return plain;
  const taste = CRAVING_TASTES[Math.floor(week / CRAVING_TASTE_EVERY) % CRAVING_TASTES.length]!;
  // A fixed dish, so its name can stand on the board.
  const ids = tasty(taste, who);
  const dish = FIXED_FOOD_TYPES.find((f) => ids.includes(f.id));
  return dish ? { ...plain, dish: dish.id, taste } : plain;
}

/** The chalkboard: this week and the next ones (CRAVING_WEEKS_SHOWN in all). */
export function cravingBoard(atMs: number, weeks = CRAVING_WEEKS_SHOWN, who?: RecipeKnower): WeekCravings[] {
  const now = weekIndexOf(atMs);
  return Array.from({ length: weeks }, (_, i) => cravings(now + i, who));
}

/** True when the tavern's renown has opened cravings. */
export function cravingsOpen(renown: number | undefined): boolean {
  return renownRankOf(renown ?? 0) >= CRAVING_FROM_RANK;
}

/** The craved ids that count NOW for a tavern (empty before rank CRAVING_FROM_RANK). */
export function activeCravings(renown: number | undefined, atMs: number, who?: RecipeKnower): string[] {
  if (!cravingsOpen(renown)) return [];
  const c = cravings(weekIndexOf(atMs), who);
  if (c.taste) return [c.drink, ...tasty(c.taste, who)];
  const alternative = seasonalAlternative(c, who);
  return alternative ? [c.drink, c.dish, alternative] : [c.drink, c.dish];
}

/** True when an id (a ripened drink counts as its plain drink) is one of the craved ids. */
export function isCraved(id: string, craved: readonly string[]): boolean {
  return craved.length > 0 && (craved.includes(id) || craved.includes(menuFamily(id)));
}

/** The craving pay of one sale at this price: CRAVING_BONUS of the price, rounded, at least 1 (0 when not craved). */
export function cravingBonus(price: number, craved: boolean): number {
  return craved && price > 0 ? Math.max(1, Math.round(price * CRAVING_BONUS)) : 0;
}

/** With CRAVING_WANT_CHANCE a guest looks only at the craved offers (the rng is used ONLY when one is offered, so seeds without cravings stay the same). */
export function cravingOffers(offers: readonly MenuOffer[], craved: readonly string[], rng: Rng): readonly MenuOffer[] {
  if (craved.length === 0) return offers;
  const want = offers.filter((o) => isCraved(o.id, craved));
  if (want.length === 0) return offers;
  return rng() < CRAVING_WANT_CHANCE ? want : offers;
}
