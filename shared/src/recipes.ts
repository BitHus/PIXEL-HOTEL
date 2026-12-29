// LEARNING RECIPES (owner 24 Dec; vault 'Recepten vrijspelen'). Six ways, one main way per recipe (recipePages.json):
//   find / regular / deed  come by themselves: learnDue reads them from what the save already remembers (Player.seen, hearts), so no place in
//                          the game has to hand out a recipe. A regular also teaches a dish they ask for that you do not know.
//   step / renown          the 25 renown steps (renownSteps.json): claimRenownSteps, then chooseRecipe for a pick of 3 pages.
//   pot                    the trial pot: tryPot, costs nothing. It also teaches a renown page you guess yourself.
//   stall                  bought from Morwen: buyRecipe (ledger 'recipe').
// Never chance, never a clock, nothing expires. Learning pays no gems. Pure; every function does nothing while the switch is off.

import stepData from '../data/renownSteps.json';
import { readBench } from './bench.ts';
import {
  RECIPE_HINTS_SHOWN, RECIPE_OFFER, RECIPE_OFFER_WINDOW, RECIPE_REGULAR_HEARTS, RECIPE_STALL_GEMS, TRIAL_POT_MAX, TRIAL_POT_MIN, TRIAL_POT_RENOWN,
} from './config/recipes.ts';
import type { Recipe } from './crafting.ts';
import type { GameState } from './gameState.ts';
import { applyChange } from './ledger.ts';
import { CROP_TYPES, DRINK_TYPES, FOOD_TYPES, getMaterialType, isDrinkId, isMaterialId } from './materials.ts';
import { knowsRecipe, RECIPE_PAGES, recipeIdOf, recipePage, recipesOn, type RecipePage } from './recipeKnown.ts';
import { regularHearts, requestDue } from './regularsStory.ts';
import { REGULARS, regularVisits } from './regulars.ts';
import { seededRng } from './rng.ts';
import type { MaterialId, SeenMap } from './types.ts';

// ---------- What comes by itself ----------

function deedDone(seen: SeenMap, deed: NonNullable<RecipePage['deed']>): boolean {
  if (!deed.key.endsWith('*')) return (seen[deed.key]?.count ?? 0) >= deed.n;
  const start = deed.key.slice(0, -1);
  return Object.entries(seen).some(([key, s]) => key.startsWith(start) && s.count >= deed.n);
}

function isDue(p: RecipePage, seen: SeenMap): boolean {
  if (p.way === 'find') return seen[p.from!] !== undefined;
  if (p.way === 'regular') return regularHearts(seen, p.from!) >= RECIPE_REGULAR_HEARTS;
  return p.way === 'deed' && deedDone(seen, p.deed!);
}

const learn = (state: GameState, ids: readonly string[], news: boolean): GameState => {
  const { recipeNews, ...player } = state.player;
  const fresh = news ? [...(recipeNews ?? []), ...ids] : recipeNews;
  return { ...state, player: { ...player, recipes: [...player.recipes, ...ids], ...(fresh ? { recipeNews: fresh } : {}) } };
};

/** Learns everything the save has earned (the client calls it after every change). The same state when there is nothing new. */
export function learnDue(state: GameState): GameState {
  if (!recipesOn()) return state;
  const { player } = state;
  const known = new Set(player.recipes);
  const due = RECIPE_PAGES.filter((p) => !known.has(p.id) && isDue(p, player.seen)).map((p) => p.id);
  for (const r of REGULARS) {
    const ask = requestDue(player.seen, r);
    if (ask && !knowsRecipe(player, ask) && !due.includes(recipeIdOf(ask))) due.push(recipeIdOf(ask));
  }
  return due.length > 0 ? learn(state, due, true) : state;
}

/** The player saw the card with the new pages. */
export function seeRecipeNews(state: GameState): GameState {
  if (!state.player.recipeNews) return state;
  const { recipeNews: _seen, ...player } = state.player;
  return { ...state, player };
}

