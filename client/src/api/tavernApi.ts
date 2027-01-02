// LocalGameAPI helpers: the tavern (step 9t): serving errands and the tavern calls. Each method takes the API
// instance first and does what the class method of the same name did (R1 split: no change in behaviour).

import { tablePayment } from './tablePayment.ts';
import {
  deliverPitcher,
  learnBardTune,
  gradeLastPour,
  trayMaxFor,
  trayFull,
  serveStandPoint,
  TALK_CHANCE,
  sayFrom,
  talkChance,
  gainsSince,
  deliverOrder,
  guessRiddle,
  riddleChoices,
  handOver,
  grabAll,
  serveRoute,
  barServePoint,
  requestServe,
  serveStops,
  cancelServe,
  collectCoins,
  clearDish,
  collectBrew,
  caskViews,
  rackTierCap,
  getFurnitureType,
  type DrinkTier,
  fillCask,
  collectCask,
  type CaskView,
  startBrew,
  brewLengthMs,
  type Brew,
  menuRows,
  setMenu,
  setTavernOpen,
  tavernOpen,
  startNight,
  bellKnown,
  menuOffers,
  nightActive,
  lastRound,
  nightCard,
  nightRestLeft,
  dismissNightCard,
  type NightRefusal,
  collectCook,
  startCook,
  stirCook,
  startWork,
  collectWork,
  type StirGrade,
  openOrders,
  loadTap,
  unloadTap,
  nextOrder,
  NO_GUEST,
  pourAhead,
  pourOrder,
  pourStop,
  returnTray,
  giveOnTheHouse,
  bellCall,
  guestsTrayCanServe,
  tapFor,
  isDrinkId,
  pourGrade,
  bonusesOf,
  claimRank,
  clawTokensLostBy,
  CLAW_TOKENS_RANK,
  CLAW_TOKENS_COMMISSION,
  activeCravings,
  commissionBoard,
  awaySummary,
  type AwaySummary,
  cravingBoard,
  cravingsOpen,
  calendarWall,
  weeklyRoundUp,
  thisWeek,
  type CalendarWeek,
  type WeekThing,
  type WeeklyRoundUp,
  CRAVING_FROM_RANK,
  dayInfo,
  handIn,
  handInAll,
  ensurePile,
  playClaw,
  clawView,
  type ClawInput,
  type ClawOutcome,
  type ClawRefusal,
  type ClawView,
  
  refreshBoard,
  type CommissionBoard,
  type CommissionRefusal,
  eveningGuestView,
  giveEveningWish,
  type EveningGift,
  type EveningGuestView,
  type EveningRefusal,
  type EveningWhich,
  noteEveningWish,
  inviteWishGroup,
  sendWishGroupOff,
  wishGroupView,
  type WishGroupRefusal,
  type WishGroupView,
  type WeekCravings,
  rampGuestLimit,
  settleOnEnter,
  rankGuestAdds,
  renownView,
  pourHeldClamp,
  canSkipGames,
  type PourGrade,
  GUEST_SERVE_REACH_PX,
  findPath,
  tavernAppeal,
  gardenAppeal,
  pondCharmOf,
  buildNavGrid,
  roomBlockers,
  type GameState,
  type TavernWorld,
  type DrinkId,
  type FoodId,
  type MenuRowView,
  type GainList,
  type MaterialId,
  type TavernClientEvent,
  type TavernView,
  type Point,
  tavernWorkRoomIds,
  chairsMissing,
  kitchenZone,
  tavernSeats,
  lowStockMarks,
  loadStash,
  unloadStash,
  addToStash,
  refillTaps,
  refillStash,
  stashFor,
  stashPieces,
  stashSlotOf,
  tapOf,
  tapNumber,
  STASH_SLOTS,
  houseView,
  liveCrumbs,
  wipeCrumbs,
  openTavernGift,
  tavernGiftViews,
  type GrantedSurprise,
  renameSignature,
  signatureView,
  type SignatureView,
  chooseTavernLayout,
  tavernOfferKind,
  type LayoutChoice,
  type Room,
} from '@pixel-hotel/shared';
import { tableStops } from './tableStops.ts';
import type { TableStop, TapSpot, TavernTask } from './apiShared.ts';
import { eventsApi } from './eventsApi.ts';
import type { LocalGameAPI } from './localGameAPI.ts';

function tableStop(h: LocalGameAPI, guestId: number, after?: TableStop): TableStop | undefined {
  if (!h.inTavern()) return;
  return tableStops(h.state.tavern, h.state.items, h.room(), after).find(s => s.guestId === guestId);
}

function stillWaiting(h: LocalGameAPI, stop: TableStop): boolean {
  const current = tableStop(h, stop.guestId);
  return current?.item === stop.item && current.tableUid === stop.tableUid;
}

/** CEL-2: the ids of the attached kitchen and cellar rooms. */
const attachedRooms = (s: GameState): number[] => tavernWorkRoomIds(s).filter((id) => id !== s.tavern.roomId);

/** C3: the time of the last call-bell ring that counted, per API (session state, never saved). */
const bellRungAt = new WeakMap<LocalGameAPI, number>();

/** A walk this short (px) is standing there already. */
const AT_STOP_PX = 8;

/** Drops a wait at the taps that is for nobody (pourAt), so an order can take over. */
function endFreePour(h: LocalGameAPI): void {
  const task = h.walkState.task;
  if (!h.errand || task?.stage !== 'pourwait' || task.guestId !== NO_GUEST) return;
  h.walkState = { ...h.walkState, task: undefined };
  h.errand = false;
  h.emitTavern({ t: 'pour_cancel' });
}

// Normal brews have no saved duration. Freeze it for the view at start or first sight after loading.
const brewDurations = new WeakMap<Brew, number>();

