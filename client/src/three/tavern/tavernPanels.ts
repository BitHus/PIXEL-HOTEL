// 3D tavern panels: the 2D game's HTML panels (they are plain DOM, no Pixi) mounted over the 3D canvas: Brewing, Cooking, Taps,
// Food stash, the bar's Menu (Serve / Menu) and the orders strip with the tray. Every button goes through the GameAPI.
import {
  brewMs, brewMugsOf, cookMs, getDrinkType, getMaterialType, hatchNeeds, isCraved, ordersStrip, paletteColor, prepBonus, stashPieces, tapCapOf, tapStands,
  type DrinkId, type FoodId, type FurnitureItem, type GameAPI, type Guest, type MaterialId, type MenuRowView, type Room,
} from '@pixel-hotel/shared';
import { createBrewingPanel } from '../../ui/brewingPanel.ts';
import { cookTimeText, createCookingPanel } from '../../ui/cookingPanel.ts';
import { createMenuPanel } from '../../ui/menuPanel.ts';
import { createOrdersStrip } from '../../ui/ordersStrip.ts';
import { ordersLearning } from '../../ui/ordersStripLogic.ts';
import type { Panels } from '../../ui/panels.ts';
import { createStashPanel } from '../../ui/stashPanel.ts';
import { createTapsPanel } from '../../ui/tapsPanel.ts';
import type { Toast } from '../../ui/toast.ts';
import { guideEvent } from '../game/guideEvents3d.ts';
import { stageOpen } from '../game/stageStore.ts';
import { guestLook3dOf } from './regularLook3d.ts';
import type { TavernStore } from './tavernStore.ts';
import { showVarietyLine } from './varietyLine3d.ts';
import { ingredientHint } from './kitchenText.ts';

export interface TavernPanels {
  readonly readyGuests: readonly number[];
  readonly nextGuestId: number | null;
  panels: Panels;
  openBrewing(barrelUid: number): void;
  openCooking(stoveUid: number): void;
  setGardenWalk(available: () => boolean, walk: () => void): void;
  openTaps(): void;
  openStash(): void;
  openMenu(): void;
  collected(batch: { drink: MaterialId; mugs: number } | { food: FoodId; qty: number }): void;
  /** Redraw what is open and the orders strip (`pouringId`: the guest the avatar waits to pour for). */
  sync(pouringId: number | null): void;
  /** About once a second: the brew and cook countdowns. */
  tick(): void;
}

export interface TavernPanelHooks {
  api: GameAPI;
  store: TavernStore;
  room: () => Room;
  /** The tavern's placed items (as last read). */
  items: () => readonly FurnitureItem[];
  toast: Toast;
  /** The same as tapping that guest (pour or carry). */
  serveTap(guestId: number): void;
  /** The page's one set of panels (one open at a time). */
  panels: Panels;
  /** K1 slice 3: adds the bell row to the bar's Menu panel (night3d.ts). Optional. */
  decorateMenu?(panel: HTMLElement, rows: readonly MenuRowView[]): void;
  /** CR5: a press on an order chip; true = the pour took it (hold to pour on the card). chipRelease ends it. */
  chipPress?(guestId: number): boolean;
  chipRelease?(): void;
}

