// WHAT IS IT FOR (R21-LOOP-3, 27 Dec): the one short line a find gets the first time: the first thing it makes, or 'to show'. Pure lookups
// over the same data as the item card's 'Used in' (itemLinks.ts, recipeBookModel.ts). Shown by three/game/findUse3d.ts and the catch card.
import { BIG_CATCH_KEEPSAKE, FORGE, RECIPES, STATION_RECIPES, getMaterialType, isMaterialId, rankOf, rareFindPiece, recipesOn, type MaterialId } from '@pixel-hotel/shared';
import { itemLinks, itemName } from './itemLinks.ts';
import { makesWith } from './recipeBookModel.ts';

export type FindCook = Parameters<typeof makesWith>[1];

/** The easiest workshop recipe that uses `id`: few and common other things first (wood: a stool before a throne). */
function simplestRecipe(id: string): string | null {
  let best: { makes: string; hard: number; total: number } | null = null;
  for (const r of RECIPES) {
    if (!(id in r.inputs)) continue;
    const others = Object.keys(r.inputs).filter((k) => k !== id);
    const hard = others.reduce((n, k) => n + (rankOf(k) === 'common' ? 1 : 3), 0);
    const total = Object.values(r.inputs).reduce<number>((a, n) => a + (n ?? 0), 0);
    if (!best || hard < best.hard || (hard === best.hard && total < best.total)) best = { makes: r.makes, hard, total };
  }
  return best?.makes ?? null;
}

/**
 * 'for Carrot soup', 'grows into Turnip', 'to show'; null = nothing to say (a dish, a ticket, furniture). `who` = what the player can cook: a
 * recipe not learned yet is never named, and a splice not found yet neither.
 */
export function findUse(id: string, who: FindCook): string | null {
  if (!isMaterialId(id)) return null;
  const { group } = getMaterialType(id as MaterialId);
  if (group === 'food' || group === 'drink') return null;
  const star = rareFindPiece(id);
  if (star) return `for ${itemName(star)}`;
  const uses = itemLinks(id).usedIn.filter((l) => !l.discovery);
  if (group === 'seed') {
    const grown = uses.find((l) => l.note === 'Grows into');
    return grown ? `grows into ${grown.text}` : 'plant it on your land';
  }
  const kitchen = makesWith(id, who);
  if (kitchen?.pages[0]) return `for ${kitchen.pages[0].name}`;
  const bar = FORGE.smelting.find((s) => s.ore === id)?.bar;
  const worked = STATION_RECIPES.find((s) => !s.dish && id in s.inputs)?.makes;
  const makes = bar ?? worked ?? simplestRecipe(id);
  if (makes) return `for ${itemName(makes)}`;
  const other = uses.find((l) => !l.kitchen);
  if (other) return `for ${other.text}`;
  if (kitchen && recipesOn()) return 'for a recipe you can still learn';
  if (group === 'block') return 'for building';
  return group === 'fish' || group === 'thing' || id === BIG_CATCH_KEEPSAKE ? 'to show' : null;
}

/** A Book entry younger than this (ms) is the find itself (the bag is filled before the chip shows). */
const JUST_FOUND_MS = 15_000;

/** Never held before, or only since a moment ago. */
export function isFirstFind(entry: { firstSeenAt: number } | undefined, now: number): boolean {
  return !entry || now - entry.firstSeenAt < JUST_FOUND_MS;
}

/** Finds that had their line (or need none) since the page opened. */
const told = new Set<string>();

/** True the first time this id is asked for; from then on it counts as told. */
export function tellOnce(id: string): boolean {
  if (told.has(id)) return false;
  told.add(id);
  return true;
}
