// The tavern (step 9t): the shop room is a tavern. Pure functions on plain data; time and rng are
// passed in. The walking guests are in guests.ts, brewing in brewing.ts.
//
// - SEATS: a seat (pose 'sit') in the tavern room is a tavern seat when a table (a surface item, or
//   the bar) is next to it. Each seat has its own spot on that table: the order, the coins and the
//   empty mug lie there.
// - THE MENU: drinks (on the taps, taps.ts) and cooked dishes (in the FOOD STASH, stash.ts, 3e) with a price each. Off the menu:
//   switched off, or none on a tap / in the stash. A guest picks one thing; the price rule is the shop's (decide): too
//   expensive = they order something cheaper that they do accept, or leave with a shrug or a frown.
// - AN ORDER only counts a mug (tap) or plate (stash) as spoken for (stockFor / stashStockFor), so two guests never order the
//   same last one; it is taken when the avatar pours or fetches it (pourOrder). Old saves: an order took a dish out of the bag (migration 43 -> 44 gives it back).
// - SERVING: the player taps guests (at most SERVE_QUEUE_MAX wait), picks the next order up at the
//   bar and puts it on the guest's table spot. The guest eats, leaves coins and an empty mug or
//   plate on the spot (a Mess) and goes. Coins are only ever collected by the player (ledger
//   'tavern'); a spot with coins or a dish on it takes no new guest.

import { tasteReserveOf } from './skillRules.ts';
import { pitcherGroup, pitcherMugs, serveQueueMaxFor, trayMaxFor } from './pitcher.ts';
import type { Bonuses } from './stats.ts';
import { COMFORT_PREFER_CHANCE, CUSTOMER_FIRST_ID, GUEST_TABLE_NEAR_PX, FIRST_GUEST_DELAY_MS, GUEST_BASE_INTERVAL_MS, CUSTOMER_APPEAL_BASE, MENU_HISTORY_LENGTH, TASTE_AGED_CHANCE, WAITING_BENCH_ID } from './config.ts';
import type { AvatarLook } from './avatar.ts';
import type { Brew } from './brewing.ts';
import type { CheerMark } from './houseCheer.ts';
import type { PackedState } from './packedHouse.ts';
import type { TidyState } from './tableTidy.ts';
import type { SignatureState } from './signature.ts';
import type { Cask } from './casks.ts';
import type { Cook } from './cooking.ts';
import type { Work } from './stations.ts';
import type { GuestBarSpot } from './barSpots.ts';
import type { TrayMug } from './tray.ts';
import { counterUids, platesInStash, stashStockFor, stashStop, takePlate, type StashSlot } from './stash.ts';
import { kitchenZone } from './kitchen.ts';
import { inStaffZone, staffZones } from './npcNav.ts';
import { behindPoint, footprintRect, getFurnitureType } from './furniture.ts';
import type { Commission, CommissionDay } from './commissions.ts';
import type { ClawState } from './claw.ts';
import type { GuestSong } from './song.ts';
import type { NotableState } from './notables.ts';
import type { CriticReview, GuestVisitor } from './visitors.ts';
import type { GameState } from './gameState.ts';
import { applyChange } from './ledger.ts';
import { getDrinkType, getMaterialType, isDrinkId, materialGroup, MATERIAL_TYPES } from './materials.ts';
import type { CustomerKind, NpcMoment } from './npcTalk.ts';
import { seatSpots } from './seats.ts';
import { plateSlot } from './tableSpots.ts';
import { mugsOnTaps, pourStop, setTap, stockFor, tapFor, tapOf, type Tap } from './taps.ts';
import { decide, validPrice } from './prices.ts';
import { riddleOpen, type Riddle } from './riddle.ts';
import { tripOnLoad } from './wholeRound.ts';
import type { TavernGift } from './tavernGifts.ts';
import { addNightSale, noteNightRanOut, type TavernNight } from './tavernNight.ts';
import type { Facing, FurnitureItem, FurnitureType, MaterialId, Point, Reaction, Rect, Rng } from './types.ts';

/**
 * enter: walks in and stops just inside the door. to_seat: walks to the seat. settle: sits a moment
 * before ordering. order: waits for the order. eat: eats or drinks. no_seat: found no free seat,
 * stands a moment. no_menu: sits without an order (an empty menu, or everything too expensive).
 * leave: walks out. TF (bar guests, plan TAVERN-FLOW): to_bar walks to a bar spot, bar_wait stands a moment before ordering, bar_drink drinks the handed-over mug on the spot.
 */
/** D-TR1: 'line' = waits by the door (or on a waiting bench) for a seat to free up (queue.ts). */
export type GuestPhase = 'enter' | 'to_seat' | 'settle' | 'order' | 'eat' | 'no_seat' | 'no_menu' | 'leave' | 'to_bar' | 'bar_wait' | 'bar_drink' | 'line';

