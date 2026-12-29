// The tavern's guests (step 9t). Pure: time (dtMs, at) and rng are passed in.
//
// Guests come alone, as a pair or as a group of 3 or 4, every guestIntervalMs(appeal). They look for
// free seats at a table (together when a table has room), walk in through the door and sit. No
// free seat: they stand a moment, say so and leave. Never more guests than the tavern has seats,
// and within the keeper level, skill and renown limit.
// A seated guest orders after a moment (tavern.ts chooseOrder: the menu price rule). The order
// waits until the player brings it (deliverOrder); then the guest eats or drinks for 20 to 40 s
// (sips, talk with the table), leaves coins and the empty mug or plate on the table spot and walks
// out. A guest who waits longer than
// GUEST_PATIENCE_MS leaves unhappy and pays nothing (the order goes back to the bag).
// AWAY RULE: nothing happens without the player. The patience only runs while the player is in the
// tavern (TavernWorld.playerHere). While the player is elsewhere, or the game was closed
// (catchUpTavern: maths only), guests only come while fewer than AWAY_ORDERS_MAX wait with an open
// order, and those never walk off.
// Guests use the customers' nav grid (the staff zone behind the bar is blocked for them).

import { walkAvatar, type Avatar } from './avatar.ts';
import { grantXp } from './xp.ts';
import type { SurpriseTier } from './config/surprise.ts';
import { noteCheer, paidMark, pushCheer } from './houseCheer.ts';
import { isFresh, leaveCrumbs, takeFresh } from './tableTidy.ts';
import { signatureRenown } from './signature.ts';
import { stepPacked, type PackedEvent } from './packedHouse.ts';
import { PACKED_HOUSE_ENABLED } from './config/houseCheer.ts';
import {
  TIDY_ENABLED,
  PAIRING_GEMS,
  GUEST_APPROACH_PX,
  GUEST_DAWDLE_LINE,
  GUEST_LEAD_MS,
  GUEST_RAMP_ENABLED,
  BAR_GUESTS_ENABLED,
  BAR_PATIENCE_MS,
  BAR_PATIENCE_WARN_MS,
  BUILD_CELL,
  GUEST_BODY_PX,
  CUSTOMER_ENTER_PAUSE_MS,
  CUSTOMER_FIRST_ID,
  CUSTOMER_SPEED_VARIATION,
  CUSTOMER_WALK_SPEED,
  GUEST_EAT_MAX_MS,
  GUEST_EAT_MIN_MS,
  GUEST_GROUP_GAP_PX,
  GUEST_LOOK_PX,
  GUEST_GROUP_STAGGER_MS,
  GUEST_GROUP_WEIGHTS,
  COMPANY_STAY,
  GUEST_NO_MENU_MAX_MS,
  GUEST_NO_MENU_MIN_MS,
  FIRST_GUEST_EAT_MS,
  FIRST_ORDER_AFTER_MS,
  MENU_FACE_TOLERANCE,
  GUEST_NO_SEAT_MS,
  GUEST_ORDER_AFTER_MAX_MS,
  GUEST_ORDER_AFTER_MIN_MS,
  GUEST_PATIENCE_MS,
  GUEST_PATIENCE_WARN_MS,
  GUEST_REFUSE_MS,
  GUEST_ROOM_REMARK_CHANCE,
  GUEST_SEAT_REACH_PX,
  GUEST_SIP_MAX_MS,
  GUEST_SIP_MIN_MS,
  GUEST_TALK_MAX_MS,
  GUEST_TALK_MIN_MS,
  TALK_CHANCE,
  HURRIED_SPEED_BONUS,
  REMARK_APPEAL_MIN,
  NIGHT_SECOND_ORDER_CHANCE,
  REGULARS_ENABLED,
  REGULAR_USUAL_MIN_OFFERS,
  RIDDLES_ENABLED,
  DOOR_LINE_ENABLED,
  GUESTS_WAIT_FOR_MENU,
  WISH_GROUP_RETRY_MS,
} from './config.ts';
import { canServeSoon } from './serveReady.ts';
import { firstGuestsPatient, firstRegularDue } from './firstGuests.ts';
import { stepSecondTable } from './secondTable.ts';
import { lineCap, lineGivesUp, lineSpots, lineWaitStep, type LineSpot } from './queue.ts';
import { barSpotFor, barSpotIndex, barSpots, barTopPoint, chooseSpot, freeBarSpots, type BarSpot } from './barSpots.ts';
import { pourTip } from './pour.ts';
import type { Bonuses } from './stats.ts';
import { awayOrdersMaxOf, bonusesOf, guestIntervalScaled, guestPatienceOf, offlineMaxMsOf } from './skillRules.ts';
import { dawdleMs, rampGuestLimit, isDawdler, openGuests, rampAwayMax, rampClock, rampGroupMax, rampIntervalBase, rampLearning, rampOpenMax } from './guestRamp.ts';
import { returnTray, takeMug } from './tray.ts';
import { guestLook, rollGuestKind, rollTolerance } from './guestLook.ts';
import { kitchenZone } from './kitchen.ts';
import { guestZones, npcGrid, npcPath } from './npcNav.ts';
import { enterSpot, exitOutside, isOutside, leaveSpot, pathPasses, routeAround, sidestepPoint, steppingAside, waitOutside, walkSpacing, type SpacingBody } from './guestSpacing.ts';
import { doorPoint } from './furniture.ts';
import type { GameState } from './gameState.ts';
import { tavernGemDrop } from './gems.ts';
import { getMaterialType, isDrinkId, isFoodId } from './materials.ts';
import type { NavGrid } from './nav.ts';
import { GAG_MOMENTS, maybeSay, reactionMoment, talkChance, type NpcMoment, type TalkMoment } from './npcTalk.ts';
import type { Room } from './room.ts';
import { tavernAppeal } from './appeal.ts';
import { menuRemark, menuTalkRng } from './menuTalk.ts';
import { gardenAppeal } from './realm/pondCharm.ts';
import { showcaseNear } from './showcase.ts';
import { SHOWCASE_TALK_CELLS, SHOWCASE_TALK_SHARE } from './config/showcase.ts';
import {
  chooseOrder,
  coinsFor,
  freeTavernSeats,
  guestIntervalMs,
  menuOffers,
  openOrders,
  pickSeats,
  tableCompany,
  recordOrder,
  tasteOffers,
  seatKey,
  tavernSeats,
  type Guest,
  type GuestOrder,
  type MenuOffer,
  type Mess,
  type TavernSeat,
  type TavernState,
} from './tavern.ts';
import { activeCravings, cravingBonus, cravingOffers, isCraved } from './cravings.ts';
import { recipeTastes } from './recipeKnown.ts';
import { familyClue, guestPreference, tasteThanks } from './menuTastes.ts';
import { houseBonusCap, orderHouseBonus } from './houseBonus.ts';
import { breakHappyRow, giftsOf, noteHappyGuest, type TavernGiftSource } from './tavernGifts.ts';
import { endNight, lastRound, nightActive, nightInterval, noteNightServed, noteNightUnhappy, stepNight } from './tavernNight.ts';
import { seatGems } from './seatComfort.ts';
import { addRenown, orderRenownBonus, renownFor } from './renown.ts';
import { errandRegulars } from './errands.ts';
import { eveningArriveLine, isEvening, regularsTonight, seeYouLine, weekdayOf } from './regularEvenings.ts';
import { firstRegular, friendLine, meetRegular, pickRegular, regularGems, regularLine, regularOf, regularVisits, regularWish, wishOffers } from './regulars.ts';
import { keepsakeSeat, keepsakeSitLine, placedKeepsake, seatByKeepsake } from './keepsakeSeat.ts';
import { regularChat } from './regularChat.ts';
import { seasonLookAt } from './seasons.ts';
import { busyHint } from './regularHint.ts';
import { blockRemark, roomRemark, wornRemark } from './regularRemark.ts';
import { worldAskStep } from './regularWorldAsk.ts';
import { eveningWishLine } from './eveningGuest.ts';
import { noteWishServed, stepWishGroup, wishGroupOf, wishGroupOffers } from './wishGroup.ts';
import { stepWishArrival } from './wishGroupArrive.ts';
import { showMeStep } from './regularShowMe.ts';
import { askHint, favouriteSeat, noteRequestServed, regularLook, requestDue, requestLine, tellStory, usualDue, usualRiddle } from './regularsStory.ts';
import type { FurnitureItem, MaterialId, Player, Point, Reaction, Rng, SeenMap } from './types.ts';
import { isRiddleGuest, makeRiddle, riddleOpen } from './riddle.ts';
import { noteDelivery } from './wholeRound.ts';
import { PAIRING_RENOWN, markPaired, pairingMatchAtTable, recordPairing } from './pairings.ts';
import { grantEarnedHats } from './hats.ts';
import { isSeen, recordServed } from './seen.ts';
import { applyChange } from './ledger.ts';
import { clothingCount } from './wardrobe.ts';
import { noteServed, visitorLeaves, visitorOffers, visitorOrdersAgain, visitorWishLine, visitorInfo } from './visitors.ts';
import { arriveSpecials, oddLeaveLine, specialArriveLine, type VisitorEvent } from './visitorsLive.ts';

/** The world a tavern step needs. */
export interface TavernWorld {
  room: Room;
  /** All the player's items (the tavern room's are used). */
  items: readonly FurnitureItem[];
  grid: NavGrid;
  /** True while the player is in the tavern room: only then the guests' patience runs. */
  playerHere: boolean;
  /** The player is down in the own cellar: still the house, so the tavern night's clock runs on (guests and patience: playerHere). */
  cellarHere?: boolean;
  /** Seats the player's avatar uses (guests do not sit there). */
  seatsTaken?: readonly { uid: number; index: number }[];
  /** CEL-2: the attached kitchen and cellar room ids (their pieces count for the appeal). */
  attached?: readonly number[];
  /** TF: bar guests on or off for this step (default config BAR_GUESTS_ENABLED, off until the client draws them). */
  barGuests?: boolean;
  /** G4: regulars on or off for this step (default config REGULARS_ENABLED). */
  regulars?: boolean;
  /** D-TR1: the door line on or off for this step (default config DOOR_LINE_ENABLED). */
  doorLine?: boolean;
  /** Owner 4 Dec: guests wait for something to serve, on or off for this step (default config GUESTS_WAIT_FOR_MENU; serveReady.ts). */
  waitForMenu?: boolean;
  /** GUEST RAMP (guestRamp.ts): false = the rules of before (tests); default GUEST_RAMP_ENABLED. */
  guestRamp?: boolean;
  /** C6 / GT9 / FH3: named visitors on or off for this step (default config VISITORS_ENABLED). */
  visitors?: boolean;
  /** NC-1: odd guests on or off for this step (default config ODD_GUESTS_ENABLED). */
  oddGuests?: boolean;
  /** 2.13: riddle orders on or off for this step (default config RIDDLES_ENABLED). */
  riddles?: boolean;
}

