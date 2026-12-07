// TF-7: the pure choices of the orders strip (which buttons show, which guest a tray icon serves). No DOM here.

import { TRAY_MAX, type MaterialId, type OrderChip } from '@pixel-hotel/shared';

/** Grab all shows when 2 or more orders that nobody works on share one item AND the tray has room for a mug (trayFree, default: unknown = free). */
export function showGrabAll(chips: readonly OrderChip[], trayFree = TRAY_MAX): boolean {
  if (trayFree <= 0) return false;
  const n = new Map<MaterialId, number>();
  for (const c of chips) if (c.state === 'waiting') n.set(c.item, (n.get(c.item) ?? 0) + 1);
  return [...n.values()].some((v) => v >= 2);
}

/** Serve all shows when 2 or more orders have their mug ready on the tray. */
export function showServeAll(chips: readonly OrderChip[]): boolean {
  return chips.filter((c) => c.state === 'ready').length >= 2;
}

/** A tap on a tray icon serves the open order of that item with the least patience (the chips come least patience first), or null. */
export function bestGuestForTrayItem(chips: readonly OrderChip[], item: MaterialId): number | null {
  const open = chips.filter((c) => c.item === item && c.state !== 'pouring');
  const ready = open.find((c) => c.state === 'ready');
  return (ready ?? open[0])?.guestId ?? null;
}

/** The chip's hover text. */
export function chipTitle(c: Pick<OrderChip, 'state' | 'where'>): string {
  const where = c.where === 'bar' ? 'at the bar' : 'at a table';
  if (c.state === 'ready') return c.where === 'bar' ? `A mug is ready: tap to hand it over (${where})` : `A mug is ready: tap to carry it over (${where})`;
  if (c.state === 'pouring') return `Pouring now (${where})`;
  if (c.state === 'queued') return `Waiting to be poured (${where})`;
  return `Tap to pour this order (${where})`;
}

/**
 * FIRST MINUTES (owner 8 Dec: people did not know what the bare drink icons were): while the tavern is new (renown under this, about the
 * first four guests served) each chip is a small card with a verb line that follows the order's state.
 */
export const ORDERS_LEARN_RENOWN = 40;
/** At most this many chip cards while learning (the rest is the +N badge): two cards fit a 412 px phone. */
export const ORDERS_LEARN_CAP = 2;

export function ordersLearning(renown: number): boolean {
  return renown < ORDERS_LEARN_RENOWN;
}

/** The chip card's verb line: what the order is and the ONE thing to do now. `name` = the item's name ("Root ale"). */
export function chipVerb(c: Pick<OrderChip, 'state' | 'where' | 'riddle'>, name: string): string {
  if (c.riddle !== undefined && c.state === 'waiting') return 'Guess the order: tap here';
  if (c.state === 'ready') return c.where === 'bar' ? 'Tap here to hand it over' : 'Tap here to carry it over';
  if (c.state === 'pouring') return 'Hold anywhere to pour';
  if (c.state === 'queued') return 'Going to the tap...';
  return `Wants ${name}: tap here`;
}