export interface GuestOrder {
  item: MaterialId;
  price: number;
  /** What they leave on the table: the price plus the drink's tip (plus the house bonus, K1). */
  coins: number;
  /** K1 slices 1 + 2: the house bonus inside `coins` (menu variety, seat comfort), for the pay popup. Absent = none. */
  extra?: { menu: number; seat: number; regular?: number };
  /** K1 slice 3: the perfect-pour tip inside `coins` (set on delivery), for the night card. Absent = none. */
  tip?: number;
  /** K1 slice 3: the drink was a perfect pour (set on delivery). */
  perfect?: boolean;
  /** K1 slice 4: the renown bonus of this order (menu variety, uncapped, + 2 x seat tier; renown.ts orderRenownBonus). Absent = 0. */
  renown?: number;
  /** K1 slice 6: the craving pay inside `coins` (a craved drink or dish, cravings.ts; outside the house-bonus cap). Absent = not craved. */
  craved?: number;
  /** 2.13 RIDDLE ORDERS: the guest described the order instead of naming it (riddle.ts). Until `riddle.guess` is set the order is not poured or carried. */
  riddle?: Riddle;
  /** GP2 THE WHOLE ROUND: the group tip inside `coins` (wholeRound.ts). Absent = none. */
  round?: number;
  /** RG2: a regular ordered their open request (regularsStory.ts); served = a friendship step. Absent = no. */
  request?: true;
}

export interface Guest {
  /** Negative ids, counting down from TavernState.nextGuestId. */
  id: number;
  kind: CustomerKind;
  look: AvatarLook;
  x: number;
  y: number;
  facing: Facing;
  /** Points still to walk to (empty = standing or sitting). */
  path: Point[];
  speed: number;
  phase: GuestPhase;
  /** The id of the first guest of the group they came with. */
  groupId: number;
  /** Their seat (kept free for them from the moment they come in); null = none. */
  seat: { uid: number; index: number } | null;
  /** True once they sit on it. */
  seated: boolean;
  tolerance: number;
  /** ms left in a phase with a timer (the pause at the door, settling, eating, standing around). */
  waitMs: number;
  order: GuestOrder | null;
  /** ms they still wait for the order (counts down only while the player is in the tavern). */
  patienceMs: number;
  /** True once they called for the order. */
  warned: boolean;
  /** ms until they may say something at the table, and until the next sip or bite. */
  talkInMs: number;
  sipInMs: number;
  reaction: Reaction | null;
  /** TF: 'bar' = a BAR GUEST (stands at barSpot, drinks only, hand-over). Missing = a table guest (old saves, no SAVE bump: guests are runtime state). */
  kind2?: 'bar' | 'table';
  /** TF: the bar spot a bar guest holds (reserved from the moment they come in). */
  barSpot?: GuestBarSpot;
  /** K1 slice 3: true once the guest ordered a second time in a night's last round (once per guest). */
  again?: boolean;
  /** 2.27 ON THE HOUSE: true once this guest got a free mug (one treat each; guests are runtime state). */
  treated?: boolean;
  /** GP2 THE WHOLE ROUND: the tray trip (TavernState.trip) this guest was served on (wholeRound.ts). */
  servedTrip?: number;
  /** G4 REGULARS: the id of the regular this guest is (regulars.ts; runtime, no SAVE bump). Absent = an ordinary guest. */
  regular?: string;
  /** D-TR1 DOOR LINE: line time waited so far (queue.ts lineWaitStep; only in phase 'line'; runtime, no SAVE bump). */
  lineMs?: number;
  /** C6 THE SINGER: this guest sings (song.ts; runtime, no SAVE bump). Absent = not singing. */
  song?: GuestSong;
  /** C6 / GT9 / FH3: this guest is a named visitor (notable, botanist, house critic; visitors.ts; runtime). Absent = an ordinary guest. */
  visitor?: GuestVisitor;
  /** NC-1: this guest is an odd character (guestKinds.ts id; cosmetic lines and look; runtime). Absent = ordinary. */
  odd?: string;
  /** C3 CALL BELL: true once a ring of the call bell gave this guest more patience (toyBlocks.ts bellCall; once per guest; runtime). */
  belled?: boolean;
  /** IDEAS B8 (regularHint.ts): this regular already pointed at a waiting order this visit (runtime, no SAVE bump). */
  hinted?: true;
  /** IDEAS B8: a regular already named this guest's waiting order (runtime, no SAVE bump). */
  pointedAt?: true;
  /** IDEAS B4 (regularChat.ts): this regular already chatted with another regular this visit (runtime, no SAVE bump). */
  chatted?: true;
  /** A GROUP WITH A WISH (wishGroup.ts): the id of the invited group this guest came with (runtime, no SAVE bump). Absent = an ordinary guest. */
  wishGroup?: string;
}

/** What a guest left on a table spot. It blocks the seat until the coins are taken and the dish is cleared. */
export interface Mess {
  id: number;
  seatUid: number;
  seatIndex: number;
  /** Where it lies (the table spot), world px. */
  x: number;
  y: number;
  coins: number;
  /** The gems a happy guest left with the coins (step S3); taken together with them. */
  gems: number;
  /** The empty mug or plate (what was served), or null. */
  dish: MaterialId | null;
  /** K1 slice 3 (night card): the perfect-pour tip and house bonus inside `coins`, and a perfect pour. Absent = none. */
  tip?: number;
  extra?: number;
  perfect?: boolean;
}

export interface MenuEntry {
  on: boolean;
  /** NO PRICE SETTING (owner 13 Dec): always the default (the thing's baseValue). A save may still hold an old custom price: it is ignored. */
  price: number;
}