export const tavernApi = {
  /**
   * Auto-collect (owner 17 Nov, OWN-4 c): EVERY table spot with coins, a gem tip or an empty mug is paid out and cleared at once
   * (same ledger reason as the tap; the 'collected' and 'cleared' events still play). It sweeps the whole mess list, so a pile left by an
   * old save, an offline catch-up or a missed event never lies on the table. Money must never lie on the table.
   */
  autoCollect(state: GameState, now: number): { state: GameState; events: TavernClientEvent[] } {
    let s = state;
    const out: TavernClientEvent[] = [];
    for (const mess of state.tavern.mess) {
      const spot = { x: mess.x, y: mess.y };
      const r = collectCoins(s, mess.id, now);
      if (r) {
        s = r.state;
        out.push(tablePayment(mess, r, spot));
      }
      const cleared = clearDish(s, mess.id);
      if (cleared) {
        s = cleared;
        out.push({ t: 'cleared', messId: mess.id, spot });
      }
    }
    return { state: s, events: out };
  },

  async getTavern(h: LocalGameAPI): Promise<TavernView> {
    const t = h.state.tavern;
    const brews = t.brews.map(brew => {
      if (brew.ms !== undefined) return brew;
      const ms = brewDurations.get(brew) ?? brewLengthMs(brew, bonusesOf(h.state.player));
      brewDurations.set(brew, ms);
      return { ...brew, ms };
    });
    const room = h.roomById(t.roomId);
    return structuredClone({ roomId: t.roomId, workRooms: tavernWorkRoomIds(h.state), ...(h.state.player.cellarRoomId !== undefined ? { cellarRoomId: h.state.player.cellarRoomId } : {}), guests: t.guests, mess: t.mess, serveQueue: t.serveQueue, toTap: tavernApi.toTap(h), tray: t.tray, trip: t.trip, trayMax: trayMaxFor(h.state), brews, cooks: t.cooks, works: t.works, taps: t.taps, stash: t.stash, lastLoaded: t.lastLoaded ?? {}, lowStock: lowStockMarks(h.state), casks: t.casks, caskCaps: Object.fromEntries(h.state.items.filter((i) => getFurnitureType(i.typeId).casks === true).map((i) => [i.uid, rackTierCap(h.state, i.uid)])), appeal: room ? tavernAppeal(room, h.state.items, attachedRooms(h.state), undefined, gardenAppeal(h.state.realm)) : 0, garden: pondCharmOf(h.state.realm), at: h.now(), introSeen: t.introSeen, open: tavernOpen(t), arrival: { inMs: t.nextGuestInMs, nextId: t.nextGuestId }, night: nightActive(t) ? { leftMs: t.night!.leftMs, lastRound: lastRound(t) } : null, nightCard: nightCard(t), nightRestMs: nightRestLeft(t, h.now()), renown: renownView(t, rampGuestLimit({ seen: h.state.player.seen, renown: t.renown ?? 0, level: h.state.player.level, bonuses: bonusesOf(h.state.player) }) - rankGuestAdds(t.renown ?? 0)), craved: activeCravings(t.renown, h.now(), h.state.player), house: houseView(t), crumbs: liveCrumbs(t.tidy, h.now()), gifts: tavernGiftViews(h.state), signature: signatureView(h.state), company: chairsMissing(h.state.player.seen, h.state.items, tavernSeats(h.state.items, t.roomId, kitchenZone(room ?? undefined))) });
  },

  /** CR5: the avatar walks to the taps for a queued DRINK (the errand to the bar; nextServe pours the first open queued order). */
  toTap(h: LocalGameAPI): boolean {
    if (!h.errand || h.walkState.task?.stage !== 'bar') return false;
    if (h.walkState.task.tap) return true;
    const open = openOrders(h.state.tavern);
    const id = h.state.tavern.serveQueue.find((q) => open.some((g) => g.id === q));
    const item = open.find((g) => g.id === id)?.order?.item;
    return item !== undefined && isDrinkId(item);
  },

  /** What a guest step needs: the room, its items, the nav grid (rebuilt when the furniture changes) and the seats the player holds. */
  tavernWorld(h: LocalGameAPI, state: GameState): TavernWorld {
    const room = state.rooms.find((r) => r.id === state.tavern.roomId);
    if (!room) throw new Error('tavern room missing');
    h.tavernGrid ??= buildNavGrid(room, roomBlockers(room, state.items));
    // The own avatar's seat in the tavern, or the one it is walking to (guests do not sit there).
    const { seated: on, sitOn } = h.walkState;
    const seated = state.currentRoomId !== room.id ? null : on ?? (sitOn && { uid: sitOn.uid, index: sitOn.seat.index });
    return { room, items: state.items, attached: attachedRooms(state), grid: h.tavernGrid, playerHere: state.currentRoomId === room.id, cellarHere: state.currentRoomId === state.player.cellarRoomId, seatsTaken: seated ? [seated] : [], barGuests: h.barGuests, guestRamp: h.guestRamp };
  },

  onTavern(h: LocalGameAPI, listener: (e: TavernClientEvent) => void): () => void {
    h.tavernListeners.add(listener);
    return () => h.tavernListeners.delete(listener);
  },

  /** A9: the bard's tune is learned (shared bardVisit.ts learnBardTune: Player.seen only). */
  async learnBardTune(h: LocalGameAPI, tuneId: string): Promise<boolean> {
    if (!h.inTavern()) return false;
    const next = learnBardTune(h.state, tuneId, h.now());
    if (!next) return false;
    h.commit(next);
    return true;
  },

  async serveGuest(h: LocalGameAPI, guestId: number): Promise<boolean> {
    if (!h.inTavern()) return false;
    // COD-1: a mug for this guest is already on the tray: carry exactly that one over.
    if (guestsTrayCanServe(h.state.tavern).includes(guestId)) {
      const first = h.walkState.task;
      if (h.errand && first?.stage === 'table' && first.manual && first.next === undefined) {
        const second = tableStop(h, guestId, first.manual);
        if (!second || !stillWaiting(h, first.manual)) return false;
        first.next = second;
        return true;
      }
      return tavernApi.carryHeld(h, guestId, true);
    }
    // A drink needs a mug on a tap (step T1): with the taps empty the order stays open and nothing is queued.
    const order = openOrders(h.state.tavern).find((g) => g.id === guestId)?.order;
    if (order && isDrinkId(order.item) && !tapFor(h.state.tavern.taps, order.item)) {
      h.emitTavern({ t: 'tap_empty', guestId, item: order.item });
      return false;
    }
    // 3e: a dish needs a plate in the food stash.
    if (order && !isDrinkId(order.item) && !stashFor(h.state.tavern.stash, order.item)) {
      h.emitTavern({ t: 'stash_empty', guestId, item: order.item });
      return false;
    }
    // Asked for already: the avatar is on it, or it goes on now (a full tray keeps it waiting).
    if (order && h.state.tavern.serveQueue.includes(guestId)) {
      endFreePour(h);
      return h.errand || tavernApi.goOn(h);
    }
    const next = requestServe(h.state, guestId);
    if (!next) return false;
    endFreePour(h);
    h.commit(next);
    h.emitTavern({ t: 'queue', queue: [...next.tavern.serveQueue] });
    return h.errand || tavernApi.goOn(h); // With an errand the queue is worked off after the walk or the pour the avatar is busy with.
  },

  /** 2.13 RIDDLE ORDERS: the menu things the player can guess for this guest (empty = no unguessed riddle). */
  async riddleChoices(h: LocalGameAPI, guestId: number): Promise<MaterialId[]> {
    return h.inTavern() ? riddleChoices(h.state, guestId) : [];
  },

  /** 2.13: the guess turns the riddle into a normal order for that item; then it is served like a tap on the guest (queued, or a toast event when the tap or stash is empty). */
  async guessRiddle(h: LocalGameAPI, guestId: number, item: MaterialId): Promise<{ hit: boolean; tip: number; queued: boolean } | null> {
    if (!h.inTavern()) return null;
    const r = guessRiddle(h.state, guestId, item, h.now());
    if (!r) return null;
    h.commit(r.state);
    h.emitTavern({ t: 'riddle', guestId, item, hit: r.hit, tip: r.tip });
    const queued = await tavernApi.serveGuest(h, guestId);
    return { hit: r.hit, tip: r.tip, queued };
  },

  async tidyTable(h: LocalGameAPI, messId: number, what: 'coins' | 'dish'): Promise<boolean> {
    if (!h.inTavern()) return false;
    const mess = h.state.tavern.mess.find((m) => m.id === messId);
    if (!mess || (what === 'coins' ? mess.coins <= 0 : mess.dish === null)) return false;
    // With an order in the hands, or orders queued, serving comes first.
    const t = h.state.tavern;
    if (t.serveQueue.length > 0) return false;
    return h.startErrand({ x: mess.x, y: mess.y }, { stage: 'mess', messId, what });
  },

  async collectBrew(h: LocalGameAPI, barrelUid: number): Promise<{ drink: MaterialId; mugs: number; gains: GainList } | null> {
    if (!h.inWork()) return null;
    const r = collectBrew(h.state, barrelUid, h.now());
    if (!r) return null;
    const gains = gainsSince(h.state, r.state);
    h.commit(r.state);
    return { drink: r.drink, mugs: r.mugs, gains };
  },

  async getCasks(h: LocalGameAPI): Promise<CaskView[]> {
    return caskViews(h.state, h.now());
  },

  async fillCask(h: LocalGameAPI, rackUid: number, slot: number, drink: DrinkId, qty: number): Promise<boolean> {
    if (!h.inWork()) return false;
    const next = fillCask(h.state, rackUid, slot, drink, qty, h.now());
    if (!next) return false;
    h.commit(next);
    return true;
  },

  async collectCask(h: LocalGameAPI, rackUid: number, slot: number): Promise<{ item: MaterialId; mugs: number; tier: 'fresh' | DrinkTier; gains: GainList } | null> {
    if (!h.inWork()) return null;
    const r = collectCask(h.state, rackUid, slot, h.now());
    if (!r) return null;
    const gains = gainsSince(h.state, r.state);
    h.commit(r.state);
    return { item: r.item, mugs: r.mugs, tier: r.tier, gains };
  },

  async startBrew(h: LocalGameAPI, barrelUid: number, drink: DrinkId): Promise<boolean> {
    if (!h.inWork()) return false;
    const at = h.now();
    const next = startBrew(h.state, barrelUid, drink, at, h.rng, eventsApi.recipeOpen(h, drink)); // EV3-1: event recipes while their event runs
    if (!next) return false;
    const brew = next.tavern.brews.find(b => b.barrelUid === barrelUid)!;
    brewDurations.set(brew, brew.readyAt - at);
    h.commit(next);
    return true;
  },

  menuRowViews(h: LocalGameAPI): MenuRowView[] {
    const history = h.state.tavern.history;
    return menuRows(h.state).map((r) => ({ id: r.id, on: r.on, price: r.price, baseValue: r.baseValue, stock: r.stock, history: [...(history[r.id] ?? [])] }));
  },

  async getMenu(h: LocalGameAPI): Promise<MenuRowView[]> {
    return tavernApi.menuRowViews(h);
  },

  async setMenuEntry(h: LocalGameAPI, id: string, change: { on?: boolean }): Promise<MenuRowView[] | null> {
    const next = setMenu(h.state, id, change);
    if (!next) return null;
    h.commit(next);
    return tavernApi.menuRowViews(h);
  },

  /** KITCHEN APART (shared/src/tavernLayout.ts): the old tavern still waits for the player's layout choice. */
  async tavernLayoutOffer(h: LocalGameAPI): Promise<'apart' | 'cellar' | false> {
    return tavernOfferKind(h.state) ?? false; // R21-LAYOUT-1a: the cellar door card after the apart one
  },

  /** KITCHEN APART: the choice; the grids are rebuilt (the room's floor changed), the client opens the room again. */
  async chooseTavernLayout(h: LocalGameAPI, mode: LayoutChoice): Promise<Room | null> {
    const next = chooseTavernLayout(h.state, mode, h.now());
    if (!next) return null;
    h.commit(next);
    h.grid = h.buildGrid();
    h.tavernGrid = null;
    return h.roomById(next.tavern.roomId);
  },

  /** GUEST RAMP C: the player steps into the tavern: guests still walking up outside sit down at once (guests.ts settleOnEnter); never a row at the door. */
  settleOnEnter(h: LocalGameAPI, roomId: number): void {
    if (roomId !== h.state.player.shopRoomId) return;
    const next = settleOnEnter(h.state, tavernApi.tavernWorld(h, h.state), h.rng);
    if (next !== h.state) h.commit(next);
  },

  async setTavernOpen(h: LocalGameAPI, open: boolean): Promise<boolean> {
    h.commit(setTavernOpen(h.state, open));
    return tavernOpen(h.state.tavern);
  },

  /** K1 slice 3: rings the bell (tavernNight.ts startNight); the 'night' start event tells the client. */
  async ringBell(h: LocalGameAPI): Promise<{ ok: true } | { ok: false; reason: NightRefusal | 'away'; restMs: number }> {
    const now = h.now();
    const restMs = nightRestLeft(h.state.tavern, now);
    if (!h.inTavern()) return { ok: false, reason: 'away', restMs };
    if (!bellKnown(h.state.tavern)) return { ok: false, reason: 'unknown', restMs }; // GUEST RAMP: the bell from renown rank 1
    const r = startNight(h.state, now, menuOffers(h.state).length);
    if ('refused' in r) return { ok: false, reason: r.refused, restMs };
    h.commit(r.state);
    h.emitTavern({ t: 'night', phase: 'start' });
    return { ok: true };
  },

  /** K1 slice 4: collects a reached renown rank (renown.ts claimRank). */
  async claimRenownRank(h: LocalGameAPI, rank: number): Promise<{ gift: string | null; wear?: string; tokensLost?: number } | null> {
    const r = claimRank(h.state, rank, h.now());
    if ('refused' in r) return null;
    const lost = clawTokensLostBy(h.state, r.state, CLAW_TOKENS_RANK); // AD7 #9: a full pouch is told, never silent
    h.commit(r.state);
    return { gift: r.gift, ...(r.wear ? { wear: r.wear } : {}), ...(lost > 0 ? { tokensLost: lost } : {}) };
  },

  /** K1 slice 5: the commission board (commissions.ts); rolls empty and yesterday's filled slots first (saved). */
  async getCommissionBoard(h: LocalGameAPI, tzOffsetMin: number): Promise<CommissionBoard> {
    const day = dayInfo(h.now(), tzOffsetMin).key;
    const next = refreshBoard(h.state, day, h.rng);
    if (next !== h.state) h.commit(next);
    return structuredClone(commissionBoard(h.state, day));
  },

  async handInCommission(h: LocalGameAPI, slot: number, tzOffsetMin: number): Promise<{ gems: number; renown: number; tickets?: number; tokensLost?: number } | { refused: CommissionRefusal }> {
    // L14b: with the carnival on for this page, the hand-in also adds its carnival tickets (same ledger entry, reason 'commission').
    const r = handIn(h.state, slot, dayInfo(h.now(), tzOffsetMin).key, h.now(), h.carnivalOn);
    if ('refused' in r) return r;
    const lost = clawTokensLostBy(h.state, r.state, CLAW_TOKENS_COMMISSION); // AD7 #9
    h.commit(r.state);
    return { gems: r.gems, renown: r.renown, ...(r.tickets > 0 ? { tickets: r.tickets } : {}), ...(lost > 0 ? { tokensLost: lost } : {}) };
  },

  /** A GROUP WITH A WISH (wishGroup.ts): the note at the door, or the group that is inside. */
  async getWishGroup(h: LocalGameAPI): Promise<WishGroupView | null> {
    return structuredClone(wishGroupView(h.state));
  },

  /** 'Let them come': three guests walk up to the door. */
  async inviteWishGroup(h: LocalGameAPI): Promise<{ ok: true; waiting: boolean } | { refused: WishGroupRefusal }> {
    if (!h.inTavern()) return { refused: 'away' };
    const r = inviteWishGroup(h.state, tavernApi.tavernWorld(h, h.state), h.rng, h.now());
    if ('refused' in r) return r;
    h.commit(r.state);
    h.emitTavern({ t: 'guests', guests: structuredClone(r.state.tavern.guests) });
    return { ok: true, waiting: r.waiting };
  },

  /** 'Another time': no cost, no unhappy guest. */
  async declineWishGroup(h: LocalGameAPI): Promise<boolean> {
    const next = sendWishGroupOff(h.state, tavernApi.tavernWorld(h, h.state), h.now());
    if (!next) return false;
    h.commit(next);
    h.emitTavern({ t: 'guests', guests: structuredClone(next.tavern.guests) });
    return true;
  },

  /** GUEST OF THE EVENING (eveningGuest.ts): today's guest and wish, plus the one missed wish; the first look of a day notes the wish (it can stay open). */
  async getEveningGuest(h: LocalGameAPI): Promise<EveningGuestView | null> {
    const next = noteEveningWish(h.state, h.now());
    if (next !== h.state) h.commit(next);
    return structuredClone(eveningGuestView(h.state, h.now()));
  },

  /** GUEST OF THE EVENING: the wish leaves the bag (ledger 'keepsake'); friendship, a story step or a memory, maybe the keepsake. */
  async giveEveningWish(h: LocalGameAPI, which: EveningWhich = 'today'): Promise<EveningGift | { refused: EveningRefusal }> {
    const r = giveEveningWish(h.state, h.now(), undefined, which);
    if ('refused' in r) return r;
    const { state, ...gift } = r;
    h.commit(state);
    return gift;
  },

  async handInAllCommissions(h: LocalGameAPI, tzOffsetMin: number): Promise<{ gems: number; renown: number; slots: number[]; tickets?: number; tokensLost?: number }> {
    const r = handInAll(h.state, dayInfo(h.now(), tzOffsetMin).key, h.now(), h.carnivalOn);
    const lost = clawTokensLostBy(h.state, r.state, r.slots.length * CLAW_TOKENS_COMMISSION); // AD7 #9
    if (r.slots.length > 0) h.commit(r.state);
    return { gems: r.gems, renown: r.renown, slots: r.slots, ...(r.tickets > 0 ? { tickets: r.tickets } : {}), ...(lost > 0 ? { tokensLost: lost } : {}) };
  },

  /** K1 slice 6: the cravings chalkboard (cravings.ts, weeks from Monday 00:00 UTC). */
  async getCravings(h: LocalGameAPI): Promise<{ open: boolean; fromRank: number; weeks: WeekCravings[] }> {
    return { open: cravingsOpen(h.state.tavern.renown), fromRank: CRAVING_FROM_RANK, weeks: cravingBoard(h.now(), undefined, h.state.player) };
  },

  /** D-TR7 + EE6: the calendar wall and last week's round-up (tavernCalendar.ts, read only). */
  async getTavernCalendar(h: LocalGameAPI): Promise<{ weeks: CalendarWeek[]; roundUp: WeeklyRoundUp; things: WeekThing[] }> {
    return structuredClone({ weeks: calendarWall(h.now(), undefined, undefined, h.state.player), roundUp: weeklyRoundUp(h.state, h.now()), things: thisWeek(h.state, h.now()) });
  },

  /** WELCOME BACK CARD: what happened since lastSeenMs (awaySummary.ts, read only). */
  async getAwaySummary(h: LocalGameAPI, lastSeenMs: number, tzOffsetMin: number): Promise<AwaySummary> {
    return awaySummary(h.state, lastSeenMs, h.now(), tzOffsetMin);
  },

  /** F1 THE TAVERN CLAW: today's pile (laid out first, saved) and tries (claw.ts). */
  async getClaw(h: LocalGameAPI, tzOffsetMin: number): Promise<ClawView> {
    const day = dayInfo(h.now(), tzOffsetMin).key;
    const next = ensurePile(h.state, day);
    if (next !== h.state) h.commit(next);
    return structuredClone(clawView(h.state, day));
  },

  async playClaw(h: LocalGameAPI, input: ClawInput, tzOffsetMin: number): Promise<{ outcome: ClawOutcome; prize: string | null; paidWith: 'free' | 'token'; gains: GainList; view: ClawView } | { refused: ClawRefusal }> {
    const day = dayInfo(h.now(), tzOffsetMin).key;
    const r = playClaw(h.state, input, day, h.now());
    if ('refused' in r) return r;
    const gains = gainsSince(h.state, r.state);
    h.commit(r.state);
    return structuredClone({ outcome: r.outcome, prize: r.prize, paidWith: r.paidWith, gains, view: clawView(h.state, day) });
  },

  /** D-TR4: wipes one seat's crumbs (tableTidy.ts); only in the tavern. */
  async wipeCrumbs(h: LocalGameAPI, key: string): Promise<boolean> {
    if (!h.inTavern()) return false;
    const tidy = wipeCrumbs(h.state.tavern.tidy, key, h.now());
    if (!tidy) return false;
    h.commit({ ...h.state, tavern: { ...h.state.tavern, tidy } });
    return true;
  },

  /** V8: opens a waiting thanks pouch or evening chest (tavernGiftSpots.ts openTavernGift). */
  async openTavernGift(h: LocalGameAPI, id: number): Promise<GrantedSurprise | null> {
    if (!h.inTavern()) return null;
    const r = openTavernGift(h.state, id, h.rng, h.now());
    if (!r) return null;
    h.commit(r.state);
    return structuredClone(r.opened);
  },

  /** D-TR6: the next word pair for the house signature's name (signature.ts). */
  async renameSignature(h: LocalGameAPI): Promise<SignatureView | null> {
    const next = renameSignature(h.state);
    if (!next) return null;
    h.commit(next);
    return structuredClone(signatureView(h.state));
  },

  async closeNightCard(h: LocalGameAPI): Promise<void> {
    const next = dismissNightCard(h.state);
    if (next !== h.state) h.commit(next);
  },

  async markTavernIntroSeen(h: LocalGameAPI): Promise<void> {
    if (h.state.tavern.introSeen) return;
    h.commit({ ...h.state, tavern: { ...h.state.tavern, introSeen: true } });
  },

  async loadTap(h: LocalGameAPI, standUid: number, slot: number, drink: DrinkId, qty: number): Promise<boolean> {
    if (!h.inTavern()) return false;
    const next = loadTap(h.state, standUid, slot, drink, qty, h.now());
    if (!next) return false;
    h.commit(next);
    return true;
  },

  async unloadTap(h: LocalGameAPI, standUid: number, slot: number, qty: number | 'all'): Promise<boolean> {
    if (!h.inTavern()) return false;
    const next = unloadTap(h.state, standUid, slot, qty, h.now());
    if (!next) return false;
    h.commit(next);
    return true;
  },

  /** 3e FOOD STASH: qty plates from the bag into a stash slot (only in the tavern, like the taps). */
  async loadStash(h: LocalGameAPI, pieceUid: number, slot: number, dish: FoodId, qty: number): Promise<boolean> {
    if (!h.inTavern()) return false;
    const next = loadStash(h.state, pieceUid, slot, dish, qty, h.now());
    if (!next) return false;
    h.commit(next);
    return true;
  },

  /** 3e ONE CLICK: a dish from the bag into the stash, as many as fit. The plates moved (0 = refused). */
  async addToStash(h: LocalGameAPI, dish: FoodId): Promise<number> {
    if (!h.inTavern()) return 0;
    const r = addToStash(h.state, dish, h.now());
    if (!r) return 0;
    h.commit(r.state);
    return r.moved;
  },

  async unloadStash(h: LocalGameAPI, pieceUid: number, slot: number, qty: number | 'all'): Promise<boolean> {
    if (!h.inTavern()) return false;
    const next = unloadStash(h.state, pieceUid, slot, qty, h.now());
    if (!next) return false;
    h.commit(next);
    return true;
  },

  /** 3e REFILL ALL: every tap or stash slot that holds (or held) something is topped up from the bag. */
  async refillAll(h: LocalGameAPI, kind: 'taps' | 'stash'): Promise<number> {
    if (!h.inTavern()) return 0;
    const r = kind === 'taps' ? refillTaps(h.state, h.now()) : refillStash(h.state, h.now());
    if (r.moved > 0) h.commit(r.state);
    return r.moved;
  },

  /** 3e REFILL LOOP: after a serve, says when that tap or stash slot just gave its last mug or plate ('Tap N is empty' / 'Stash empty'). */
  emitRanDry(h: LocalGameAPI, item: MaterialId, tap: { standUid: number | null; slot: number | null }, stash?: { pieceUid: number; slot: number }): void {
    const t = h.state.tavern;
    if (tap.standUid !== null && tap.slot !== null && !tapOf(t.taps, tap.standUid, tap.slot)) {
      h.emitTavern({ t: 'ran_dry', kind: 'tap', uid: tap.standUid, slot: tap.slot, n: tapNumber(h.state, tap.standUid, tap.slot), item });
    } else if (stash && !stashSlotOf(t.stash, stash.pieceUid, stash.slot)) {
      const i = stashPieces(h.state.items, t.roomId).findIndex((p) => p.uid === stash.pieceUid);
      h.emitTavern({ t: 'ran_dry', kind: 'stash', uid: stash.pieceUid, slot: stash.slot, n: Math.max(0, i) * STASH_SLOTS + stash.slot + 1, item });
    }
  },

  async startCook(h: LocalGameAPI, stoveUid: number, food: FoodId, qty: number, cuts?: readonly number[]): Promise<boolean> {
    if (!h.inWork()) return false;
    const next = startCook(h.state, stoveUid, food, qty, h.now(), h.rng, cuts);
    if (!next) return false;
    h.commit(next);
    return true;
  },

  async stirCook(h: LocalGameAPI, stoveUid: number, heldMs: number): Promise<{ grade: StirGrade; savedMs: number } | null> {
    if (!h.inWork()) return null;
    const r = stirCook(h.state, stoveUid, heldMs, h.now());
    if (!r) return null;
    if (r.state !== h.state) h.commit(r.state);
    return { grade: r.grade, savedMs: r.savedMs };
  },

  async collectCook(h: LocalGameAPI, stoveUid: number): Promise<{ food: FoodId; qty: number; gains: GainList } | null> {
    if (!h.inWork()) return null;
    const r = collectCook(h.state, stoveUid, h.now());
    if (!r) return null;
    const gains = gainsSince(h.state, r.state);
    h.commit(r.state);
    return { food: r.food, qty: r.qty, gains };
  },

  async startWork(h: LocalGameAPI, uid: number, recipe: string, qty: number): Promise<boolean> {
    if (!h.inWork()) return false;
    const next = startWork(h.state, uid, recipe, qty, h.now());
    if (!next) return false;
    h.commit(next);
    return true;
  },

  async collectWork(h: LocalGameAPI, uid: number): Promise<{ item: MaterialId; qty: number; gains: GainList } | null> {
    if (!h.inWork()) return null;
    const r = collectWork(h.state, uid, h.now());
    if (!r) return null;
    const gains = gainsSince(h.state, r.state);
    h.commit(r.state);
    return { item: r.item, qty: r.qty, gains };
  },

  /** CEL-2: the tavern or its attached kitchen or cellar (where barrels, stoves and racks work). */
  inWork(h: LocalGameAPI): boolean {
    return tavernWorkRoomIds(h.state).includes(h.state.currentRoomId);
  },

  inTavern(h: LocalGameAPI): boolean {
    return h.state.currentRoomId === h.state.tavern.roomId;
  },

  /** Walks the own avatar to a spot for an errand. False when there is no way within reach of it. */
  startErrand(h: LocalGameAPI, to: Point, task: TavernTask): boolean {
    const avatar = h.standingAvatar(to);
    const path = findPath(h.grid, avatar, to);
    const end = path?.[path.length - 1];
    if (!path || !end || Math.hypot(end.x - to.x, end.y - to.y) > GUEST_SERVE_REACH_PX) return false;
    h.walkState = { avatar: { ...avatar, state: path.length > 1 ? 'walk' : 'idle' }, path: path.slice(1), at: h.now(), sitOn: null, seated: null, task };
    h.errand = true;
    h.emitTavern({ t: 'walk', path });
    return true;
  },

  /**
   * POUR AT THE TAP (26 Dec): the player tapped this tap. The avatar goes there and waits for pourHeld: for the guest who waits longest for this
   * drink, else for nobody (the mug goes on the tray). Close by it is ready at once. False = busy, an empty tap, a full tray or no way there.
   */
  async pourAt(h: LocalGameAPI, standUid: number, slot: number): Promise<boolean> {
    if (!h.inTavern()) return false;
    const spot = { standUid, slot };
    const tap = tapOf(h.state.tavern.taps, standUid, slot);
    if (!tap || h.state.tavern.tray.length >= trayMaxFor(h.state)) return false;
    endFreePour(h);
    if (h.errand) return false;
    const stop = pourStop(h.state, tap.drink, spot);
    if (!stop) return false;
    if (h.state.tavern.serveQueue.length === 0) {
      const waiting = openOrders(h.state.tavern).filter((g) => g.order!.item === tap.drink).sort((a, b) => a.patienceMs - b.patienceMs);
      for (const g of waiting) {
        const next = requestServe(h.state, g.id);
        if (!next) continue;
        h.commit(next);
        h.emitTavern({ t: 'queue', queue: [...next.tavern.serveQueue] });
        break;
      }
    }
    if (!h.startErrand(stop.at, { stage: 'bar', tap: spot })) {
      h.dropServe();
      return false;
    }
    const { avatar, path } = h.walkState;
    if (path.every((q) => Math.hypot(q.x - avatar.x, q.y - avatar.y) <= AT_STOP_PX)) {
      h.walkState = { ...h.walkState, path: [], avatar: { ...avatar, state: 'idle' } };
      h.runErrand(); // already there: no wait for the clock
    }
    return true;
  },

  /** G2: the player held the pour for heldMs at the taps. The mug comes off the tap; perfect = a small tip on delivery. */
  async pourHeld(h: LocalGameAPI, heldMs: number, pick?: { standUid: number; slot: number }): Promise<boolean> {
    return tavernApi.pourWaiting(h, pourGrade(pourHeldClamp(heldMs), bonusesOf(h.state.player)), pick);
  },

  /** SKIP (level 40): the same mug without the hold: never perfect, so no tip and nothing else a perfect pour gives. */
  async skipPour(h: LocalGameAPI, pick?: { standUid: number; slot: number }): Promise<boolean> {
    return canSkipGames(h.state.player) && tavernApi.pourWaiting(h, 'under', pick, true);
  },

  /** The mug of the pour that waits comes off the tap with this grade. */
  async pourWaiting(h: LocalGameAPI, grade: PourGrade, pick?: { standUid: number; slot: number }, skipped = false): Promise<boolean> {
    const w = h.walkState;
    if (!h.inTavern() || !h.errand || w.task?.stage !== 'pourwait' || w.path.length > 0) return false;
    const free = w.task.guestId === NO_GUEST ? w.task.tap : undefined;
    const r = free ? pourAhead(h.state, free.standUid, free.slot) : pourOrder(h.state, pick);
    h.walkState = { ...w, task: undefined };
    h.errand = false;
    if (!r) return false;
    if (r.empty) {
      h.commit(r.state);
      h.emitTavern({ t: 'tap_empty', guestId: r.guestId, item: r.item });
      h.emitTavern({ t: 'queue', queue: [...r.state.tavern.serveQueue] });
      tavernApi.goOn(h);
      return false;
    }
    // One pour = ONE mug: the one just put on the tray carries the grade (D22: a pitcher = all its mugs, one hold).
    const tray = gradeLastPour(r.state.tavern.tray, r.pitcher?.length ?? 1, grade === 'perfect');
    h.commit({ ...r.state, tavern: { ...r.state.tavern, tray } });
    h.emitTavern({ t: 'poured', grade, ...(skipped ? { skipped } : {}) });
    tavernApi.emitRanDry(h, r.item, r);
    h.emitTavern({ t: 'tray', mugs: tray.map((m) => ({ ...m })) });
    h.emitTavern({ t: 'queue', queue: [...r.state.tavern.serveQueue] });
    // Only chain pours at this stand. Other stands and the food counter need a walk.
    if (!tavernApi.armNextPour(h, undefined, r.standUid)) tavernApi.goOn(h);
    return true;
  },

  /** COD-1: at the taps with room on the tray and a drink queued: wait for the next pour (event 'pour_ready'). False = nothing to pour here. */
  armNextPour(h: LocalGameAPI, tap?: TapSpot, currentStand?: number | null): boolean {
    const next = nextOrder(h.state);
    const held = tap && tapOf(h.state.tavern.taps, tap.standUid, tap.slot);
    // POUR AT THE TAP: nobody is queued and the player chose this tap: the mug is for the tray.
    const free = !next && held && h.state.tavern.tray.length < trayMaxFor(h.state) ? held : undefined;
    const item = next?.item ?? free?.drink;
    const stop = item && isDrinkId(item) ? pourStop(h.state, item, tap) : null;
    if (!item || !stop || (currentStand !== undefined && stop.stand.uid !== currentStand)) return false;
    const guestId = next?.guestId ?? NO_GUEST;
    const spot = { standUid: stop.stand.uid, slot: stop.tap.slot };
    h.walkState = { ...h.walkState, task: { stage: 'pourwait', guestId, item, ...(tap && { tap: spot }) } };
    h.errand = true;
    h.emitTavern({ t: 'pour_ready', guestId, item, ...spot });
    return true;
  },

  /** 2.27 ON THE HOUSE: one tray mug, free, to a seated guest without an open order (shared onTheHouse.ts). Needs no walking. */
  async giveOnTheHouse(h: LocalGameAPI, guestId: number): Promise<boolean> {
    if (!h.inTavern()) return false;
    const r = giveOnTheHouse(h.state, guestId);
    if (!('state' in r)) return false;
    h.commit(r.state);
    h.emitTavern({ t: 'tray', mugs: r.state.tavern.tray.map((m) => ({ ...m })) });
    h.emitTavern({ t: 'treat', guestId, item: r.item, renown: r.renown });
    if (!h.errand) tavernApi.goOn(h); // room on the tray again
    return true;
  },

  /** C3 CALL BELL: the ring calms the longest-waiting guest (shared toyBlocks.ts bellCall); the cooldown is session state per API. */
  async ringCallBell(h: LocalGameAPI): Promise<{ guestId: number | null } | null> {
    if (!h.inTavern()) return null;
    const at = h.now();
    const r = bellCall(h.state, at, bellRungAt.get(h) ?? -Infinity);
    if (!r.ok) return null;
    bellRungAt.set(h, at);
    if (r.guestId !== null) {
      h.commit(r.state);
      h.emitTavern({ t: 'guests', guests: h.state.tavern.guests });
    }
    return { guestId: r.guestId };
  },

  /** COD-1: puts the whole tray back in the bag. */
  async returnTray(h: LocalGameAPI): Promise<boolean> {
    if (!h.inTavern()) return false;
    const next = returnTray(h.state, h.now());
    if (!next) return false;
    h.commit(next);
    h.emitTavern({ t: 'tray', mugs: [] });
    if (!h.errand) tavernApi.goOn(h); // an order that waited for room on the tray
    return true;
  },

  /** COD-1: the player taps a guest who waits for something on the tray: the avatar carries ONE matching mug to their table. */
  async carryHeld(h: LocalGameAPI, guestId: number, manual = false): Promise<boolean> {
    if (!h.inTavern() || !guestsTrayCanServe(h.state.tavern).includes(guestId)) return false;
    // Waiting at the taps for a pour: the player chose to serve now, the pour wait is dropped (the queue stays).
    if (h.errand && h.walkState.task?.stage === 'pourwait') {
      h.walkState = { ...h.walkState, task: undefined };
      h.errand = false;
      h.emitTavern({ t: 'pour_cancel' });
    }
    if (h.errand) return false;
    // TF: a BAR guest takes a hand-over on the staff side of the bar, a table guest gets the mug carried.
    const guest = h.state.tavern.guests.find((g) => g.id === guestId);
    if (guest?.kind2 === 'bar' && guest.barSpot) {
      const bar = h.state.items.find((i) => i.uid === guest.barSpot!.barUid);
      return bar !== undefined && h.startErrand(barServePoint({ x: guest.x, y: guest.y, facing: guest.facing }, bar), { stage: 'handover', guestId });
    }
    const stops = serveStops(h.state, guestId);
    return stops !== null && tavernApi.tableErrand(h, guestId, stops.table, manual ? tableStop(h, guestId) : undefined);
  },

  /** TF-5 GRAB ALL: queues the pours (see shared grabAll) and starts the first. */
  async grabAll(h: LocalGameAPI): Promise<boolean> {
    if (!h.inTavern()) return false;
    const r = grabAll(h.state);
    if (!r) return false;
    endFreePour(h);
    h.commit(r.state);
    h.emitTavern({ t: 'queue', queue: [...r.state.tavern.serveQueue] });
    return h.errand || tavernApi.goOn(h);
  },

  /** TF-5 SERVE ALL: the tray's tour (bar guests first, then tables by distance), one delivery after the other. */
  async serveAll(h: LocalGameAPI): Promise<boolean> {
    if (!h.inTavern() || h.state.tavern.tray.length === 0 || (h.errand && h.walkState.task?.stage !== 'pourwait')) return false;
    const me = h.avatarNow();
    const route = serveRoute(h.state.tavern.tray, h.state.tavern.guests, { x: me.x, y: me.y });
    if (route.length === 0) return false;
    h.serveTour = route.slice(1);
    const ok = await tavernApi.carryHeld(h, route[0]!);
    if (!ok) h.serveTour = [];
    return ok;
  },

  /** After a delivery: the next guest of a SERVE ALL tour, else the queued pours. */
  nextAfterDelivery(h: LocalGameAPI): void {
    while (h.serveTour.length > 0) {
      const id = h.serveTour.shift()!;
      if (guestsTrayCanServe(h.state.tavern).includes(id) && tavernApi.startCarry(h, id)) return;
    }
    tavernApi.goOn(h);
  },

  /** Starts the carry or hand-over errand for one guest (no await, used by the tour). */
  startCarry(h: LocalGameAPI, guestId: number): boolean {
    if (h.errand) return false;
    const guest = h.state.tavern.guests.find((g) => g.id === guestId);
    if (guest?.kind2 === 'bar' && guest.barSpot) {
      const bar = h.state.items.find((i) => i.uid === guest.barSpot!.barUid);
      return bar !== undefined && h.startErrand(barServePoint({ x: guest.x, y: guest.y, facing: guest.facing }, bar), { stage: 'handover', guestId });
    }
    const stops = serveStops(h.state, guestId);
    return stops !== null && tavernApi.tableErrand(h, guestId, stops.table);
  },

  /** CR3: the walk to a table guest ends on the most open free cell beside the seat (never wedged between chairs); else the seat as before. */
  tableErrand(h: LocalGameAPI, guestId: number, table: Point, manual?: TableStop, last = false): boolean {
    const task: TavernTask = { stage: 'table', guestId, ...(manual && { manual }), ...(last && { next: null }) };
    const stand = serveStandPoint(h.grid, table, h.standingAvatar(table));
    return (stand !== null && h.startErrand(stand, task)) || h.startErrand(table, task);
  },

  /**
   * Works on through the queue. With a full tray the orders keep their place until a mug is delivered or put back (audit 27 Dec: the
   * avatar walked to the bar for nothing, over and over, and every other tap was refused). False = nothing left to do: the queue is dropped.
   */
  goOn(h: LocalGameAPI): boolean {
    if (h.nextServe()) return true;
    const t = h.state.tavern;
    if (trayFull(t, trayMaxFor(h.state)) && openOrders(t).some((g) => t.serveQueue.includes(g.id))) return true;
    h.dropServe();
    return false;
  },

  /** Starts the next queued order: to the bar. False when nobody waits any more, the tray is full or there is no way. */
  nextServe(h: LocalGameAPI): boolean {
    const t = h.state.tavern;
    if (trayFull(t, trayMaxFor(h.state))) return false;
    const open = openOrders(t).map((g) => g.id);
    const id = t.serveQueue.find((i) => open.includes(i));
    if (id === undefined) return false;
    // A drink whose tap ran empty meanwhile: the order stays open, the guest leaves the queue, the next one is tried (step T1).
    const order = openOrders(t).find((g) => g.id === id)?.order;
    if (order && isDrinkId(order.item) && !tapFor(t.taps, order.item)) {
      h.commit({ ...h.state, tavern: { ...t, serveQueue: t.serveQueue.filter((q) => q !== id) } });
      h.emitTavern({ t: 'tap_empty', guestId: id, item: order.item });
      h.emitTavern({ t: 'queue', queue: [...h.state.tavern.serveQueue] });
      return tavernApi.nextServe(h);
    }
    // 3e: a dish whose stash ran empty meanwhile: the same (the order stays open).
    if (order && !isDrinkId(order.item) && !stashFor(t.stash, order.item)) {
      h.commit({ ...h.state, tavern: { ...t, serveQueue: t.serveQueue.filter((q) => q !== id) } });
      h.emitTavern({ t: 'stash_empty', guestId: id, item: order.item });
      h.emitTavern({ t: 'queue', queue: [...h.state.tavern.serveQueue] });
      return tavernApi.nextServe(h);
    }
    const stops = serveStops(h.state, id);
    return stops !== null && h.startErrand(stops.bar, { stage: 'bar' });
  },

  /** Forgets the queue and the order in the hands (the orders stay open). */
  dropServe(h: LocalGameAPI): void {
    h.serveTour = [];
    const was = h.errand;
    h.errand = false;
    if (was) h.emitTavern({ t: 'pour_cancel' }); // the client drops a wait at the taps (it ignores the event otherwise)
    if (h.state.tavern.serveQueue.length === 0) return;
    h.commit(cancelServe(h.state));
    h.emitTavern({ t: 'queue', queue: [] });
  },

  /** Called every clock tick: an errand that arrived does its job (pick up, put down, collect) and the next one starts. */
  runErrand(h: LocalGameAPI): void {
    if (!h.errand) return;
    h.avatarNow();
    const w = h.walkState;
    // Another kind of walk replaced the errand (a tap on the floor, a seat, another room): forget it.
    if (!w.task) return h.dropServe();
    if (w.path.length > 0) return;
    const task = w.task;
    const now = h.now();
    // G2: the avatar stands at the taps until the player holds the pour (pourHeld); a new walk drops the task.
    if (task.stage === 'pourwait') {
      if (task.guestId === NO_GUEST) {
        const held = task.tap && tapOf(h.state.tavern.taps, task.tap.standUid, task.tap.slot);
        if (held?.drink !== task.item || h.state.tavern.tray.length >= trayMaxFor(h.state)) h.dropServe();
        return;
      }
      // The guest left (or the order was served otherwise) while the avatar waited: nothing to pour for, no stuck avatar.
      if (nextOrder(h.state)?.guestId !== task.guestId) {
        h.walkState = { ...w, task: undefined };
        h.errand = false;
        h.emitTavern({ t: 'pour_cancel' });
        tavernApi.goOn(h);
      }
      // The stand (or its drink) went away while the avatar waited at it: the order stays open, nothing to pour, no stuck avatar.
      else if (!pourStop(h.state, task.item, task.tap)) h.dropServe();
      return;
    }
    h.walkState = { ...w, task: undefined };
    h.errand = false;
    if (task.stage === 'bar') {
      // A drink is poured by hand (step G2): the avatar waits at the taps for pourHeld.
      if (tavernApi.armNextPour(h, task.tap)) return;
    }
    if (task.stage === 'bar') {
      const r = pourOrder(h.state);
      if (!r) {
        tavernApi.goOn(h);
        return;
      }
      if (r.empty) {
        h.commit(r.state);
        h.emitTavern(isDrinkId(r.item) ? { t: 'tap_empty', guestId: r.guestId, item: r.item } : { t: 'stash_empty', guestId: r.guestId, item: r.item });
        h.emitTavern({ t: 'queue', queue: [...r.state.tavern.serveQueue] });
        tavernApi.goOn(h);
        return;
      }
      h.commit(r.state);
      tavernApi.emitRanDry(h, r.item, r, r.stash);
      h.emitTavern({ t: 'tray', mugs: r.state.tavern.tray.map((m) => ({ ...m })) });
      h.emitTavern({ t: 'queue', queue: [...r.state.tavern.serveQueue] });
      // A drink waits on the tray until the player taps a guest who wants it (carryHeld); a dish goes on by itself.
      if (isDrinkId(r.item)) return;
      const stops = serveStops(h.state, r.guestId);
      if (!stops || !tavernApi.tableErrand(h, r.guestId, stops.table)) h.dropServe();
    } else if (task.stage === 'table') {
      if (task.manual && !stillWaiting(h, task.manual)) return tavernApi.nextAfterDelivery(h);
      const spot = serveStops(h.state, task.guestId)?.table;
      // D22 THE PITCHER: one carry serves the whole table (each guest its own served event, the whole round toast as usual).
      if (spot && tavernApi.deliverJug(h, task.guestId)) {
        h.emitTavern({ t: 'tray', mugs: h.state.tavern.tray.map((m) => ({ ...m })) });
        return tavernApi.nextAfterDelivery(h);
      }
      // Only a successful first delivery starts a manual task with an explicit final stop.
      const route = task.manual && task.next === null ? 'manual_second' : undefined;
      const d = deliverOrder(h.state, h.rng, task.guestId, h.now(), route);
      if (d && spot) {
        const mw = eventsApi.served(h, d.state, d.item); // EV3-1: a warm serve counts for Midwinter Lights
        h.commit(mw.state);
        h.emitTavern({ t: 'served', guestId: d.guestId, item: d.item, spot, ...(d.perfect ? { perfect: true } : {}), ...(mw.note ? { midwinter: mw.note } : {}) });
        if (d.round) h.emitTavern({ t: 'whole_round', guestIds: d.round.guestIds, tip: d.round.tip }); // GP2
        if (d.pairing) h.emitTavern({ t: 'pairing', drink: d.pairing.drink, dish: d.pairing.dish }); // GP3-10
        tavernApi.deliverySays(h, d);
      }
      h.emitTavern({ t: 'tray', mugs: h.state.tavern.tray.map((m) => ({ ...m })) });
      // After a successful first stop, re-check the guest and the actual remaining tray.
      if (d && spot && task.next && stillWaiting(h, task.next)) {
        const next = serveStops(h.state, task.next.guestId);
        if (next && tavernApi.tableErrand(h, task.next.guestId, next.table, task.next, true)) return;
      }
      tavernApi.nextAfterDelivery(h);
    } else if (task.stage === 'handover') {
      // TF: the mug slides across the bar into the guest's hands.
      const guest = h.state.tavern.guests.find((g) => g.id === task.guestId);
      const spot = guest ? { x: guest.x, y: guest.y } : null;
      const d = handOver(h.state, h.rng, task.guestId);
      if (d && spot) {
        const mw = eventsApi.served(h, d.state, d.item); // EV3-1
        h.commit(mw.state);
        h.emitTavern({ t: 'served', guestId: d.guestId, item: d.item, spot, ...(d.perfect ? { perfect: true } : {}), ...(mw.note ? { midwinter: mw.note } : {}) });
        tavernApi.deliverySays(h, d);
      }
      h.emitTavern({ t: 'tray', mugs: h.state.tavern.tray.map((m) => ({ ...m })) });
      tavernApi.nextAfterDelivery(h);
    } else {
      const mess = h.state.tavern.mess.find((m) => m.id === task.messId);
      if (!mess) return;
      const spot = { x: mess.x, y: mess.y };
      if (task.what === 'coins') {
        const r = collectCoins(h.state, task.messId, now);
        if (!r) return;
        h.commit(h.hintDone(r.state, 2)); // quest 3: earn gems by serving a guest
        h.emitTavern(tablePayment(mess, r, spot));
      } else {
        const next = clearDish(h.state, task.messId);
        if (!next) return;
        h.commit(next);
        h.emitTavern({ t: 'cleared', messId: task.messId, spot });
      }
    }
  },

  /** D22: a pitcher on the tray for this guest's table: every member who still waits gets their mug (shared pitcherServe.ts). False = no pitcher for them. */
  deliverJug(h: LocalGameAPI, guestId: number): boolean {
    const j = deliverPitcher(h.state, h.rng, guestId, h.now());
    if (!j) return false;
    // The served events need each guest's spot before their delivery; the shared rule already did all of them, so read the spots first.
    const spots = new Map(j.served.map((d) => [d.guestId, serveStops(h.state, d.guestId)?.table ?? null]));
    let s = j.state;
    const notes: ReturnType<typeof eventsApi.served>['note'][] = [];
    for (const d of j.served) {
      const mw = eventsApi.served(h, s, d.item); // EV3-1: each warm serve counts for Midwinter Lights
      s = mw.state;
      notes.push(mw.note);
    }
    h.commit(s);
    j.served.forEach((d, i) => {
      const spot = spots.get(d.guestId);
      if (spot) h.emitTavern({ t: 'served', guestId: d.guestId, item: d.item, spot, ...(d.perfect ? { perfect: true } : {}), ...(notes[i] ? { midwinter: notes[i] } : {}) });
      if (d.round) h.emitTavern({ t: 'whole_round', guestIds: d.round.guestIds, tip: d.round.tip });
      if (d.pairing) h.emitTavern({ t: 'pairing', drink: d.pairing.drink, dish: d.pairing.dish });
    });
    tavernApi.deliverySays(h, j.served[0]!);
    return true;
  },

  /**
   * 3g NPC TALK: what is said when an order is put down: the guest who got a perfect pour (or a tip) brags, and now and then the waiter (the
   * player's avatar) calls "Order up!". Chances in config TALK_CHANCE, no repeat per moment (TavernState.lastLines); the rng is the API's.
   */
  deliverySays(h: LocalGameAPI, d: { guestId: number; perfect: boolean; tip: number }): void {
    const guest = h.state.tavern.guests.find((g) => g.id === d.guestId);
    if (guest) {
      const moment = d.perfect && (d.tip <= 0 || h.rng() < 0.6) ? 'perfect_pour' : d.tip > 0 ? 'tip' : null;
      const r = moment ? sayFrom(h.state, moment, talkChance(moment === 'tip' ? 'tip' : 'perfect', guest.kind), h.rng) : null;
      if (r) {
        h.commit(r.state);
        h.emitTavern({ t: 'say', guestId: d.guestId, text: r.text });
      }
    }
    const staff = sayFrom(h.state, 'staff', TALK_CHANCE.staff, h.rng);
    if (staff) {
      h.commit(staff.state);
      h.emitTavern({ t: 'say', guestId: h.state.player.id, text: staff.text });
    }
  },

  emitTavern(h: LocalGameAPI, e: TavernClientEvent): void {
    for (const l of h.tavernListeners) l(e);
  },
};
