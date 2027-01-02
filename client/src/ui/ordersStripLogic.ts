// TF-7: the pure choices of the orders strip (which buttons show, which guest a tray icon serves). No DOM here.

import { getDrinkType, getFoodType, guestsTrayCanServe, isBaseDrinkId, isFoodId, isDrinkId, knowsRecipe, tapFor, type RecipeKnower, type Tap, type TavernView, type MaterialId, type OrderChip } from '@pixel-hotel/shared';

/** Keep the remaining Mixed round guests visible even under the two-card phone cap.
 * Fill spare slots by patience, retaining the original order for tray actions. */
export function visibleOrders(all: readonly OrderChip[], cap: number, tickets?: readonly Pick<OrderChip, 'guestId' | 'item'>[], page = 0) {
  const targets = new Set<OrderChip>();
  const start = (page % Math.max(1, Math.ceil(all.length / cap))) * cap;
  if (!tickets?.length) return { chips: all.slice(start, start + cap), targets };
  for (const c of all) {
    if (c.riddle === undefined && tickets.some(t => t.guestId === c.guestId && t.item === c.item)) targets.add(c);
  }
  // Reserve the first page for Mixed round, keeping tray priority within each page.
  let spare = Math.max(0, cap - targets.size);
  const first = all.filter(c => targets.has(c) || spare-- > 0);
  const ordered = [...first, ...all.filter(c => !first.includes(c))];
  const chips = ordered.slice(start, start + cap);
  return { chips, targets };
}

/** Grab all shows when 2 or more orders that nobody works on share one item, and only with an EMPTY tray (30 Dec: one serving control at a time;
 *  with mugs on it the tray is that control). */
export function showGrabAll(chips: readonly OrderChip[], onTray = 0): boolean {
  if (onTray > 0) return false;
  const n = new Map<MaterialId, number>();
  for (const c of chips) if (c.state === 'waiting' && c.riddle === undefined) n.set(c.item, (n.get(c.item) ?? 0) + 1);
  return [...n.values()].some((v) => v >= 2);
}

/**
 * SERVE 17 DEC (tester: 'Grab all seemed to do nothing'): what Grab all says once it ran: how many orders it took and where the avatar goes.
 * `added` = orders newly queued, `name` = their item's name, `drink` = poured at the taps (else fetched at the hatch).
 */
export function grabAllSay(added: number, name: string, drink: boolean): string {
  if (added <= 0) return 'Finish this round first.';
  return `${added} × ${name}: ${drink ? 'walking to the tap' : 'going to the food counter'}.`;
}

/** Serve all shows when 2 or more orders have their mug ready on the tray. */
export function showServeAll(chips: readonly OrderChip[]): boolean {
  return chips.filter((c) => c.state === 'ready').length >= 2;
}

/** A second tap during delivery is refused too. Only report a mismatch if the tray really has none. */
export function serveAllRefusal(view: Pick<TavernView, 'guests' | 'tray'>): string | null {
  return guestsTrayCanServe(view).length ? null : 'Nothing on the tray matches an open order.';
}

/** CALM SCREEN 30 DEC (owner, serving on the phone): ONE serving control at a time. Empty tray = the cards, and Grab all over them. Mugs on the
 *  tray = the tray, with Put back, or in its place 'Serve 2' (serveAll = how many, 0 = no button) from two orders on (then no card speaks beside it). */
export function serveControls(chips: readonly OrderChip[], onTray: number): { grabAll: boolean; serveAll: number; putBack: boolean; cardSpeaks: boolean } {
  const serveAll = onTray > 0 && showServeAll(chips) ? chips.filter((c) => c.state === 'ready').length : 0;
  return { grabAll: showGrabAll(chips, onTray), serveAll, putBack: onTray > 0 && serveAll === 0, cardSpeaks: serveAll === 0 };
}

