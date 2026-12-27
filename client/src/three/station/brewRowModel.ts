// The brew row's order and its one line about what is missing (pure, tested). Drawn by brewRow3d.ts.
import type { BrewCard, DrinkId, MaterialId } from '@pixel-hotel/shared';
import { shortages, type RecipeInput } from '../../ui/cookingPanel.ts';

/** `first` leads in its own order (what you came for, then what you brewed last). The rest: what the bag can brew before what it cannot; `sortRest` false
 *  leaves everything after `first` where it stood. */
export function brewOrder(cards: readonly BrewCard[], first: readonly (DrinkId | undefined)[], sortRest = true): BrewCard[] {
  const lead = [...new Set(first)].flatMap((id) => cards.find((c) => c.id === id) ?? []);
  const rest = cards.filter((c) => !lead.includes(c));
  return [...lead, ...(sortRest ? [...rest.filter((c) => c.can), ...rest.filter((c) => !c.can)] : rest)];
}

/** 'need 2 × turnip, 1 × potato. Buy seeds at ...': everything that is missing, and where the first of it comes from. */
export function missingLine(inputs: readonly RecipeInput[], where?: (id: MaterialId) => string | null): string {
  const gaps = shortages(inputs, where);
  if (!gaps.length) return '';
  return `need ${gaps.map((g) => g.need.replace(/^Need /, '')).join(', ')}.${gaps[0]!.from ? ` ${gaps[0]!.from}` : ''}`;
}
