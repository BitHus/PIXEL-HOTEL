// WHICH RECIPES A PLAYER KNOWS (owner 24 Dec; vault 'Recepten vrijspelen'). The pages (shared/data/recipePages.json) and the one question every
// rule and list asks: knowsRecipe. How a recipe is learned = recipes.ts. Pure, apart from the switch below.
//
// A recipe id is a fixed dish, a free-slot template (all its variants at once) or a base drink (its ripened tiers with it).
// SWITCH OFF (RECIPES_ENABLED): everybody knows every recipe of before SAVE 74 and nobody the 20 new ones, whatever Player.recipes holds.

import data from '../data/recipePages.json';
import slots from '../data/slotRecipes.json';
import { RECIPES_ENABLED } from './config/recipes.ts';
import { DRINK_TYPES, FOOD_TYPES, TIER_DRINK_TYPES } from './materials.ts';
import { menuFamilyOf, slotOfDish } from './slotRecipes.ts';

export type Taste = 'hearty' | 'sweet' | 'fresh' | 'salty' | 'smoky' | 'strange';
export type RecipeWay = 'start' | 'find' | 'step' | 'renown' | 'regular' | 'deed' | 'stall' | 'pot';

export interface RecipePage {
  id: string;
  way: RecipeWay;
  tastes: Taste[];
  /** find: the bag item whose first find teaches it; regular: the regular who brings it. */
  from?: string;
  /** step: the renown of its step (renownSteps.json). */
  step?: number;
  /** deed: Player.seen[key] at n or more; a key ending in * = any key with that start. */
  deed?: { key: string; n: number };
  /** 'To find': one sentence that points the way. */
  hint?: string;
  /** Came with SAVE 74. */
  new?: true;
}

export const RECIPE_PAGES: readonly RecipePage[] = (data as unknown as { pages: RecipePage[] }).pages;
const BY_ID = new Map(RECIPE_PAGES.map((p) => [p.id, p]));

let switchedOn = RECIPES_ENABLED;
/** True while recipes have to be learned. */
export const recipesOn = (): boolean => switchedOn;
/** Page start (?recipes=1 on a local host) and tests only: never in the middle of a game. */
export function setRecipesOn(on: boolean = RECIPES_ENABLED): void {
  switchedOn = on;
}

/** The recipe a dish or drink is made by. */
const RECIPE_OF = new Map<string, string>([
  ...FOOD_TYPES.map((f) => [f.id, menuFamilyOf(f.id)] as const),
  ...DRINK_TYPES.map((d) => [d.id, d.id] as const),
  ...TIER_DRINK_TYPES.map((d) => [d.id, d.baseId!] as const),
]);
export const recipeIdOf = (item: string): string => RECIPE_OF.get(item) ?? item;

/** Recipe id -> the dishes or the drink it makes. */
export const RECIPE_ITEMS: ReadonlyMap<string, readonly string[]> = new Map(RECIPE_PAGES.map((p) => [p.id, [...FOOD_TYPES, ...DRINK_TYPES].filter((t) => RECIPE_OF.get(t.id) === p.id).map((t) => t.id)]));

export const recipePage = (item: string): RecipePage | undefined => BY_ID.get(recipeIdOf(item));

/** One of the recipes that came with SAVE 74. */
export const isNewRecipe = (item: string): boolean => recipePage(item)?.new === true;

/** Everything a save from before SAVE 74 could make, and the dishes of the kitchen chain (SAVE 75: nobody has to learn those while the switch is off). */
export const OLD_RECIPES: readonly string[] = RECIPE_PAGES.filter((p) => !p.new).map((p) => p.id);
export const START_RECIPES: readonly string[] = RECIPE_PAGES.filter((p) => p.way === 'start').map((p) => p.id);

/** What a new save begins with. While the switch is off that is everything, so switching it on later takes nothing from anybody. */
export const newPlayerRecipes = (): string[] => [...(switchedOn ? START_RECIPES : OLD_RECIPES)];

export interface RecipeKnower {
  recipes?: readonly string[];
}

/**
 * Can this player make this dish or drink? Without a player: is it a recipe of the game at all right now (lists that do not know who looks).
 * A dish without a page (an event drink) is never locked: its own rule decides.
 */
export function knowsRecipe(who: RecipeKnower | null | undefined, item: string): boolean {
  const page = recipePage(item);
  if (!page) return true;
  if (!switchedOn) return !page.new;
  if (page.way === 'start' || !who?.recipes) return true;
  return who.recipes.includes(page.id);
}

// Keep the method's taste (e.g. smoky for a roast) and add the chosen ingredient's.
// Resolve once per variant, since guests compare every offer when ordering.
const variantTastes = new Map<string, readonly Taste[]>();
for (const food of FOOD_TYPES) {
  const slot = slotOfDish(food.id);
  if (!slot) continue;
  const base = recipePage(food.id)?.tastes ?? [];
  const taste = (slots.ingredientTaste as Record<string, Taste>)[slot.member];
  variantTastes.set(food.id, taste && !base.includes(taste) ? [...base, taste] : base);
}
export const recipeTastes = (item: string): readonly Taste[] => variantTastes.get(item) ?? recipePage(item)?.tastes ?? [];

/** The bag items that came with SAVE 74 (five gathered ingredients, the new dishes and drinks): kept out of the old Book tabs and trophy sets. */
export const RECIPE_INGREDIENTS: readonly string[] = ['hop_cone', 'river_mint', 'sea_kelp', 'cave_salt', 'wild_honey'];
/** THE KITCHEN CHAIN (SAVE 75, stations.ts): its dishes and everything it adds to the bag. Out of the old Book tabs and sets for the same reason. */
export const CHAIN_DISHES: readonly string[] = ['bread', 'sukerbole', 'kroket'];
export const CHAIN_ITEMS: readonly string[] = ['wheat', 'wheat_seed', 'flour', 'sugar', 'dough', 'raw_kroket', ...CHAIN_DISHES];
export const isNewKitchenItem = (id: string): boolean => RECIPE_INGREDIENTS.includes(id) || CHAIN_ITEMS.includes(id) || isNewRecipe(id);