/** A tap on a tray icon serves the open order of that item with the least patience (the chips come least patience first), or null. */
export function bestGuestForTrayItem(chips: readonly OrderChip[], item: MaterialId): number | null {
  const open = chips.filter((c) => c.item === item && c.riddle === undefined && c.state !== 'pouring');
  const ready = open.find((c) => c.state === 'ready');
  return (ready ?? open[0])?.guestId ?? null;
}

type ChipAction = Pick<OrderChip, 'item' | 'state' | 'where' | 'riddle' | 'usual'> & Partial<Pick<OrderChip, 'guestId'>>;

/** Match only revealed orders, even when a guest's chip is recreated during a refresh. */
export function matchingOrder(c: ChipAction, visible: readonly ChipAction[]): boolean {
  return c.riddle === undefined && visible.some(other => other !== c &&
    (c.guestId === undefined || other.guestId !== c.guestId) &&
    other.riddle === undefined && other.item === c.item);
}

/** A matching mug can still go to any guest, even if a different ticket wears the ready mark. */
export function needsTapRefill(c: ChipAction, chips: readonly OrderChip[], taps?: readonly Tap[]): boolean {
  return c.state === 'waiting' && c.riddle === undefined && isDrinkId(c.item) &&
    taps !== undefined && !tapFor(taps, c.item) && !chips.some(o => o.item === c.item && o.state === 'ready');
}

/** What one order takes to make again: its ingredients with what the bag holds. */
export interface OrderMake {
  guestId: number;
  inputs: { id: MaterialId; have: number; need: number }[];
}

/**
 * THE ORDER CARD SHOWS THE INGREDIENTS (owner 27 Dec): the orders whose drink or dish is not there (first), or runs out with the orders that wait
 * now. Nothing while more of it stands ready, lies in the bag or is being made: then there is nothing to gather. Riddles stay secret, also in the
 * counting; a ripened drink and a recipe the player does not know have no ingredients to show.
 */
export function orderMakes(chips: readonly OrderChip[], view: Pick<TavernView, 'taps' | 'stash' | 'tray' | 'brews' | 'cooks' | 'works'>, bag: Partial<Record<MaterialId, number>>, who?: RecipeKnower): OrderMake[] {
  const open = chips.filter((c) => c.riddle === undefined);
  const left = new Map<MaterialId, number>();
  const add = (id: MaterialId, n: number): void => void left.set(id, (left.get(id) ?? 0) + n);
  for (const t of view.taps) add(t.drink, t.mugs);
  for (const s of view.stash) add(s.dish, s.plates);
  for (const m of view.tray) add(m.item, 1);
  for (const c of open) add(c.item, -1);
  const making = new Set<string>([...view.brews.map((b) => b.drink), ...view.cooks.map((c) => c.food), ...(view.works ?? []).map((w) => w.recipe)]);
  const out = open.flatMap((c): (OrderMake & { left: number })[] => {
    const n = left.get(c.item) ?? 0;
    if (n > 0 || (bag[c.item] ?? 0) > 0 || making.has(c.item) || !knowsRecipe(who, c.item)) return [];
    const from = isFoodId(c.item) ? getFoodType(c.item).inputs : isBaseDrinkId(c.item) ? getDrinkType(c.item).inputs : {};
    const inputs = (Object.entries(from) as [MaterialId, number][]).map(([id, need]) => ({ id, need, have: bag[id] ?? 0 }));
    return inputs.length ? [{ guestId: c.guestId, inputs, left: n }] : [];
  });
  return [...out.filter((m) => m.left < 0), ...out.filter((m) => m.left >= 0)].map(({ guestId, inputs }) => ({ guestId, inputs }));
}

