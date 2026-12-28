// NO WALK FOR NOTHING (28 Dec, plan 625 point 1): a tap on a barrel or stove that is still at work answers on the spot with the time left, and offers
// a free one of the same kind. Only what is worth the walk still walks: a batch that is nearly done, or a pan you can still stir. Pure, no DOM.
import {
  barrels, brewOf, brewReadyInMs, cookMs, cookOf, cookReadyInMs, getFoodType, STIR_ENABLED, STIR_OPEN, stoves,
  type Bonuses, type Cook, type FurnitureItem, type MaterialId, type Point, type TavernView,
} from '@pixel-hotel/shared';

/** Ready this soon (ms): it is done by the time you stand there. */
export const NEARLY_DONE_MS = 6_000;

export interface BusyMachine {
  /** What is in it. */
  item: MaterialId;
  leftMs: number;
  /** The nearest free one of its kind, or null. */
  free: FurnitureItem | null;
}

const nearestFree = (all: readonly FurnitureItem[], taken: (uid: number) => boolean, pos: Point): FurnitureItem | null => {
  const distance = (i: FurnitureItem): number => Math.hypot(pos.x - i.x, pos.y - i.y);
  return all.filter((i) => !taken(i.uid)).sort((a, b) => distance(a) - distance(b) || a.uid - b.uid)[0] ?? null;
};

/** null = go there: it is empty, ready, or nearly ready. */
export function busyBarrel(uid: number, items: readonly FurnitureItem[], view: Pick<TavernView, 'roomId' | 'brews'>, now: number, pos: Point): BusyMachine | null {
  const brew = brewOf(view.brews, uid);
  const leftMs = brew ? brewReadyInMs(brew, now) : 0;
  if (!brew || leftMs <= NEARLY_DONE_MS) return null;
  return { item: brew.drink, leftMs, free: nearestFree(barrels(items, view.roomId), (u) => brewOf(view.brews, u) !== undefined, pos) };
}

/** A pan nobody stirred well yet, before or in its stirring time. */
const canStirLater = (cook: Cook, now: number, skills?: Bonuses): boolean =>
  STIR_ENABLED && !cook.stirred && 1 - cookReadyInMs(cook, now) / cookMs(getFoodType(cook.food), skills) < STIR_OPEN[1];

/** The same for a stove; a pan you can still stir is worth the walk. */
export function busyStove(uid: number, items: readonly FurnitureItem[], view: Pick<TavernView, 'roomId' | 'cooks'>, now: number, pos: Point, skills?: Bonuses): BusyMachine | null {
  const cook = cookOf(view.cooks, uid);
  const leftMs = cook ? cookReadyInMs(cook, now) : 0;
  if (!cook || leftMs <= NEARLY_DONE_MS || canStirLater(cook, now, skills)) return null;
  return { item: cook.food, leftMs, free: nearestFree(stoves(items, view.roomId), (u) => cookOf(view.cooks, u) !== undefined, pos) };
}
