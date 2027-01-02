// 3D tavern panels: the 2D game's HTML panels (they are plain DOM, no Pixi) mounted over the 3D canvas: Brewing, Cooking, Taps,
// Food stash, the bar's Menu (Serve / Menu) and the orders strip with the tray. Every button goes through the GameAPI.
import {
  barrels, brewOf, brewReady, brewMs, brewMsNow, brewMugsOf, cookMs, cookOf, cookYield, getDrinkType, getFoodType, getFurnitureType, getMaterialType, hatchNeeds, isFoodId, isDrinkId, isCraved, ordersStrip, paletteColor, prepBonus, stashPieces, tapCapOf, tapStands,
  CROP_TYPES, houseGlance, slateNeeds, slotNeeds, stashCards, stashView, stashStockFor, stoves, stationUids, tapCards, recalled, workMs, workOf, type StationKind, type SlotNeed, type DrinkId, type FoodId, type FoodType, type FurnitureItem, type GameAPI, type Guest, type MaterialId, type MenuRowView, type Room,
} from '@pixel-hotel/shared';
import { recipeViewer } from '../../api/recipeViewer.ts';
import { cookTimeText, createCookingPanel } from '../../ui/cookingPanel.ts';
import { createMenuPanel } from '../../ui/menuPanel.ts';
import { createHouseSlate } from '../../ui/houseSlate.ts';
import { textButton } from '../../ui/dom.ts';
import { createOrdersStrip } from '../../ui/ordersStrip.ts';
import { grabAllSay, needsTapRefill, orderMakes, ordersLearning, serveAllRefusal } from '../../ui/ordersStripLogic.ts';
import type { Panels } from '../../ui/panels.ts';
import { createAgainMemory } from '../../ui/againMemory.ts';
import { slotNeedText, type EmptySlot } from '../../ui/slotNeedText.ts';
import type { LastCook } from '../../ui/cookingPanel.ts';
import { createStationPanel } from '../../ui/stationPanel.ts';
import { materialIconUrl } from '../../ui/itemIcon.ts';
import { noDrinkText } from '../../ui/tapsPanel.ts';
import { createBrewRow } from '../station/brewRow3d.ts';
import { createStationBag } from '../station/stationBag3d.ts';
import { fitStash, fitTaps } from '../station/stationFit.ts';
import type { Toast, ToastAction } from '../../ui/toast.ts';
import { guideEvent } from '../game/guideEvents3d.ts';
import { hatchStocked } from './hatchStocked.ts';
import { catchSupper } from '../game/catchSupper.ts';
import { stageOpen } from '../game/stageStore.ts';
import { guestLook3dOf } from './regularLook3d.ts';
import type { TavernStore } from './tavernStore.ts';
import { showVarietyLine } from './varietyLine3d.ts';
import { ingredientHint } from './kitchenText.ts';
import { sharedGarden } from './sharedGarden.ts';
import { counterShort } from '../../ui/counterShort.ts';
import { cropWarning } from '../../ui/showFirst.ts';

/** THE COUNTER SLATE: empty slots shown on the Bar panel; one while guests wait, so the orders stay in view. */
const SLATE_SLOTS = 3;

export interface TavernPanels {
  readonly readyGuests: readonly number[];
  readonly nextGuestId: number | null;
  panels: Panels;
  /** The row of drinks over a FREE barrel. */
  openBrewing(barrelUid: number, drink?: DrinkId, from?: 'regulars'): void;
  openCooking(stoveUid: number, recipe?: FoodId, ingredient?: MaterialId, from?: 'regulars'): void;
  setGardenWalk(available: () => boolean, walk: () => void): void;
  /** The way down to the cellar (rooms3d.ts): false = no cellar door here. The slate's Ripe column walks there. */
  setCellarWalk(walk: () => boolean): void;
  /** THE KITCHEN CHAIN: the mill, a prep table or the oven (`uid` OVEN_UID = the one in the wall). */
  openStation(uid: number, kind: StationKind, recipe?: string): void;
  /** The slots of a tap stand with your bag under them; `slot` = the empty tap under the finger. Without a stand: the one that needs you. */
  openTaps(uid?: number, slot?: number): void;
  /** Every frame. */
  frame(): void;
  /** The slots of a food counter with your bag under them; `uid` = the one you tapped, `dish` = what you came for (first in the bag).
   *  Without a counter: the one that can use something from your bag. */
  openStash(dish?: MaterialId, uid?: number): void;
  openMenu(tab?: 'menu'): void;
  /** AGAIN (28 Dec): you stand at this free barrel or stove; the drink or the dish goes on. The last crop a guest hopes for asks first. */
  brewAgain(barrelUid: number, drink: DrinkId): void;
  cookAgain(stoveUid: number, food: FoodId, qty: number): void;
  /** The last batch of this dish on any stove. */
  lastBatch(food: FoodId): { food: FoodId; qty: number } | undefined;
  openRegulars(guestId: string, button: HTMLButtonElement): void;
  enableItem(id: MaterialId): void;
  /** `uid` = the stove it came from: Again then repeats that batch, not the one on another stove. */
  collected(batch: { drink: MaterialId; mugs: number } | { food: FoodId; qty: number }, uid?: number): void;
  /** Redraw what is open and the orders strip (`pouringId`: the guest the avatar waits to pour for). */
  sync(pouringId: number | null): void;
  /** About once a second: the brew and cook countdowns. */
  tick(): void;
}

