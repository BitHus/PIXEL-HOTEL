// K1 slices 1 + 2: the HOUSE BONUS (docs/PLAN-TAVERN-DEEP.md "One shared house bonus"; owner 30 Nov, OWNER-DECISIONS Q1).
// Per sale: extra = min(menu variety + seat comfort, max(HOUSE_BONUS_MIN_CAP, floor(price x HOUSE_BONUS_PRICE_SHARE))), whole gems.
// It is added to GuestOrder.coins when the order is made (guests.ts stepTavern + catchUpTavern); price, price faces and menu history stay.
// Bonuses only add, nothing is ever taken away. Pure.

import { HOUSE_BONUS_MIN_CAP, HOUSE_BONUS_PRICE_SHARE, MENU_BREADTH_FREE, MENU_BREADTH_MAX, MENU_BREADTH_PER } from './config.ts';
import { getDrinkType, isDrinkId } from './materials.ts';
import { menuFamilyOf } from './slotRecipes.ts';

/**
 * The menu family of a drink or dish: a ripened drink (aged, vintage, reserve) counts as its plain drink, and every free-slot variant of one
 * template (slotRecipes.ts, e.g. root pot with turnip or with carrot) counts once.
 */
export function menuFamily(id: string): string {
  if (isDrinkId(id)) return getDrinkType(id).baseId ?? id;
  return menuFamilyOf(id);
}

/** How many DIFFERENT things (menu families) the ids hold. */
export function menuBreadth(ids: readonly string[]): number {
  return new Set(ids.map(menuFamily)).size;
}

/** Slice 1: the variety gems per sale for a breadth (MENU_BREADTH_PER for each family past MENU_BREADTH_FREE, at most MENU_BREADTH_MAX). */
export function menuBonus(breadth: number): number {
  return Math.min(MENU_BREADTH_MAX, Math.max(0, breadth - MENU_BREADTH_FREE) * MENU_BREADTH_PER);
}

/** The most the house bonus may add to one sale at this price. */
export function houseBonusCap(price: number): number {
  return Math.max(HOUSE_BONUS_MIN_CAP, Math.floor(price * HOUSE_BONUS_PRICE_SHARE));
}

export interface HouseBonus {
  /** G4 REGULARS: the regular's favourite / taste part that was paid (after the cap; paid last, so it never adds past it). Absent = 0. */
  regular?: number;
  /** The variety part that was paid (after the cap). */
  menu: number;
  /** The seat part that was paid (after the cap; the cap takes from the seat part last). */
  seat: number;
  total: number;
}

/** The house bonus of one sale: variety + seat gems (+ a regular's part, G4), together capped by the price. */
export function houseBonus(price: number, menu: number, seat: number, regular = 0): HouseBonus {
  const total = Math.min(Math.max(0, menu) + Math.max(0, seat) + Math.max(0, regular), houseBonusCap(price));
  const m = Math.min(Math.max(0, menu), total);
  const st = Math.min(Math.max(0, seat), total - m);
  const r = total - m - st;
  return r > 0 ? { regular: r, menu: m, seat: st, total } : { menu: m, seat: st, total };
}

/** The house bonus of an order: the breadth of what guests can order now (the ordered thing included), plus the seat's gems (+ a regular's part). */
export function orderHouseBonus(offerIds: readonly string[], item: string, price: number, seatGems: number, regularGems = 0): HouseBonus {
  return houseBonus(price, menuBonus(menuBreadth([...offerIds, item])), seatGems, regularGems);
}

/** What the Menu panel says about variety, e.g. "Variety: 4 things, +2 gems a guest (add 1 for +3)". */
export function varietyLine(breadth: number): string {
  const now = menuBonus(breadth);
  const things = `${breadth} ${breadth === 1 ? 'thing' : 'things'}`;
  if (now >= MENU_BREADTH_MAX) return `Variety: ${things}, +${now} coins a guest (the most)`;
  const next = Math.min(MENU_BREADTH_MAX, now + MENU_BREADTH_PER);
  if (now === 0) return `Variety: ${things}, add ${MENU_BREADTH_FREE + 1 - breadth} for +${next} a guest`;
  return `Variety: ${things}, +${now} ${now === 1 ? 'coin' : 'coins'} a guest (add 1 for +${next})`;
}

/** The variety line for the Menu panel rows: what guests can order now (on and in stock), families counted once. */
export function menuVarietyLine(rows: readonly { id: string; on: boolean; stock: number }[]): string {
  return varietyLine(menuBreadth(rows.filter((r) => r.on && r.stock > 0).map((r) => r.id)));
}
