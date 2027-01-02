// TF-3 (docs/PLAN-TAVERN-FLOW.md): the hand-over to a BAR GUEST, the grab-all and the serve route. Pure: rng passed in.
//
// A bar guest does not get a mug carried to a table: the player pours at the tap, stands on the staff side of the bar and taps the guest (or the chip): ONE mug
// of the tray goes to them (handOver), they drink 6 to 10 s on the spot, then leave the coins and the empty mug ON THE BAR (guests.ts, Mess with seatUid = the bar piece).

import { BAR_DRINK_MAX_MS, BAR_DRINK_MIN_MS, BAR_PATIENCE_MS, BAR_SPEED_TIP_MS, BAR_SPEED_TIP_RATE, GUEST_SIP_MAX_MS, GUEST_SIP_MIN_MS } from './config.ts';
import type { GameState } from './gameState.ts';
import { isDrinkId } from './materials.ts';
import { stashFor } from './stash.ts';
import { tapFor } from './taps.ts';
import { pourTip } from './pour.ts';
import { addRenown, renownFor } from './renown.ts';
import { serveQueueMaxFor, trayMaxFor } from './pitcher.ts';
import { takeMug, type TrayMug } from './tray.ts';
import { riddleOpen } from './riddle.ts';
import { openOrders, requestServe, type Guest } from './tavern.ts';
import type { MaterialId, Point, Rng } from './types.ts';

const between = (rng: Rng, lo: number, hi: number): number => lo + Math.floor(rng() * (hi - lo));

/** The extra tip for a bar guest served fast: BAR_SPEED_TIP_RATE of the price when served within BAR_SPEED_TIP_MS of ordering (patience counts down from BAR_PATIENCE_MS). */
export function speedTip(patienceMs: number, price: number): number {
  return BAR_PATIENCE_MS - patienceMs <= BAR_SPEED_TIP_MS ? Math.round(price * BAR_SPEED_TIP_RATE) : 0;
}

/**
 * The player hands ONE mug of the tray to the bar guest `guestId`: they start drinking on the spot. The mug is one of the guest's own item (a perfect one first,
 * as for tables); the coins they leave grow by the perfect-pour tip and the speed tip. Null when that guest is not a bar guest with an open order, or the tray has no mug of it.
 */
export function handOver(state: GameState, rng: Rng, guestId: number): { state: GameState; guestId: number; item: MaterialId; tip: number; perfect: boolean } | null {
  const guest = state.tavern.guests.find((g) => g.id === guestId && g.kind2 === 'bar' && g.phase === 'order');
  const taken = guest?.order ? takeMug(state.tavern.tray, guest.order.item) : null;
  if (!guest || !guest.order || !taken) return null;
  const tip = pourTip(taken.mug.perfect === true, guest.order.price) + speedTip(guest.patienceMs, guest.order.price);
  const drinking: Guest = { ...guest, order: { ...guest.order, coins: guest.order.coins + tip, ...(tip > 0 ? { tip } : {}), ...(taken.mug.perfect === true ? { perfect: true } : {}) }, phase: 'bar_drink', waitMs: between(rng, BAR_DRINK_MIN_MS, BAR_DRINK_MAX_MS), sipInMs: between(rng, GUEST_SIP_MIN_MS, GUEST_SIP_MAX_MS) };
  // K1 slice 4: a bar guest served gives renown too.
  const tavern = addRenown({
    ...state.tavern,
    tray: taken.tray,
    serveQueue: state.tavern.serveQueue.filter(id => id !== guestId),
    guests: state.tavern.guests.map((g) => (g.id === guest.id ? drinking : g)),
  }, renownFor(guest.order, taken.mug.perfect === true));
  return { state: { ...state, tavern }, guestId: guest.id, item: taken.mug.item, tip, perfect: taken.mug.perfect === true };
}

/**
 * GRAB ALL: prefer the most urgent item with at least two unclaimed orders. Fall back to the first single if no pair remains. Respect the free tray
 * slots and SERVE_QUEUE_MAX. A guest the tray already has a mug for is passed over (least patience first, as serveRoute gives them out); requestServe keeps "never more pours than guests want that item". Null when nothing could be queued. `queued` = the guests added.
 */
export function grabAll(state: GameState): { state: GameState; queued: number[]; item: MaterialId } | null {
  const t0 = state.tavern;
  const trayMax = trayMaxFor(state); // D22: the big tray from the renown rank
  const open = [...openOrders(t0)].filter((g) => !riddleOpen(g.order)).sort((a, b) => a.patienceMs - b.patienceMs);
  // Insertion order follows the first guest still waiting for each item.
  const groups = new Map<MaterialId, number[]>();
  const mugs = new Map<MaterialId, number>();
  for (const { item } of t0.tray) mugs.set(item, (mugs.get(item) ?? 0) + 1);
  for (const g of open) {
    if (!g.order || t0.serveQueue.includes(g.id)) continue;
    const item = g.order.item;
    const ready = mugs.get(item) ?? 0;
    if (ready > 0) {
      mugs.set(item, ready - 1);
      continue;
    }
    const ids = groups.get(item) ?? [];
    ids.push(g.id);
    groups.set(item, ids);
  }
  const waiting = [...groups].filter(([item]) => isDrinkId(item) ? tapFor(t0.taps, item) : stashFor(t0.stash, item));
  const group = waiting.find(([, ids]) => ids.length >= 2) ?? waiting[0];
  if (!group) return null;
  const [item, ids] = group;
  let s = state;
  const queued: number[] = [];
  for (const id of ids) {
    if (s.tavern.tray.length + s.tavern.serveQueue.length >= trayMax || s.tavern.serveQueue.length >= serveQueueMaxFor(s)) break;
    const next = requestServe(s, id);
    if (next) {
      s = next;
      queued.push(id);
    }
  }
  return queued.length > 0 ? { state: s, queued, item } : null;
}

/**
 * SERVE ALL route (plan section 2): which open order each tray item serves (the guest with the least patience first for an item) and the order of the tour:
 * bar guests first (nearest first from `from`, then each next nearest), then table guests the same way. Pure; `where` is read from Guest.kind2.
 */
export function serveRoute(tray: readonly TrayMug[], guests: readonly Guest[], from: Point): number[] {
  const open = guests.filter((g) => g.phase === 'order' && g.order !== null && !riddleOpen(g.order)).sort((a, b) => a.patienceMs - b.patienceMs);
  const left = [...tray];
  const targets: Guest[] = [];
  for (const g of open) {
    const taken = takeMug(left, g.order!.item);
    if (!taken) continue;
    left.splice(0, left.length, ...taken.tray);
    targets.push(g);
  }
  const tour = (list: Guest[], start: Point): { ids: number[]; end: Point } => {
    const rest = [...list];
    const ids: number[] = [];
    let at = start;
    while (rest.length > 0) {
      let bi = 0;
      for (let i = 1; i < rest.length; i++) {
        if (Math.hypot(rest[i]!.x - at.x, rest[i]!.y - at.y) < Math.hypot(rest[bi]!.x - at.x, rest[bi]!.y - at.y)) bi = i;
      }
      const g = rest.splice(bi, 1)[0]!;
      ids.push(g.id);
      at = { x: g.x, y: g.y };
    }
    return { ids, end: at };
  };
  const bar = tour(targets.filter((g) => g.kind2 === 'bar'), from);
  const table = tour(targets.filter((g) => g.kind2 !== 'bar'), bar.end);
  return [...bar.ids, ...table.ids];
}