export interface TavernState {
  roomId: number;
  /** The player's choices per drink or dish; what is not in here uses defaultMenuEntry. */
  menu: Record<string, MenuEntry>;
  guests: Guest[];
  /** ms until the next guests come. */
  nextGuestInMs: number;
  /** The id of the next guest (negative, counts down; kept from the old shop counter by migration 22). */
  nextGuestId: number;
  mess: Mess[];
  nextMessId: number;
  brews: Brew[];
  /** Batches cooking on stoves (step K1, cooking.ts). */
  cooks: Cook[];
  /** THE KITCHEN CHAIN (SAVE 75, stations.ts): batches on the mill, the prep tables and the oven. */
  works: Work[];
  /** Mugs ripening in casks on keg racks (step K2, casks.ts); a free slot is not stored. */
  casks: Cask[];
  /** Drinks on the taps (step T1, taps.ts): only taps that hold at least one mug. */
  taps: Tap[];
  /** 3e FOOD STASH: plates of cooked dishes in the stash slots (stash.ts): only slots that hold at least one plate. */
  stash: StashSlot[];
  /** 3e REFILL LOOP: what each tap / stash slot held last ('tap:uid:slot' / 'stash:uid:slot', slotMemo.ts). Missing = nothing remembered. */
  lastLoaded?: Record<string, MaterialId>;
  /** Guests the player tapped: their orders wait to be carried, in this order. */
  serveQueue: number[];
  /** COD-1: the waiter's tray, up to TRAY_MAX poured mugs or dishes (one pour = one mug). A mug goes to ANY guest who waits for that item. */
  tray: TrayMug[];
  /** The last MENU_HISTORY_LENGTH prices paid per drink or dish (oldest first). */
  history: Record<string, number[]>;
  lastLines: Partial<Record<NpcMoment, number>>;
  /** The time (ms) the tavern was simulated up to. */
  updatedAt: number;
  /** False in an old save until the toast that explains the tavern was shown. */
  introSeen: boolean;
  /** OA-14: the CLOSED sign: no new guests arrive (the ones inside finish). Missing = open (old saves, no SAVE bump). */
  closed?: boolean;
  /** K1 slice 3: the tavern night (tavernNight.ts): running, or over with its card not yet closed. Missing = none. */
  night?: TavernNight;
  /** K1 slice 3: the bell can ring again from this time (ms; 0 = now). SAVE 48. */
  nightRestUntil: number;
  /** K1 slice 4: the tavern's renown (renown.ts), never lost. SAVE 49. */
  renown: number;
  /** K1 slice 4: ranks whose rank-up was collected (gift given), sorted. SAVE 49. */
  renownClaimed: number[];
  /** LEARNING RECIPES (SAVE 74, recipes.ts): the renown steps collected, by their renown (renownSteps.json; the gifts of the ranks stay renownClaimed). */
  renownSteps: number[];
  /** K1 slice 5: the commission board's requests (commissions.ts); empty until first opened from rank 1. SAVE 50. */
  commissions: Commission[];
  /** K1 slice 5: today's commission count (day key, gems paid, hand-ins). SAVE 50. */
  commissionDay: CommissionDay;
  /** F1 THE TAVERN CLAW (claw.ts): tavern tokens, today's free tries and today's prize pile. SAVE 51. */
  claw: ClawState;
  /** GP2 THE WHOLE ROUND (wholeRound.ts): the waiter's tray trip count (a load after a delivery starts the next trip). Missing = 0 (optional, no SAVE bump). */
  trip?: number;
  /** GP2: a delivery happened on the current trip. Missing = no. */
  tripServed?: boolean;
  /** C6: the next time a song may start (song.ts maybeStartSong). Missing = now (optional, no SAVE bump). */
  songCheckAt?: number;
  /** C6: when a joined song last paid its gem tip (song.ts; SONG_TIP_GAP_MS). Missing = never (optional, no SAVE bump). */
  songTipAt?: number;
  /** C6: this week's notable visitor (notables.ts). Missing = none chosen yet (optional, no SAVE bump). */
  notable?: NotableState;
  /** GT9: when the botanist last came (ms). Missing = never (optional, no SAVE bump). */
  botanistAt?: number;
  /** WG8b: when the Angler last came (ms). Missing = never (optional, no SAVE bump). */
  anglerAt?: number;
  /** FH3: when the house critic last came (ms). Missing = never (optional, no SAVE bump). */
  criticAt?: number;
  /** FH3: the house critic's last review (visitors.ts). Missing = none yet (optional, no SAVE bump). */
  critic?: CriticReview;
  /** D-TR2 HOUSE CHEER (houseCheer.ts): how the last CHEER_RING guests left (0 unhappy, 1 paid, 2 delighted). Missing = empty (optional, no SAVE bump). */
  cheer?: CheerMark[];
  /** V8 THANKS POUCH (tavernGifts.ts): happy guests in a row. Missing = 0 (optional, no SAVE bump). */
  happyStreak?: number;
  /** V8: pouches and evening chests that wait to be opened, oldest first; never thrown away. Missing = none (optional, no SAVE bump). */
  gifts?: TavernGift[];
  /** D-TR15 PACKED HOUSE (packedHouse.ts): marks earned, the best seated count, the full-house clock. Missing = nothing yet (optional, no SAVE bump). */
  packed?: PackedState;
  /** D-TR4 WIPE-DOWN (tableTidy.ts): crumbs per seat, fresh (wiped) seats, last bonus per seat. Missing = none (optional, no SAVE bump). */
  tidy?: TidyState;
  /** D-TR6 HOUSE SIGNATURE (signature.ts): the rename step of the current signature dish. Missing = step 0 (optional, no SAVE bump). */
  signature?: SignatureState;
}

