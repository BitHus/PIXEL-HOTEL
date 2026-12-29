// What a fish is worth is what the fishmonger pays for it (shared fishMarket.ts), by size: one line for the bag and the item card.
import { fishPriceRange, type Sized } from '@pixel-hotel/shared';
import { moneyText } from './moneyWord.ts';

/** 'sells for 2 gems' or 'sells for 1 to 5 gems' (the sizes in the bag, else every size). Null = not a fish. */
export function fishWorth(id: string, bag?: Sized): string | null {
  const r = fishPriceRange(id, bag);
  return r && `sells for ${r[0] === r[1] ? '' : `${r[0]} to `}${moneyText(r[1])}`;
}
