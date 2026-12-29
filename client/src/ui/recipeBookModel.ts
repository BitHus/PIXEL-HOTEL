// THE RECIPE BOOK's lists (pure, tested): the pages the player knows, what one page needs, and what an ingredient can become. Drawn by
// recipeBook.ts and recipeCards.ts; the rules are shared/src/recipeKnown.ts and recipes.ts. An open-slot recipe ("any fish") is ONE page.
import {
  bonusesOf, brewMs, brewMugsOf, canCookWith, cookMs, DRINK_TYPES, FOOD_TYPES, getMaterialType, hintOf, isDrinkId, knowsRecipe, RECIPE_ITEMS, RECIPE_PAGES, recipeInputs, recipePage, REGULARS,
  recipeTastes, SLOT_TEMPLATES, slotDishId, slotFamily, slotShadowed, TRIAL_POT_MAX, type DrinkId, type FoodType, type MaterialId, type Player, type PotResult, type RecipePage, type Taste,
} from '@pixel-hotel/shared';

export type Cook = Pick<Player, 'recipes' | 'materials' | 'skills'>;

/** One page of the book. */
export interface BookPage {
  id: string;
  name: string;
  drink: boolean;
  /** The picture: the dish or drink itself; an open slot shows its first dish. */
  icon: MaterialId;
  /** Lowest and highest value of what it makes (the same for a fixed recipe). */
  value: [number, number];
  /** The bag holds everything for one of its dishes. */
  ready: boolean;
  slot: boolean;
}

/** The names of the open-slot recipes: their dishes are named after what goes in. */
const SLOT_NAMES: Readonly<Record<string, string>> = { root_pot: 'Root pot', root_roast: 'Roast roots', fruit_glaze: 'Glazed fruit', fish_pie: 'Fish pie' };

const typeOf = (id: string) => (isDrinkId(id) ? DRINK_TYPES.find((d) => d.id === id)! : FOOD_TYPES.find((f) => f.id === id)!);
const canMake = (bag: Player['materials'], id: string): boolean =>
  (Object.entries(typeOf(id).inputs) as [MaterialId, number][]).every(([i, n]) => (bag[i] ?? 0) >= n);
/** The dishes of a recipe the stove offers (a variant that is exactly a fixed dish is left out there too). */
const offered = (id: string): string[] => (RECIPE_ITEMS.get(id) ?? []).filter((d) => !slotShadowed(d));

export const recipeName = (id: string): string => SLOT_NAMES[id] ?? getMaterialType(id as MaterialId).name;

/** The trial pot can use ingredients from pages the cook hasn't seen yet. */
const trialIngredients = new Set(RECIPE_PAGES.flatMap((p) => recipeInputs(p.id).flatMap(Object.keys)));
export function trialChoices(bag: Player['materials'], selected: readonly MaterialId[]) {
  if (selected.length >= TRIAL_POT_MAX) return [];
  return (Object.keys(bag) as MaterialId[]).filter((id) => trialIngredients.has(id))
    .map((id) => ({ id, left: (bag[id] ?? 0) - selected.filter((item) => item === id).length }))
    .filter((c) => c.left > 0)
    .sort((a, b) => getMaterialType(a.id).name.localeCompare(getMaterialType(b.id).name));
}

export function trialWords(result: PotResult | null): string {
  if (!result) return 'Check your bag and try again.';
  const words = result.kind === 'learned' ? 'New recipe!' : result.words;
  return [words, result.recipes.map(recipeName).join(', ')].join(' ').trim();
}

export function bookPage(id: string, bag: Player['materials']): BookPage {
  const dishes = offered(id);
  const values = dishes.map((d) => typeOf(d).baseValue);
  return {
    id, name: recipeName(id), drink: isDrinkId(id), icon: dishes[0] as MaterialId, value: [Math.min(...values), Math.max(...values)],
    ready: dishes.some((d) => canMake(bag, d)), slot: SLOT_NAMES[id] !== undefined,
  };
}

const known = (who: Cook, drink?: boolean): string[] =>
  RECIPE_PAGES.filter((p) => (drink === undefined || isDrinkId(p.id) === drink) && knowsRecipe(who, p.id)).map((p) => p.id);
const uses = (id: string, ingredient: string): boolean => recipeInputs(id).some((inputs) => Object.hasOwn(inputs, ingredient));

/** The pages of a tab, what the bag can make first, each group in page order. */
export function bookPages(who: Cook, drink: boolean, ingredient?: MaterialId): BookPage[] {
  const pages = known(who, drink).filter((id) => !ingredient || uses(id, ingredient)).map((id) => bookPage(id, who.materials));
  return [...pages.filter((p) => p.ready), ...pages.filter((p) => !p.ready)];
}