export type TavernEvent =
  /** The guest list changed (someone came, sat down, left, or got a new path). */
  | { t: 'guests'; guests: Guest[] }
  | { t: 'say'; guestId: number; text: string }
  /** A guest ordered (the order bubble). `refused`: what they wanted first but found too expensive. */
  | { t: 'order'; guestId: number; item: MaterialId; price: number; reaction: Reaction; refused?: MaterialId; /** 2.13: a riddle order: what they said (the item is hidden until a guess). */ riddle?: string }
  /** A guest found the menu too expensive and orders nothing (the face). */
  | { t: 'refuse'; guestId: number; item: MaterialId; reaction: Reaction }
  /** A sip or a bite. */
  | { t: 'sip'; guestId: number }
  /** A guest finished: coins and the empty dish lie on the table spot. */
  | { t: 'coins'; guestId: number; mess: Mess }
  /** A guest waited too long and leaves without paying. */
  | { t: 'unhappy'; guestId: number }
  /** K1 slice 3: the tavern night started (the bell), reached its last round, or ended (the card is ready: TavernView.night). */
  | { t: 'night'; phase: 'start' | 'last_round' | 'end' }
  /** V8: a thanks pouch or an evening chest now waits in the tavern (TavernView.gifts). */
  | { t: 'gift'; source: TavernGiftSource; tier: SurpriseTier }
  /** D-TR15: a packed house mark was earned (xp only), or a full-house party starts (confetti). */
  | PackedEvent
  /** C6 / GT9 / FH3: a named visitor left (signed the Visitors' Book, gave a notebook page, wrote a review; visitorsLive.ts). */
  | VisitorEvent
  /** A GROUP WITH A WISH (wishGroup.ts): all of them were served: the renown they gave, and who still sits there. */
  | { t: 'wish_group'; id: string; renown: number; guestIds: number[] }
  /** Owner 4 Dec: the guest clock is due but nothing can be served (serveReady.ts): nobody comes. Once per quiet spell, only while the player is here and the sign is open. */
  | { t: 'quiet' };

/** A guest as an avatar (for drawing and walking). */
export function guestAvatar(g: Guest, roomId: number): Avatar {
  const state = g.path.length > 0 ? 'walk' : g.seated ? 'sit' : 'idle';
  return { id: g.id, name: 'Guest', look: g.look, roomId, x: g.x, y: g.y, facing: g.facing, state };
}

/** The ramp's inputs from a state (guestRamp.ts). */
const rampOf = (s: GameState): { seen: GameState['player']['seen']; renown: number; level: number; bonuses: ReturnType<typeof bonusesOf> } => ({ seen: s.player.seen, renown: s.tavern.renown ?? 0, level: s.player.level, bonuses: bonusesOf(s.player) });

/** 1 to 4 by GUEST_GROUP_WEIGHTS. */
export function rollGroupSize(rng: Rng): number {
  const total = GUEST_GROUP_WEIGHTS.reduce((a: number, b) => a + b, 0);
  let r = rng() * total;
  for (let k = 0; k < GUEST_GROUP_WEIGHTS.length; k++) {
    r -= GUEST_GROUP_WEIGHTS[k]!;
    if (r < 0) return k + 1;
  }
  return GUEST_GROUP_WEIGHTS.length;
}

const between = (rng: Rng, lo: number, hi: number): number => lo + Math.floor(rng() * (hi - lo));

export function newGuest(id: number, groupId: number, rng: Rng, at: Point, seat: TavernSeat | null, bar?: BarSpot): Guest {
  const kind = rollGuestKind(rng);
  let speed = CUSTOMER_WALK_SPEED * (1 + (rng() * 2 - 1) * CUSTOMER_SPEED_VARIATION);
  if (kind === 'hurried') speed *= 1 + HURRIED_SPEED_BONUS;
  return {
    id,
    kind,
    look: guestLook(id),
    x: at.x,
    y: at.y,
    facing: 'up',
    path: [],
    speed,
    phase: 'enter',
    groupId,
    seat: seat ? { uid: seat.uid, index: seat.index } : null,
    seated: false,
    tolerance: rollTolerance(rng),
    waitMs: CUSTOMER_ENTER_PAUSE_MS,
    order: null,
    patienceMs: GUEST_PATIENCE_MS,
    warned: false,
    talkInMs: between(rng, GUEST_TALK_MIN_MS, GUEST_TALK_MAX_MS),
    sipInMs: 0,
    reaction: null,
    ...(bar ? { kind2: 'bar' as const, barSpot: { barUid: bar.barUid, c: bar.cell.c, r: bar.cell.r } } : {}),
  };
}

/** GW-1: a guest for the spacing rule (guestSpacing.ts). */
export function bodyOf(c: Guest): SpacingBody {
  return { id: c.id, x: c.x, y: c.y, path: c.path, speed: c.speed, seated: c.seated };
}

const samePath = (a: readonly Point[], b: readonly Point[]): boolean => a.length === b.length && a.every((p, i) => p.x === b[i]!.x && p.y === b[i]!.y);

function withTavern(state: GameState, tavern: Partial<TavernState>): GameState {
  return { ...state, tavern: { ...state.tavern, ...tavern } };
}

/** The seats a guest can walk to from the door (the walk ends at most GUEST_SEAT_REACH_PX from the seat). */
export function reachable(g: NavGrid, door: Point, seats: readonly TavernSeat[]): TavernSeat[] {
  return seats.filter((s) => {
    const path = npcPath(g, door, s);
    const end = path[path.length - 1] ?? door;
    return Math.hypot(end.x - s.x, end.y - s.y) <= GUEST_SEAT_REACH_PX;
  });
}

/**
 * An order takes nothing yet: a DRINK stays on its tap until the avatar pours it (step T1) and a DISH stays in the food stash until the avatar
 * fetches it (3e); the open order counts as spoken for (taps.ts stockFor, stash.ts stashStockFor), menuOffers already checked it.
 * (Kept as a step so the order flow reads the same; the ledger reason 'tavern_order' is only used by old saves and the migration.)
 */
function reserve(state: GameState, _item: MaterialId, _at: number): GameState | null {
  return state;
}

/** A guest leaves unserved: the order goes back to the bag and out of the player's queue (a mug on the tray stays: any guest wanting it can have it). */
function giveBack(state: GameState, g: Guest, at: number): GameState {
  if (!g.order) return state;
  // Nothing was taken for the order (a drink is poured from the tap, a dish fetched from the stash, 3e): only the queue is cleared.
  void at;
  return withTavern(state, { serveQueue: state.tavern.serveQueue.filter((id) => id !== g.id) });
}

/**
 * A happy guest sometimes tips a gem (step S3): one who did not have to call out for the order and did not frown at the price. The chance is set by the
 * rank of what they ordered (config GEMS.tavern and TAVERN_GEM_CHANCE_MULT); the rng is passed in.
 */
export function guestTip(g: Pick<Guest, 'warned' | 'reaction'>, item: MaterialId, rng: Rng, b?: Bonuses): number {
  if (g.warned || g.reaction === 'frown' || g.reaction === 'shrug') return 0;
  return tavernGemDrop(getMaterialType(item).rank, rng, b);
}

/** A guest finished eating: coins (and maybe a gem) and the empty dish on their table spot, the price in the history. */
function leaveMess(state: GameState, g: Guest, seat: TavernSeat | undefined, rng: Rng): { state: GameState; mess: Mess | null } {
  if (!g.order) return { state, mess: null };
  const t = state.tavern;
  // TF: a bar guest leaves the coins and the mug ON THE BAR in front of the spot (seatUid = the bar piece, seatIndex = barSpotIndex).
  const at = seat?.spot ?? (g.barSpot ? barTopPoint(g, g.facing, BUILD_CELL) : { x: g.x, y: g.y });
  const seatUid = g.seat?.uid ?? g.barSpot?.barUid ?? 0;
  const seatIndex = g.seat?.index ?? (g.barSpot ? barSpotIndex({ c: g.barSpot.c, r: g.barSpot.r }) : -1);
  const o = g.order;
  const extra = (o.extra?.menu ?? 0) + (o.extra?.seat ?? 0) + (o.extra?.regular ?? 0);
  const mess: Mess = { id: t.nextMessId, seatUid, seatIndex, x: at.x, y: at.y, coins: o.coins, gems: guestTip(g, o.item, rng, bonusesOf(state.player)), dish: o.item, ...(o.tip ? { tip: o.tip } : {}), ...(extra > 0 ? { extra } : {}), ...(o.perfect ? { perfect: true } : {}) };
  const paid = withTavern(state, { mess: [...t.mess, mess], nextMessId: t.nextMessId + 1, history: recordOrder(t.history, g.order.item, g.order.price), cheer: pushCheer(t.cheer, paidMark(mess)) }); // D-TR2: a paying guest marks the house cheer
  // V8: a happy guest; a full row leaves a thanks pouch at this seat.
  return { state: withTavern(paid, noteHappyGuest(paid.tavern, state.player.seen, { uid: seatUid, index: seatIndex }, rng)), mess };
}

/** RG2: one more request served in Player.seen when this guest is a regular who ordered their request. */
function noteRequest(guest: Guest, seen: SeenMap, at: number): SeenMap {
  return guest.regular && guest.order?.request ? noteRequestServed(seen, guest.regular, at) : seen;
}

/** D24: the Book counts table deliveries (including pitchers), not simply owning a dish or pouring a drink. */
export function lastTableProgress(p: Pick<Player, 'seen'>): { dish: boolean; drink: boolean } {
  let dish = false;
  let drink = false;
  for (const [key, entry] of Object.entries(p.seen)) {
    if (!key.startsWith('served:') || !(entry.count > 0)) continue;
    const id = key.slice('served:'.length);
    dish ||= isFoodId(id);
    drink ||= isDrinkId(id);
    if (dish && drink) break;
  }
  return { dish, drink };
}

