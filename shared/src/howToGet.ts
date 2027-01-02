// HOW TO GET IT (owner 27 Dec: a beginner must see how a piece is come by): one short plain line for a piece of furniture, a floor or a wall.
// The item card has the rest (the recipe). A splice pair is never told: that is the player's own discovery. Pure, read from the data.
import { sourceOf } from './book.ts';
import { isClawPrize } from './claw.ts';
import { RECIPES } from './crafting.ts';
import { catalogPrice } from './economy.ts';
import { getFurnitureType } from './furniture.ts';
import { WILD_CURIOS } from './moreItems.ts';
import { SPLICE_SEEDS } from './spliceData.ts';
import { getStyle, stylePrice } from './styles.ts';
import type { StyleKind } from './types.ts';

const bought = (gems: number): string => `Buy it at Castle Square, ${gems} ${gems === 1 ? 'gem' : 'gems'}`;
const MADE = 'Make it in the Workshop';

export function howToGet(typeId: string): string {
  if (getFurnitureType(typeId).inCatalog) return bought(catalogPrice(typeId));
  if (RECIPES.some((r) => r.makesKind === 'furniture' && r.makes === typeId)) return MADE;
  if (SPLICE_SEEDS.some((s) => s.grows.kind === 'furniture' && s.grows.id === typeId)) return 'Grow it by crossing the right pair and planting the new seed';
  if (isClawPrize(typeId)) return 'Win it from the tavern claw';
  if (WILD_CURIOS.includes(typeId)) return 'Find it on your land';
  return sourceOf(typeId);
}

export function howToGetStyle(kind: StyleKind, id: string): string {
  const s = getStyle(kind, id);
  return s.inCatalog ? bought(stylePrice(s)) : RECIPES.some((r) => r.makesKind === kind && r.makes === id) ? MADE : 'Not for sale';
}