/** OA-14: the tavern is open for new guests (default). */
export function tavernOpen(t: Pick<TavernState, 'closed'>): boolean {
  return t.closed !== true;
}

/** OA-14: flips the OPEN / CLOSED sign; open = the default and is stored as no field. */
export function setTavernOpen(state: GameState, open: boolean): GameState {
  if (tavernOpen(state.tavern) === open) return state;
  const { closed: _drop, ...rest } = state.tavern;
  return { ...state, tavern: open ? rest : { ...rest, closed: true } };
}

/** OA-14: true when nothing can be ordered now (every menu row off or out of stock): the game hints at the sign. */
export function nothingOrderable(rows: readonly { on: boolean; stock: number }[]): boolean {
  return rows.every((r) => !r.on || r.stock <= 0);
}

export function emptyTavern(roomId: number, at: number): TavernState {
  return {
    roomId,
    menu: {},
    guests: [],
    nextGuestInMs: FIRST_GUEST_DELAY_MS,
    nextGuestId: CUSTOMER_FIRST_ID,
    mess: [],
    nextMessId: 1,
    brews: [],
    cooks: [],
    works: [],
    casks: [],
    taps: [],
    stash: [],
    serveQueue: [],
    tray: [],
    history: {},
    lastLines: {},
    updatedAt: at,
    introSeen: true,
    nightRestUntil: 0,
    renown: 0,
    renownClaimed: [],
    renownSteps: [],
    commissions: [],
    commissionDay: { key: '', gems: 0, n: 0 },
    claw: { tokens: 0, freeDay: '', freeUsed: 0, pile: null },
  };
}

function withTavern(state: GameState, tavern: Partial<TavernState>): GameState {
  return { ...state, tavern: { ...state.tavern, ...tavern } };
}

/** ms between groups of guests: GUEST_BASE_INTERVAL_MS * 100 / (100 + appeal). */
export function guestIntervalMs(appeal: number, baseMs = GUEST_BASE_INTERVAL_MS): number {
  return (baseMs * CUSTOMER_APPEAL_BASE) / (CUSTOMER_APPEAL_BASE + appeal);
}

// ---------- The menu ----------

/** True for what a guest can order: a drink or a cooked dish. */
export function isServable(id: string): id is MaterialId {
  const g = materialGroup(id);
  return g === 'drink' || g === 'food';
}

/** Until the player chooses: drinks are on the menu at their value, dishes are off (they are also dungeon food). */
export function defaultMenuEntry(id: MaterialId): MenuEntry {
  return { on: materialGroup(id) === 'drink', price: getMaterialType(id).baseValue };
}

/** The player's on / off choice; the price is ALWAYS the default (owner 13 Dec: no price setting; an old saved price is ignored). */
export function menuEntry(tavern: TavernState, id: MaterialId): MenuEntry {
  const d = defaultMenuEntry(id);
  const saved = tavern.menu[id];
  return saved && typeof saved.on === 'boolean' ? { on: saved.on, price: d.price } : d;
}

/** Puts a drink or dish on or off the menu (the only menu choice; prices are fixed, owner 13 Dec). Null if it is not servable. */
export function setMenu(state: GameState, id: string, change: { on?: boolean }): GameState | null {
  if (!isServable(id)) return null;
  const entry = { ...menuEntry(state.tavern, id), ...(change.on === undefined ? {} : { on: change.on }) };
  if (!validPrice(entry.price) || typeof entry.on !== 'boolean') return null;
  return withTavern(state, { menu: { ...state.tavern.menu, [id]: { on: entry.on, price: entry.price } } });
}

export interface MenuOffer {
  id: MaterialId;
  price: number;
  baseValue: number;
  stock: number;
}

/** What a drink or dish has in stock: a drink counts the mugs on the taps (step T1), a dish the plates in the food stash (3e). */
export function menuStock(state: GameState, id: string): number {
  return isDrinkId(id) ? mugsOnTaps(state.tavern.taps, id) : platesInStash(state.tavern.stash, id);
}

/**
 * Everything servable the player has or has put on the menu, in data order (the Menu panel's rows). A drink is a row only while it is on a
 * tap with at least one mug (step T1); its stock is the mugs on the taps. A dish is a row while it is in the bag, in the FOOD STASH or has a
 * menu entry (so it can be switched on before the stash is filled); its stock is the plates in the stash (3e): guests only order it while a
 * stash slot holds a plate (menuOffers), an empty stash takes it off what guests can order (price and on/off stay saved for the next refill).
 */
export function menuRows(state: GameState): (MenuOffer & { on: boolean })[] {
  return MATERIAL_TYPES.filter((m) => isServable(m.id) && (isDrinkId(m.id) ? mugsOnTaps(state.tavern.taps, m.id) > 0 : menuStock(state, m.id) > 0 || (state.player.materials[m.id] ?? 0) > 0 || state.tavern.menu[m.id] !== undefined)).map((m) => {
    const e = menuEntry(state.tavern, m.id);
    return { id: m.id, price: e.price, baseValue: m.baseValue, stock: menuStock(state, m.id), on: e.on };
  });
}

/**
 * What guests can order now: on the menu and in stock. A drink counts the mugs on the taps that no open order has spoken for yet
 * (`guests` lets a step pass the orders it knows of, step T1).
 */
