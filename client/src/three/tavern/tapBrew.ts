import {
  barrels, brewOf, brewReady, getDrinkType, isBaseDrinkId, recalled, TAP_CAP, tapOf,
  type DrinkId, type FurnitureItem, type Inventory, type MaterialId, type Point, type TavernView,
} from '@pixel-hotel/shared';
import { tapFill } from './tapCarry.ts';

export type DryTap = { uid: number; slot: number; item: MaterialId };
type TapView = Pick<TavernView, 'roomId' | 'brews' | 'taps' | 'lastLoaded' | 'tray' | 'serveQueue' | 'toTap'>;
type BarrelVisit = { barrel: FurnitureItem; drink: DrinkId; label: 'Collect' | 'Check barrel' | 'Recipe'; readyAt: number | null };

/** Recheck the dry tap at departure and arrival. Compare barrel.uid and readyAt to
 * the original visit so a replacement batch never silently takes its place. */
export function tapBrew(
  dry: DryTap, items: readonly FurnitureItem[], view: TapView, bag: Inventory['materials'], now: number, pos: Point, seasonal = false, cap = TAP_CAP,
): BarrelVisit | null {
  const { uid, slot, item } = dry;
  if (view.tray.length || view.serveQueue.length || view.toTap || !isBaseDrinkId(item) || bag[item]
    || tapOf(view.taps, uid, slot) || recalled(view.lastLoaded, 'tap', uid, slot) !== item) return null;
  // Preview where the first collected mug would go. A partial tap takes priority
  // over a remembered slot, and only one of two empty slots can get the batch.
  const target = tapFill(items, view, item, 1, 1, cap);
  if (target?.standUid !== uid || target.slot !== slot) return null;

  return brewVisit(item, items, view, now, pos, seasonal);
}

export function brewVisit(item: DrinkId, items: readonly FurnitureItem[], view: Pick<TapView, 'roomId' | 'brews'>, now: number, pos: Point, seasonal = false): BarrelVisit | null {
  // Nearest ready batch, then the soonest matching brew, then the nearest idle barrel.
  const distance = (b: FurnitureItem) => Math.hypot(pos.x - b.x, pos.y - b.y);
  const nearby = barrels(items, view.roomId).sort((a, b) => distance(a) - distance(b));
  let idle: FurnitureItem | undefined;
  let pending: BarrelVisit | undefined;
  for (const barrel of nearby) {
    const batch = brewOf(view.brews, barrel.uid);
    if (!batch) idle ??= barrel;
    if (batch?.drink !== item) continue;
    if (brewReady(batch, now)) return { barrel, drink: item, label: 'Collect', readyAt: batch.readyAt };
    if (batch.readyAt < (pending?.readyAt ?? Infinity)) pending = { barrel, drink: item, label: 'Check barrel', readyAt: batch.readyAt };
  }
  if (pending) return pending;
  // An existing event brew can still be collected after the season ends.
  // Missing crops leave a recipe visible so the player can read the shortfall.
  if (!idle || (getDrinkType(item).event && !seasonal)) return null;
  return { barrel: idle, drink: item, label: 'Recipe', readyAt: null };
}
