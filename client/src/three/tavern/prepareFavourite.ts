import {
  isBaseDrinkId, isDrinkId, stashPieces, tapStands,
  type FoodId, type DrinkId, type FurnitureItem, type Inventory, type Point, type TavernView,
} from '@pixel-hotel/shared';
import { brewVisit } from './tapBrew.ts';
import { stoveVisit } from './hatchSupper.ts';

/** Use existing stock before suggesting another batch. Never move an item here. */
export function favouriteStop(
  item: FoodId | DrinkId, items: readonly FurnitureItem[], view: Pick<TavernView,'roomId'|'brews'|'cooks'>,
  bag: Inventory['materials'], now: number, pos: Point,
) {
  if (isDrinkId(item)) {
    if (bag[item]) return tapStands(items, view.roomId).length ? { label: 'To taps', kind: 'taps' as const } : null;
    const plan = isBaseDrinkId(item) && brewVisit(item, items, view, now, pos);
    return plan ? { kind: 'barrel' as const, target: plan.barrel, ...plan } : null;
  }
  if (bag[item]) return stashPieces(items, view.roomId).length ? { label: 'To counter', kind: 'stash' as const } : null;
  const plan = stoveVisit(item, items, view, bag, now);
  return plan ? { kind: 'stove' as const, target: plan.stove, ...plan } : null;
}