export function menuOffers(state: GameState, guests: readonly Guest[] = state.tavern.guests): MenuOffer[] {
  return menuRows(state)
    .map((r) => ({ ...r, stock: isDrinkId(r.id) ? stockFor(state.tavern, r.id, guests) : stashStockFor(state.tavern, r.id, guests) }))
    .filter((r) => r.on && r.stock > 0)
    .map(({ id, price, baseValue, stock }) => ({ id, price, baseValue, stock }));
}

/**
 * The taste trait (step K2): with TASTE_AGED_CHANCE a guest only looks at the aged and vintage drinks when the taps have any (the price rule then works on their
 * higher value: tolerance x valueMult). The rng is only used when there is something aged to look at, so a tavern without ripened drinks plays exactly as before.
 */
export function tasteOffers(offers: readonly MenuOffer[], rng: Rng, b?: Bonuses): readonly MenuOffer[] {
  // CEL-7: with TASTE_RESERVE_CHANCE a guest looks only at RESERVE drinks when a tap has one (the rng is only used then, so seeds without reserve stay the same).
  const reserve = offers.filter((o) => isDrinkId(o.id) && getDrinkType(o.id).tier === 'reserve');
  if (reserve.length > 0 && rng() < tasteReserveOf(b)) return reserve;
  const aged = offers.filter((o) => isDrinkId(o.id) && getDrinkType(o.id).tier !== undefined);
  return aged.length > 0 && rng() < TASTE_AGED_CHANCE ? aged : offers;
}

export interface OrderChoice {
  /** What they order, or null: nothing at a price they accept. */
  order: MenuOffer | null;
  /** The face: about the order, or about the thing they wanted first when they order nothing. */
  reaction: Reaction;
  /** The thing they wanted first but found too expensive (when they took something cheaper, or nothing). */
  refused: MenuOffer | null;
}

/**
 * The menu price rule. A guest wants one thing on the menu (by rng) and takes it if price <=
 * baseValue * tolerance (big smile or smile, as in the shop). If not, they order the cheapest other
 * thing that costs less and that they do accept; if there is none they order nothing (shrug or
 * frown). Null when the menu is empty.
 */
export function chooseOrder(offers: readonly MenuOffer[], tolerance: number, rng: Rng): OrderChoice | null {
  if (offers.length === 0) return null;
  const first = offers[Math.floor(rng() * offers.length) % offers.length]!;
  const d = decide(first.price, first.baseValue, tolerance);
  if (d.buy) return { order: first, reaction: d.reaction, refused: null };
  const cheaper = offers
    .filter((o) => o.price < first.price && decide(o.price, o.baseValue, tolerance).buy)
    .sort((a, b) => a.price - b.price)[0];
  if (!cheaper) return { order: null, reaction: d.reaction, refused: first };
  return { order: cheaper, reaction: decide(cheaper.price, cheaper.baseValue, tolerance).reaction, refused: first };
}

/** The coins a guest leaves for an order: the price plus the drink's tip (rounded). */
export function coinsFor(id: MaterialId, price: number): number {
  return price + (isDrinkId(id) ? Math.round(price * getDrinkType(id).tip) : 0);
}

/** The history with one more price paid (the last MENU_HISTORY_LENGTH kept). */
export function recordOrder(history: Record<string, number[]>, id: string, price: number): Record<string, number[]> {
  return { ...history, [id]: [...(history[id] ?? []), price].slice(-MENU_HISTORY_LENGTH) };
}

// ---------- Seats ----------

/** A seat at a table. (x, y) is where the guest sits; spot is its place on the table. */
export interface TavernSeat {
  uid: number;
  index: number;
  x: number;
  y: number;
  facing: Facing;
  tableUid: number;
  spot: Point;
}

/** True for what guests sit at: a surface item (tables, a barrel, a crate) or the bar. */
export function isTable(type: FurnitureType): boolean {
  return type.surface || type.servedFromBehind === true;
}

function rectDistance(p: Point, r: Rect): number {
  const dx = Math.max(r.x - p.x, 0, p.x - (r.x + r.w));
  const dy = Math.max(r.y - p.y, 0, p.y - (r.y + r.h));
  return Math.hypot(dx, dy);
}

/** The way a guest on a seat looks: toward their table spot (the dominant axis), whatever way the stool was turned. */
function facingToward(from: Point, to: Point, fallback: Facing): Facing {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (dx === 0 && dy === 0) return fallback;
  return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
}

const SEAT_CACHE = new WeakMap<readonly FurnitureItem[], Map<string, TavernSeat[]>>();

/**
 * The tavern seats of a room: every 'sit' seat (not in the staff zone behind the bar or the kitchen zone, step T1) with a table
 * at most GUEST_TABLE_NEAR_PX away; the nearest table is its table, and the spot is the point of
 * that table nearest to the seat, a little inside its edge. Cached per items list.
 */