/** A single handover can finish both deeds. No extra service history is kept. */
function grantLastTableDeeds(state: GameState, at: number, wiped: boolean, secondTable: boolean): GameState {
  const unearned = (id: string) => !clothingCount(state.player, id) && !isSeen(state.player.seen, id);
  const pieces: string[] = [];
  if (wiped && unearned('last_table_cap')) {
    const { dish, drink } = lastTableProgress(state.player);
    if (dish && drink) pieces.push('last_table_cap');
  }
  if (secondTable && unearned('last_table_waistcoat')) pieces.push('last_table_waistcoat');
  if (!pieces.length) return state;
  return applyChange(state, { reason: 'deed', addClothing: pieces, note: `deed ${pieces.join(',')}` }, at) ?? state;
}

/**
 * FULLER TAVERN 23 Dec: how much longer a guest stays because they have company at their table (1 = no longer): only while another chair is
 * free, so nobody is kept out, and never on a tavern night.
 */
export function companyStay(state: GameState, guest: Pick<Guest, 'id' | 'seat'>): number {
  if (!guest.seat || nightActive(state.tavern)) return 1;
  const seats = tavernSeats(state.items, state.tavern.roomId);
  const own = seats.find((k) => seatKey(k) === seatKey(guest.seat!));
  if (!own || freeTavernSeats(state.tavern, seats).length === 0) return 1;
  return tableCompany(state.tavern.guests.filter((g) => g.id !== guest.id && g.phase !== 'leave'), seats)(own.tableUid) > 0 ? COMPANY_STAY : 1;
}

/**
 * The player puts ONE mug (or dish) of the tray on the table of the guest guestId: that guest starts eating. The mug taken is one of the
 * guest's own item (COD-1: a mug is not tied to the guest it was poured for). Null when that guest no longer waits or the tray
 * has no mug of what they ordered.
 */
export function deliverOrder(state: GameState, rng: Rng, guestId: number, at = 0, route?: 'manual_second'): { state: GameState; guestId: number; item: MaterialId; perfect: boolean; tip: number; round: { guestIds: number[]; tip: number } | null; pairing?: { drink: string; dish: string } } | null {
  const guest = state.tavern.guests.find((g) => g.id === guestId && g.phase === 'order');
  const taken = guest?.order && !riddleOpen(guest.order) ? takeMug(state.tavern.tray, guest.order.item) : null;
  if (!guest || !taken) return null;
  const hold = taken.mug;
  const tip = pourTip(hold.perfect === true, guest.order?.price ?? 0);
  const perfect = hold.perfect === true;
  const match = pairingMatchAtTable(state, guest.id, hold.item);
  const pairing = match?.pairing;
  let order = guest.order ? { ...guest.order, coins: guest.order.coins + tip, ...(tip > 0 ? { tip } : {}), ...(perfect ? { perfect: true } : {}) } : null;
  if (pairing && order) {
    // Paid once, on delivery of the second item. Keep the perfect pour separate.
    const extra = order.extra ?? { menu: 0, seat: 0 };
    const room = houseBonusCap(order.price) - extra.menu - extra.seat - (extra.regular ?? 0);
    const bonus = Math.min(PAIRING_GEMS, room);
    if (bonus > 0) order = { ...order, coins: order.coins + bonus, extra: { ...extra, menu: extra.menu + bonus } };
    order = markPaired(order);
  }
  // The roll stays for the first guest too, so the rng streams do not shift.
  const rolled = Math.round(between(rng, GUEST_EAT_MIN_MS, GUEST_EAT_MAX_MS) * companyStay(state, guest));
  const stay = guest.id === CUSTOMER_FIRST_ID && state.tavern.renown === 0 ? Math.min(rolled, FIRST_GUEST_EAT_MS) : rolled;
  // C6 / GT9 / FH3: a visitor's hand-over is noted (the wish is judged when they leave; visitors.ts).
  const eating: Guest = noteServed({ ...guest, order, phase: 'eat', waitMs: stay, sipInMs: between(rng, GUEST_SIP_MIN_MS, GUEST_SIP_MAX_MS) }, hold.item, perfect, (guest.order?.craved ?? 0) > 0);
  const served0 = withTavern(state, {
    tray: taken.tray,
    serveQueue: state.tavern.serveQueue.filter(id => id !== guestId),
    guests: state.tavern.guests.map((g) => {
      if (g.id === guest.id) return eating;
      return g.id === match?.partnerId && g.order ? { ...g, order: markPaired(g.order) } : g;
    }),
  });
  // K1 slice 4: every guest served gives renown.
  // 2.7: a running night counts what was handed over (the best seller line).
  // D-TR4: a freshly wiped seat adds a little renown; D-TR6: the house signature dish adds a little renown (both renown only).
  // A real wipe qualifies even while this seat's renown bonus is cooling down.
  const wiped = TIDY_ENABLED && guest.seated && guest.kind2 !== 'bar' && guest.seat && isFresh(served0.tavern.tidy, seatKey(guest.seat), at);
  const fresh = guest.seat ? takeFresh(served0.tavern.tidy, seatKey(guest.seat), at) : { tidy: served0.tavern.tidy, renown: 0 };
  const extraRenown = fresh.renown + signatureRenown(state, hold.item);
  const tidied = fresh.tidy ? { ...served0.tavern, tidy: fresh.tidy } : served0.tavern;
  // GP3-10 (found): a served pairing is kept in Player.seen ('pairing:<drink>+<dish>') for the chalkboard list.
  const served1 = {
    ...served0,
    tavern: noteNightServed(addRenown(tidied, renownFor(guest.order, perfect) + (pairing ? PAIRING_RENOWN : 0) + extraRenown), hold.item),
    // D-TR11: every hand-over counts in Player.seen ('served:<item>') for the Book's "Served N" (bookCounts.ts).
    // RG2: a regular's request handed over is a friendship step ('regular_req:<id>').
    player: { ...served0.player, seen: noteWishServed(noteRequest(guest, recordServed(pairing ? recordPairing(served0.player.seen, pairing, at) : served0.player.seen, hold.item, at), at), guest, at) },
  };
  // GP2 THE WHOLE ROUND: the trip this guest was served on; a whole table group on one trip raises a toast (wholeRound.ts).
  const secondTable = route === 'manual_second' && guest.seated && guest.kind2 !== 'bar' && !!guest.seat && hold.pitcher === undefined;
  const awarded = wiped || secondTable ? grantLastTableDeeds(served1, at, !!wiped, secondTable) : served1;
  // THE FEAST CLOTHES (hats.ts FEAST_DEEDS) are earned by serving.
  const { state: served, round } = noteDelivery(grantEarnedHats(awarded, at), guest.id);
  // SK-2: xp for every order handed over (a perfect pour adds a little).
  return { state: grantXp(served, { t: 'order', perfect: hold.perfect === true }, 0), guestId: guest.id, item: hold.item, perfect: hold.perfect === true, tip, round, ...(pairing ? { pairing } : {}) };
}

/**
 * Advances the live tavern by dtMs (call it in SHOP_TICK_MS steps, next to stepShop). `at` is the
 * time at the end of the step (ledger entries).
 */
/**
 * K1 slices 1 + 2: the order a guest makes. coins = the price + the drink's tip + the HOUSE BONUS (menu variety over everything guests can order
 * now, the ordered thing included, and the seat's comfort gems; capped by the price, houseBonus.ts). `extra` is only set when there is a bonus.
 */
export function makeOrder(o: MenuOffer, offered: readonly MenuOffer[], seatGemsNow: number, craved: readonly string[] = [], regularGemsNow = 0): GuestOrder {
  const coins = coinsFor(o.id, o.price);
  const ids = offered.map((x) => x.id);
  // G4: a regular's favourite / taste part goes INTO the house bonus, so the same price cap holds it.
  const h = orderHouseBonus(ids, o.id, o.price, seatGemsNow, regularGemsNow);
  const r = orderRenownBonus(ids, o.id, seatGemsNow);
  // K1 slice 6: a craved sale pays CRAVING_BONUS more, outside the house-bonus cap (cravings.ts).
  const cv = cravingBonus(o.price, isCraved(o.id, craved));
  const base: GuestOrder = h.total > 0 ? { item: o.id, price: o.price, coins: coins + h.total, extra: { menu: h.menu, seat: h.seat, ...(h.regular ? { regular: h.regular } : {}) } } : { item: o.id, price: o.price, coins };
  const withCrave: GuestOrder = cv > 0 ? { ...base, coins: base.coins + cv, craved: cv } : base;
  return r > 0 ? { ...withCrave, renown: r } : withCrave;
}

/** K1 slice 6: the price rule with cravings: with CRAVING_WANT_CHANCE the guest looks at the craved offers first; if none suits them, at the whole menu. */
function chooseCraved(offers: readonly MenuOffer[], craved: readonly string[], tolerance: number, rng: Rng): ReturnType<typeof chooseOrder> {
  const want = cravingOffers(offers, craved, rng);
  if (want !== offers) {
    const c = chooseOrder(want, tolerance, rng);
    if (c?.order) return c;
  }
  return chooseOrder(offers, tolerance, rng);
}

/** The comfort gems of seats for one step (cached per seat key; seatComfort.ts). */
function comfortGemsOf(w: TavernWorld, b: Bonuses | undefined): (seat: TavernSeat) => number {
  const cache = new Map<string, number>();
  return (seat) => {
    const k = seatKey(seat);
    let v = cache.get(k);
    if (v === undefined) cache.set(k, (v = seatGems(w.items, w.room.id, seat, b)));
    return v;
  };
}