export interface TavernPanelHooks {
  api: GameAPI;
  /** Collects a mill, prep table or oven and says what is next. */
  collectWork(uid: number): Promise<void>;
  /** A batch started: the doll puts its hands to it. */
  workStarted?(kind: StationKind): void;
  store: TavernStore;
  room: () => Room;
  /** The tavern's placed items (as last read). */
  items: () => readonly FurnitureItem[];
  toast: Toast;
  /** The same as tapping that guest (pour or carry). */
  serveTap(guestId: number): void;
  /** Walks to the stove or the barrel this empty slot needs and opens or empties it there. */
  makeTrip?(need: SlotNeed): void;
  /** `line` = said instead of the usual line (its barrel is still brewing). */
  emptyTap?(uid: number, slot: number, item: MaterialId, seasonal: boolean): { line?: string; label?: string; run?(): void } | undefined;
  /** A tap or a counter slot can take this batch. */
  roomFor?(item: FoodId | DrinkId, qty: number): boolean;
  /** The same batch once more at a free barrel or stove, or undefined (no crops, nothing free). */
  again?(item: FoodId | DrinkId): ToastAction | undefined;
  brewTrip?(drink: DrinkId, seasonal: boolean, focusRecipe?: boolean): (() => void) | undefined;
  carryBatch(item: FoodId | DrinkId, qty: number): void;
  /** The page's one set of panels (one open at a time). */
  panels: Panels;
  mixedTickets?(): import('./mixedRound.ts').MixedRound['tickets'] | undefined;
  /** K1 slice 3: adds the bell row to the bar's Menu panel (night3d.ts). Optional. */
  decorateMenu?(panel: HTMLElement, rows: readonly MenuRowView[]): void;
  /** CR5: a press on an order chip; true = the pour took it (hold to pour on the card). chipRelease ends it. */
  chipPress?(guestId: number): boolean;
  chipRelease?(): void;
  /** THE CHOPPING GAME (chop3d.ts) before this dish goes on; null = nothing to cut. Else the taps ([] = skipped), or null: the player went away, nothing is cooked. */
  chopFirst?(stoveUid: number, food: FoodId): Promise<readonly number[] | null> | null;
  /** A placed station on screen (CSS px, its top), or null. */
  stationAt?(uid: number): { x: number; y: number } | null;
  /** The food counter opened: the doll walks to it. */
  goToCounter?(uid: number): void;
  /** A dish went onto it or came off: the doll's hands do it. */
  atCounter?(uid: number): void;
  /** The bag changed: the hotbar redraws. */
  bagChanged?(): void;
}

