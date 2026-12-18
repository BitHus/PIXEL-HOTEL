// M5 ORE CART (docs/PLAN-DEPTH-14DEC.md Mine M5; owner 14 Dec: the mine felt boring, deepen the loop). Pure: no rng, no clock.
// - Every ORE_CART_EVERY-th CAVE depth (3, 6, 9: the depth just above a lift landing) has an ore cart by the ladder. Going DEEPER from
//   there sends the whole run bag up safe: step.ts deeper() moves the bag (and the floor's drops) into DungeonRun.banked, the same
//   banked bag the crypt boss uses. A later carry-out (0 hp: half of each CARRIED ore lost) never touches it, and the bag is empty again
//   for the next depths, so a long visit is no longer capped by 12 slots. The choice it gives: push on to the next cart, or climb out now.
// - It only MOVES what you carry: nothing is added, so no new faucet (no gems, gold or ore of its own). Leaving banks everything anyway,
//   so the last depth has no cart. Old dig runs (no dig.cave) have none. Kill switch ORE_CART_ENABLED.

import { ORE_CART_ENABLED, ORE_CART_EVERY } from '../config.ts';
import type { DungeonRun, RunBag } from './run.ts';

/** True when `depth` is an ore cart depth: a multiple of ORE_CART_EVERY with a deeper depth below it. */
export function isCartDepth(depth: number, maxFloors: number, on: boolean = ORE_CART_ENABLED): boolean {
  return on && ORE_CART_EVERY > 0 && depth > 0 && depth % ORE_CART_EVERY === 0 && depth < maxFloors;
}

/** The first cart depth at or below `depth` (this one included), or null (switched off, or none left before the last depth). */
export function nextCartDepth(depth: number, maxFloors: number, on: boolean = ORE_CART_ENABLED): number | null {
  if (!on || ORE_CART_EVERY <= 0) return null;
  const d = Math.max(1, Math.ceil(depth / ORE_CART_EVERY)) * ORE_CART_EVERY;
  return isCartDepth(d, maxFloors, on) ? d : null;
}

/** True when going deeper from this run's floor sends the bag up (a cave floor at a cart depth). */
export function cartBanksHere(r: Pick<DungeonRun, 'floor' | 'maxFloors' | 'dig'>, on: boolean = ORE_CART_ENABLED): boolean {
  return r.dig?.cave === true && isCartDepth(r.floor, r.maxFloors, on);
}

/** How many things a bag holds: every material counted, one per other slot (gems and gold not counted). */
export function bagThings(bag: RunBag): number {
  return bag.slots.reduce((n, s) => n + (s.kind === 'material' ? s.qty : 1), 0);
}

/** The HUD word for the depth line: 'ore cart here' on a cart depth, 'cart at depth N' above one, null when no cart lies ahead. */
export function cartLabel(r: Pick<DungeonRun, 'floor' | 'maxFloors' | 'dig'>, on: boolean = ORE_CART_ENABLED): string | null {
  if (r.dig?.cave !== true) return null;
  const next = nextCartDepth(r.floor, r.maxFloors, on);
  if (next === null) return null;
  return next === r.floor ? 'ore cart here' : `cart at depth ${next}`;
}