export function stepTavern(state: GameState, w: TavernWorld, dtMs: number, rng: Rng, at: number): { state: GameState; events: TavernEvent[] } {
  const events: TavernEvent[] = [];
  // K1 slice 3: the night clock (runs only while the player is here or down in the own cellar; leaving or the closed sign ends it).
  const nightStep = stepNight(state, dtMs, w.playerHere || w.cellarHere === true);
  let s = nightStep.state;
  if (nightStep.phase) events.push({ t: 'night', phase: nightStep.phase });
  let changed = false;
  const g = npcGrid(w.grid, guestZones(w.items, w.room));
  const seats = tavernSeats(w.items, w.room.id, kitchenZone(w.room));
  const seatOf = (c: Guest): TavernSeat | undefined => (c.seat ? seats.find((k) => seatKey(k) === seatKey(c.seat!)) : undefined);
  const comfortOf = comfortGemsOf(w, bonusesOf(state.player));
  const craved = activeCravings(state.tavern.renown, at, state.player);
  const door = doorPoint(w.room);
  // D-TR1: the door line (queue.ts): its places only while the player is here (the AWAY RULE: nobody new waits while away).
  const lineOn = w.doorLine ?? DOOR_LINE_ENABLED;
  let lineList: LineSpot[] | null = null;
  const lineOf = (): LineSpot[] => (lineList ??= lineOn ? lineSpots(w.items, w.room, g) : []);
  const lineMax = (): number => (lineOn && w.playerHere ? Math.min(lineCap(w.items, w.room.id), lineOf().length) : 0);
  let spotList: BarSpot[] | null = null;
  const spotOf = (c: Guest): BarSpot | undefined => {
    if (!c.barSpot) return undefined;
    spotList ??= barSpots(w.items, w.room, g);
    const b = c.barSpot;
    return spotList.find((p) => p.barUid === b.barUid && p.cell.c === b.c && p.cell.r === b.r);
  };
  // GW-1: where the guests stand still now (inside, not seated): walks go round them (guestSpacing.ts routeAround). Read at the step's start.
  const standingAt = (c: Point & { id: number }): Point[] =>
    s.tavern.guests.filter((o) => o.id !== c.id && o.path.length === 0 && !o.seated && !isOutside(w.room, o)).map((o) => ({ x: o.x, y: o.y }));
  /** GW-1: the way to a point inside, round standing guests, ending on the point itself. */
  const routeTo = (c: Guest, to: Point): Point[] => [...routeAround(g, c, to, standingAt(c)), { x: to.x, y: to.y }];
  // GW-1: out through the door's left lane (the right one is the way in).
  const exit = (from: Guest): Point[] => [...routeAround(g, from, leaveSpot(w.room), standingAt(from)), exitOutside(w.room)];
  const sayOut = (c: Guest, moment: NpcMoment, talk: TalkMoment | 'always'): void => {
    const r = maybeSay(s.tavern.lastLines, moment, talk === 'always' ? 1 : talkChance(talk, c.kind), rng);
    if (!r) return;
    s = withTavern(s, { lastLines: r.lastLines });
    events.push({ t: 'say', guestId: c.id, text: r.text });
  };
  const leave = (c: Guest): Guest => ({ ...c, phase: 'leave', seat: null, seated: false, order: null, waitMs: 0, path: exit(c) });

  // A GROUP WITH A WISH that was invited while the tables were taken: they come first (wishGroupArrive.ts; no rng while they wait).
  const invited = stepWishArrival(s, w, rng, at);
  if (invited?.came) {
    s = invited.state;
    changed = true;
  }

  // The guest timer.
  const ramp = rampOf(s);
  const rampOn = w.guestRamp ?? GUEST_RAMP_ENABLED;
  const night = nightActive(s.tavern);
  // PACE 23 Dec: an empty new tavern (the player here, the sign open) gets its next guest within seconds.
  const clock = s.tavern.nextGuestInMs;
  let left = (w.playerHere && s.tavern.closed !== true ? rampClock(clock, ramp, s.tavern.guests.length, rampOn) : clock) - dtMs;
  // GUEST RAMP C (breather): no new group while too many guests have not started eating yet (guestRamp.ts rampOpenMax).
  const openFull = invited?.hold === true || openGuests(s.tavern.guests) >= rampOpenMax(ramp, night, rampOn);
  // Owner 4 Dec: nothing to serve now or soon = nobody comes; the clock waits at 0, so a restock brings ONE group (serveReady.ts).
  // The closed sign keeps its own rule (the timer runs, nobody comes). No rng is used here.
  const waitsForMenu = left <= 0 && s.tavern.closed !== true && ((w.waitForMenu ?? GUESTS_WAIT_FOR_MENU) && !canServeSoon(s) || openFull);
  if (waitsForMenu) {
    if (s.tavern.nextGuestInMs > 0 && w.playerHere && !openFull) events.push({ t: 'quiet' });
    left = 0;
  } else if (left <= 0 && rampOn && s.tavern.nextGuestInMs <= 0 && dtMs > 0 && s.tavern.closed !== true) {
    // GUEST RAMP: the clock was waiting at 0: the next guest comes after a short walk-up time, so the square can show them coming.
    left = GUEST_LEAD_MS;
  } else if (left <= 0) {
    left += nightInterval(s.tavern, guestIntervalScaled(guestIntervalMs(tavernAppeal(w.room, w.items, w.attached, bonusesOf(s.player), gardenAppeal(s.realm)), rampIntervalBase(ramp.renown, rampOn, rampLearning(ramp))), bonusesOf(s.player)));
    const here = s.tavern.guests;
    // OA-14: the CLOSED sign: the timer runs, nobody comes.
    const barOn = w.barGuests ?? BAR_GUESTS_ENABLED;
    const spots = barOn ? freeBarSpots(barSpots(w.items, w.room, g), here, s.tavern.mess) : [];
    // K1 slice 3: the last round of a night: no new groups.
    let n = s.tavern.closed === true || lastRound(s.tavern) ? 0 : Math.min(Math.min(rollGroupSize(rng), rampGroupMax(ramp.renown, rampLearning(ramp), rampOn)), Math.min(rampGuestLimit(ramp, rampOn), seats.length + spots.length + lineMax()) - here.length);
    // GUEST RAMP C: a group never pushes the open guests (not eating yet) over the breather (a pair at 1 open of 2 is cut to one).
    n = Math.min(n, rampOpenMax(ramp, night, rampOn) - openGuests(here));
    // Away: only while fewer than AWAY_ORDERS_MAX sit (or will sit) with an open order.
    if (!w.playerHere) n = Math.min(n, rampAwayMax(awayOrdersMaxOf(bonusesOf(s.player)), ramp, rampOn) - here.filter((c) => c.phase !== 'eat' && c.phase !== 'leave').length);
    // PLAN-TAVERN-FEEL Slice A: a new save that served its first guests and never met a regular gets the `first` regular as this arrival
    // (a group of ONE in place of the rolled group: same timer, same cap; only while the player is here and their favourite is on offer).
    const firstReg =
      n > 0 && w.playerHere && (w.regulars ?? REGULARS_ENABLED) && firstRegularDue(s.player.seen, s.player.staged)
        ? firstRegular(menuOffers(s, here).map((o) => o.id), here.flatMap((o) => (o.regular ? [o.regular] : [])))
        : null;
    if (firstReg) n = 1;
    // D-TR1: while guests wait in the door line, newcomers never jump it: they join its end (the first in line takes the next seat).
    const lineWaits = lineMax() > 0 && here.some((c) => c.phase === 'line');
    const freeSeats = n > 0 && !lineWaits ? reachable(g, door, freeTavernSeats(s.tavern, seats, w.seatsTaken)) : [];
    // TF: bar or table (only with bar guests on; the rng is not touched otherwise).
    const where = barOn && n > 0 ? chooseSpot(rng, { size: n, seatsFree: freeSeats.length, spotsFree: spots.length }) : 'table';
    const picks = n > 0 && where !== 'bar' ? pickSeats(freeSeats, n, rng, comfortOf, tableCompany(here, seats)) : null;
    let barPicks: BarSpot[] | null = null;
    if (n > 0 && where === 'bar') {
      let rest = spots;
      barPicks = [];
      for (let k = 0; k < n; k++) {
        const sp = barSpotFor(rest, door);
        if (!sp) break;
        barPicks.push(sp);
        rest = rest.filter((o) => o !== sp);
      }
    }
    if (n > 0 && (picks || barPicks || w.playerHere)) {
      let id = s.tavern.nextGuestId;
      const first = id;
      const group: Guest[] = [];
      // GUEST RAMP C (spec 21 Dec 'Gasten komen uit de stad'): nobody waits in a column outside. A new group starts GUEST_APPROACH_PX below the door
      // (a body apart behind each other) and walks in at once (a member who is not first of the group holds back by the spacing rule at the door).
      const approach = waitOutside(w.room, 0).y + (rampOn ? GUEST_APPROACH_PX : 0);
      const back = here.filter((o) => o.phase === 'enter' && isOutside(w.room, o)).reduce((m, o) => Math.max(m, o.y), -Infinity);
      const from = back === -Infinity ? 0 : Math.round((back - waitOutside(w.room, 0).y) / GUEST_GROUP_GAP_PX) + 1;
      for (let k = 0; k < n; k++) {
        if (rampOn) {
          const c = newGuest(id--, first, rng, { x: waitOutside(w.room, 0).x, y: Math.max(approach, back === -Infinity ? 0 : back + GUEST_GROUP_GAP_PX) + k * GUEST_GROUP_GAP_PX * 2 }, picks?.[k] ?? null, barPicks?.[k]);
          group.push({ ...c, path: [{ x: enterSpot(w.room).x, y: enterSpot(w.room).y }], waitMs: CUSTOMER_ENTER_PAUSE_MS });
          continue;
        }
        const c = newGuest(id--, first, rng, waitOutside(w.room, from + k), picks?.[k] ?? null, barPicks?.[k]);
        const turn = CUSTOMER_ENTER_PAUSE_MS + k * GUEST_GROUP_STAGGER_MS;
        group.push({ ...c, path: [], waitMs: turn });
      }
      // C6 / GT9 / FH3: a lone table guest while the player is here may be this week's notable, the botanist or the house critic (visitors.ts; no rng).
      // NC-1: other guests with the right id are odd characters (guestKinds.ts; cosmetic). Both before the regulars, who skip a visitor.
      if (!firstReg) s = arriveSpecials(s, w, group, picks, comfortOf, at);
      // G4 REGULARS: a lone table guest may be a regular (deterministic by the guest id, no rng; regulars.ts pickRegular).
      if (n === 1 && picks && group[0] && !group[0].visitor && (w.regulars ?? REGULARS_ENABLED)) {
        const reg = firstReg ?? pickRegular(group[0].id, menuOffers(s, here).map((o) => o.id), here.flatMap((o) => (o.regular ? [o.regular] : [])), errandRegulars(s.player.seen, at), regularsTonight(at, s.player.seen));
        if (reg) {
          // RG2: their own clothes, and their favourite seat when one is free (no rng: the first free seat of their list).
          // B13: by their own keepsake when it stands here and a seat near it is free; else their favourite seat type.
          const fav = keepsakeSeat(reg, freeSeats, w.items, w.room.id) ?? favouriteSeat(reg, freeSeats, (uid) => w.items.find((i) => i.uid === uid)?.typeId);
          group[0] = { ...group[0], regular: reg.id, look: regularLook(reg), ...(fav ? { seat: { uid: fav.uid, index: fav.index } } : {}) };
          s = meetRegular(s, reg.id, at).state;
        }
      }
      s = withTavern(s, { guests: [...here, ...group], nextGuestId: id });
      changed = true;
    }
  }
  s = withTavern(s, { nextGuestInMs: Math.max(0, left) });

  const roomAppeal = tavernAppeal(w.room, w.items, w.attached, bonusesOf(s.player), gardenAppeal(s.realm));
  const all = s.tavern.guests;
  const out: Guest[] = [];
  // D-TR1: the line in arrival order; guests who leave it this step move the ones behind them up.
  const lineIds = all.filter((o) => o.phase === 'line').map((o) => o.id);
  let lineCount = lineIds.length;
  let lineGone = 0;
  const claimed = new Set<string>();
  let lineFree: TavernSeat[] | null = null;
  const lineSeat = (): TavernSeat | undefined => {
    lineFree ??= reachable(g, door, freeTavernSeats(s.tavern, seats, w.seatsTaken));
    return lineFree.find((k) => !claimed.has(seatKey(k)));
  };
  const hasShowcase = w.items.some((i) => i.roomId === w.room.id && i.shown !== undefined);
  /** Maybe a line at the table: a toast or a word about the drink while eating with someone, else small talk. */
  const tableTalk = (c: Guest): Guest => {
    const talkIn = c.talkInMs - dtMs;
    if (talkIn > 0) return { ...c, talkInMs: talkIn };
    const table = seatOf(c)?.tableUid;
    const mates = all.some((o) => o.id !== c.id && o.phase === 'eat' && seatOf(o)?.tableUid === table);
    // A pretty tavern gets a remark about the room now and then (the same appeal limit as the shop customers' remarks).
    const remark = c.phase !== 'eat' && roomAppeal >= REMARK_APPEAL_MIN && rng() < GUEST_ROOM_REMARK_CHANCE;
    // 3g: now and then the crowd, the group's own chat or a low-chance gag instead of the usual line (a lone guest never gets the group chat).
    const extra = rng();
    const inGroup = all.some((o) => o.id !== c.id && o.groupId === c.groupId);
    const ambient: NpcMoment | null =
      extra < TALK_CHANCE.ambient ? (all.length >= 4 ? 'busy' : all.length <= 1 ? 'quiet' : inGroup ? 'group_chat' : null) : extra < TALK_CHANCE.ambient + TALK_CHANCE.gag ? GAG_MOMENTS[Math.floor(rng() * GAG_MOMENTS.length) % GAG_MOMENTS.length]! : null;
    // C5: a guest near a filled showcase piece talks about it now and then (no rng is drawn while the room has none: old runs stay the same).
    const showOff = !ambient && !remark && hasShowcase && showcaseNear(w.items, w.room.id, c, SHOWCASE_TALK_CELLS) && rng() < SHOWCASE_TALK_SHARE;
    sayOut(c, ambient ?? (showOff ? 'showcase' : remark ? 'lovely' : c.phase !== 'eat' ? 'table_talk' : mates && rng() < 0.5 ? 'toast' : 'drink_talk'), 'table');
    return { ...c, talkInMs: between(rng, GUEST_TALK_MIN_MS, GUEST_TALK_MAX_MS) };
  };

  // CR7: while the tavern is still learning (fewer than FIRST_GUESTS_PATIENT served) the waiting guests keep their patience.
  const learning = firstGuestsPatient(s.player.seen, s.tavern.renown);
  // LS3 (live smoke 8 Dec): the very first guest of a new tavern (renown 0: nothing served yet) orders FIRST_ORDER_AFTER_MS after sitting down
  // (the rng roll stays, so the streams do not shift).
  // GUEST RAMP: a dawdler (tolerance under 1.0, who used to refuse the price) orders GUEST_DAWDLE_MS later (by id: no rng) and always orders.
  const orderAfter = (c: Guest, rolled: number): number => (c.id === CUSTOMER_FIRST_ID && s.tavern.renown === 0 ? Math.min(rolled, FIRST_ORDER_AFTER_MS) : rolled + (isDawdler(c, s.tavern.renown ?? 0, rampOn) ? dawdleMs(c.id) : 0));
  // GW-1: who follows, holds or steps aside this step (guestSpacing.ts; from the positions at the step's start, so the order of the list does not matter).
  const bodies = all.map(bodyOf);
  const spacing = walkSpacing(bodies);
  const enterAt = enterSpot(w.room);
  /** GW-1: nobody else stands on the in-lane spot or is walking in, and nobody waits outside nearer the door: this one may come in. */
  const doorFree = (c: Guest): boolean =>
    !all.some(
      (o) =>
        o.id !== c.id &&
        (Math.hypot(o.x - enterAt.x, o.y - enterAt.y) < GUEST_BODY_PX || (o.phase === 'enter' && o.path.length > 0) || (o.phase === 'enter' && isOutside(w.room, o) && o.y < c.y)),
    );
  for (const c0 of all) {
    let c = c0;
    if (c.path.length > 0) {
      let factor = 1;
      if (!isOutside(w.room, c) && c.phase !== 'enter') {
        // GW-1: someone now stands on the way (the line, the door pause, a bar guest): go round them when there is room.
        const standing = standingAt(c);
        if (pathPasses(c, c.path, standing, GUEST_LOOK_PX)) {
          const path = c.phase === 'leave' ? exit(c) : routeTo(c, c.path[c.path.length - 1]!);
          if (!samePath(path, c.path)) {
            c = { ...c, path };
            changed = true;
          }
        }
      }
      const call = spacing.get(c.id);
      if (call && call.factor < 1) {
        factor = call.factor;
        const o = call.side && call.by !== null ? bodies.find((b) => b.id === call.by) : undefined;
        if (o) {
          const me = bodyOf(c);
          // Walked at by someone who came in first: step aside when there is room (already stepping aside: walk on), else pass (unavoidable).
          const side = steppingAside(me, o) ? null : sidestepPoint(g, me, o, bodies);
          if (side) {
            c = { ...c, path: [side, ...c.path] };
            changed = true;
          }
          factor = 1;
        }
      }
      if (factor <= 0) {
        out.push(c);
        continue;
      }
      const r = walkAvatar(guestAvatar(c, w.room.id), c.path, dtMs, c.speed * factor);
      c = { ...c, x: r.avatar.x, y: r.avatar.y, facing: r.avatar.facing, path: r.path };
      if (c.path.length > 0) {
        out.push(c);
        continue;
      }
      if (c.phase === 'leave') {
        changed = true;
        continue; // Out of the door: gone.
      }
    }
    const seat = seatOf(c);
    if (c.seat && !seat && c.phase !== 'leave' && c.phase !== 'enter') {
      // Their seat or table was taken away: an open order goes back, a guest who was eating pays.
      if (c.phase === 'order') s = giveBack(s, c, at);
      if (c.phase === 'eat') {
        const m = leaveMess(s, { ...c, seat: null }, undefined, rng);
        s = m.state;
        if (m.mess) events.push({ t: 'coins', guestId: c.id, mess: m.mess });
      }
      c = leave(c);
      changed = true;
    } else if (c.barSpot && c.phase !== 'enter' && c.phase !== 'leave' && !w.items.some((i) => i.uid === c.barSpot!.barUid)) {
      // TF: the bar piece was taken away: an open order goes back, a guest who was drinking pays.
      if (c.phase === 'order') s = giveBack(s, c, at);
      if (c.phase === 'bar_drink') {
        const m = leaveMess(s, c, undefined, rng);
        s = m.state;
        if (m.mess) events.push({ t: 'coins', guestId: c.id, mess: m.mess });
      }
      c = leave(c);
      changed = true;
    } else if (c.phase === 'enter' && isOutside(w.room, c)) {
      // GW-1: waiting outside for their turn; then in through the in-lane once nobody stands there (the hello pause follows on the spot).
      c = { ...c, waitMs: c.waitMs - dtMs };
      if (c.waitMs <= CUSTOMER_ENTER_PAUSE_MS && doorFree(c)) {
        c = { ...c, waitMs: Math.max(0, c.waitMs), path: [{ x: enterAt.x, y: enterAt.y }] };
        changed = true;
      }
    } else if (c.phase === 'enter') {
      c = { ...c, waitMs: c.waitMs - dtMs };
      if (c.waitMs <= 0) {
        changed = true;
        const bar = spotOf(c);
        // 3g: stepping in: the first of a group says it for all, a lone guest greets (a bar guest talks at the bar instead).
        const reg = regularOf(c.regular);
        const special = reg ? null : specialArriveLine(c); // C6 / NC-1: a visitor or an odd character has their own word
        if (reg) {
          // RG2: a story step that is due comes first (the last one gives the keepsake); then, now and then, a request; else their own hello.
          const told = tellStory(s, reg, at);
          const visits = regularVisits(s.player.seen, reg.id);
          const ask = told ? null : requestDue(s.player.seen, reg);
          if (told) s = told.state;
          const text = told ? told.text : ask && !menuOffers(s).some((o) => o.id === ask) ? [requestLine('ask', getMaterialType(ask).name, visits), askHint(reg, ask)].filter(Boolean).join(' ') : visits > 1 && isEvening(reg, weekdayOf(at), true) ? eveningArriveLine(visits) : regularLine(reg, 'arrive', visits);
          events.push({ t: 'say', guestId: c.id, text });
          // D10 B4: a friend already inside answers (or they greet the friend); never on a story step.
          if (!told) {
            const fl = friendLine(reg.id, all.flatMap((o) => (o.regular && o.id !== c.id ? [o.regular] : [])), visits);
            const by = fl ? all.find((o) => o.regular === fl.by) : undefined;
            if (fl && by) events.push({ t: 'say', guestId: by.id, text: fl.text });
          }
        } else if (special) events.push({ t: 'say', guestId: c.id, text: special });
        else if (!bar && c.groupId === c.id) sayOut(c, all.some((o) => o.groupId === c.id && o.id !== c.id) ? 'arrive_group' : 'arrive', 'arrive');
        if (bar) {
          c = { ...c, phase: 'to_bar', waitMs: 0, path: routeTo(c, bar) };
        } else if (seat) {
          c = { ...c, phase: 'to_seat', waitMs: 0, path: routeTo(c, seat) };
        } else if (lineCount < lineMax()) {
          // D-TR1: no seat, but the line has room: wait by the door (or on a waiting bench) for a seat.
          const spot = lineOf()[lineCount++]!;
          c = { ...c, seat: null, phase: 'line', lineMs: 0, waitMs: 0, path: routeTo(c, spot) };
          delete c.barSpot;
          delete c.kind2;
        } else {
          c = { ...c, seat: null, phase: 'no_seat', waitMs: GUEST_NO_SEAT_MS };
          delete c.barSpot;
          delete c.kind2;
          if (c.groupId === c.id) sayOut(c, 'no_seat', 'always');
        }
      }
    } else if (c.phase === 'to_bar') {
      const bar = spotOf(c);
      c = bar ? { ...c, x: bar.x, y: bar.y, facing: bar.facing, phase: 'bar_wait', waitMs: orderAfter(c, between(rng, GUEST_ORDER_AFTER_MIN_MS, GUEST_ORDER_AFTER_MAX_MS)) } : leave(c);
      if (bar) sayOut(c, 'bar_guest', 'bar'); // 3g
      changed = true;
    } else if (c.phase === 'to_seat' && seat) {
      c = { ...c, x: seat.x, y: seat.y, facing: seat.facing, seated: true, phase: 'settle', waitMs: orderAfter(c, between(rng, GUEST_ORDER_AFTER_MIN_MS, GUEST_ORDER_AFTER_MAX_MS)) };
      changed = true;
      if (w.playerHere && isDawdler(c, s.tavern.renown ?? 0, rampOn)) events.push({ t: 'say', guestId: c.id, text: GUEST_DAWDLE_LINE });
      // B13: a regular sitting down by their own keepsake says so (the first time always, then now and then; no rng).
      const sitReg = w.playerHere ? regularOf(c.regular) : null;
      const kept = sitReg ? placedKeepsake(sitReg, w.items, w.room.id) : null;
      let sitSaid = false;
      if (sitReg && kept && seatByKeepsake(seat, kept)) {
        const said = keepsakeSitLine(sitReg, s.player.seen, regularVisits(s.player.seen, sitReg.id), at);
        if (said.text) {
          s = { ...s, player: { ...s.player, seen: said.seen } };
          events.push({ t: 'say', guestId: c.id, text: said.text });
          sitSaid = true;
        }
      }
      // IDEAS B5: else a regular who knows you remarks once on a rare-or-better piece you wear (words only, Player.seen mark).
      if (sitReg && !sitSaid && s.look) {
        const noticed = wornRemark(sitReg, s.look, s.player.seen, regularVisits(s.player.seen, sitReg.id), at);
        if (noticed) {
          s = { ...s, player: { ...s.player, seen: noticed.seen } };
          events.push({ t: 'say', guestId: c.id, text: noticed.text });
          sitSaid = true;
        }
      }
      // IDEAS B5 second half: else a rare-or-better block placed in the tavern (once per regular per block type).
      if (sitReg && !sitSaid) {
        const noticed = blockRemark(sitReg, w.room, s.player.seen, regularVisits(s.player.seen, sitReg.id), at);
        if (noticed) {
          s = { ...s, player: { ...s.player, seen: noticed.seen } };
          events.push({ t: 'say', guestId: c.id, text: noticed.text });
          sitSaid = true;
        }
      }
      // BIG-TAV-2 slice 1: else a place regular names one thing from today's world to bring back, or smiles at the thing you brought.
      if (sitReg && !sitSaid) {
        // GUEST OF THE EVENING: after those, tonight's guest says the wish (once a day; eveningGuest.ts). The older lines keep their turn.
        const asked = worldAskStep(s, sitReg, at) ?? showMeStep(s, sitReg, at) ?? eveningWishLine(s, sitReg, at) ?? roomRemark(s, sitReg, at); // BIG-TAV-2 SHOW ME: else "show me a find" + a lead; at the very last your pet, showpiece or rare furniture
        if (asked) {
          s = asked.state;
          events.push({ t: 'say', guestId: c.id, text: asked.text });
        }
      }
      // FG1: sitting down, the first of a group may remark on the menu (its own rng stream by guest id; never a regular, visitor or odd guest).
      if (w.playerHere && c.groupId === c.id && !c.regular && !c.visitor && !specialArriveLine(c)) {
        const m = menuRemark(s.tavern.lastLines, menuOffers(s), c.kind, menuTalkRng(c.id));
        if (m) {
          s = withTavern(s, { lastLines: m.lastLines });
          events.push({ t: 'say', guestId: c.id, text: m.text });
        }
      }
    } else if (c.phase === 'settle' || c.phase === 'bar_wait') {
      c = { ...c, waitMs: c.waitMs - dtMs };
      if (c.waitMs <= 0) {
        changed = true;
        const offered = menuOffers(s, [...out, ...all.filter((o) => !out.some((x) => x.id === o.id))]);
        // TF: a bar guest orders drinks only (plan open decision 5).
        const pool = c.kind2 === 'bar' ? offered.filter((o) => isDrinkId(o.id)) : offered;
        // A GROUP WITH A WISH: only what they came for; when somebody else just took the last one they sit and look again (no clock, no leaving).
        const group = wishGroupOf(c.wishGroup);
        const groupOffers = group ? wishGroupOffers(s, group, [...out, ...all.filter((o) => !out.some((x) => x.id === o.id))]) : [];
        if (group && groupOffers.length === 0) {
          out.push({ ...c, waitMs: WISH_GROUP_RETRY_MS });
          continue;
        }
        // G4: a regular looks at their favourite first, then their tastes (the normal price rule), else orders like anyone.
        const reg = regularOf(c.regular);
        // C6 / GT9: a visitor's wish steers the order when the menu has a match; else they say their wish and order like anyone (visitors.ts).
        // RG2: a regular's open request that is on the menu now is ordered first (now and then: requestDue).
        const asked = reg ? requestDue(s.player.seen, reg) : null;
        const askedOffers = asked ? pool.filter((o) => o.id === asked) : [];
        const preference = !learning && !group && !reg && !c.visitor
          ? guestPreference(c, pool, all.some(other => other.id !== c.id && other.groupId === c.groupId), at)
          : null;
        const wished = group ? groupOffers : askedOffers.length > 0 ? askedOffers : reg ? wishOffers(reg, pool) : c.visitor ? visitorOffers(c.visitor, pool, craved) : preference?.offers ?? [];
        const wishLine = c.visitor && wished.length === 0 ? visitorWishLine(c.visitor, c.id) : null;
        if (wishLine) events.push({ t: 'say', guestId: c.id, text: wishLine });
        // LS3 (live smoke 8 Dec): before the first serve (renown 0) nobody refuses a price the Menu panel shows as fine (the first guest
        // used to shrug at root ale and walk out, so a new player waited half a minute for an order).
        const tol = s.tavern.renown === 0 || rampOn ? Math.max(c.tolerance, MENU_FACE_TOLERANCE) : c.tolerance;
        const wishChoice = wished.length > 0 ? chooseOrder(wished, tol, rng) : null;
        const choice = wishChoice?.order ? wishChoice : chooseCraved(tasteOffers(pool, rng, bonusesOf(s.player)), craved, tol, rng);
        const taken = choice?.order ? reserve(s, choice.order.id, at) : null;
        if (choice?.order && taken) {
          s = taken;
          const o = choice.order;
          const seatGemsNow = c.kind2 === 'bar' || !seat ? 0 : comfortOf(seat);
          const order = makeOrder(o, offered, seatGemsNow, craved, reg ? regularGems(regularWish(reg, o.id)) : 0);
          // 2.13 RIDDLE ORDERS: about 1 table guest in 8 (by id, no rng; never a regular or a bar guest) describes the wish instead (riddle.ts).
          const riddlesOn = w.riddles ?? RIDDLES_ENABLED;
          const isRequest = !!asked && o.id === asked;
          // F5-1 THE USUAL: a well-known regular at a table orders their favourite with no ticket while the player is here (regularsStory.ts).
          const usual = riddlesOn && w.playerHere && seat && c.kind2 !== 'bar' && reg && !isRequest && offered.length >= REGULAR_USUAL_MIN_OFFERS && regularWish(reg, o.id) === 'fav' && usualDue(s.player.seen, reg) ? usualRiddle(reg, o.id, seatGemsNow, regularVisits(s.player.seen, reg.id)) : null;
          const riddle = usual ?? (riddlesOn && seat && c.kind2 !== 'bar' && !reg && !group && isRiddleGuest(c.id) ? makeRiddle(c.id, o.id, offered.map((x) => x.id), seatGemsNow) : null);
          const order1: GuestOrder = isRequest ? { ...order, request: true } : order;
          c = { ...c, phase: 'order', reaction: choice.reaction, patienceMs: c.kind2 === 'bar' ? BAR_PATIENCE_MS : guestPatienceOf(bonusesOf(s.player)), warned: false, order: riddle ? { ...order1, riddle } : order1 };
          events.push({ t: 'order', guestId: c.id, item: o.id, price: o.price, reaction: choice.reaction, ...(choice.refused ? { refused: choice.refused.id } : {}), ...(riddle ? { riddle: riddle.text } : {}) });
          if (isRequest) events.push({ t: 'say', guestId: c.id, text: requestLine('order', getMaterialType(o.id).name, regularVisits(s.player.seen, reg!.id)) });
          else if (usual) events.push({ t: 'say', guestId: c.id, text: usual.text });
          else if (!riddle && wishChoice?.order && preference && w.playerHere && c.id === c.groupId) events.push({ t: 'say', guestId: c.id, text: preference.line });
          else if (!riddle && w.playerHere && reg?.wish && reg.flavour && isFoodId(o.id) && regularWish(reg, o.id) === 'taste' && recipeTastes(o.id).includes(reg.flavour)) events.push({ t: 'say', guestId: c.id, text: reg.wish });
          else sayOut(c, reactionMoment(choice.reaction), 'reaction');
        } else if (choice && !choice.order && choice.refused) {
          // Too expensive: the face, a word, and out after a moment.
          c = { ...c, phase: 'no_menu', reaction: choice.reaction, waitMs: GUEST_REFUSE_MS };
          events.push({ t: 'refuse', guestId: c.id, item: choice.refused.id, reaction: choice.reaction });
          sayOut(c, reactionMoment(choice.reaction), 'reaction');
        } else {
          // Nothing on the menu: they sit and talk a while.
          c = { ...c, phase: 'no_menu', waitMs: between(rng, GUEST_NO_MENU_MIN_MS, GUEST_NO_MENU_MAX_MS) };
          if (c.groupId === c.id) sayOut(c, 'no_menu', 'always');
        }
      }
    } else if (c.phase === 'order') {
      if (w.playerHere && !learning && !c.wishGroup) {
        c = { ...c, patienceMs: c.patienceMs - dtMs };
        if (!c.warned && c.patienceMs <= (c.kind2 === 'bar' ? BAR_PATIENCE_WARN_MS : GUEST_PATIENCE_WARN_MS)) {
          c = { ...c, warned: true };
          sayOut(c, 'order_wait', 'always');
        }
      }
      if (c.patienceMs <= 0) {
        s = giveBack(s, c, at);
        s = withTavern(s, breakHappyRow(noteCheer(noteNightUnhappy(s.tavern, 'wait'), 0))); // 2.7; D-TR2: an unhappy leave marks the cheer 0
        events.push({ t: 'unhappy', guestId: c.id });
        sayOut(c, 'unhappy', 'always');
        c = { ...leave(c), reaction: 'frown' };
        changed = true;
      } else if (c.kind2 !== 'bar') {
        c = tableTalk(c);
      }
    } else if (c.phase === 'bar_drink') {
      // TF: drinks the handed-over mug on the spot, then leaves the coins and the mug on the bar.
      c = { ...c, waitMs: c.waitMs - dtMs, sipInMs: c.sipInMs - dtMs };
      if (c.waitMs <= 0) {
        const m = leaveMess(s, c, undefined, rng);
        s = m.state;
        if (m.mess) events.push({ t: 'coins', guestId: c.id, mess: m.mess });
        sayOut(c, rng() < 0.5 ? 'thanks' : 'leave_happy', 'leave');
        changed = true;
        c = leave(c);
      } else if (c.sipInMs <= 0) {
        events.push({ t: 'sip', guestId: c.id });
        c = { ...c, sipInMs: between(rng, GUEST_SIP_MIN_MS, GUEST_SIP_MAX_MS) };
      }
    } else if (c.phase === 'eat') {
      c = { ...c, waitMs: c.waitMs - dtMs, sipInMs: c.sipInMs - dtMs };
      if (c.waitMs <= 0) {
        const m = leaveMess(s, c, seat, rng);
        s = m.state;
        if (m.mess) events.push({ t: 'coins', guestId: c.id, mess: m.mess });
        // D-TR4: a table guest leaves a few crumbs at the seat spot (one mark per seat; wiping is never required).
        if (m.mess && seat && c.seat) s = withTavern(s, { tidy: leaveCrumbs(s.tavern.tidy, seatKey(c.seat), m.mess.x, m.mess.y, at) });
        changed = true;
        // K1 slice 3: in a night's last round a seated guest may order once more (the rng is only used then): back to settle, a normal order.
        // C6: a notable who wishes for a dish AND a drink always orders a second time (visitors.ts visitorOrdersAgain).
        if (seat && visitorOrdersAgain(c)) {
          c = { ...c, again: true, phase: 'settle', order: null, reaction: null, warned: false, waitMs: between(rng, GUEST_ORDER_AFTER_MIN_MS, GUEST_ORDER_AFTER_MAX_MS) };
        } else if (seat && c.again !== true && lastRound(s.tavern) && rng() < NIGHT_SECOND_ORDER_CHANCE) {
          c = { ...c, again: true, phase: 'settle', order: null, reaction: null, warned: false, waitMs: between(rng, GUEST_ORDER_AFTER_MIN_MS, GUEST_ORDER_AFTER_MAX_MS) };
        } else {
          const reg = regularOf(c.regular);
          // G4: a regular says their own word: delighted with their favourite, kind about anything else.
          const thanks = rng() < 0.5; // drawn for everyone, so the rng runs the same with or without a regular
          // C6 / GT9 / FH3: a visitor's wish is judged as they leave (renown + the Visitors' Book, a notebook page, a review); NC-1: an odd character's own word.
          const vis = c.visitor ? visitorLeaves(s, c, at, menuOffers(s).map((o) => o.id), craved) : null;
          const oddLine = vis ? null : oddLeaveLine(c);
          if (vis && c.visitor) {
            s = vis.state;
            events.push({ t: 'visitor', guestId: c.id, kind: c.visitor.kind, id: c.visitor.id, name: visitorInfo(c.visitor)?.name ?? '', met: vis.met, gift: vis.gift, hint: vis.hint, review: vis.review, renown: vis.renown, ...(vis.tip ? { tip: vis.tip } : {}) });
            if (vis.text) events.push({ t: 'say', guestId: c.id, text: vis.text });
          } else if (reg && c.order) {
            // RG2: a story step that became due (a request served) is told on the way out; else thanks for the request, else their own word.
            const told = tellStory(s, reg, at);
            if (told) s = told.state;
            const n = regularVisits(s.player.seen, reg.id);
            const text = told ? told.text
              : c.order.request ? requestLine('thanks', getMaterialType(c.order.item).name, n)
              : regularWish(reg, c.order.item) === 'fav' ? regularLine(reg, 'fav', n)
              : tasteThanks(reg, c.order.item, s.player.seen) ?? regularLine(reg, 'plain', n);
            // Slice B: now and then they name their next evening (never after a story step).
            const seeYou = told ? null : seeYouLine(reg, at, n);
            events.push({ t: 'say', guestId: c.id, text: seeYou ? `${text} ${seeYou}` : text });
          }
          else if (oddLine) events.push({ t: 'say', guestId: c.id, text: oddLine });
          else sayOut(c, thanks ? 'thanks' : 'leave_happy', 'leave');
          c = leave(c);
        }
      } else {
        // Cross the midpoint of the shortest meal only once, without an extra guest flag.
        const halfway = GUEST_EAT_MIN_MS / 2;
        const clue = w.playerHere && c.regular && c.waitMs <= halfway && c.waitMs + dtMs > halfway ? familyClue(c.regular, s.player) : undefined;
        if (clue) events.push({ t: 'say', guestId: c.id, text: clue });
        if (c.sipInMs <= 0) {
          events.push({ t: 'sip', guestId: c.id });
          if (!clue) sayOut(c, 'eating', 'eating');
          c = { ...c, sipInMs: between(rng, GUEST_SIP_MIN_MS, GUEST_SIP_MAX_MS) };
        }
        if (!clue) c = tableTalk(c);
      }
    } else if (c.phase === 'line') {
      // D-TR1: in line. A free seat goes to the first in line who stands still; else line time runs (slower, only while the player is here).
      const rank = lineIds.indexOf(c.id) - lineGone;
      const free = lineSeat();
      const spot = lineOf()[rank];
      const lineMs = lineWaitStep(c.lineMs ?? 0, dtMs, w.playerHere);
      if (free) {
        claimed.add(seatKey(free));
        const { lineMs: _l, ...rest } = c;
        c = { ...rest, phase: 'to_seat', seat: { uid: free.uid, index: free.index }, seated: false, path: routeTo(c, free) };
        lineGone++;
        lineCount--;
        changed = true;
      } else if (lineGivesUp(lineMs) || !spot) {
        // Gave up (or the line got shorter: a bench was taken away): out, unhappy, no money either way.
        sayOut(c, 'leave_unhappy', 'leave');
        s = withTavern(s, breakHappyRow(noteCheer(noteNightUnhappy(s.tavern, 'seat'), 0)));
        c = { ...leave(c), reaction: 'frown' };
        lineGone++;
        lineCount--;
        changed = true;
      } else if (Math.abs(c.x - spot.x) >= 1 || Math.abs(c.y - spot.y) >= 1) {
        // The line moved up (or the places changed): walk to the new place.
        c = { ...c, lineMs, seated: false, path: routeTo(c, spot) };
        changed = true;
      } else {
        if (c.seated !== spot.seated || c.facing !== spot.facing) changed = true;
        c = { ...c, lineMs, x: spot.x, y: spot.y, seated: spot.seated, facing: spot.facing };
      }
    } else if (c.phase === 'no_seat' || c.phase === 'no_menu') {
      c = { ...c, waitMs: c.waitMs - dtMs };
      if (c.waitMs <= 0) {
        sayOut(c, 'leave_unhappy', 'leave'); // 3g: no seat, or nothing they wanted at that price
        // 2.7: why they left (no seat; a refused price shows a reaction; else nothing was in stock).
        s = withTavern(s, breakHappyRow(noteCheer(noteNightUnhappy(s.tavern, c.phase === 'no_seat' ? 'seat' : c.reaction ? 'price' : 'stock'), 0)));
        c = leave(c);
        changed = true;
      } else if (c.phase === 'no_menu' && c.reaction === null && c.kind2 !== 'bar') {
        c = tableTalk(c);
      }
    }
    out.push(c);
  }
  // IDEAS B8: on a busy night a served regular who knows you names the order that waited most (a hint, no money, no rng).
  if (w.playerHere && !learning && (w.regulars ?? REGULARS_ENABLED)) {
    const hint = busyHint(out, (id) => regularVisits(s.player.seen, id));
    if (hint) {
      for (let i = 0; i < out.length; i++) {
        const o = out[i]!;
        if (o.id === hint.fromId) out[i] = { ...o, hinted: true };
        else if (o.id === hint.targetId) out[i] = { ...o, pointedAt: true };
      }
      events.push({ t: 'say', guestId: hint.fromId, text: hint.text });
    } else {
      // IDEAS B4: two served regulars here at once trade one line each by name (once per visit; never on a busy moment).
      const chat = regularChat(out, (id) => regularVisits(s.player.seen, id), seasonLookAt(at) !== null);
      if (chat) {
        for (let i = 0; i < out.length; i++) {
          const o = out[i]!;
          if (o.id === chat.aId || o.id === chat.bId) out[i] = { ...o, chatted: true };
        }
        events.push({ t: 'say', guestId: chat.aId, text: chat.a }, { t: 'say', guestId: chat.bId, text: chat.b });
      }
    }
  }
  s = withTavern(s, { guests: out, updatedAt: at });
  // PACE 23 Dec: the first goal, a second table: asked for and thanked by a guest with a drink (secondTable.ts; no rng).
  const goal = w.playerHere && rampOn ? stepSecondTable(s, w.items, seats, at) : null;
  if (goal) {
    s = goal.state;
    events.push({ t: 'say', guestId: goal.guestId, text: goal.text });
  }
  // A GROUP WITH A WISH: all served = their renown, once; everybody gone unserved = the note hangs there again (wishGroup.ts; no rng).
  const wish = stepWishGroup(s, at);
  if (wish) {
    s = wish.state;
    if (wish.done) events.push({ t: 'wish_group', ...wish.done });
  }
  if (changed) events.unshift({ t: 'guests', guests: out });
  for (const n of giftsOf(s.tavern).slice(giftsOf(state.tavern).length)) events.push({ t: 'gift', source: n.source, tier: n.tier });
  // D-TR15: packed house marks and the full-house party (packedHouse.ts; xp only, no money).
  if (PACKED_HOUSE_ENABLED) {
    const n = s.tavern.night;
    const nightDone = nightStep.phase === 'end' && n?.ended === 'done' ? { served: n.served, unhappy: Object.values(n.leftUnhappy ?? {}).reduce((a: number, k) => a + (k ?? 0), 0) } : undefined;
    const p = stepPacked(s, { seats, dtMs, at, playerHere: w.playerHere, ...(nightDone ? { nightDone } : {}) });
    s = p.state;
    events.push(...p.events);
  }
  return { state: s, events };
}