export function createTavernPanels(ui: HTMLElement, h: TavernPanelHooks): TavernPanels {
  const { api, store, toast } = h;
  const { panels } = h;
  const after = async (): Promise<void> => {
    await store.refresh();
  };

  const craved = (id: string): boolean => stageOpen('cravings') && isCraved(id, store.view.craved ?? []);

  // EV3-1: the festive recipe shows only while Midwinter Lights runs (read when either station opens).
  let eventDrinks = false;
  let barrelRequest = 0;
  // Only the most recent successful cooking choice. Nothing is reserved or saved.
  let harvestDrink: DrinkId | undefined;
  let stoveEvent = false;
  let stoveRequest = 0;
  const brewTime = (drink: DrinkId): number => brewMsNow({ player: store.player, tavern: { renown: store.view.renown.renown } }, drink, store.skills);
  // AGAIN: fed on every sync, so a batch collected straight from the stove or the barrel counts too.
  const cooked = createAgainMemory<LastCook>();
  const brewed = createAgainMemory<DrinkId>();
  const lastDish = new Map<FoodId, { food: FoodId; qty: number }>();
  async function startBrewing(barrelUid: number, drink: DrinkId): Promise<boolean> {
    const ms = brewTime(drink); // read before the brew counts as one of the first
    const ok = await api.startBrew(barrelUid, drink);
    if (ok) {
      if (harvestDrink === drink) harvestDrink = undefined;
      const d = getDrinkType(drink);
      toast(`Brewing ${brewMugsOf(d.mugs, store.skills)} mugs of ${d.name}: ready in ${cookTimeText(ms)}.`);
      h.atCounter?.(barrelUid);
    }
    await after();
    h.bagChanged?.();
    return ok;
  }
  // THE BREW ROW (27 Dec): the drinks slide up over the empty barrel; one tap and it brews. A full barrel never opens it (tavernLife3d.barrelArrived).
  const brewing = createBrewRow(ui, {
    again: brewed,
    seen: () => store.player.seen,
    craved,
    harvestDrink: () => harvestDrink,
    skills: () => store.skills,
    ingredientHint: (id) => ingredientHint(id, store.inv.materials, stageOpen('land')),
    eventDrinks: () => eventDrinks,
    timeOf: (drink) => brewTime(drink),
    start: startBrewing,
    done: () => {
      if (panels.open === 'brewing') panels.close();
    },
    anchor: (barrelUid) => h.stationAt?.(barrelUid) ?? null,
  });
  panels.add('brewing', brewing.el);

  // Rooms register the door after the tavern panels exist.
  let garden: { available(): boolean; walk(): void } | undefined;
  const needsTurnips = () => (store.player.materials.turnip ?? 0) < 1 && (store.player.materials.turnip_seed ?? 0) > 0;
  // THE COUNTER SLATE: every empty tap and plate slot with what it needs; the Bar panel, the taps and the food counter say the same words.
  const readNeeds = (): SlotNeed[] => slotNeeds(
    { ...store.view, craved: stageOpen('cravings') ? store.view.craved : [] },
    { taps: tapStands(h.items(), store.view.roomId).map((i) => i.uid), stash: hatchIds(), stoves: stoves(h.items(), store.view.roomId).map((i) => i.uid), barrels: barrels(h.items(), store.view.roomId).map((i) => i.uid), ovens: stationUids(h.room(), h.items(), 'oven') },
    store.inv.materials, Date.now(), false, store.player,
  );
  const toGarden = (n: SlotNeed): boolean => n.state === 'missing' && !!garden?.available()
    && n.lacks.some((l) => CROP_TYPES.some((c) => c.id === l.id && (store.inv.materials[c.seed] ?? 0) > 0));
  const emptySlot = (n: SlotNeed): EmptySlot => ({
    item: n.item, name: getMaterialType(n.item).name, ...slotNeedText(n, toGarden(n)),
    run() {
      if (n.state === 'bag') {
        if (isDrinkId(n.item)) return tp.openTaps();
        return tp.openStash(n.item);
      }
      if (store.view.tray.length || store.view.serveQueue.length || store.view.toTap || pouring) return toast('Finish serving first.');
      if (n.state === 'cellar') {
        panels.close();
        if (!cellarWalk?.()) toast(`${getMaterialType(n.item).name} ripens in a cask in the cellar.`);
      } else if (toGarden(n)) {
        panels.close();
        garden?.walk();
      } else h.makeTrip?.(n);
    },
  });
  const slotAt = (kind: SlotNeed['kind'], uid: number, slot: number): EmptySlot | undefined => {
    const n = readNeeds().find((x) => x.kind === kind && x.uid === uid && x.slot === slot);
    return n && emptySlot(n);
  };
  const startCooking = (stoveUid: number, food: FoodType, qty: number, drink?: DrinkId): void => {
    const request = stoveRequest;
    const put = (cuts?: readonly number[]): void => void (cuts?.length ? api.startCook(stoveUid, food.id, qty, cuts) : api.startCook(stoveUid, food.id, qty)).then(async (ok) => {
      if (ok) {
        if (request === stoveRequest && panels.open === 'cooking' && cooking.stoveUid === stoveUid) panels.close();
        harvestDrink = drink;
        catchSupper.cooking(food.id, stoveUid);
      }
      await after();
      if (!ok) return toast(cookOf(store.view.cooks, stoveUid) ? 'The stove is busy.' : h.items?.().some((i) => i.uid === stoveUid) ? 'You need more crops.' : 'The stove is gone.');
      const batch = cookOf(store.view.cooks, stoveUid);
      if (batch?.food !== food.id) return;
      const walk = drink && harvestDrink === drink ? h.brewTrip?.(drink, stoveEvent) : undefined;
      const notice = `Cooking ${cookYield(batch)} × ${food.name}: ready in ${cookTimeText(cuts?.length ? Math.max(0, batch.readyAt - Date.now()) : cookMs(food, store.skills))}.`;
      if (walk && drink) toast(notice, { label: 'Walk to barrel', run: walk });
      // The open panel already shows the dish and the time left: the same words under it were one text too many.
      else if (panels.open !== 'cooking' || cooking.stoveUid !== stoveUid) toast(notice);
    });
    const chopping = h.chopFirst?.(stoveUid, food.id);
    if (!chopping) return put();
    void chopping.then((cuts) => (cuts ? put(cuts) : toast('Not cooked: everything is still in your bag.')));
  };
  const cooking = createCookingPanel(ui, {
    counterShort: (dish) => counterShort(dish, stashCards(hatchIds(), store.view.stash), store.view.lastLoaded, store.inv.materials[dish] ?? 0, store.view.cooks),
    again: cooked,
    craved,
    availablePlates: dish => stashStockFor(store.view, dish),
    eventDrinks: () => stoveEvent,
    barrelRecipe: drink => h.brewTrip?.(drink, false, true),
    gardenWalk: () => {
      if (!garden?.available() || !needsTurnips()) return null;
      return () => {
        if (panels.open !== 'cooking' || !garden?.available() || !needsTurnips()) return;
        panels.close();
        garden.walk();
      };
    },
    ingredientHint: (id) => ingredientHint(id, store.player.materials, stageOpen('land')),
    start: startCooking,
    collect: (stoveUid) =>
      void api.collectCook(stoveUid).then(async (r) => {
        if (r) {
          catchSupper.collected(r.food, stoveUid);
          await after(); // the stove is free before Again looks for one
          return tp.collected(r, stoveUid);
        }
        // GP3-2: the panel stays open so Again can repeat the batch in one tap.
        await after();
      }),
  });
  panels.add('cooking', cooking.el);

  let stationKind: StationKind = 'mill';
  const station = createStationPanel(ui, {
    ingredientHint: (id) => ingredientHint(id, store.player.materials, stageOpen('land')),
    start: (uid, r, qty) =>
      void api.startWork(uid, r.id, qty).then(async (ok) => {
        await after();
        if (!ok || !workOf(store.view.works, uid)) return toast('That did not work. Check your ingredients.');
        h.workStarted?.(stationKind);
        // The open panel already shows the batch, its bar and the time left.
        if (panels.open !== 'station') toast(`${qty} × ${getMaterialType(r.makes).name}: ready in ${cookTimeText(workMs(r, store.skills))}.`);
      }),
    collect: (uid) => void h.collectWork(uid),
  });
  panels.add('station', station.el);

  // SLOT + BAG (26 Dec, station/stationBag3d.ts): the taps of ONE stand with your own bag under them. A tap on a drink fills up, a tap on a slot takes it back.
  let tapEvent = false;
  let tapRequest = 0;
  let tapStand: number | null = null;
  const standUids = (): number[] => tapStands(h.items(), store.view.roomId).map((i) => i.uid);
  const cardsOf = (uids: readonly number[]) => tapCards(uids, store.view.taps, store.inv.materials, tapCapOf(store.skills));
  const standCards = () => (tapStand === null ? [] : cardsOf([tapStand]));
  const lastOn = (uid: number, slot: number): DrinkId | undefined => {
    const id = recalled(store.view.lastLoaded, 'tap', uid, slot);
    return id && isDrinkId(id) ? id : undefined;
  };
  const barrelNow = () => {
    const now = Date.now();
    const brews = barrels(h.items(), store.view.roomId).flatMap((b) => brewOf(store.view.brews, b.uid) ?? []);
    const b = brews.find((x) => brewReady(x, now)) ?? brews[0];
    return b ? { drink: b.drink, ready: brewReady(b, now) } : null;
  };
  const refillAll = (): void =>
    void api.refillAll('taps').then(async (n) => {
      if (n > 0) guideEvent('tap_loaded');
      toast(n > 0 ? `Refilled: ${n} mug${n === 1 ? '' : 's'} on the taps.` : 'Nothing to refill: brew more first.');
      await after();
    });
  const taps = createStationBag(ui, {
    id: 'taps',
    title: () => {
      const n = standUids().indexOf(tapStand ?? -1);
      return n > 0 || standUids().length > 1 ? `Taps ${n + 1}` : 'Taps';
    },
    hint: 'Tap a drink to fill up. Tap a slot to take it back.',
    empty: 'Empty: tap a drink in your bag',
    where: 'on tap',
    inventory: () => store.inv,
    slots: () => standCards().map((c) => ({ slot: c.slot, icon: c.drink ? materialIconUrl(c.drink) : null, name: c.drink ? getMaterialType(c.drink).name : '', count: c.mugs, progress: c.mugs / c.cap })),
    fit: (id, have, all, picked) => fitTaps(standCards(), id, have, all, picked),
    put: async (id, slot, qty) => {
      if (tapStand === null || !isDrinkId(id)) return false;
      const ok = await api.loadTap(tapStand, slot, id, qty);
      if (ok) {
        guideEvent('tap_loaded'); // FIRST HOUR A2: the guide's "Put the mugs on the tap" step
        h.atCounter?.(tapStand);
      }
      await after();
      h.bagChanged?.();
      return ok;
    },
    take: async (slot) => {
      if (tapStand !== null && (await api.unloadTap(tapStand, slot, 'all'))) h.atCounter?.(tapStand);
      await after();
      h.bagChanged?.();
    },
    need: () => {
      const c = standCards().find((x) => x.drink === null);
      if (!c) return { line: standCards().every((x) => x.mugs >= x.cap) ? 'Both taps are full. Tap a slot to take it back.' : 'No more of these drinks in your bag.' };
      const last = lastOn(c.standUid, c.slot);
      const trip = last && h.emptyTap?.(c.standUid, c.slot, last, tapEvent);
      if (trip) return { line: trip.line ?? 'Your bag has no matching drink.', ...(trip.label && trip.run ? { label: trip.label, run: () => trip.run?.() } : {}) };
      const n = slotAt('tap', c.standUid, c.slot);
      return n ? { line: `Next: ${n.name}. ${n.line}.`, label: n.label, run: () => n.run() } : { line: noDrinkText(barrelNow()) };
    },
    extra: () => {
      const n = cardsOf(standUids()).filter((c) => c.options.some((o) => o.drink === (c.drink ?? lastOn(c.standUid, c.slot)))).length;
      return n > 1 ? { label: 'Refill all', run: refillAll } : null;
    },
    anchor: () => (tapStand === null ? null : h.stationAt?.(tapStand) ?? null),
  });
  panels.add('taps', taps.el);

  // Menu choices are separate from the live slot counts. Read on open and after loading plates,
  // never on each guest tick. A late response must not undo a newer menu choice.
  let hatchRead = 0;
  let hatchRows: MenuRowView[] = [];
  const enabling = new Set<MaterialId>();
  const offMenu = (): MaterialId[] => hatchRows.filter(r => !r.on && r.stock > 0 && !enabling.has(r.id)
    && store.view.stash.some(s => s.dish === r.id && s.plates > 0)).map(r => r.id);
  const readHatch = async (): Promise<MenuRowView[]> => {
    const read = ++hatchRead;
    const rows = await api.getMenu().catch(() => []);
    if (read !== hatchRead || panels.open !== 'stash') return [];
    hatchRows = rows;
    drawStash();
    return rows;
  };
  const putOnMenu = async (dish: MaterialId): Promise<void> => {
    if (panels.open !== 'stash' || !offMenu().includes(dish)) return;
    enabling.add(dish);
    drawStash();
    const started = hatchRead;
    const rows = await api.setMenuEntry(dish, { on: true }).catch(() => null);
    enabling.delete(dish);
    const ok = rows?.some(r => r.id === dish && r.on);
    if (started !== hatchRead) {
      if (panels.open === 'stash') await readHatch();
      return;
    }
    if (!ok) toast('Could not change the menu.');
    if (panels.open !== 'stash') return;
    if (rows) {
      hatchRead++;
      hatchRows = rows;
      drawStash();
    } else await readHatch();
  };
  // SLOT + BAG for food (27 Dec): the four slots of ONE counter with your own bag under them, the same hands as at the taps.
  const hatchIds = () => stashPieces(h.items(), store.view.roomId).map(i => i.uid);
  // Keep the pressed recipe button through guest ticks. Only orders that reserve plates affect the stove.
  let stoveKey = '';
  const refreshStove = () => {
    const v = store.view;
    const key = JSON.stringify([
      stoveRequest, stoveEvent, store.player.materials, store.player.seen, store.skills, recipeViewer()?.recipes,
      stageOpen('mill'), stageOpen('land'), stageOpen('cravings') && v.craved, garden?.available(),
      v.cooks, v.brews, hatchIds(), v.lastLoaded, v.stash, v.stash.map(s => stashStockFor(v, s.dish)),
    ]);
    if (stoveKey === key) return;
    stoveKey = key;
    cooking.refresh(store.player);
    cooking.setCooks(v.cooks);
  };
  const isCounter = (uid: number): boolean => h.items().some(i => i.uid === uid && getFurnitureType(i.typeId).foodCounter === true);
  let counter: number | null = null;
  const counterCards = (uid = counter) => (uid === null ? [] : stashCards([uid], store.view.stash));
  const fits = (uid: number, id: string): boolean => fitStash(counterCards(uid), id, store.inv.materials[id as MaterialId] ?? 0).puts.length > 0;
  /** What a waiting guest wants and the bag holds. */
  const wantedDish = (uid = counter): MaterialId | undefined => hatchNeeds(store.view).find(n => uid !== null && fits(uid, n.dish))?.dish;
  const stash = createStationBag(ui, {
    id: 'stash',
    title: () => (counter === null || isCounter(counter) || !hatchIds().some(isCounter) ? 'Food counter' : 'Kitchen food counter'),
    hint: 'Tap a dish to put it out. Tap a slot to take it back.',
    empty: 'Empty: tap a dish in your bag',
    where: 'put out',
    inventory: () => store.inv,
    slots: () => counterCards().map(c => ({ slot: c.slot, icon: c.dish ? materialIconUrl(c.dish) : null, name: c.dish ? getMaterialType(c.dish).name : '', count: c.plates, progress: c.plates / c.cap })),
    fit: (id, have, all, picked) => fitStash(counterCards(), id, have, all, picked),
    put: async (id, slot, qty) => {
      if (counter === null || !isFoodId(id)) return false;
      const uid = counter;
      const ok = await api.loadStash(uid, slot, id, qty);
      if (ok) {
        hatchStocked(id); // the guide's cook step ends here
        h.atCounter?.(uid);
      }
      await after();
      h.bagChanged?.();
      if (ok && panels.open === 'stash') void readHatch();
      return ok;
    },
    take: async (slot) => {
      if (counter === null) return;
      if (await api.unloadStash(counter, slot, 'all')) h.atCounter?.(counter);
      await after();
      h.bagChanged?.();
    },
    first: () => {
      const wanted = wantedDish();
      if (wanted) return { line: `A guest waits for ${getMaterialType(wanted).name.toLowerCase()}. Tap it in your bag.` };
      const off = offMenu().find(d => counterCards().some(c => c.dish === d));
      return off ? { line: `${getMaterialType(off).name} is off your menu.`, label: 'Put on menu', run: () => void putOnMenu(off) } : null;
    },
    need: () => {
      const cards = counterCards();
      const free = cards.find(c => c.dish === null);
      if (!free) return { line: hatchIds().some(isCounter) ? 'All slots are taken. Tap a dish to take it back.' : 'Counter full. Buy another at Hoop & Stave in Castle Square.' };
      const n = cards.map(c => c.dish === null ? slotAt('stash', c.pieceUid, c.slot) : undefined).find(x => x !== undefined);
      return n ? { line: `Next: ${n.name}. ${n.line}.`, label: n.label, run: () => n.run() } : { line: 'Cook a dish at the stove and collect it first.' };
    },
    extra: () => (stashView(hatchIds(), store.view.stash, store.view.lastLoaded, store.inv.materials).canRefill ? { label: 'Refill all', run: refillStash } : null),
    anchor: () => (counter === null ? null : h.stationAt?.(counter) ?? null),
  });
  function refillStash(): void {
    const checkRefill = catchSupper.watchRefill(() => store.inv.materials);
    void api.refillAll('stash').then(async (n) => {
      if (n > 0) {
        hatchStocked();
        if (counter !== null) h.atCounter?.(counter);
      }
      await after();
      h.bagChanged?.();
      checkRefill(n);
      if (n > 0 && panels.open === 'stash') await readHatch();
    });
  }
  panels.add('stash', stash.el);

  let menuRows: MenuRowView[] = [];
  const openOrders = (): Guest[] => store.view.guests.filter((g) => g.phase === 'order' && g.order);
  const drawMenu = (): void => {
    menu.update(openOrders(), menuRows, store.view.serveQueue, store.view.taps, ordersStrip(store.view, null, store.skills));
    showVarietyLine(menu.el, menuRows);
    h.decorateMenu?.(menu.el, menuRows);
    const glance = houseGlance({ ...store.view, craved: stageOpen('cravings') ? store.view.craved : [] }, Date.now(), store.skills);
    const needs = readNeeds();
    const rows = slateNeeds(needs, openOrders().length > 0 ? 1 : SLATE_SLOTS);
    // A thing that ran dry is said once: by its own line, not also under Running out.
    slate.update({ ...glance, low: glance.low.filter((g) => g.count > 0 || !needs.some((n) => n.item === g.item)) }, rows.map(emptySlot), needs.length);
    if (panels.open === 'menu') sharedWalk.refresh();
  };
  const refreshMenu = async (): Promise<void> => {
    menuRows = await api.getMenu();
    drawMenu();
  };
  // NO PRICE SETTING (owner 13 Dec): the only menu choice is on / off; every sale is at the default price.
  const changeMenu = async (id: MaterialId, change: { on?: boolean }): Promise<void> => {
    const rows = await api.setMenuEntry(id, change);
    if (!rows) return toast('That did not work.');
    menuRows = rows;
    drawMenu();
  };
  const menu = createMenuPanel(ui, {
    serve: (guestId) => h.serveTap(guestId),
    toggle: (id, on) => void changeMenu(id, { on }),
    openTaps: () => tp.openTaps(),
  });
  // THE TAVERN LOOP: the house at a glance, on top of both tabs. A column opens the place where you can do something about it.
  let cellarWalk: (() => boolean) | undefined;
  const slate = createHouseSlate((col, first) => {
    if (col !== 'ripe') return isDrinkId(first.item) ? tp.openTaps() : tp.openStash(first.item);
    panels.close();
    if (!cellarWalk?.()) toast(`${getMaterialType(first.item).name} is ready in its cask.`);
  });
  menu.el.querySelector('.panel-body')?.prepend(slate.el);
  const sharedWalk = sharedGarden(menu.el, api, () => store.inv.materials,
    () => panels.open === 'menu' && !!garden?.available(), () => {
      if (store.view.tray.length || store.view.serveQueue.length || store.view.toTap || pouring) return toast('Finish serving first.');
      panels.close();
      garden?.walk();
    });
  let pouring = false;
  panels.add('menu', menu.el, sharedWalk.open, sharedWalk.close);

  // Only a visit from Regulars gets this route. The normal till still prioritises Serve.
  let back: HTMLButtonElement | undefined;
  function recipeReturn(station: 'brewing' | 'cooking', from?: 'regulars'): void {
    back?.remove();
    back = undefined;
    if (!from) return;
    const panel = station === 'brewing' ? brewing.el : cooking.el;
    const roomId = store.view.roomId;
    const current = (): boolean => back === button && panels.open === station &&
      h.room().id === roomId && store.view.roomId === roomId;
    const button = textButton('Back to Regulars', () => loadRegulars(button, current), 'regular-back');
    button.style.minHeight = '44px';
    back = button;
    panel.querySelector('.panel-strip')?.append(button);
  }

  function loadRegulars(button: HTMLButtonElement, current: () => boolean, guestId?: string): void {
      if (!current() || button.disabled) return;
      button.disabled = true;
      void api.getMenu().then(rows => {
        if (!current()) return;
        menuRows = rows;
        menu.setTab('menu');
        drawMenu();
        panels.show('menu');
        const more = menu.el.querySelector<HTMLDetailsElement>('.menu-more');
        const fold = menu.el.querySelector<HTMLDetailsElement>('.regulars-fold');
        const body = menu.el.querySelector<HTMLElement>('.panel-body');
        if (!more || !fold || !body) return;
        more.open = fold.open = true;
        const row = guestId && [...fold.querySelectorAll<HTMLImageElement>('.tonight-face')]
          .find(face => face.dataset.regular === guestId)?.closest<HTMLElement>('.regular-row');
        if (row) {
          // Keep the action a separate intentional click, even when Enter is held down.
          row.tabIndex = -1;
          row.focus({ preventScroll: true });
          body.scrollTop += row.getBoundingClientRect().top - body.getBoundingClientRect().top - 16;
          return;
        }
        fold.querySelector('summary')?.focus({ preventScroll: true });
        body.scrollTop += fold.getBoundingClientRect().top - body.getBoundingClientRect().top - 16;
      }, () => {
        if (!current()) return;
        button.disabled = false;
        toast('Could not load the menu. Try again.');
      });
  }

  let readyGuests: number[] = [];
  const strip = createOrdersStrip(ui, {
    onChip: (id) => {
      // A card can outlive a delivery or a refill. Use the current tickets, never the state at pointerdown.
      const chips = ordersStrip(store.view, null, store.skills);
      const ticket = chips.find(c => c.guestId === id);
      if (ticket && needsTapRefill(ticket, chips, store.view.taps)) return tp.openTaps();
      h.serveTap(id);
    },
    onChipPress: (id) => h.chipPress?.(id) ?? false,
    onChipRelease: () => h.chipRelease?.(),
    // ORDERS UI 9 DEC: the face on an order card wears the guest's own skin and top colours (look only).
    who: (id) => {
      const g = store.view.guests.find((x) => x.id === id);
      if (!g) return null;
      const l = guestLook3dOf(g);
      return { skin: paletteColor(l.skin[1]), shirt: paletteColor(l.topColor[1]) };
    },
    // SERVE 17 DEC (tester: 'Grab all seemed to do nothing'): say how many orders it took and where the avatar goes (grabAllSay).
    onGrabAll: () => {
      const before = new Set(store.view.serveQueue);
      void api.grabAll().then(async (ok) => {
        if (!ok) return toast('Nothing to grab.');
        await store.refresh();
        const added = store.view.serveQueue.filter((id) => !before.has(id));
        const item = store.view.guests.find((g) => g.id === added[0])?.order?.item;
        toast(grabAllSay(added.length, item ? getMaterialType(item).name : '', item !== undefined && isDrinkId(item)));
      });
    },
    onServeAll: () => void api.serveAll().then(async (ok) => {
      if (ok) return;
      const line = serveAllRefusal(await api.getTavern());
      if (line) toast(line);
    }),
    onPutBack: () =>
      void api.returnTray().then(async (ok) => {
        if (ok) toast('The tray is back in the bag.');
        await after();
      }),
  });

  api.onTavern?.(event => {
    if (event.t === 'served') strip.served(event.guestId, event.item);
  });

  const drawTaps = (): void => taps.update();
  const drawStash = (): void => stash.update();

  const tp: TavernPanels = {
    enableItem(id) { void changeMenu(id, { on: true }); },
    setGardenWalk(available, walk) { garden = { available, walk }; },
    setCellarWalk(walk) { cellarWalk = walk; },
    get readyGuests() { return readyGuests; },
    get nextGuestId() { return strip.nextGuestId; },
    panels,
    collected(batch, uid) {
      const drink = 'drink' in batch;
      const made = drink || uid === undefined ? undefined : cooked.last(uid);
      if (!drink && made?.food === batch.food) lastDish.set(batch.food, { food: batch.food, qty: made.qty });
      const name = getMaterialType(drink ? batch.drink : batch.food).name;
      const qty = drink ? batch.mugs : batch.qty;
      const roomId = store.view.roomId;
      const notice = `${qty} × ${name} in your bag.`;
      const hasStation = () => (drink ? tapStands : stashPieces)(h.items(), roomId).length > 0;
      if (h.room().id !== roomId) {
        toast(notice);
        return;
      }
      if (!hasStation()) {
        toast(`${notice} ${drink ? 'Place a tap stand on the bar.' : 'Place a food counter in your tavern.'}`);
        return;
      }
      // No room for it: the next batch is the useful step, not a walk to a full tap.
      const item = drink ? batch.drink : batch.food;
      const again = (isDrinkId(item) || isFoodId(item)) && h.roomFor?.(item, qty) === false ? h.again?.(item) : undefined;
      if (again) {
        const full = drink ? cardsOf(standUids()).every((c) => c.mugs >= c.cap) : hatchIds().flatMap(counterCards).every((c) => c.plates >= c.cap);
        const why = full ? `${drink ? 'The taps are' : 'The food counter is'} full.` : drink ? 'No matching or free tap.' : 'No matching or free plate slot.';
        return toast(`${notice} ${why}`, again);
      }
      // Only an explicit tap starts a trip. A second press cannot carry another batch.
      let used = false;
      // 28 DEC: the first ales take longer step by step (firstBrew.ts): say so before the wait, not after.
      const nextMs = isDrinkId(item) ? brewTime(item) : 0;
      const next = isDrinkId(item) && nextMs < brewMs(item, store.skills) ? ` The next brew takes ${cookTimeText(nextMs)}.` : '';
      toast(notice + next, {
        keepDuringDoubleTap: true,
        label: drink ? 'Carry to tap' : 'Carry to counter',
        ...(!drink ? { guideTarget: 'carry-hatch' as const } : {}),
        run: () => {
          if (used || h.room().id !== roomId || !hasStation()) return;
          used = true;
          if (!isDrinkId(item) && !isFoodId(item)) return tp.openTaps();
          if (panels.open === (drink ? 'brewing' : 'cooking') || panels.open === 'station') panels.close();
          h.carryBatch(item, qty);
        },
      });
    },
    openBrewing(uid, drink, from) {
      recipeReturn('brewing', from);
      const request = ++barrelRequest;
      eventDrinks = false;
      brewing.open(uid, drink);
      brewing.refresh(store.inv.materials);
      void api.getMidwinter().then((v) => {
        if (request !== barrelRequest || !v.open || panels.open !== 'brewing' || brewing.barrelUid !== uid) return;
        eventDrinks = true;
        brewing.refresh(store.inv.materials);
      }).catch(() => {});
      panels.show('brewing');
    },
    openCooking(uid, recipe, ingredient, from) {
      recipeReturn('cooking', from);
      const request = ++stoveRequest;
      stoveEvent = false;
      cooking.setBonus(prepBonus(h.items(), h.room(), uid, store.skills));
      refreshStove();
      cooking.open(uid, ingredient);
      panels.show('cooking');
      if (recipe) cooking.focusRecipe(recipe);
      else if (ingredient) cooking.el.querySelector('.cook-crop[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      void api.getMidwinter().then((v) => {
        if (request !== stoveRequest || !v.open || panels.open !== 'cooking' || cooking.stoveUid !== uid) return;
        stoveEvent = true;
        refreshStove();
      }).catch(() => {});
    },
    lastBatch: (food) => lastDish.get(food),
    brewAgain(uid, drink) {
      if (cropWarning(store.player.seen, store.inv.materials)(getDrinkType(drink).inputs)) return tp.openBrewing(uid, drink);
      void startBrewing(uid, drink).then((ok) => { if (!ok) toast('That did not work. Check the barrel and your ingredients.'); });
    },
    cookAgain(uid, food, qty) {
      if (cropWarning(store.player.seen, store.inv.materials)(getFoodType(food).inputs, qty)) return tp.openCooking(uid, food);
      startCooking(uid, getFoodType(food), qty);
    },
    openStation(uid, kind, recipe) {
      stationKind = kind;
      station.refresh(store.player, store.view.works);
      station.open(uid, kind, recipe);
      panels.show('station');
    },
    openTaps(uid, slot) {
      const uids = standUids();
      if (uids.length === 0) return toast('Place a tap stand on the bar. Hoop & Stave sells them in Castle Square.');
      const cards = cardsOf(uids);
      // Not from a tap in the room: the stand that can use something from the bag, else one with an empty tap.
      tapStand = uid !== undefined && uids.includes(uid) ? uid : (cards.find((c) => c.options.length > 0) ?? cards.find((c) => c.drink === null) ?? cards[0]!).standUid;
      const request = ++tapRequest;
      tapEvent = false;
      taps.open(slot ?? null);
      panels.show('taps');
      h.goToCounter?.(tapStand);
      void api.getMidwinter().then(v => {
        if (!v.open || request !== tapRequest || panels.open !== 'taps') return;
        tapEvent = true;
        drawTaps();
      }).catch(() => {});
    },
    openStash(dish, uid) {
      const uids = hatchIds();
      if (uids.length === 0) return toast('Place a food counter on the bar. Buy one at Hoop & Stave in Castle Square.');
      const can = (u: number): boolean => Object.keys(store.inv.materials).some(id => fits(u, id));
      const at = uid !== undefined && uids.includes(uid) ? uid
        : (dish && uids.find(u => fits(u, dish))) || uids.find(u => wantedDish(u)) || uids.find(can) || uids.find(u => counterCards(u).some(c => c.dish === null)) || uids[0]!;
      counter = at;
      hatchRows = [];
      stash.open(null, dish ?? wantedDish() ?? null);
      panels.show('stash');
      h.goToCounter?.(at);
      void readHatch();
    },
    openRegulars(id, button) {
      const roomId = store.view.roomId;
      loadRegulars(button, () => panels.open === 'night' && button.isConnected &&
        h.room().id === roomId && store.view.roomId === roomId, id);
    },
    openMenu(tab) {
      menu.setTab(tab ?? (openOrders().length > 0 ? 'serve' : 'menu'));
      void refreshMenu().then(() => panels.show('menu'));
    },
    sync(pouringId) {
      pouring = pouringId !== null;
      for (const c of store.view.cooks) if (!lastDish.has(c.food)) lastDish.set(c.food, { food: c.food, qty: c.qty });
      for (const c of store.view.cooks) cooked.note(c.stoveUid, `${c.food}:${c.readyAt}`, { food: c.food, qty: c.qty });
      for (const b of store.view.brews) brewed.note(b.barrelUid, `${b.drink}:${b.readyAt}`, b.drink);
      // FIRST MINUTES: while the tavern is new the chips are cards with a verb line ("Wants Root ale: tap here", "Hold anywhere to pour").
      const chips = ordersStrip(store.view, pouringId, store.skills);
      readyGuests = chips.filter(c => c.state === 'ready').map(c => c.guestId);
      strip.sync(chips, store.view.tray.map((m) => m.item), { on: ordersLearning(store.view.renown.renown), name: (id) => getMaterialType(id).name, taps: store.view.taps, makes: orderMakes(chips, store.view, store.inv.materials, recipeViewer()) }, store.view.tray.map((m) => m.perfect === true), store.view.trayMax, h.mixedTickets?.()); // D22: the big tray's sockets
      if (panels.open === 'brewing') brewing.refresh(store.inv.materials);
      if (panels.open === 'cooking') refreshStove();
      if (panels.open === 'station') station.refresh(store.player, store.view.works);
      if (panels.open === 'taps') drawTaps();
      if (panels.open === 'stash') drawStash();
      if (panels.open === 'menu') void refreshMenu();
    },
    frame() {
      if (panels.open === 'taps') taps.frame();
      if (panels.open === 'stash') stash.frame();
    },
    tick() {
      if (panels.open === 'cooking') cooking.tick();
      if (panels.open === 'station') station.tick();
      if (panels.open === 'taps') drawTaps(); // the time left of the brew you wait for
    },
  };
  return tp;
}