export function tavernSeats(items: readonly FurnitureItem[], roomId: number, kitchen: Rect | null = null): TavernSeat[] {
  let perRoom = SEAT_CACHE.get(items);
  if (!perRoom) SEAT_CACHE.set(items, (perRoom = new Map()));
  // The kitchen zone grows with the room's level without the items changing: it is part of the cache key.
  const cacheKey = kitchen ? `${roomId}:${kitchen.x},${kitchen.y},${kitchen.w},${kitchen.h}` : `${roomId}`;
  const hit = perRoom.get(cacheKey);
  if (hit) return hit;
  const floor = items.filter((i) => i.roomId === roomId && i.onItemUid === null);
  const zones = kitchen ? [...staffZones(items, roomId), kitchen] : staffZones(items, roomId);
  const tables = floor.flatMap((i) => {
    const type = getFurnitureType(i.typeId);
    return isTable(type) ? [{ uid: i.uid, rect: footprintRect(i, type), item: i, type }] : [];
  });
  const out: TavernSeat[] = [];
  for (const item of floor) {
    if (item.typeId === WAITING_BENCH_ID) continue; // D-TR1: a waiting bench's seats are line places, never table seats
    for (const s of seatSpots(item, getFurnitureType(item.typeId))) {
      if (s.pose !== 'sit' || inStaffZone(zones, s)) continue;
      let best: { uid: number; rect: Rect; item: FurnitureItem; type: FurnitureType } | null = null;
      let bestD = GUEST_TABLE_NEAR_PX;
      for (const t of tables) {
        const d = rectDistance(s, t.rect);
        if (t.uid !== item.uid && d <= bestD) {
          bestD = d;
          best = t;
        }
      }
      if (!best) continue;
      const spot = plateSlot(s, best.item, best.type);
      out.push({ uid: item.uid, index: s.index, x: s.x, y: s.y, facing: facingToward(s, spot, s.facing), tableUid: best.uid, spot });
    }
  }
  perRoom.set(cacheKey, out);
  return out;
}

export function seatKey(s: { uid: number; index: number }): string {
  return `${s.uid}:${s.index}`;
}

/** The tavern seats nobody uses: no guest (sitting or on the way), no coins or dish on the spot, not the player's. */
export function freeTavernSeats(tavern: TavernState, seats: readonly TavernSeat[], taken: readonly { uid: number; index: number }[] = []): TavernSeat[] {
  const used = new Set<string>([
    ...taken.map(seatKey),
    ...tavern.guests.flatMap((g) => (g.seat ? [seatKey(g.seat)] : [])),
    ...tavern.mess.map((m) => seatKey({ uid: m.seatUid, index: m.seatIndex })),
  ]);
  return seats.filter((s) => !used.has(seatKey(s)));
}

/** How many guests sit (or are on the way to sit) at each table. */
export function tableCompany(guests: readonly Pick<Guest, 'seat'>[], seats: readonly TavernSeat[]): (tableUid: number) => number {
  const at = new Map(seats.map((s) => [seatKey(s), s.tableUid]));
  const n = new Map<number, number>();
  for (const g of guests) {
    const t = g.seat ? at.get(seatKey(g.seat)) : undefined;
    if (t !== undefined) n.set(t, (n.get(t) ?? 0) + 1);
  }
  return (uid) => n.get(uid) ?? 0;
}

/**
 * Seats for a group of n: together at one table when a table has n free seats (FULLER TAVERN 23 Dec: the one with the most guests
 * at it by `company`; a random one when that is equal), else spread over the fullest tables. Null when fewer than n seats are free.
 */
export function pickSeats(free: readonly TavernSeat[], n: number, rng: Rng, comfort?: (s: TavernSeat) => number, company: (tableUid: number) => number = () => 0): TavernSeat[] | null {
  if (n < 1 || free.length < n) return null;
  const byTable = new Map<number, TavernSeat[]>();
  for (const s of free) byTable.set(s.tableUid, [...(byTable.get(s.tableUid) ?? []), s]);
  const tables = [...byTable.values()];
  const fits = tables.filter((t) => t.length >= n);
  const busy = Math.max(0, ...fits.map((t) => company(t[0]!.tableUid)));
  // K1 slice 2: with COMFORT_PREFER_CHANCE the group takes the comfiest table that fits (its comfiest seats). The rng is used for this only when the
  // fitting tables differ in comfort, so a tavern without comfy seats picks exactly as before.
  if (comfort && fits.length > 1) {
    const ranked = fits.map((t) => {
      const seats = [...t].sort((a, b) => comfort(b) - comfort(a)).slice(0, n);
      return { seats, score: seats.reduce((a, s) => a + comfort(s), 0) };
    });
    const best = Math.max(...ranked.map((r) => r.score));
    if (ranked.some((r) => r.score !== best) && rng() < COMFORT_PREFER_CHANCE) return ranked.find((r) => r.score === best)!.seats;
  }
  const near = fits.filter((t) => company(t[0]!.tableUid) === busy);
  if (near.length > 0) return near[Math.floor(rng() * near.length) % near.length]!.slice(0, n);
  return tables.sort((a, b) => b.length - a.length).flat().slice(0, n);
}

// ---------- Serving (the player) ----------

/** The guests waiting for an order. */
export function openOrders(tavern: TavernState): Guest[] {
  return tavern.guests.filter((g) => g.phase === 'order' && g.order !== null);
}

/**
 * The player tapped a guest (or the order bubble): the order joins the serve queue. Null if the
 * guest has no open order, is already in the queue or in the player's hands, or SERVE_QUEUE_MAX wait.
 */
