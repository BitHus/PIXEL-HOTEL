import { recipeViewer } from '../../api/recipeViewer.ts';
import { barrels, brewOf, canBrewAgain, type DrinkId, type FurnitureItem, type Inventory, type Point, type TavernView } from '@pixel-hotel/shared';

/** Pick the nearest idle barrel in this room. No brewing, collecting or reserving ingredients here. */
export function brewWalk(
  items: readonly FurnitureItem[], view: Pick<TavernView, 'roomId' | 'brews' | 'tray' | 'serveQueue' | 'toTap'>,
  bag: Inventory['materials'], drink: DrinkId, seasonal: boolean, pos: Point, targetUid?: number,
) {
  if (view.tray.length || view.serveQueue.length || view.toTap || !canBrewAgain(bag, drink, seasonal, recipeViewer())) return;
  const distance = (item: FurnitureItem) => Math.hypot(pos.x - item.x, pos.y - item.y);
  return barrels(items, view.roomId)
    .filter(b => (targetUid === undefined || b.uid === targetUid) && !brewOf(view.brews, b.uid))
    .sort((a, b) => distance(a) - distance(b) || a.uid - b.uid)[0];
}
