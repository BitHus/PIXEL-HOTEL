import { againCookQty, cookOf, stoves, type FoodId, type FurnitureItem, type Inventory, type Point, type TavernView } from '@pixel-hotel/shared';

/** COOK AGAIN (28 Dec), the stove's brewWalk: the nearest free stove and how many of the last batch the crops still give. Nothing is taken here. */
export function cookWalk(
  items: readonly FurnitureItem[], view: Pick<TavernView, 'roomId' | 'cooks' | 'tray' | 'serveQueue' | 'toTap'>, bag: Inventory['materials'],
  last: { food: FoodId; qty: number }, batchMax: number, pos: Point, targetUid?: number,
): { stove: FurnitureItem; qty: number } | undefined {
  const qty = view.tray.length || view.serveQueue.length || view.toTap ? 0 : againCookQty(bag, last, batchMax);
  if (qty < 1) return;
  const distance = (i: FurnitureItem): number => Math.hypot(pos.x - i.x, pos.y - i.y);
  const stove = stoves(items, view.roomId)
    .filter((s) => (targetUid === undefined || s.uid === targetUid) && !cookOf(view.cooks, s.uid))
    .sort((a, b) => distance(a) - distance(b) || a.uid - b.uid)[0];
  return stove && { stove, qty };
}