export function requestServe(state: GameState, guestId: number): GameState | null {
  const t = state.tavern;
  if (!openOrders(t).some((g) => g.id === guestId && !riddleOpen(g.order))) return null; // 2.13: a riddle is guessed first (riddleGuess.ts)
  if (t.serveQueue.includes(guestId) || t.serveQueue.length >= serveQueueMaxFor(state)) return null;
  // COD-1: no more is poured than guests want it: mugs on the tray plus queued pours must stay under the guests waiting for that item.
  const item = openOrders(t).find((g) => g.id === guestId)!.order!.item;
  const wanting = openOrders(t).filter((g) => !riddleOpen(g.order) && g.order!.item === item).length;
  const claimed = t.tray.filter((m) => m.item === item).length + t.serveQueue.filter((id) => openOrders(t).some((g) => g.id === id && g.order!.item === item)).length;
  if (claimed >= wanting) return null;
  return withTavern(state, { serveQueue: [...t.serveQueue, guestId] });
}

/**
 * At the bar: the player picks up the next order of the queue (orders of guests who left meanwhile
 * are skipped). Null with nothing queued, or with a full tray.
 */
export function pickUpOrder(state: GameState): { state: GameState; guestId: number; item: MaterialId } | null {
  const n = nextOrder(state);
  if (!n) return null;
  return { state: withTavern(state, { ...tripOnLoad(state.tavern), serveQueue: n.queue.slice(1), tray: [...state.tavern.tray, { item: n.item }] }), guestId: n.guestId, item: n.item };
}

/** The order the player carries next (orders of guests who left are skipped), with the cleaned queue. Null with full hands or an empty queue. */
export function nextOrder(state: GameState): { guestId: number; item: MaterialId; queue: number[] } | null {
  const t = state.tavern;
  if (t.tray.length >= trayMaxFor(state)) return null; // D22: the big tray from the renown rank
  const open = openOrders(t);
  const queue = t.serveQueue.filter((id) => open.some((g) => g.id === id));
  const guest = open.find((g) => g.id === queue[0]);
  return guest?.order ? { guestId: guest.id, item: guest.order.item, queue } : null;
}

export type PourResult =
  | { empty: false; state: GameState; guestId: number; item: MaterialId; standUid: number | null; slot: number | null; /** 3e: a dish came from this stash slot. */ stash?: { pieceUid: number; slot: number }; /** D22: this pour filled a PITCHER for these guests (the first = guestId); its mugs are the last ones on the tray. Absent = one mug. */ pitcher?: number[] }
  | { empty: true; state: GameState; guestId: number; item: MaterialId };

/** Record even trip zero when stock actually leaves a tap or stash. A bare pickUpOrder moves no stock. */
function stockTrip(t: TavernState) {
  return { trip: t.trip ?? 0, ...tripOnLoad(t) };
}

/**
 * At the bar (step T1): the player takes the next order. A dish is picked up as before (pickUpOrder). A DRINK is poured: one mug comes off
 * the first tap that holds it and is in the player's hands. If no tap holds it (the player unloaded it after the order) nothing is
 * poured: the guest leaves the queue but the ORDER STAYS OPEN, and the result says `empty`. Null with full hands or nothing queued.
 */
export function pourOrder(state: GameState, pick?: { standUid: number; slot: number }): PourResult | null {
  const n = nextOrder(state);
  if (!n) return null;
  if (!isDrinkId(n.item)) {
    // 3e: a dish is fetched from the food stash; an empty stash leaves the order open (like an empty tap).
    const plate = takePlate(state.tavern.stash, n.item, counterUids(state));
    if (!plate) return { empty: true, state: withTavern(state, { ...noteNightRanOut(state.tavern, n.item, 'stash'), serveQueue: n.queue.slice(1) }), guestId: n.guestId, item: n.item };
    // 2.7: the last plate of that dish left the stash during a night: the card says it ran out.
    const noted = platesInStash(plate.stash, n.item) <= 0 ? { ...state, tavern: noteNightRanOut(state.tavern, n.item, 'stash') } : state;
    const r = pickUpOrder(withTavern(noted, { stash: plate.stash, trip: noted.tavern.trip ?? 0 }))!;
    return { empty: false, state: r.state, guestId: r.guestId, item: r.item, standUid: null, slot: null, stash: { pieceUid: plate.from.pieceUid, slot: plate.from.slot } };
  }
  const picked = pick ? tapOf(state.tavern.taps, pick.standUid, pick.slot) : undefined;
  const tap = picked && picked.drink === n.item && picked.mugs > 0 ? picked : tapFor(state.tavern.taps, n.item);
  if (!tap) return { empty: true, state: withTavern(state, { ...noteNightRanOut(state.tavern, n.item, 'tap'), serveQueue: n.queue.slice(1) }), guestId: n.guestId, item: n.item };
  // D22 THE PITCHER: a whole table that ordered this drink gets ONE pour of all its mugs (pitcher.ts); else one mug as before.
  const jug = pitcherGroup(state.tavern, n.guestId, tap.mugs, trayMaxFor(state) - state.tavern.tray.length);
  if (jug) {
    const groupId = state.tavern.guests.find((g) => g.id === n.guestId)!.groupId;
    const jugTaps = setTap(state.tavern.taps, { ...tap, mugs: tap.mugs - jug.length });
    const jugNoted = mugsOnTaps(jugTaps, n.item) <= 0 ? { ...state, tavern: noteNightRanOut(state.tavern, n.item, 'tap') } : state;
    const queue = n.queue.filter((id) => !jug.includes(id));
    return { empty: false, state: withTavern(jugNoted, { ...stockTrip(state.tavern), taps: jugTaps, serveQueue: queue, tray: [...state.tavern.tray, ...pitcherMugs(n.item, jug.length, groupId)] }), guestId: n.guestId, item: n.item, standUid: tap.standUid, slot: tap.slot, pitcher: jug };
  }
  const taps = setTap(state.tavern.taps, { ...tap, mugs: tap.mugs - 1 });
  // 2.7: the last mug of that drink left the taps during a night: the card says it ran dry.
  const noted = mugsOnTaps(taps, n.item) <= 0 ? { ...state, tavern: noteNightRanOut(state.tavern, n.item, 'tap') } : state;
  return { empty: false, state: withTavern(noted, { ...stockTrip(state.tavern), taps, serveQueue: n.queue.slice(1), tray: [...state.tavern.tray, { item: n.item }] }), guestId: n.guestId, item: n.item, standUid: tap.standUid, slot: tap.slot };
}