/**
 * GUEST RAMP C (spec 21 Dec 'Binnenkomen zonder rij'): the player steps into the tavern. Guests who were still walking up OUTSIDE sit down at once
 * on their seat (the same maths as the catch-up) and order after the usual wait. A table guest without a seat takes a free one; a bar guest
 * or one who finds no free seat is never dropped: they keep walking in (to the bar or the line inside). The guest clock gets at least
 * GUEST_LEAD_MS, so the next guest is seen walking up a moment later. Nothing waits in a row outside. Pure.
 */
export function settleOnEnter(state: GameState, w: TavernWorld, rng: Rng): GameState {
  if (!(w.guestRamp ?? GUEST_RAMP_ENABLED)) return state;
  const outside = state.tavern.guests.filter((c) => c.phase === 'enter' && isOutside(w.room, c));
  if (outside.length === 0) return state;
  const seats = tavernSeats(w.items, w.room.id, kitchenZone(w.room));
  const taken = new Set(state.tavern.guests.flatMap((c) => (c.seat && seats.some((k) => seatKey(k) === seatKey(c.seat!)) ? [seatKey(c.seat)] : [])));
  const guests: Guest[] = [];
  for (const c of state.tavern.guests) {
    if (!outside.includes(c)) {
      guests.push(c);
      continue;
    }
    // A table guest whose seat is gone (or who had none) takes a free seat; a bar guest or one who finds none walks on in.
    const own = c.seat ? seats.find((k) => seatKey(k) === seatKey(c.seat!)) : undefined;
    const seat = own ?? (c.barSpot ? undefined : seats.find((k) => !taken.has(seatKey(k))));
    if (!seat) {
      guests.push(c);
      continue;
    }
    taken.add(seatKey(seat));
    const wait = state.tavern.renown === 0 && c.id === CUSTOMER_FIRST_ID ? FIRST_ORDER_AFTER_MS : between(rng, GUEST_ORDER_AFTER_MIN_MS, GUEST_ORDER_AFTER_MAX_MS);
    guests.push({ ...c, seat: { uid: seat.uid, index: seat.index }, x: seat.x, y: seat.y, facing: seat.facing, path: [], seated: true, phase: 'settle', waitMs: wait + (isDawdler(c, state.tavern.renown ?? 0, true) ? dawdleMs(c.id) : 0) });
  }
  return withTavern(state, { guests, nextGuestInMs: Math.max(state.tavern.nextGuestInMs, GUEST_LEAD_MS) });
}

