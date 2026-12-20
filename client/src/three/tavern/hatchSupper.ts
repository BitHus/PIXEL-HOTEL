import {
  cookOf, cookReady, getFurnitureType, isFoodId, recalled, stashFor, stashSlotOf,
  type FoodId, type FurnitureItem, type Inventory, type TavernClientEvent, type TavernView,
} from '@pixel-hotel/shared';
import { stoveRecipes } from '../../ui/fishSupper.ts';

export type DrySlot = Extract<TavernClientEvent, { t: 'ran_dry' }>;

/** Recheck after the handover and the walk. Never collect a different batch or
 * send a player hunting for a recipe hidden by the stove's ingredient filters. */
export function hatchSupper(
  dry: Pick<DrySlot, 'uid' | 'kind' | 'item' | 'slot'>, items: readonly FurnitureItem[], view: Pick<TavernView, 'roomId' | 'cooks' | 'stash' | 'lastLoaded'>,
  bag: Inventory['materials'], now: number,
) {
  const { item, uid, slot } = dry;
  if (dry.kind !== 'stash' || !isFoodId(item) || bag[item] || stashFor(view.stash, item)
    || stashSlotOf(view.stash, uid, slot) || recalled(view.lastLoaded, 'stash', uid, slot) !== item
    || !items.some(i => i.roomId === view.roomId && i.uid === uid && getFurnitureType(i.typeId).stash)) return null;
  return stoveVisit(item, items, view, bag, now);
}

export function stoveVisit(item: FoodId, items: readonly FurnitureItem[], view: Pick<TavernView, 'roomId' | 'cooks'>, bag: Inventory['materials'], now: number) {
  const stoves = items.filter(i => i.roomId === view.roomId && getFurnitureType(i.typeId).cooks);
  const batch = view.cooks.filter(c => c.food === item && stoves.some(s => s.uid === c.stoveUid))
    .sort((a, b) => a.readyAt - b.readyAt)[0];
  if (batch) {
    const stove = stoves.find(s => s.uid === batch.stoveUid)!;
    return { stove, food: item, label: cookReady(batch, now) ? 'Collect' : 'Check stove', readyAt: batch.readyAt };
  }
  const stove = stoves.find(s => !cookOf(view.cooks, s.uid));
  if (!stove) return null;
  const { ready, missing } = stoveRecipes(bag);
  if (![...ready, ...missing].some(f => f.id === item)) return null;
  return { stove, food: item, label: 'Recipe', readyAt: null };
}
