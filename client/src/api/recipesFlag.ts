// LEARNING RECIPES on a local host: ?recipes=1 / ?recipes=0 before the game starts (pageQuery.ts drops trial words on public hosts).
// Everywhere else the kill switch RECIPES_ENABLED decides. Read once, when the API module loads: a new save already needs the answer.
import { setRecipesOn } from '@pixel-hotel/shared';
import { pageSearch } from './pageQuery.ts';

export function readRecipesFlag(search: string): void {
  const q = new URLSearchParams(search).get('recipes');
  if (q === '1' || q === '0') setRecipesOn(q === '1');
}

try {
  readRecipesFlag(pageSearch());
} catch {
  // No page (tests, tools): the switch stays as the config has it.
}