// ---------- Renown steps ----------

export interface RenownStep {
  renown: number;
  /** A recipe id, 'choose' (1 of 3 pages) or 'house' (the signature dish gets its own page). */
  make: string;
  /** What appears in the tavern: [id, text]; null = the rank shows itself. */
  see: [id: string, text: string] | null;
  /** The rank of renown.json reached here. Its gift stays claimRank's. */
  rank?: number;
}
export const RENOWN_STEPS: readonly RenownStep[] = (stepData as unknown as { steps: RenownStep[] }).steps;

/** The dressing a renown total has earned (package R5 draws it). */
export const renownSights = (renown: number): string[] => (recipesOn() ? RENOWN_STEPS.filter((s) => s.see && renown >= s.renown).map((s) => s.see![0]) : []);

export interface RecipeOffer {
  step: number;
  pages: string[];
}

const BUYABLE = new Set<string>(CROP_TYPES.filter((c) => c.seedPrice !== null).map((c) => c.id));
const VARIANTS = new Map<string, Partial<Record<MaterialId, number>>[]>();
for (const t of [...FOOD_TYPES, ...DRINK_TYPES]) {
  const id = recipeIdOf(t.id);
  VARIANTS.set(id, [...(VARIANTS.get(id) ?? []), t.inputs]);
}
/** The inputs of every dish of a recipe (one for a fixed dish or drink, one per member for an open slot). */
export const recipeInputs = (id: string): readonly Partial<Record<MaterialId, number>>[] => VARIANTS.get(id) ?? [];

/** Can it be made with what the player ever found, or with a crop whose seed the seed stall sells? */
export const recipeInReach = (id: string, seen: SeenMap): boolean => recipeInputs(id).some((inputs) => Object.keys(inputs).every((i) => seen[i] !== undefined || BUYABLE.has(i)));

/**
 * The pages laid out at a step: from the first unknown pages in data order, a dish and a drink among them when there are both, and at least one
 * the player can make now. The save and the step pick them, so opening the game again never deals other pages.
 */
export function recipeOfferAt(state: GameState, step: number): RecipeOffer | null {
  const pool = RECIPE_PAGES.filter((p) => p.way === 'renown' && !knowsRecipe(state.player, p.id)).map((p) => p.id);
  if (pool.length === 0) return null;
  const rng = seededRng((state.realm.seed ^ Math.imul(step, 2_654_435_761)) >>> 0);
  const near = pool.slice(0, RECIPE_OFFER_WINDOW).map((id) => ({ id, k: rng() })).sort((a, b) => a.k - b.k).map((x) => x.id);
  const pages = [...new Set([near.find((id) => !isDrinkId(id)), near.find((id) => isDrinkId(id)), ...near])].filter((id) => id !== undefined).slice(0, RECIPE_OFFER);
  if (!pages.some((id) => recipeInReach(id, state.player.seen))) {
    const easy = pool.find((id) => recipeInReach(id, state.player.seen));
    if (easy) pages[pages.length - 1] = easy;
  }
  return { step, pages: pages.sort((a, b) => pool.indexOf(a) - pool.indexOf(b)) };
}

export interface StepClaim {
  step: number;
  /** The page it gave (null = nothing new to learn here). */
  recipe: string | null;
  see: string | null;
}
export interface StepsClaimed {
  state: GameState;
  claimed: StepClaim[];
  /** Pages waiting for a choice; the steps after it wait too. */
  offer: RecipeOffer | null;
  /** All renown pages are known: a hint about a recipe out in the world instead. */
  tip: string | null;
}

const markStep = (state: GameState, step: number): GameState => ({ ...state, tavern: { ...state.tavern, renownSteps: [...state.tavern.renownSteps, step] } });

