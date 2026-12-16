import {
  BUILD_CELL, TAP_SLOTS, getFurnitureType, pourPoint, recalled, tapCards, tapStands,
  type DrinkId, type FurnitureItem, type Point, type TavernView,
} from '@pixel-hotel/shared';

/** Preview only this batch as if collected now. Existing mugs in the bag are separate. */
export function caskTapHint(
  items: readonly FurnitureItem[] | null, view: Pick<TavernView, 'roomId' | 'taps' | 'lastLoaded'>,
  drink: DrinkId, mugs: number, cap: number,
): string {
  if (!items) return 'Check the taps upstairs.';
  const fill = tapFill(items, view, drink, mugs, mugs, cap);
  if (!fill) return 'No matching or free tap. Keep in bag.';
  const index = tapStands(items, view.roomId).findIndex(s => s.uid === fill.standUid);
  const number = index * TAP_SLOTS + fill.slot + 1;
  if (mugs === 1) return `Tap ${number} fits 1 mug.`;
  return `Tap ${number} fits ${fill.qty} of ${mugs} mugs.`;
}

/** One batch, one tap. A dry tap still belongs to the drink that Refill all would put there. */
export function tapFill(
  items: readonly FurnitureItem[], view: Pick<TavernView, 'roomId' | 'taps' | 'lastLoaded'>,
  drink: DrinkId, collected: number, inBag: number, cap: number, arrived?: { uid: number; pos: Point },
): { standUid: number; slot: number; qty: number; at: Point } | null {
  const stops = new Map<number, Point>();
  for (const stand of tapStands(items, view.roomId)) {
    if (arrived && stand.uid !== arrived.uid) continue;
    const bar = items.find(i => i.uid === stand.onItemUid && i.roomId === view.roomId);
    if (!bar || !getFurnitureType(bar.typeId).servedFromBehind) continue;
    const at = pourPoint(bar, stand);
    if (arrived && Math.hypot(arrived.pos.x - at.x, arrived.pos.y - at.y) > BUILD_CELL) continue;
    stops.set(stand.uid, at);
  }
  const cards = tapCards([...stops.keys()], view.taps, { [drink]: inBag }, cap)
    .filter(c => c.mugs < c.cap);
  const target = cards.find(c => c.drink === drink)
    ?? cards.find(c => !c.drink && recalled(view.lastLoaded, 'tap', c.standUid, c.slot) === drink)
    ?? cards.find(c => !c.drink && !recalled(view.lastLoaded, 'tap', c.standUid, c.slot));
  if (!target) return null;
  const { standUid, slot, mugs } = target;
  const qty = Math.min(collected, inBag, target.cap - mugs);
  if (!Number.isInteger(qty) || qty <= 0) return null;
  return { standUid, slot, qty, at: stops.get(standUid)! };
}
