// A GROUP WITH A WISH (the owner's own idea, 25 Dec; vault 'Core Keeper en Terraria - ideeen 25 dec' chapter 2). Now and then three guests
// leave a note at the door: they would like to come, ask for a few pieces in the hall and for one thing to eat or drink. The player gets it
// ready and picks the moment ('Let them come', wishGroupArrive.ts). They walk in together, sit at one table, each order what they asked for
// and pay the normal price. All three served = WISH_GROUP_RENOWN renown once for that visit and a line in the Visitors' Book. Never extra gems.
// NO CLOCK, NO PENALTY: the note stays; their patience does not run; 'Another time' costs nothing, also while they are inside. Nothing is
// used up but what they eat. A visit cut short (the game closed while they walked in) leaves the note where it was.
// One note at a time; the next one after WISH_GROUP_GAP_SERVED more orders served, the groups in turn.
// STATE: Player.seen (no SAVE bump): 'wishgroup:turn' (count = groups done or sent off: whose turn it is), 'wishgroup:since' (count = orders
// served when the last one ended), 'wishgroup:here:<id>' (they are inside; count = orders handed to them), 'wishgroup:met:<id>' (count =
// visits), 'wishgroup:wait:<id>' (invited while the tables were taken: they walk in once one is free, and nobody new comes before them).
// Plus Guest.wishGroup, runtime like Guest.regular. Pure: the time is passed in.

import data from '../data/wishGroups.json';
import type { AvatarLook } from './avatar.ts';
import { BUILD_CELL, WISH_CLEAR_H, WISH_CLEAR_MIN, WISH_CLEAR_W, WISH_LONG_TABLE_W, WISH_GROUP_ENABLED, WISH_GROUP_GAP_SERVED, WISH_GROUP_RENOWN, WISH_GROUP_SIZE } from './config.ts';
import { servedTotal } from './firstGuests.ts';
import { getFurnitureType } from './furniture.ts';
import type { GameState } from './gameState.ts';
import { rampLearning } from './guestRamp.ts';
import { kitchenZone } from './kitchen.ts';
import { getMaterialType, isDrinkId } from './materials.ts';
import { knowsRecipe } from './recipeKnown.ts';
import { regularLook, type RegularLookData } from './regularsStory.ts';
import { addRenown, renownRankOf } from './renown.ts';
import { addSeen, isSeen, seenCount } from './seen.ts';
import { unlocked } from './staging.ts';
import { stashStockFor } from './stash.ts';
import { stockFor } from './taps.ts';
import { freeTavernSeats, isTable, tavernSeats, type Guest, type MenuOffer, type TavernSeat } from './tavern.ts';
import type { MaterialId, SeenMap } from './types.ts';

export interface WishNeed {
  label: string;
  /** The piece the card names when the player has none: always for sale. */
  buy: string;
  count: number;
  anyOf: readonly string[];
}
export interface WishGroup {
  id: string;
  name: string;
  note: string;
  needs: readonly WishNeed[];
  wish: { label: string; icon: MaterialId; items: readonly MaterialId[] };
  here: string;
  happy: string;
  book: string;
  /** What the group does together when all are served (look only). */
  gesture: 'cheer' | 'wave' | 'drum';
  looks: readonly RegularLookData[];
}

export const WISH_GROUPS: readonly WishGroup[] = (data as unknown as { groups: WishGroup[] }).groups;
export const wishGroupOf = (id: string | undefined): WishGroup | undefined => WISH_GROUPS.find((g) => g.id === id);

export const WISH_TURN_KEY = 'wishgroup:turn';
export const WISH_SINCE_KEY = 'wishgroup:since';
export const wishHereKey = (id: string): string => `wishgroup:here:${id}`;
export const wishWaitKey = (id: string): string => `wishgroup:wait:${id}`;
export const wishMetKey = (id: string): string => `wishgroup:met:${id}`;

/** The clothes of the group's member k. */
export const wishGroupLook = (g: WishGroup, k: number): AvatarLook => regularLook({ look: g.looks[k % g.looks.length]!, lookSeed: 900 + k });

/** The group that is inside now, or null. */
export const wishGroupHere = (seen: SeenMap): WishGroup | null => WISH_GROUPS.find((g) => isSeen(seen, wishHereKey(g.id))) ?? null;

/** The group whose note hangs at the door (or who is inside), or null. The same one until they came or were sent off. */
export function wishGroupNow(state: GameState, enabled = WISH_GROUP_ENABLED): WishGroup | null {
  const seen = state.player.seen;
  const here = wishGroupHere(seen);
  if (here) return here;
  if (!enabled) return null;
  if (isSeen(seen, WISH_SINCE_KEY) && servedTotal(seen) - seenCount(seen, WISH_SINCE_KEY) < WISH_GROUP_GAP_SERVED) return null;
  const renown = state.tavern.renown ?? 0;
  if (rampLearning({ seen, renown }) || renownRankOf(renown) < 1 || !unlocked(state).includes('wishGroup')) return null;
  const turn = seenCount(seen, WISH_TURN_KEY);
  for (let k = 0; k < WISH_GROUPS.length; k++) {
    const g = WISH_GROUPS[(turn + k) % WISH_GROUPS.length]!;
    if (g.wish.items.some((id) => knowsRecipe(state.player, id))) return g;
  }
  return null;
}