/** The chip's hover text. Keep the type of a mystery order hidden too. */
export function chipTitle(c: ChipAction, refill = false): string {
  const where = c.where === 'bar' ? 'at the bar' : 'at a table';
  if (c.riddle !== undefined) return c.usual ? `Tap to guess the usual (${where})` : `Tap to guess the order (${where})`;
  if (refill) return `Open Taps to refill (${where})`;
  if (isFoodId(c.item)) {
    if (c.state === 'ready') return `Plate ready for delivery (${where})`;
    if (c.state === 'waiting') return `Tap to serve this dish (${where})`;
    return `Fetching the dish (${where})`;
  }
  if (c.state === 'ready') return c.where === 'bar' ? `A mug is ready: tap to hand it over (${where})` : `A mug is ready: tap to carry it over (${where})`;
  if (c.state === 'pouring') return `Pouring now (${where})`;
  if (c.state === 'queued') return `Waiting to be poured (${where})`;
  return `Hold to pour this order (${where})`;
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

/**
 * ORDERS UI 9 DEC (owner: "the normal beer icons and ui left under corner ... looks boring"): the guest's mood on the everyday order card,
 * read from the patience the strip already shows (look only, no rule): happy while over half is left, meh down to a quarter, cross below
 * that or once the guest called out (urgent).
 */
export type ChipMood = 'happy' | 'meh' | 'cross';
export function chipMood(patience: number, urgent: boolean): ChipMood {
  if (urgent || patience <= 0.25) return 'cross';
  return patience > 0.55 ? 'happy' : 'meh';
}

/** Everyday card sizes on a phone (CSS px; ordersCards.css uses the same numbers): one card + its gap, the tray block, the +N badge. */
export const CARD_PITCH = 56;
export const MORE_BADGE_W = 50;

/** Count only the visible tray. If a single card and the button cannot fit, the button sits above the row. */
export function cardsThatFit(width: number, total: number, max: number, trayW: number): number {
  const room = width - trayW;
  const hideSome = total > max || total * CARD_PITCH > room;
  return Math.max(1, Math.min(max, Math.floor((room - (hideSome ? MORE_BADGE_W : 0)) / CARD_PITCH)));
}

/**
 * Which ready cards get the gold 'perfect' star: the tray's perfect mugs go to the ready orders of their item in strip order (the serve
 * takes a perfect mug first, shared tray.ts takeMug), so the star says 'this one tips'. Returns the guest ids.
 */
export function perfectReady(chips: readonly Pick<OrderChip, 'guestId' | 'item' | 'state'>[], tray: readonly MaterialId[], perfect: readonly boolean[]): Set<number> {
  const left = new Map<MaterialId, number>();
  tray.forEach((item, i) => {
    if (perfect[i] === true) left.set(item, (left.get(item) ?? 0) + 1);
  });
  const out = new Set<number>();
  for (const c of chips) {
    if (c.state !== 'ready') continue;
    const n = left.get(c.item) ?? 0;
    if (n <= 0) continue;
    left.set(c.item, n - 1);
    out.add(c.guestId);
  }
  return out;
}

/**
 * SERVE 17 DEC (tester 17 Dec: after the learn cards the row was bare icons, a tapped card gave no sign it was being worked on): every
 * everyday card wears ONE short word over it that follows the order's state, so 'on the way' and 'pour now' read at a glance. At most
 * 5 letters (the card is 50 px wide).
 */
export function chipShort(c: Pick<OrderChip, 'item' | 'state' | 'riddle'>): string {
  if (c.riddle !== undefined && c.state === 'waiting') return 'Guess';
  if (c.state === 'ready') return 'Serve';
  if (c.state === 'pouring') return 'Hold';
  if (c.state === 'queued') return 'Going';
  if (isFoodId(c.item)) return 'Fetch';
  return 'Pour';
}

/**
 * CALM SCREEN 20 DEC (owner phone shot + tester clarity test 20 Dec: 'Next / Hold / Going / Serve' read like states, not actions): in the
 * everyday row only ONE card speaks, the lead one, and it says what a tap does; the other cards wear no word (the mug, the patience ring
 * and the state colour stay). '' = no word (a mug already on its way to the tap).
 */
export function chipLeadWord(c: Pick<OrderChip, 'item' | 'state' | 'riddle'>, refill = false): string {
  if (c.riddle !== undefined && c.state === 'waiting') return 'Tap to guess';
  if (refill) return 'Refill tap';
  if (c.state === 'ready') return 'Tap to serve';
  if (c.state === 'pouring') return 'Hold to pour';
  if (c.state === 'queued') return '';
  if (isFoodId(c.item)) return 'Tap to fetch';
  return 'Hold to pour';
}

/** CALM SCREEN 20 DEC: the card that speaks: the next one to serve, else the first card (the least patient). */
export function leadChip<T>(chips: readonly T[], next: T | null): T | null {
  return next ?? chips[0] ?? null;
}

/** M2: the matching card's line when it is the next to serve ('Next · Serve at ta...' was cut): short, the glow says which. */
export const MATCHING_NEXT = 'Serve next';

/** A confirmed handover can precede the refreshed order list. Stick to one new guest until their first action. */
export type Delivery = { guestId: number; item: MaterialId; nextId?: number };

export function followingGuest(delivery: Delivery | null, orders: readonly OrderChip[]): Delivery | null {
  if (!delivery) return null;
  // The old ticket may still be on screen, or the next guest may not have sat down yet.
  if (delivery.nextId === undefined && (!orders.length || orders.some(c => c.guestId === delivery.guestId))) return delivery;
  const first = orders[0];
  if (!first || first.item !== delivery.item || first.guestId === delivery.guestId || first.riddle !== undefined ||
      first.state !== 'waiting' || orders.some(c => c.state !== 'waiting')) return null;
  if (delivery.nextId !== undefined) return delivery.nextId === first.guestId ? delivery : null;
  return { ...delivery, nextId: first.guestId };
}

/** The chip card's verb line: what the order is and the ONE thing to do now. `name` = the item's name ("Root ale"). */
export function chipVerb(c: ChipAction, name: string, visible: readonly ChipAction[] = [], refill = false, held = false): string {
  if (held && c.state === 'queued' && isDrinkId(c.item)) {
    return matchingOrder(c, visible) ? 'Keep holding' : 'Keep holding to pour';
  }
  // Learning cards hide the usual destination badges. Never reveal a riddle by matching its item.
  if (matchingOrder(c, visible)) {
    const destination = c.where === 'bar' ? 'Bar' : 'Table';
    if (refill) return `${destination} · Refill`;
    // Tester 19 Dec D (360 px: 'Table: Root ale · tap' broke over 2 lines): one short line; the glowing card itself says tap.
    if (c.state === 'waiting') return `${destination}: ${name}`;
    if (c.state === 'ready') return `Serve at ${destination.toLowerCase()}`;
    // TESTER 19 DEC LIVE M2: the one-line card cut 'Hold anywhere to ...': short words while the pour runs.
    if (c.state === 'pouring') return 'Hold to pour';
    if (c.state === 'queued') return 'To the tap...';
  }
  if (c.riddle !== undefined && c.state === 'waiting') return c.usual ? 'The usual: tap here' : 'Guess the order: tap here';
  if (refill) return 'Refill tap';
  // The waiter carries a plate straight to the table after fetching it.
  if (isFoodId(c.item) && c.state !== 'waiting') return c.state === 'ready' ? 'Plate ready for the table' : 'Fetching the plate...';
  if (c.state === 'ready') return c.where === 'bar' ? 'Tap here to hand it over' : 'Tap here to carry it over';
  if (c.state === 'pouring') return 'Hold anywhere to pour';
  if (c.state === 'queued') return 'Going to the tap...';
  // 29 Dec: one hold walks to the tap and pours (tavernLife3d.ts chipPress); a dish is fetched with a tap.
  return `Wants ${name}: ${isFoodId(c.item) ? 'tap' : 'hold'} here`;
}
