import {
  isDrinkId, isFoodId, NIGHT_LAST_ROUND_MS, NIGHT_MS, ordersStrip, RUSH_MS,
  type MaterialId, type RushRound, type TavernView,
} from '@pixel-hotel/shared';

export const MIXED_MS = 45_000;
type Ticket = { guestId: number; item: MaterialId };
type Orders = Pick<TavernView, 'guests' | 'tray' | 'serveQueue' | 'stash' | 'taps'>;
export type MixedRound = {
  tickets: readonly Ticket[];
  pendingDrinkDishGuestId?: number;
  startLeft: number;
  phase: 'active' | 'won' | 'left' | 'expired';
  finishedMs?: number;
};

// Follow the tray's patience order for duplicate dishes. Never reveal a riddle.
function availableOrders(v: Orders) {
  const chips = ordersStrip(v).filter(c => c.riddle === undefined);
  return chips.filter((c, i) => {
    if (c.urgent || chips.findIndex(x => x.item === c.item) !== i) return false;
    return c.state === 'ready' || v.stash.some(s => s.dish === c.item && s.plates > 0)
      || v.taps.some(t => t.drink === c.item && t.mugs > 0);
  });
}

export function mixedServed(round: MixedRound): number {
  return 2 - round.tickets.length - Number(round.pendingDrinkDishGuestId !== undefined);
}

export function mixedOffer(v: Orders, rush: RushRound | null, left: number | null, menuIds: readonly MaterialId[] = []): MixedRound | null {
  if (left === null || left < NIGHT_LAST_ROUND_MS + MIXED_MS) return null;
  // A restored night can start a fresh round, but never scores earlier handovers.
  const elapsed = NIGHT_MS - left - (rush?.startMs ?? 0);
  if (elapsed < 0 || ((!rush || rush.attempt.finishedMs === null) && elapsed <= RUSH_MS)) return null;
  const available = availableOrders(v);
  const dish = available.find(c => isFoodId(c.item));
  const drink = available.find(c => isDrinkId(c.item));
  if (!dish) return null;
  if (!drink) {
    if (!v.taps.some(t => t.mugs > 0 && menuIds.includes(t.drink))) return null;
    return { tickets: [{ guestId: dish.guestId, item: dish.item }], pendingDrinkDishGuestId: dish.guestId, startLeft: left, phase: 'active' };
  }
  if (dish.guestId === drink.guestId) return null;
  const tickets = [dish, drink].map(({ guestId, item }) => ({ guestId, item }));
  return { tickets, startLeft: left, phase: 'active' };
}

export function matchesInvitation(a: MixedRound, b: MixedRound): boolean {
  return (a.pendingDrinkDishGuestId !== undefined || a.tickets.length === b.tickets.length) && a.tickets.every((t, i) =>
    t.guestId === b.tickets[i]?.guestId && t.item === b.tickets[i]?.item);
}

/** Match the existing delivery event, never taps, receipts or a later visit to the same seat. */
export function mixedStep(round: MixedRound, left: number | null, event: Ticket | Orders): MixedRound {
  if (round.phase !== 'active') return round;
  const elapsed = left === null ? Infinity : round.startLeft - left;
  if (elapsed < 0 || elapsed > MIXED_MS) return { ...round, phase: 'expired' };
  if ('guests' in event) {
    const open = ordersStrip(event);
    const waiting = round.tickets.every(t => open.some(c =>
      c.guestId === t.guestId && c.item === t.item && c.riddle === undefined));
    if (!waiting) return { ...round, phase: 'left' };
    if (round.pendingDrinkDishGuestId !== undefined) {
      const drink = availableOrders(event).find(c => isDrinkId(c.item) && c.guestId !== round.pendingDrinkDishGuestId);
      if (drink) return { ...round, pendingDrinkDishGuestId: undefined,
        tickets: [...round.tickets, { guestId: drink.guestId, item: drink.item }] };
    }
    return round;
  }
  const tickets = round.tickets.filter(t => t.guestId !== event.guestId || t.item !== event.item);
  if (tickets.length === round.tickets.length) return round;
  if (tickets.length || round.pendingDrinkDishGuestId !== undefined) return { ...round, tickets };
  return { ...round, tickets, phase: 'won', finishedMs: elapsed };
}