/** Collects every step reached, oldest first, up to the first one that asks for a choice. Null = nothing to collect. */
export function claimRenownSteps(state: GameState): StepsClaimed | null {
  if (!recipesOn()) return null;
  let s = state;
  let tip: string | null = null;
  const claimed: StepClaim[] = [];
  for (const step of RENOWN_STEPS) {
    if ((s.tavern.renown ?? 0) < step.renown || s.tavern.renownSteps.includes(step.renown)) continue;
    let recipe: string | null = null;
    if (step.make === 'choose') {
      const old = s.player.recipeOffer;
      const offer = old?.step === step.renown && old.pages.length > 0 && old.pages.every((id) => !knowsRecipe(s.player, id)) ? old : recipeOfferAt(s, step.renown);
      if (offer) return { state: offer === old ? s : { ...s, player: { ...s.player, recipeOffer: offer } }, claimed, offer, tip: null };
      tip = recipeHints(s)[0]?.hint ?? null;
    } else if (step.make !== 'house' && !knowsRecipe(s.player, step.make)) {
      recipe = step.make;
      s = learn(s, [recipe], false);
    }
    s = markStep(s, step.renown);
    claimed.push({ step: step.renown, recipe, see: step.see?.[1] ?? null });
  }
  if (claimed.length === 0) return null;
  const { recipeOffer: _gone, ...player } = s.player;
  return { state: { ...s, player }, claimed, offer: null, tip };
}

/** The player takes one of the pages on the table; the others come back at a later step. Null = that page is not on the table. */
export function chooseRecipe(state: GameState, id: string): GameState | null {
  const offer = state.player.recipeOffer;
  if (!recipesOn() || !offer || !offer.pages.includes(id) || knowsRecipe(state.player, id)) return null;
  const { recipeOffer: _taken, ...player } = state.player;
  return markStep(learn({ ...state, player }, [id], false), offer.step);
}

// ---------- The trial pot ----------

export interface PotResult {
  /** learned = new pages; known = you make this already; elsewhere = right, but its page is somewhere else; miss = nothing yet. */
  kind: 'learned' | 'known' | 'elsewhere' | 'miss';
  /** The recipes learned, or the one it already is. Empty for elsewhere and miss. */
  recipes: string[];
  words: string;
}

const potOpen = (state: GameState): boolean => recipesOn() && (state.tavern.renown ?? 0) >= TRIAL_POT_RENOWN;
const potTeaches = (id: string): boolean => ['pot', 'renown', 'step'].includes(recipePage(id)?.way ?? '');

/** Two or three things from the bag in the trial pot. Nothing leaves the bag. Null = the pot is not there yet, or the bag does not hold them. */
export function tryPot(state: GameState, items: readonly string[]): { state: GameState; result: PotResult } | null {
  if (!potOpen(state) || items.length < TRIAL_POT_MIN || items.length > TRIAL_POT_MAX || !items.every(isMaterialId)) return null;
  const totals: Partial<Record<MaterialId, number>> = {};
  for (const id of items as MaterialId[]) totals[id] = (totals[id] ?? 0) + 1;
  if (Object.entries(totals).some(([id, n]) => (state.player.materials[id as MaterialId] ?? 0) < n)) return null;
  // The Workshop bench reads near misses the same way (bench.ts): it looks at an id and its inputs only.
  const asBench = (ids: readonly string[]): Recipe[] => ids.flatMap((id) => recipeInputs(id).map((inputs) => ({ id, inputs }) as Recipe));
  const hits = [...new Set(readBench(totals, asBench(RECIPE_PAGES.map((p) => p.id))).matches)];
  const unknown = hits.filter((id) => !knowsRecipe(state.player, id));
  const fresh = unknown.filter(potTeaches);
  if (fresh.length > 0) return { state: learn(state, fresh, false), result: { kind: 'learned', recipes: fresh, words: 'That makes something!' } };
  if (unknown.length > 0) return { state, result: { kind: 'elsewhere', recipes: [], words: hintOf(recipePage(unknown[0]!)!) } };
  if (hits.length > 0) return { state, result: { kind: 'known', recipes: hits, words: 'You know this one already.' } };
  const { words } = readBench(totals, asBench(RECIPE_PAGES.filter((p) => potTeaches(p.id) && !knowsRecipe(state.player, p.id)).map((p) => p.id)));
  return { state, result: { kind: 'miss', recipes: [], words } };
}

