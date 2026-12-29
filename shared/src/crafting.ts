// Crafting crypt furniture and styles from materials (brief section 10), recipes in
// shared/data/recipes.json. A recipe that makes a style unlocks it forever. Goes through the
// ledger (reason 'craft'); fails (null) without all ingredients.
// SH1 + SH4 (3 Dec): a recipe can also make a stackable ITEM (makesKind 'material': the dyes and the stained glass blocks of the
// Workshop's Dye tub tab, station 'dye'), `qty` of them per craft, in the SAME ledger entry that takes the inputs.

import recipeData from '../data/recipes.json';
// MI-1 SNUG BEDCHAMBER: its 4 workshop pieces in their own file (shared/data/recipesBedchamber.json).
import bedchamberRecipes from '../data/recipesBedchamber.json';
// MI-4 FLOORS AND WALLS (8 style recipes, Crafting tab) + MI-5 MINER'S LODGE (12 carpentry pieces): shared/data/recipesMinerLodge.json.
import minerLodgeRecipes from '../data/recipesMinerLodge.json';
// MI-7 FISHER'S REST (12 carpentry pieces from flotsam): shared/data/recipesFishersRest.json.
import fishersRestRecipes from '../data/recipesFishersRest.json';
// MI-14 BARD'S CORNER (5 carpentry pieces: drum, lute stand, whistle rack, stage curtain, applause bell): shared/data/recipesBardsCorner.json.
import bardsCornerRecipes from '../data/recipesBardsCorner.json';
// MI-11 GARDEN AND BARN (8 carpentry pieces: fence, bird bath, tool rack, bee skep, sundial, garden well, pumpkin scarecrow, rose arch).
import gardenBarnRecipes from '../data/recipesGardenBarn.json';
// MI-13 PRESSED BLOOMS (19 wall frames: 1 of the crop, glass 1, wood 1).
import bloomsRecipes from '../data/recipesBlooms.json';
// MI-15 HEARTH SUPPER (4 carpentry pieces: pewter plate rack, copper kettle, mulling cauldron, ember punch bowl).
import hearthSupperRecipes from '../data/recipesHearthSupper.json';
// THE OLD BAKEHOUSE (28 Dec): 8 kitchen orders and two extras that open with the set (needsSet).
import bakehouseRecipes from '../data/recipesBakehouse.json';
// THE RACK SETS (28 Dec): 24 orders, three sets of eight.
import rackSetRecipes from '../data/recipesRackSets.json';
// THE VELVET PARLOUR (28 Dec): 8 orders, the rich red set.
import parlourRecipes from '../data/recipesParlour.json';
// THE COLOUR SETS (29 Dec): 36 orders in six sets.
import colourSetRecipes from '../data/recipesColourSets.json';
// THE AQUARIUMS (30 Dec): 4 orders.
import aquariumRecipes from '../data/recipesAquariums.json';
import { ITEM_SETS, itemSetOf, setFound, type ItemSet } from './moreItems.ts';
import type { GameState } from './gameState.ts';
import { applyChange } from './ledger.ts';
import { styleKey } from './newPlayer.ts';
import type { MaterialId } from './types.ts';

export type RecipeStation = 'carpentry' | 'crafting' | 'dye' | 'order';

export interface Recipe {
  id: string;
  /** A furniture type id, a style id, or (makesKind 'material') a material or block id. */
  makes: string;
  makesKind: 'furniture' | 'floor' | 'wall' | 'material';
  /** SH1: items made per craft (makesKind 'material' only; default 1). */
  qty?: number;
  /** Which Workshop tab lists it: 'carpentry' (MA-1: furniture made from blocks), 'dye' (SH1: the Dye tub), 'order' (an order of an item set, its own part of the Carpentry tab); without it, the Crafting tab. */
  station?: 'carpentry' | 'dye' | 'order';
  /** Opens once this many OTHER pieces of its set (orderSet) were found. */
  needsSet?: number;
  /** Materials and BLOCK ids alike: blocks are stackable items in Player.materials (group 'block'), so canCraft and craft treat them like any material. */
  inputs: Partial<Record<MaterialId, number>>;
}