/** The search row: what the bag holds that a known recipe of this tab uses, most first. */
export function bookIngredients(who: Cook, drink: boolean): MaterialId[] {
  const ids = new Set(known(who, drink).flatMap((id) => recipeInputs(id).flatMap((inputs) => Object.keys(inputs) as MaterialId[])));
  return [...ids].filter((id) => (who.materials[id] ?? 0) > 0).sort((a, b) => who.materials[b]! - who.materials[a]!);
}

export interface SlotChoice {
  /** The ingredient that goes in the open slot. */
  member: MaterialId;
  /** What the stove makes of it. */
  dish: FoodType['id'];
  tastes: readonly Taste[];
  value: number;
  ready: boolean;
}
export interface PageDetail extends BookPage {
  /** What always goes in. */
  inputs: { id: MaterialId; have: number; need: number }[];
  /** The open slot: "any fish", how many go in, and what the bag holds for it, best value first. */
  open: { label: string; need: number; choices: SlotChoice[] } | null;
  ms: number;
  mugs: number;
  tastes: readonly Taste[];
  from: string;
}

/** Who or what a page belongs to. */
export function pageSource(p: RecipePage): string {
  switch (p.way) {
    case 'start': return 'Every tavern knows this one.';
    case 'find': return `Comes with your first ${getMaterialType(p.from as MaterialId).name.toLowerCase()}.`;
    case 'regular': return `${REGULARS.find((r) => r.id === p.from)?.name ?? 'A regular'}’s family recipe.`;
    case 'stall': return 'One of Morwen’s pages.';
    case 'pot': return 'Found by trying things together.';
    case 'deed': return 'A page from Puddock’s torn book.';
    default: return 'From Puddock’s own book.';
  }
}

export function pageDetail(id: string, who: Cook): PageDetail {
  const bag = who.materials;
  const page = bookPage(id, bag);
  const t = SLOT_TEMPLATES.find((x) => x.id === id);
  const skills = bonusesOf(who);
  const first = typeOf(page.icon);
  const inputs = (Object.entries(t ? t.extra : first.inputs) as [MaterialId, number][]).map(([i, need]) => ({ id: i, need, have: bag[i] ?? 0 }));
  const choices = !t ? [] : slotFamily(t.family).members.flatMap((m): SlotChoice[] => {
    if (!(bag[m as MaterialId] ?? 0)) return [];
    // Exactly a fixed dish: the stove makes that one, when the player knows it.
    const twin = slotShadowed(slotDishId(t.id, m)) ? FOOD_TYPES.find((f) => recipePage(f.id)?.id === f.id && sameInputs(f, { [m]: t.slotQty, ...t.extra })) : undefined;
    if (twin && !knowsRecipe(who, twin.id)) return [];
    const dish = twin ?? FOOD_TYPES.find((f) => f.id === slotDishId(t.id, m))!;
    return [{ member: m as MaterialId, dish: dish.id, tastes: recipeTastes(dish.id), value: dish.baseValue, ready: canCookWith(bag, dish) }];
  });
  choices.sort((a, b) => Number(b.ready) - Number(a.ready) || b.value - a.value);
  const p = recipePage(id)!;
  return {
    ...page, inputs, ready: t ? choices.some((c) => c.ready) : page.ready,
    open: t ? { label: slotFamily(t.family).label, need: t.slotQty, choices } : null,
    ms: page.drink ? brewMs(id as DrinkId, skills) : cookMs(first as FoodType, skills),
    mugs: page.drink ? brewMugsOf((first as (typeof DRINK_TYPES)[number]).mugs, skills) : 0,
    tastes: p.tastes, from: pageSource(p),
  };
}

const sameInputs = (f: FoodType, inputs: Record<string, number>): boolean => {
  const mine = Object.entries(f.inputs);
  return mine.length === Object.keys(inputs).length && mine.every(([id, n]) => inputs[id] === n);
};

/** 'What can I make with this?': the known recipes that use it, open slots too; with none, a sentence that points the way (null = nothing uses it). */
export function makesWith(id: string, who: Cook): { pages: BookPage[]; hint: string | null } | null {
  const all = RECIPE_PAGES.filter((p) => uses(p.id, id));
  if (all.length === 0) return null;
  const pages = all.filter((p) => knowsRecipe(who, p.id)).map((p) => bookPage(p.id, who.materials));
  return { pages: [...pages.filter((p) => p.ready), ...pages.filter((p) => !p.ready)], hint: pages.length ? null : hintOf(all[0]!) };
}

/** "24 to 43", or "30". */
export const valueWords = ([lo, hi]: BookPage['value']): string => (lo === hi ? String(lo) : `${lo} to ${hi}`);