/** What the group can order now: only what they asked for, in stock and not spoken for (also when it is off the menu). */
export function wishGroupOffers(state: GameState, g: WishGroup, guests: readonly Guest[] = state.tavern.guests): MenuOffer[] {
  return g.wish.items
    .map((id) => {
      const baseValue = getMaterialType(id).baseValue;
      return { id, price: baseValue, baseValue, stock: isDrinkId(id) ? stockFor(state.tavern, id, guests) : stashStockFor(state.tavern, id, guests) };
    })
    .filter((o) => o.stock > 0);
}

/** The seats of the table with the most of `seats` (the first on a tie). */
function fullestTable(seats: readonly TavernSeat[]): TavernSeat[] {
  const by = new Map<number, TavernSeat[]>();
  for (const s of seats) by.set(s.tableUid, [...(by.get(s.tableUid) ?? []), s]);
  return [...by.values()].sort((a, b) => b.length - a.length)[0] ?? [];
}

/** How well two seats read apart in the worst of the eight views: 1 = two whole dolls, 0 = one behind the other. */
export function seatsClear(a: { x: number; y: number }, b: { x: number; y: number }): number {
  const x = (a.x - b.x) / BUILD_CELL;
  const z = (a.y - b.y) / BUILD_CELL;
  const view = (yaw: number): number => {
    const side = Math.abs(x * Math.cos(yaw) - z * Math.sin(yaw));
    const up = Math.abs(x * Math.sin(yaw) + z * Math.cos(yaw)) / 2; // the camera's pitch is 30 degrees
    return Math.max(side / WISH_CLEAR_W, up / WISH_CLEAR_H);
  };
  return Math.min(...[0, 1, 2, 3].map((k) => view((k * Math.PI) / 4)));
}

/** The WISH_GROUP_SIZE (3) free seats at one table where they read best, or null when no table has three that do not hide each other. */
export function wishGroupSeats(free: readonly TavernSeat[]): TavernSeat[] | null {
  let best: TavernSeat[] | null = null;
  let score = WISH_CLEAR_MIN;
  for (let i = 0; i < free.length; i++) for (let j = i + 1; j < free.length; j++) {
    const [a, b] = [free[i]!, free[j]!];
    if (a.tableUid !== b.tableUid) continue;
    const ab = seatsClear(a, b);
    if (ab < score) continue;
    for (const c of free.slice(j + 1)) {
      if (c.tableUid !== a.tableUid) continue;
      const s = Math.min(ab, seatsClear(a, c), seatsClear(b, c));
      if (s > score || (s === score && !best)) [best, score] = [[a, b, c], s];
    }
  }
  return best;
}

export interface WishNeedView {
  kind: 'piece' | 'seats' | 'wish';
  label: string;
  have: number;
  want: number;
  ok: boolean;
  /** The picture: a furniture id, or for the wish a food or drink id. */
  icon: string;
  /** piece / seats: one of these lies in the bag, ready to place. */
  bag: string | null;
  /** piece / seats: what to buy. wish: null. */
  buy: string | null;
  /** seats: enough at one table, but so close that the guests would hide each other. */
  crowded?: boolean;
  /** wish: how many of them lie in the bag (they still have to go on a tap or the food counter). */
  inBag?: number;
}

export interface WishGroupView {
  id: string;
  name: string;
  note: string;
  /** False = the note at the door; true = they are inside. */
  here: boolean;
  /** Invited; they walk in as soon as a table is free. */
  coming: boolean;
  /** Inside: orders handed over so far. */
  served: number;
  size: number;
  needs: WishNeedView[];
  /** Everything stands and is in stock. */
  ready: boolean;
  /** One table has room for all of them right now. */
  tableFree: boolean;
  renown: number;
}