/** These guests walk out now (they were asked to come another time): their open order and queue place go, no unhappy mark. */
export function sendHome(state: GameState, w: TavernWorld, ids: readonly number[]): GameState {
  const g = npcGrid(w.grid, guestZones(w.items, w.room));
  const guests = state.tavern.guests.map((c): Guest =>
    ids.includes(c.id) ? { ...c, phase: 'leave', seat: null, seated: false, order: null, waitMs: 0, path: isOutside(w.room, c) ? [exitOutside(w.room)] : [...npcPath(g, c, leaveSpot(w.room)), exitOutside(w.room)] } : c,
  );
  return withTavern(state, { guests, serveQueue: state.tavern.serveQueue.filter((id) => !ids.includes(id)) });
}

/** The furniture changed: walking guests get a new path to where they were going, seated ones move and turn with their seat. */
export function repathGuests(state: GameState, w: TavernWorld): GameState {
  const g = npcGrid(w.grid, guestZones(w.items, w.room));
  const seats = tavernSeats(w.items, w.room.id, kitchenZone(w.room));
  const guests = state.tavern.guests.map((c): Guest => {
    if (c.path.length === 0) {
      const own = c.seated && c.seat ? seats.find((k) => seatKey(k) === seatKey(c.seat!)) : undefined;
      return own && (own.x !== c.x || own.y !== c.y || own.facing !== c.facing) ? { ...c, x: own.x, y: own.y, facing: own.facing } : c;
    }
    // GW-1: out through the door's left lane; one already outside walks on.
    if (c.phase === 'leave') return isOutside(w.room, c) ? c : { ...c, path: [...npcPath(g, c, leaveSpot(w.room)), exitOutside(w.room)] };
    const seat = c.seat ? seats.find((k) => seatKey(k) === seatKey(c.seat!)) : undefined;
    if (c.phase === 'to_seat' && seat) return { ...c, path: [...npcPath(g, c, seat), { x: seat.x, y: seat.y }] };
    // D-TR1: a line guest walks on to the same place (the next step moves them if the line's places changed).
    if (c.phase === 'line') {
      const end = c.path[c.path.length - 1]!;
      return { ...c, path: [...npcPath(g, c, end), end] };
    }
    if (c.phase === 'to_bar' && c.barSpot) {
      const b = c.barSpot;
      const spot = barSpots(w.items, w.room, g).find((p) => p.barUid === b.barUid && p.cell.c === b.c && p.cell.r === b.r);
      if (spot) return { ...c, path: [...npcPath(g, c, spot), { x: spot.x, y: spot.y }] };
    }
    return c;
  });
  return withTavern(state, { guests });
}