export function createTavernPanels(ui: HTMLElement, h: TavernPanelHooks): TavernPanels {
  const { api, store, toast } = h;
  const { panels } = h;
  const after = async (): Promise<void> => {
    await store.refresh();
  };

  const craved = (id: string): boolean => stageOpen('cravings') && isCraved(id, store.view.craved ?? []);

  // EV3-1: the festive recipe shows only while Midwinter Lights runs (read when the barrel opens).
  let eventDrinks = false;
  const brewing = createBrewingPanel(ui, {
    craved,
    skills: () => store.skills,
    splicesFound: () => store.player.splicesFound,
    ingredientHint: (inputs) => ingredientHint(inputs, store.inv.materials),
    eventDrinks: () => eventDrinks,
    start: (barrelUid, drink) =>
      void api.startBrew(barrelUid, drink).then(async (ok) => {
        const d = getDrinkType(drink);
        toast(ok ? `Brewing ${brewMugsOf(d.mugs, store.skills)} mugs of ${d.name}: ready in ${cookTimeText(brewMs(drink, store.skills))}.` : 'You need more crops, and a free barrel.');
        await after();
      }),
    collect: (barrelUid) =>
      void api.collectBrew(barrelUid).then(async (r) => {
        if (r) tp.collected(r);
        // GP3-2: the panel stays open so Again can repeat the brew in one tap.
        await after();
      }),
  });
  panels.add('brewing', brewing.el);

  // Rooms register the door after the tavern panels exist.
  let garden: { available(): boolean; walk(): void } | undefined;
  const needsTurnips = () => (store.player.materials.turnip ?? 0) < 1 && (store.player.materials.turnip_seed ?? 0) > 0;
  const cooking = createCookingPanel(ui, {
    craved,
    gardenWalk: () => {
      if (!garden?.available() || !needsTurnips()) return null;
      return () => {
        if (panels.open !== 'cooking' || !garden?.available() || !needsTurnips()) return;
        panels.close();
        garden.walk();
      };
    },
    ingredientHint: (inputs) => ingredientHint(inputs, store.player.materials),
    start: (stoveUid, food, qty) =>
      void api.startCook(stoveUid, food.id, qty).then(async (ok) => {
        toast(ok ? `Cooking ${qty} x ${food.name}: ready in ${cookTimeText(cookMs(food, store.skills))}.` : 'You need more crops.');
        await after();
      }),
    collect: (stoveUid) =>
      void api.collectCook(stoveUid).then(async (r) => {
        if (r) tp.collected(r);
        // GP3-2: the panel stays open so Again can repeat the batch in one tap.
        await after();
      }),
  });
  panels.add('cooking', cooking.el);

  const taps = createTapsPanel(ui, {
    load: (standUid, slot, drink, qty) =>
      void api.loadTap(standUid, slot, drink as DrinkId, qty).then(async (ok) => {
        if (ok) guideEvent('tap_loaded'); // FIRST HOUR A2: the guide's "Put the mugs on the tap" step
        toast(ok ? `${qty} x ${getMaterialType(drink).name} on the tap. Guests can order it now.` : 'That did not fit on the tap.');
        await after();
      }),
    unload: (standUid, slot, qty) =>
      void api.unloadTap(standUid, slot, qty).then(async (ok) => {
        if (ok) toast('The mugs are back in your bag.');
        await after();
      }),
    refillAll: () =>
      void api.refillAll('taps').then(async (n) => {
        if (n > 0) guideEvent('tap_loaded');
        toast(n > 0 ? `Refilled: ${n} mug${n === 1 ? '' : 's'} on the taps.` : 'Nothing to refill: brew more first.');
        await after();
      }),
  });
  panels.add('taps', taps.el);

  const stash = createStashPanel(ui, {
    stock: (uid, slot, dish, qty) =>
      void api.loadStash(uid, slot, dish as FoodId, qty).then(async (ok) => {
        if (ok) guideEvent('dish_stocked');
        toast(ok ? `${qty} × ${getMaterialType(dish).name} ready. Tap the waiting order to serve.` : 'Stock changed. Check the hatch again.');
        await after();
      }),
    put: (dish) =>
      void api.addToStash(dish as FoodId).then(async (n) => {
        if (n > 0) guideEvent('dish_stocked');
        toast(n > 0 ? `${n} x ${getMaterialType(dish).name} in the serving hatch. Guests can order it now.` : 'The serving hatch has no room for that.');
        await after();
      }),
    take: (pieceUid, slot) =>
      void api.unloadStash(pieceUid, slot, 'all').then(async (ok) => {
        if (ok) toast('The plates are back in your bag.');
        await after();
      }),
    refillAll: () =>
      void api.refillAll('stash').then(async (n) => {
        if (n > 0) guideEvent('dish_stocked');
        toast(n > 0 ? `Refilled: ${n} plate${n === 1 ? '' : 's'} into the food stash.` : 'Nothing to refill: cook more dishes first.');
        await after();
      }),
  });
  panels.add('stash', stash.el);

  let menuRows: MenuRowView[] = [];
  const openOrders = (): Guest[] => store.view.guests.filter((g) => g.phase === 'order' && g.order);
  const drawMenu = (): void => {
    menu.update(openOrders(), menuRows, store.view.serveQueue, store.view.taps, ordersStrip(store.view));
    showVarietyLine(menu.el, menuRows);
    h.decorateMenu?.(menu.el, menuRows);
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
  panels.add('menu', menu.el);

  let readyGuests: number[] = [];
  const strip = createOrdersStrip(ui, {
    onChip: (id) => h.serveTap(id),
    onChipPress: (id) => h.chipPress?.(id) ?? false,
    onChipRelease: () => h.chipRelease?.(),
    // ORDERS UI 9 DEC: the face on an order card wears the guest's own skin and top colours (look only).
    who: (id) => {
      const g = store.view.guests.find((x) => x.id === id);
      if (!g) return null;
      const l = guestLook3dOf(g);
      return { skin: paletteColor(l.skin[1]), shirt: paletteColor(l.topColor[1]) };
    },
    onGrabAll: () => void api.grabAll().then((ok) => ok || toast('Nothing to grab: no matching orders, or the tray is full.')),
    onServeAll: () => void api.serveAll().then((ok) => ok || toast('Nothing on the tray matches an open order.')),
    onPutBack: () =>
      void api.returnTray().then(async (ok) => {
        if (ok) toast('The tray is back in the bag.');
        await after();
      }),
  });

  const drawTaps = (): void => taps.update(tapStands(h.items(), store.view.roomId).map((i) => i.uid), store.view.taps, store.inv.materials, tapCapOf(store.skills));
  const drawStash = (): void => stash.update(stashPieces(h.items(), store.view.roomId).map((i) => i.uid), store.view.stash, store.view.lastLoaded, store.inv.materials, hatchNeeds(store.view));

  const tp: TavernPanels = {
    setGardenWalk(available, walk) { garden = { available, walk }; },
    get readyGuests() { return readyGuests; },
    get nextGuestId() { return strip.nextGuestId; },
    panels,
    collected(batch) {
      const drink = 'drink' in batch;
      const name = getMaterialType(drink ? batch.drink : batch.food).name;
      const qty = drink ? batch.mugs : batch.qty;
      const roomId = store.view.roomId;
      const notice = `${qty} × ${name} in your bag.`;
      const hasStation = () => (drink ? tapStands : stashPieces)(h.items(), roomId).length > 0;
      if (h.room().id !== roomId) {
        toast(`${notice} Return to the tavern to ${drink ? 'load the taps' : 'stock the serving hatch'}.`);
        return;
      }
      if (!hasStation()) {
        toast(`${notice} ${drink ? 'Place a tap stand on the bar.' : 'Place a serving hatch in the kitchen.'}`);
        return;
      }
      // The player still chooses the slot and quantity. Leave Again available until they switch panels.
      toast(notice, {
        label: drink ? 'Taps' : 'Serving hatch',
        run: () => {
          if (h.room().id !== roomId || !hasStation()) return;
          if (drink) tp.openTaps();
          else tp.openStash();
        },
      });
    },
    openBrewing(uid) {
      brewing.open(uid);
      brewing.refresh(store.inv.materials);
      void api.getMidwinter().then((v) => {
        if (v.open === eventDrinks) return;
        eventDrinks = v.open;
        brewing.refresh(store.inv.materials);
      });
      brewing.setBrews(store.view.brews);
      panels.show('brewing');
    },
    openCooking(uid) {
      cooking.open(uid);
      cooking.setBonus(prepBonus(h.items(), h.room(), uid, store.skills));
      cooking.refresh(store.player);
      cooking.setCooks(store.view.cooks);
      panels.show('cooking');
    },
    openTaps() {
      drawTaps();
      panels.show('taps');
    },
    openStash() {
      drawStash();
      panels.show('stash');
    },
    openMenu() {
      menu.setTab(openOrders().length > 0 ? 'serve' : 'menu');
      void refreshMenu().then(() => panels.show('menu'));
    },
    sync(pouringId) {
      // FIRST MINUTES: while the tavern is new the chips are cards with a verb line ("Wants Root ale: tap here", "Hold anywhere to pour").
      const chips = ordersStrip(store.view, pouringId);
      readyGuests = chips.filter(c => c.state === 'ready').map(c => c.guestId);
      strip.sync(chips, store.view.tray.map((m) => m.item), { on: ordersLearning(store.view.renown.renown), name: (id) => getMaterialType(id).name }, store.view.tray.map((m) => m.perfect === true), store.view.trayMax); // D22: the big tray's sockets
      if (panels.open === 'brewing') {
        brewing.refresh(store.inv.materials);
        brewing.setBrews(store.view.brews);
      }
      if (panels.open === 'cooking') {
        cooking.refresh(store.player);
        cooking.setCooks(store.view.cooks);
      }
      if (panels.open === 'taps') drawTaps();
      if (panels.open === 'stash') drawStash();
      if (panels.open === 'menu') void refreshMenu();
    },
    tick() {
      if (panels.open === 'brewing') brewing.tick();
      if (panels.open === 'cooking') cooking.tick();
    },
  };
  return tp;
}