// ---------- Morwen's pages ----------

/** Buys a page (ledger 'recipe'). Null = not for sale, known already, or too few gems. */
export function buyRecipe(state: GameState, id: string, at: number): GameState | null {
  const gems = Object.hasOwn(RECIPE_STALL_GEMS, id) ? RECIPE_STALL_GEMS[id]! : null;
  if (!recipesOn() || gems === null || knowsRecipe(state.player, id)) return null;
  const paid = applyChange(state, { reason: 'recipe', gems: -gems, note: `recipe ${id}` }, at);
  return paid && learn(paid, [id], false);
}

// ---------- To find, and the book ----------

export interface RecipeHint {
  id: string;
  hint: string;
}

/** One sentence that points the way to a page. */
export const hintOf = (p: RecipePage): string =>
  p.hint ?? (p.way === 'find' ? `Your first ${getMaterialType(p.from as MaterialId).name.toLowerCase()} will give you an idea.` : 'Your guests will talk. More renown, more pages.');

/** The nearest recipes still out there (never the renown pages: those come to you), at most RECIPE_HINTS_SHOWN. */
export function recipeHints(state: GameState, max = RECIPE_HINTS_SHOWN): RecipeHint[] {
  if (!recipesOn()) return [];
  const { seen } = state.player;
  const far = (p: RecipePage): number => {
    if (p.way === 'find') return BUYABLE.has(p.from!) ? 0 : 2;
    if (p.way === 'regular') return regularVisits(seen, p.from!) > 0 ? -2 : 3;
    if (p.way === 'stall') return 4;
    if (p.way === 'pot') return !potOpen(state) ? 6 : recipeInReach(p.id, seen) ? -1 : 4;
    return 5;
  };
  return RECIPE_PAGES.filter((p) => p.way !== 'renown' && p.way !== 'step' && !knowsRecipe(state.player, p.id))
    .sort((a, b) => far(a) - far(b))
    .slice(0, max)
    .map((p) => ({ id: p.id, hint: hintOf(p) }));
}

/** What the recipe book shows (GameAPI getRecipes). */
export interface RecipeBookView {
  /** False = the switch is off: everything is known, no locks and nothing to learn. */
  on: boolean;
  /** Recipe ids the player can make, in page order. */
  known: string[];
  /** Pages learned since the last card. */
  news: string[];
  offer: RecipeOffer | null;
  /** Steps reached and not collected yet. */
  stepsReady: number;
  next: RenownStep | null;
  toFind: RecipeHint[];
  stall: { id: string; gems: number; known: boolean }[];
  /** The trial pot stands ready. */
  pot: boolean;
}

export function recipeBook(state: GameState): RecipeBookView {
  const on = recipesOn();
  const { player, tavern } = state;
  const renown = tavern.renown ?? 0;
  return {
    on,
    known: RECIPE_PAGES.filter((p) => knowsRecipe(player, p.id)).map((p) => p.id),
    news: on ? [...(player.recipeNews ?? [])] : [],
    offer: on ? (player.recipeOffer ?? null) : null,
    stepsReady: on ? RENOWN_STEPS.filter((s) => renown >= s.renown && !tavern.renownSteps.includes(s.renown)).length : 0,
    next: on ? (RENOWN_STEPS.find((s) => renown < s.renown) ?? null) : null,
    toFind: recipeHints(state),
    stall: on ? Object.entries(RECIPE_STALL_GEMS).map(([id, gems]) => ({ id, gems, known: knowsRecipe(player, id) })) : [],
    pot: potOpen(state),
  };
}