/**
 * The catch-up after a break (the game was closed, or a long gap): maths only, nobody walks.
 * Guests with an open order stay on their seats, however long it took. Guests who were eating
 * have finished: their coins and dish lie on the table. Everyone else is gone, and the player's
 * serve queue is empty and a tray goes back to the bag. Then the guests who would have come meanwhile (one group every
 * guestIntervalMs, looking back at most OFFLINE_MAX_MS) sit down with an open order, until
 * AWAY_ORDERS_MAX wait; one who finds no seat or nothing at their price is not there.
 */
export function catchUpTavern(state: GameState, w: TavernWorld, at: number, rng: Rng): { state: GameState; arrived: number } {
  const seats = tavernSeats(w.items, w.room.id, kitchenZone(w.room));
  const find = (c: Guest): TavernSeat | undefined => (c.seat ? seats.find((k) => seatKey(k) === seatKey(c.seat!)) : undefined);
  // K1 slice 3: offline catch-up never runs a night: a running one ends (its card shows).
  let s = withTavern(endNight(returnTray(state, at) ?? state, 'left'), { serveQueue: [] });
  const kept: Guest[] = [];
  for (const c of state.tavern.guests) {
    const seat = find(c);
    if (c.phase === 'eat' || c.phase === 'bar_drink') s = leaveMess(s, seat || c.barSpot ? c : { ...c, seat: null }, seat, rng).state;
    else if (c.phase === 'order' && seat) kept.push({ ...c, x: seat.x, y: seat.y, facing: seat.facing, path: [], seated: true });
    else if (c.phase === 'order' && c.barSpot) kept.push({ ...c, path: [] }); // TF: a bar guest stays at the bar
    else if (c.phase === 'order') s = giveBack(s, c, at);
  }
  s = withTavern(s, { guests: kept });
  const gap = Math.max(0, at - state.tavern.updatedAt);
  const closed = state.tavern.closed === true;
  const span = closed ? 0 : Math.min(gap, offlineMaxMsOf(bonusesOf(state.player)));
  const ramp = rampOf(state);
  const rampOn = w.guestRamp ?? GUEST_RAMP_ENABLED;
  const interval = guestIntervalScaled(guestIntervalMs(tavernAppeal(w.room, w.items, w.attached, bonusesOf(state.player), gardenAppeal(state.realm)), rampIntervalBase(ramp.renown, rampOn)), bonusesOf(state.player));
  const cap = Math.min(rampGuestLimit(ramp, rampOn), seats.length);
  const openMax = rampAwayMax(awayOrdersMaxOf(bonusesOf(state.player)), ramp, rampOn);
  const g = npcGrid(w.grid, guestZones(w.items, w.room));
  const usable = reachable(g, doorPoint(w.room), seats);
  const comfortOf = comfortGemsOf(w, bonusesOf(state.player));
  let wait = s.tavern.nextGuestInMs;
  let t = 0;
  let arrived = 0;
  let id = s.tavern.nextGuestId;
  const waitsForMenu = w.waitForMenu ?? GUESTS_WAIT_FOR_MENU;
  // A guest may already be due at t = 0 when the sign closes.
  while (!closed && t + wait <= span) {
    // Owner 4 Dec: nothing can be ordered (nothing restocks while away): nobody more comes, the clock waits at 0 (serveReady.ts).
    if (waitsForMenu && menuOffers(s).length === 0) {
      t = span;
      wait = 0;
      break;
    }
    t += wait;
    wait = interval;
    const room = Math.min(cap - s.tavern.guests.length, openMax - openOrders(s.tavern).length);
    if (room <= 0) continue;
    const n = Math.min(rollGroupSize(rng), rampGroupMax(ramp.renown, rampLearning(ramp), rampOn), room);
    const picks = pickSeats(freeTavernSeats(s.tavern, usable, w.seatsTaken), n, rng, comfortOf, tableCompany(s.tavern.guests, seats));
    const first = id;
    for (const seat of picks ?? []) {
      const c = newGuest(id--, first, rng, seat, seat);
      const offered = menuOffers(s);
      const arrival = state.tavern.updatedAt + t;
      const craved = activeCravings(s.tavern.renown, arrival, s.player);
      const preference = firstGuestsPatient(s.player.seen, s.tavern.renown)
        ? null : guestPreference(c, offered, (picks?.length ?? 0) > 1, arrival);
      const tol = rampOn ? Math.max(c.tolerance, MENU_FACE_TOLERANCE) : c.tolerance;
      const wish = preference ? chooseOrder(preference.offers, tol, rng) : null;
      const choice = wish?.order ? wish : chooseCraved(tasteOffers(offered, rng, bonusesOf(s.player)), craved, tol, rng);
      const taken = choice?.order ? reserve(s, choice.order.id, at) : null;
      if (!choice?.order || !taken) continue;
      const o = choice.order;
      const guest: Guest = { ...c, facing: seat.facing, seated: true, phase: 'order', reaction: choice.reaction, order: makeOrder(o, offered, comfortOf(seat), craved) };
      s = withTavern(taken, { guests: [...taken.tavern.guests, guest] });
      arrived++;
    }
  }
  if (t < span) wait -= span - t;
  return { state: withTavern(s, { nextGuestInMs: Math.max(0, wait), updatedAt: at, nextGuestId: id }), arrived };
}