/** What the card shows; null = no note. */
export function wishGroupView(state: GameState, enabled = WISH_GROUP_ENABLED): WishGroupView | null {
  const g = wishGroupNow(state, enabled);
  const room = state.rooms.find((r) => r.id === state.tavern.roomId);
  if (!g || !room) return null;
  const inBag = (id: string): boolean => state.items.some((i) => i.roomId === null && i.typeId === id);
  const seats = tavernSeats(state.items, room.id, kitchenZone(room));
  const most = Math.min(WISH_GROUP_SIZE, fullestTable(seats).length);
  // A plain table is mostly too small for three to read apart: without a long one the card points there first, then at chairs.
  const long = (i: { typeId: string }): boolean => {
    const t = getFurnitureType(i.typeId);
    return isTable(t) && t.servedFromBehind !== true && t.w >= WISH_LONG_TABLE_W;
  };
  const roomy = wishGroupSeats(seats) !== null;
  const seatHelp = state.items.some((i) => i.roomId === room.id && long(i))
    ? { bag: inBag('chair') ? 'chair' : null, buy: 'chair' }
    : { bag: state.items.find((i) => i.roomId === null && long(i))?.typeId ?? null, buy: 'long_table' };
  const stock = wishGroupOffers(state, g).reduce((n, o) => n + o.stock, 0);
  const needs: WishNeedView[] = g.needs.map((n) => {
    const have = Math.min(n.count, state.items.filter((i) => i.roomId === room.id && n.anyOf.includes(i.typeId)).length);
    return { kind: 'piece', label: n.label, have, want: n.count, ok: have >= n.count, icon: n.buy, bag: n.anyOf.find(inBag) ?? null, buy: n.buy };
  });
  needs.push({ kind: 'seats', label: 'Long table, 3 seats', have: most, want: WISH_GROUP_SIZE, ok: roomy, crowded: !roomy && most >= WISH_GROUP_SIZE, icon: 'long_table', ...seatHelp });
  needs.push({
    kind: 'wish', label: g.wish.label, have: Math.min(WISH_GROUP_SIZE, stock), want: WISH_GROUP_SIZE, ok: stock >= WISH_GROUP_SIZE, icon: g.wish.icon, bag: null, buy: null,
    inBag: g.wish.items.reduce((n, id) => n + (state.player.materials[id] ?? 0), 0),
  });
  const here = isSeen(state.player.seen, wishHereKey(g.id));
  return {
    id: g.id, name: g.name, note: g.note, here, coming: !here && isSeen(state.player.seen, wishWaitKey(g.id)), served: here ? seenCount(state.player.seen, wishHereKey(g.id)) : 0, size: WISH_GROUP_SIZE, needs,
    ready: needs.every((n) => n.ok), tableFree: wishGroupSeats(freeTavernSeats(state.tavern, seats)) !== null, renown: WISH_GROUP_RENOWN,
  };
}

const withSeen = (state: GameState, seen: SeenMap): GameState => ({ ...state, player: { ...state.player, seen } });
const without = (seen: SeenMap, ...keys: string[]): SeenMap => Object.fromEntries(Object.entries(seen).filter(([k]) => !keys.includes(k)));

/** The group's turn is over (they came, or were sent off): the next note after WISH_GROUP_GAP_SERVED more orders. */
function endTurn(state: GameState, id: string, at: number): GameState {
  const seen = addSeen(without(state.player.seen, wishHereKey(id), wishWaitKey(id)), WISH_TURN_KEY, 1, at);
  return withSeen(state, { ...seen, [WISH_SINCE_KEY]: { count: servedTotal(seen), firstSeenAt: at } });
}

/** Another time: the note goes, no cost. Members who are inside and not eating yet are returned: the caller walks them out. Null = no note. */
export function declineWishGroup(state: GameState, at: number): { state: GameState; goHome: number[] } | null {
  const g = wishGroupNow(state);
  if (!g) return null;
  const goHome = state.tavern.guests.filter((c) => c.wishGroup === g.id && c.phase !== 'eat' && c.phase !== 'leave').map((c) => c.id);
  return { state: endTurn(state, g.id, at), goHome };
}

/** deliverOrder: one order more for the group (Player.seen). */
export function noteWishServed(seen: SeenMap, guest: Pick<Guest, 'wishGroup'>, at: number): SeenMap {
  return guest.wishGroup && isSeen(seen, wishHereKey(guest.wishGroup)) ? addSeen(seen, wishHereKey(guest.wishGroup), 1, at) : seen;
}

/**
 * The end of a tavern step: everybody served = the renown (once), the visit counted, the turn over (`done`). Nobody of the group left while
 * somebody was not served (the game was closed, their table went): the note hangs there again. Null = nothing changes.
 */
export function stepWishGroup(state: GameState, at: number): { state: GameState; done: { id: string; renown: number; guestIds: number[] } | null } | null {
  const g = wishGroupHere(state.player.seen);
  if (!g) return null;
  const members = state.tavern.guests.filter((c) => c.wishGroup === g.id && c.phase !== 'leave');
  if (seenCount(state.player.seen, wishHereKey(g.id)) >= WISH_GROUP_SIZE) {
    const s = endTurn(withSeen(state, addSeen(state.player.seen, wishMetKey(g.id), 1, at)), g.id, at);
    return { state: { ...s, tavern: addRenown(s.tavern, WISH_GROUP_RENOWN) }, done: { id: g.id, renown: WISH_GROUP_RENOWN, guestIds: members.map((c) => c.id) } };
  }
  return members.length === 0 ? { state: withSeen(state, without(state.player.seen, wishHereKey(g.id))), done: null } : null;
}

/** The Visitors' Book: a line per group that came. */
export function wishGroupBook(seen: SeenMap): string[] {
  return WISH_GROUPS.flatMap((g) => {
    const n = seenCount(seen, wishMetKey(g.id));
    return n > 0 ? [`${g.name} ${g.book}${n > 1 ? ` (${n} visits)` : ''}.`] : [];
  });
}
