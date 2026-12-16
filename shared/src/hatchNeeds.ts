import type { TavernView } from './api.ts';
import { isFoodId } from './materials.ts';
import { riddleOpen } from './riddle.ts';
import type { StashCard } from './stash.ts';
import type { MaterialId } from './types.ts';

/** Allocate ready plates to the least patient guests first. Only uncovered, revealed orders need more food. */
export function hatchNeeds(view: Pick<TavernView, 'guests' | 'tray' | 'stash'>): { dish: MaterialId; missing: number }[] {
  const ready = new Map<MaterialId, number>();
  for (const { dish, plates } of view.stash) ready.set(dish, (ready.get(dish) ?? 0) + plates);
  for (const { item } of view.tray) ready.set(item, (ready.get(item) ?? 0) + 1);

  const needs = new Map<MaterialId, number>();
  const waiting = view.guests.filter(g => g.phase === 'order').sort((a, b) => a.patienceMs - b.patienceMs);
  for (const { order } of waiting) {
    if (!order || riddleOpen(order) || !isFoodId(order.item)) continue;
    const dish = order.item;
    const plates = ready.get(dish) ?? 0;
    if (plates > 0) ready.set(dish, plates - 1);
    else needs.set(dish, (needs.get(dish) ?? 0) + 1);
  }
  return Array.from(needs, ([dish, missing]) => ({ dish, missing }));
}

/** Match stashTarget's slot preference, limiting a single load to waiting orders. */
export function hatchFill(slots: readonly StashCard[], dish: MaterialId, missing: number, inBag: number): { pieceUid: number; slot: number; qty: number } | null {
  if (!isFoodId(dish)) return null;
  const target = slots.find(s => s.dish === dish && s.plates < s.cap)
    ?? slots.find(s => s.dish === null && s.plates < s.cap);
  if (!target) return null;
  const qty = Math.min(missing, inBag, target.cap - target.plates);
  return Number.isInteger(qty) && qty > 0 ? { pieceUid: target.pieceUid, slot: target.slot, qty } : null;
}
