import { CELLAR_PARTY_DAY, COOK_MS, GUEST_TASTE_EVERY } from './config.ts';
import { getDrinkType, getFoodType, getMaterialType, isDrinkId, isFoodId, isMaterialId } from './materials.ts';
import { menuFamily } from './houseBonus.ts';
import { RECIPE_PAGES, knowsRecipe, recipesOn, recipeTastes, type RecipeKnower, type Taste } from './recipeKnown.ts';
import { REGULARS, regularVisits, regularWish, type Regular } from './regulars.ts';
import { WEEKDAY_NAMES, weekdayOf } from './regularEvenings.ts';
import type { Guest } from './tavern.ts';
import { servedKey } from './seen.ts';
import type { SeenMap } from './types.ts';

export function brewFans(id: string, seen?: SeenMap): string {
  const fan = REGULARS.find(r => r.age && regularWish(r, id) === 'fav' && (!seen || regularVisits(seen, r.id)));
  return fan ? `${fan.name.split(' ')[0]} likes it ${fan.age}` : '';
}

export function regularPalate(reg: Regular): string {
  return [reg.flavour && reg.flavour + ' food', reg.age && reg.age + ' drinks'].filter(Boolean).join(' · ');
}

export function cellarPartyLine(at: number): string {
  const day = weekdayOf(at) === CELLAR_PARTY_DAY ? 'Today' : WEEKDAY_NAMES[CELLAR_PARTY_DAY];
  return `${day} · Groups prefer aged drinks or better.`;
}

const tastes: Record<Guest['kind'], Taste> = { hurried: 'fresh', chatty: 'sweet', browser: 'smoky' };

// Ordinary guests only. Never reserve stock ahead of the normal order, or hold up a group on an empty tap.
export function guestPreference<T extends { id: string }>(guest: Pick<Guest, 'id' | 'kind'>, pool: readonly T[], group: boolean, at: number) {
  if (group && weekdayOf(at) === CELLAR_PARTY_DAY) {
    const offers = pool.filter(o => isDrinkId(o.id) && getDrinkType(o.id).tier);
    if (offers.length) return { offers, line: 'Something from the cellar for our table!' };
  }
  if (Math.abs(guest.id) % GUEST_TASTE_EVERY !== 0) return null;
  const taste = tastes[guest.kind];
  const offers = pool.filter(o => recipeTastes(o.id).includes(taste));
  return offers.length ? { offers, line: `Something ${taste}, please!` } : null;
}

export function familyClue(id: string, player: RecipeKnower): string | undefined {
  if (!recipesOn()) return;
  return RECIPE_PAGES.find(p => p.way === 'regular' && p.from === id && !knowsRecipe(player, p.id))?.hint;
}

export function tasteThanks(reg: Regular, item: string, seen: SeenMap): string | undefined {
  if (!isFoodId(item) || !reg.flavour || !recipeTastes(item).includes(reg.flavour)) return;
  return seen[servedKey(item)]?.count === 1
    ? `${getMaterialType(item).name}! Just how I like it.`
    : `Just ${reg.flavour} enough for me!`;
}

/** A description of what can actually be ordered. Tiers and variants never pad the count. */
export function menuStyle(rows: readonly { id: string; stock: number; on: boolean }[]): string {
  const ids = rows.filter(r => r.on && r.stock > 0).map(r => r.id);
  if (new Set(ids.map(menuFamily)).size < 2) return '';
  const drinks = ids.filter(isDrinkId).map(getDrinkType);
  const dishes = ids.filter(isFoodId).map(getFoodType);
  if (drinks.some(d => d.tier === 'vintage' || d.tier === 'reserve')) return 'Cellar selection';
  if (!dishes.length || !drinks.length) return '';
  if (dishes.some(f => Object.keys(f.inputs).some(i => isMaterialId(i) && getMaterialType(i).group === 'fish'))
    && drinks.some(d => recipeTastes(d.id).includes('fresh'))) return 'Catch of the day';
  if (dishes.some(f => recipeTastes(f.id).includes('hearty')) && drinks.some(d => d.id.includes('stout'))) return 'Hearty suppers';
  if (dishes.every(f => (f.cookMs ?? COOK_MS[f.rank]) <= COOK_MS.common) && drinks.every(d => d.rank === 'common' && !d.tier)) return 'Quick bites';
  return '';
}