/** The guestId of a pour nobody is queued for (guests have ids below 0). */
export const NO_GUEST = 0;

/** POUR AT THE TAP (26 Dec): one mug off the tap the player chose, onto the tray, with nobody queued. Null = that tap is empty or the tray is full. */
export function pourAhead(state: GameState, standUid: number, slot: number): (PourResult & { empty: false }) | null {
  const tap = tapOf(state.tavern.taps, standUid, slot);
  if (!tap || tap.mugs < 1 || state.tavern.tray.length >= trayMaxFor(state)) return null;
  const taps = setTap(state.tavern.taps, { ...tap, mugs: tap.mugs - 1 });
  const noted = mugsOnTaps(taps, tap.drink) <= 0 ? { ...state, tavern: noteNightRanOut(state.tavern, tap.drink, 'tap') } : state;
  return { empty: false, state: withTavern(noted, { ...stockTrip(state.tavern), taps, tray: [...state.tavern.tray, { item: tap.drink }] }), guestId: NO_GUEST, item: tap.drink, standUid, slot };
}

/** Forgets the serve queue (the orders stay open). Mugs already on the tray stay there (tray.ts returnTray puts them back). */
export function cancelServe(state: GameState): GameState {
  return withTavern(state, { serveQueue: [] });
}

/** Where the player goes for a guest's order: behind the bar, then the guest's table spot. Null without a bar or that seat. */
export function serveStops(state: GameState, guestId: number): { bar: Point; table: Point } | null {
  const t = state.tavern;
  const guest = t.guests.find((g) => g.id === guestId);
  const bar = state.items.find((i) => i.roomId === t.roomId && getFurnitureType(i.typeId).servedFromBehind === true);
  const seat = guest?.seat ? tavernSeats(state.items, t.roomId, kitchenZone(state.rooms.find((r) => r.id === t.roomId))).find((s) => seatKey(s) === seatKey(guest.seat!)) : undefined;
  // TF: a bar guest has no table: the 'table' point is where they stand (a drink is handed over, never carried).
  if (!bar || (!seat && !(guest?.kind2 === 'bar'))) return null;
  // A drink is poured at its tap (step T1): the avatar stands level with the stand that holds it; else behind the middle of the bar.
  // 3e: a dish is fetched at the food stash (the serving hatch's stand point).
  const pour = guest?.order ? (isDrinkId(guest.order.item) ? pourStop(state, guest.order.item) : stashStop(state, guest.order.item)) : null;
  return { bar: pour?.at ?? behindPoint(bar, getFurnitureType(bar.typeId)), table: seat?.spot ?? { x: guest!.x, y: guest!.y } };
}

// ---------- Coins and dishes ----------

/** The player takes the coins (and the gems a happy guest tipped, step S3) of a table spot, in one change (ledger 'tavern'). Null if there are no coins. */
export function collectCoins(state: GameState, messId: number, at: number): { state: GameState; coins: number; gems: number } | null {
  const mess = state.tavern.mess.find((m) => m.id === messId);
  if (!mess || mess.coins <= 0) return null;
  const gems = mess.gems ?? 0;
  const paid = applyChange(state, { reason: 'tavern', gems: mess.coins + gems, note: gems > 0 ? 'coins and a gem from a table' : 'coins from a table' }, at);
  if (!paid) return null;
  const rest = paid.tavern.mess.flatMap((m) => (m.id !== messId ? [m] : m.dish ? [{ ...m, coins: 0, gems: 0 }] : []));
  // K1 slice 3: a running night counts every paid guest (so the card equals the night's ledger entries).
  const counted = addNightSale(paid.tavern, { seatUid: mess.seatUid, seatIndex: mess.seatIndex, gems: mess.coins + gems, tips: (mess.tip ?? 0) + gems, extra: mess.extra ?? 0, perfect: mess.perfect === true });
  return { state: withTavern(paid, { ...counted, mess: rest }), coins: mess.coins, gems };
}

/** The player clears the empty mug or plate of a table spot. Null if there is none. */
export function clearDish(state: GameState, messId: number): GameState | null {
  const mess = state.tavern.mess.find((m) => m.id === messId);
  if (!mess?.dish) return null;
  return withTavern(state, { mess: state.tavern.mess.flatMap((m) => (m.id !== messId ? [m] : m.coins > 0 ? [{ ...m, dish: null }] : [])) });
}

/** For the Map badge: open orders, tables with coins, dishes to clear. */
export function tavernCounts(tavern: TavernState): { orders: number; coins: number; dishes: number } {
  return { orders: openOrders(tavern).length, coins: tavern.mess.filter((m) => m.coins > 0).length, dishes: tavern.mess.filter((m) => m.dish !== null).length };
}
