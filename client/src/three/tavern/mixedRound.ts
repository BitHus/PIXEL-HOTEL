import {
  isDrinkId, isFoodId, NIGHT_LAST_ROUND_MS, NIGHT_MS, ordersStrip, RUSH_MS,
  type MaterialId, type RushRound, type TavernView,
} from '@pixel-hotel/shared';

export const MIXED_MS = 45_000;
type Ticket = { guestId: number; item: MaterialId };
type Orders = Pick<TavernView, 'guests' | 'tray' | 'serveQueue' | 'stash' | 'taps'>;
export type MixedRound = {
  tickets: readonly Ticket[];
  startLeft: number;
  phase: 'active' | 'won' | 'left' | 'expired';
  finishedMs?: number;
};

/** A single optional challenge in a live night, between rushes. Never disclose a riddle.
 * Skip duplicate items: both guests must be identifiable from their ordinary order icons. */
export function mixedOffer(v: Orders, rush: RushRound | null, left: number | null): MixedRound | null {
  if (left === null || left < NIGHT_LAST_ROUND_MS + MIXED_MS) return null;
  // A restored night can start a fresh round, but never scores earlier handovers.
  const elapsed = NIGHT_MS - left - (rush?.startMs ?? 0);
  if (elapsed < 0 || ((!rush || rush.attempt.finishedMs === null) && elapsed <= RUSH_MS)) return null;
  const chips = ordersStrip(v).filter(c => c.riddle === undefined);
  const available = chips.filter(c => {
    if (c.urgent || chips.some(x => x.guestId !== c.guestId && x.item === c.item)) return false;
    return c.state === 'ready' || v.stash.some(s => s.dish === c.item && s.plates > 0)
      || v.taps.some(t => t.drink === c.item && t.mugs > 0);
  });
  const dish = available.find(c => isFoodId(c.item));
  const drink = available.find(c => isDrinkId(c.item));
  if (!dish || !drink || dish.guestId === drink.guestId) return null;
  const tickets = [dish, drink].map(({ guestId, item }) => ({ guestId, item }));
  return { tickets, startLeft: left, phase: 'active' };
}

export function sameTickets(a: MixedRound, b: MixedRound): boolean {
  return a.tickets.length === b.tickets.length && a.tickets.every((t, i) =>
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
    return waiting ? round : { ...round, phase: 'left' };
  }
  const tickets = round.tickets.filter(t => t.guestId !== event.guestId || t.item !== event.item);
  if (tickets.length === round.tickets.length) return round;
  if (tickets.length) return { ...round, tickets };
  return { ...round, tickets, phase: 'won', finishedMs: elapsed };
}
