// LEARNING RECIPES (shared recipes.ts): the GameAPI calls of the recipe book, the renown steps, the trial pot and Morwen's pages.
import {
  buyRecipe, chooseRecipe, claimRenownSteps, recipeBook, seeRecipeNews, tryPot, type GameState, type PotResult, type RecipeBookView, type StepsClaimed,
} from '@pixel-hotel/shared';
import type { LocalGameAPI } from './localGameAPI.ts';

const take = (h: LocalGameAPI, next: GameState | null): boolean => {
  if (next) h.commit(next);
  return next !== null;
};

export const recipesApi = {
  getRecipes: (h: LocalGameAPI): RecipeBookView => structuredClone(recipeBook(h.state)),

  claimRenownSteps(h: LocalGameAPI): Omit<StepsClaimed, 'state'> | null {
    const r = claimRenownSteps(h.state);
    if (!r) return null;
    const { state, ...told } = r;
    if (state !== h.state) h.commit(state);
    return structuredClone(told);
  },

  chooseRecipe: (h: LocalGameAPI, id: string): boolean => take(h, chooseRecipe(h.state, id)),
  buyRecipe: (h: LocalGameAPI, id: string): boolean => {
    const next = buyRecipe(h.state, id, h.now());
    return next !== null && h.commitPaid(next);
  },

  tryPot(h: LocalGameAPI, items: readonly string[]): PotResult | null {
    const r = tryPot(h.state, items);
    if (r && r.state !== h.state) h.commit(r.state);
    return r && structuredClone(r.result);
  },

  seeRecipeNews(h: LocalGameAPI): void {
    const next = seeRecipeNews(h.state);
    if (next !== h.state) h.commit(next);
  },
};
