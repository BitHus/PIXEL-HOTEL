// WHO IS LOOKING (learning recipes): the player whose recipes the client's lists follow. The stove, the pantry, the seed plans, the fish tips
// and the guide all ask knowsRecipe(recipeViewer(), id), so a list cannot forget it. LocalGameAPI says who; without a game (tests, tools)
// nobody looks and every recipe of the game counts. Reads only.
import type { RecipeKnower } from '@pixel-hotel/shared';

let read: (() => RecipeKnower) | null = null;
export function setRecipeViewer(player: typeof read): void {
  read = player;
}
export const recipeViewer = (): RecipeKnower | undefined => read?.();