export const RECIPES = [...(recipeData as Recipe[]), ...(bedchamberRecipes as Recipe[]), ...(minerLodgeRecipes as Recipe[]), ...(fishersRestRecipes as Recipe[]), ...(bardsCornerRecipes as Recipe[]), ...(gardenBarnRecipes as Recipe[]), ...(bloomsRecipes as Recipe[]), ...(hearthSupperRecipes as Recipe[]), ...(bakehouseRecipes as Recipe[]), ...(rackSetRecipes as Recipe[]), ...(parlourRecipes as Recipe[]), ...(colourSetRecipes as Recipe[]), ...(aquariumRecipes as Recipe[])];

/** True for a recipe whose result is a stackable item (dyes, stained glass), made again and again like furniture. */
export function makesItem(recipe: Recipe): boolean {
  return recipe.makesKind === 'material';
}

/** True for a recipe that unlocks a style (made once). */
export function makesStyle(recipe: Recipe): recipe is Recipe & { makesKind: 'floor' | 'wall' } {
  return recipe.makesKind === 'floor' || recipe.makesKind === 'wall';
}

/** Items one craft of an item recipe makes (1 for furniture). */
export function recipeQty(recipe: Recipe): number {
  return makesItem(recipe) ? Math.max(1, recipe.qty ?? 1) : 1;
}

/** The recipes of one Workshop tab. */
export function recipesAt(station: RecipeStation): Recipe[] {
  return RECIPES.filter((r) => (r.station ?? 'crafting') === station);
}

export function getRecipe(id: string): Recipe {
  const r = RECIPES.find((x) => x.id === id);
  if (!r) throw new Error(`unknown recipe ${id}`);
  return r;
}

/** The item set an order belongs to; the two extras (white dye, bakery wall) are the Old Bakehouse's. */
export function orderSet(recipe: Recipe): ItemSet {
  return itemSetOf(recipe.makes) ?? ITEM_SETS[0]!;
}

/** False while a set order still waits for more pieces of its set. */
export function orderOpen(recipe: Recipe, seen: GameState['player']['seen']): boolean {
  return recipe.needsSet === undefined || setFound(orderSet(recipe), seen, recipe.makes) >= recipe.needsSet;
}

/** True if the order is open, the player has every ingredient (and does not already own the style it makes). */
export function canCraft(recipe: Recipe, state: GameState): boolean {
  if (!orderOpen(recipe, state.player.seen)) return false;
  if (makesStyle(recipe) && state.player.unlockedStyles.includes(styleKey(recipe.makesKind, recipe.makes))) return false;
  return Object.entries(recipe.inputs).every(([id, n]) => (state.player.materials[id as MaterialId] ?? 0) >= (n ?? 0));
}

/** Crafts one recipe: uses the materials, adds the furniture or the items (or unlocks the style). Null if it cannot. */
export function craft(recipe: Recipe, state: GameState, at: number): GameState | null {
  if (!canCraft(recipe, state)) return null;
  const used: Partial<Record<MaterialId, number>> = Object.fromEntries(Object.entries(recipe.inputs).map(([id, n]) => [id, -(n ?? 0)]));
  if (makesItem(recipe)) {
    const id = recipe.makes as MaterialId;
    return applyChange(state, { reason: 'craft', materials: { ...used, [id]: (used[id] ?? 0) + recipeQty(recipe) }, note: `crafted ${recipe.id}` }, at);
  }
  const furniture = recipe.makesKind === 'furniture';
  const next = applyChange(
    state,
    { reason: 'craft', materials: used, ...(furniture ? { addFurniture: [recipe.makes] } : {}), note: `crafted ${recipe.id}` },
    at,
  );
  if (!next || furniture) return next;
  const key = styleKey(recipe.makesKind as 'floor' | 'wall', recipe.makes);
  return { ...next, player: { ...next.player, unlockedStyles: [...next.player.unlockedStyles, key] } };
}
