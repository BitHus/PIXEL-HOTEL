// THE HUD AND THE TAVERN (3D, split out of main.ts, NOTES MAIN SPLIT): the top bar and its one Menu, the chat bus wiring of the toast,
// the tavern life (guests, bar, taps, kitchen, casks, the night), the commission board tile, the frog's welcome, the cloud save tile
// and the debug trade window. Order of the Menu rows is the old main.ts order. No rules here.
import type { LocalGameAPI } from '../../api/localGameAPI.ts';
import { loadPrefs, savePrefs } from '../../api/prefs.ts';
import type { SaveStorage } from '../../api/saveStorage.ts';
import type { GainPopups } from '../../ui/gainPopups.ts';
import type { Panels } from '../../ui/panels.ts';
import type { ChatBus } from '../core/chatBus.ts';
import { wireChat3d } from '../core/chatWire3d.ts';
import { setupCloud3d } from '../core/cloud3d.ts';
import { trialEnv } from '../core/plateTrial.ts';
import { createHud } from '../core/hud.ts';
import type { OpenRequest } from '../fx/surpriseOpen3d.ts';
import type { Particles3d } from '../core/particles3d.ts';
import type { Stage } from '../core/stage.ts';
import type { OwnAvatar3d } from '../people/ownAvatar.ts';
import type { RoomView3d } from '../room/roomView.ts';
import { setupTavernLife3d } from '../tavern/tavernLife3d.ts';
import { setupTrade3d } from './trade3d.ts';
import { setupGoldExchange3d } from '../ui/goldExchange3d.ts';
import { setupUpdateLetter3d } from './updateLetter3d.ts';
import { innDoorWalkSpot, saveStartMs } from '@pixel-hotel/shared';
import { setupWelcomeBack3d } from './welcomeBack3d.ts';
import { onlineLinks } from '../online/onlineLinks.ts';

import { readyFlags, readyTitle } from '../core/readyBadge.ts';
import { setupMidwinter3d } from './midwinter3d.ts';
import { REALM_DOOR_ID, WORLD_MODE_KEY, landDoorOn, worldModeOf } from './oneWorld.ts';
import { setupTryNext3d } from './tryNext3d.ts';
import { seedDoor } from './seedDoor.ts';
import { squareEnabled } from '../square/squareFlag.ts';
import { setupPondPanel3d } from '../realm/pondPanel3d.ts';
import { moneyWords } from '../../ui/moneyWord.ts';
import { worldsPanel } from '../square/worldsRoute.ts';
import { pageSearch } from '../../api/pageQuery.ts';

export interface TavernHud3dHooks {
  api: LocalGameAPI;
  ui: HTMLElement;
  panels: Panels;
  popups: GainPopups;
  storage: SaveStorage;
  stage: Stage;
  view: RoomView3d;
  me: OwnAvatar3d;
  particles: Particles3d;
  chatBus: ChatBus;
  toScreen(p: import('three').Vector3): { x: number; y: number };
  /** The gems the tavern store reported (the HUD pill is already set). */
  gems(g: number): void;
  /** V8: a thanks pouch or evening chest opens with the shared opening (main.ts). */
  surprise(r: OpenRequest): void;
  /** Keg racks (tavern/casks3d.ts): mugs moved into or out of a cask change the bag. */
  bagChanged(): void;
}

export async function setupTavernHud3d(h: TavernHud3dHooks) {
  const { api, ui, panels, popups, storage, stage, chatBus } = h;
  const hud = createHud(ui, panels, {
    isNight: () => stage.night,
    toggleNight: () => stage.setNight(!stage.night),
    togglePixel: () => stage.setPixel(!stage.pixel),
    togglePickup: () => {
      api.pickupFilter = api.pickupFilter === 'rare' ? 'all' : 'rare';
      savePrefs(storage, { ...loadPrefs(storage), pickup: api.pickupFilter });
      return api.pickupFilter;
    },
    toggleOpen: () => api.setTavernOpen(!tavern.store.view.open).then(async (open) => (await tavern.store.refresh(), open)),
    ringBell: () => tavern.ringBell(),
    // TOWN MAP slice 1: on the castle square Worlds opens the town map (square/worldsRoute.ts); elsewhere the Travel map.
    worlds: () => panels.toggle(worldsPanel()),
    catalog: () => panels.toggle('catalog'),
    avatar: () => panels.toggle('avatar'),
    level: () => panels.toggle('level'),
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !e.defaultPrevented && panels.open !== null) {
      e.preventDefault();
      e.stopImmediatePropagation();
      panels.close();
    }
  });
  hud.toast = wireChat3d(chatBus, popups, hud.toast);
  const toast = hud.toast;

  const tavern = await setupTavernLife3d({
    storage, api, scene: stage.scene, particles: h.particles, ui, room: h.view, me: h.me, toast, toScreen: h.toScreen, panels, popups,
    onPlayer: (g) => {
      hud.setGold(g);
      h.gems(g);
    },
    bagChanged: h.bagChanged,
    surprise: h.surprise,
    nightChip: (ms, last, rush) => hud.setNight(ms, last, rush),
    addSignButton: (b) => hud.addSignButton(b),
    // OWNER 1 DEC: chat = online players only; guest talk stays bubbles over heads, never a chat line.
    said: (text, who) => (who === 'guest' ? undefined : chatBus.post({ kind: 'say', who: 'You', text })),
  });
  hud.setOpen(tavern.store.view.open);
  // K1 slice 5: the commission board's Menu tile (the board prop by the tavern door opens the same panel).
  const boardTile = hud.addToMenu('commissions', 'Board', `Commission board: requests for ${moneyWords()} and renown`, () => tavern.openCommissions());
  // SH10 READY BADGE: a request to hand in, a renown gift or a free claw try lights the Board tile's dot (and so the Menu button's); read
  // from the GameAPI getters now and then, no new button. The tile's aria-label stays (the guide finds it); only its tooltip changes.
  const boardTip = boardTile.title;
  const boardDot = boardTile.querySelector<HTMLElement>('.new-dot');
  const readyPoll = async (): Promise<void> => {
    try {
      const tz = new Date().getTimezoneOffset();
      const [board, inv, claw] = await Promise.all([api.getCommissionBoard(tz), api.getInventory(), api.getClaw(tz)]);
      const f = readyFlags({
        questsReady: 0,
        board,
        renownPending: tavern.store.view.renown?.pending.length ?? 0,
        clawFree: claw.enabled ? claw.free : 0,
        clawOwned: inv.furniture.some((i) => i.typeId === 'claw'),
      });
      if (boardDot) boardDot.hidden = !f.board;
      boardTile.title = f.board ? `${boardTip}. ${readyTitle(f.boardWhy)}` : boardTip;
    } catch {
      /* a failed read just leaves the dot as it was */
    }
  };
  void readyPoll();
  window.setInterval(() => void readyPoll(), 6000);
  // EV3-1 MIDWINTER LIGHTS: the festival card's Menu tile (hidden outside the festival; ?season=midwinter shows it early).
  setupMidwinter3d({ api, ui, panels, toast, addToMenu: hud.addToMenu, bagChanged: h.bagChanged, warmRoute: tavern.warmRoute });
  // GP3-1 TRY NEXT: the Menu tile + card of the three nearest goals from different loops.
  // WG8 POND STOCKING: the Pond card (Menu tile, only once a bucket is forged).
  setupPondPanel3d({ api, ui, panels, toast, addToMenu: hud.addToMenu, bagChanged: h.bagChanged });
  const oneWorld = worldModeOf(new URLSearchParams(pageSearch()).get('world'), storage.get(WORLD_MODE_KEY)) === 'one';
  const landDoor = landDoorOn(oneWorld ? 'one' : 'worlds');
  setupTryNext3d({ api, ui, panels, toast, storage, oneWorld, landDoor, addToMenu: hud.addToMenu, openCommissions: () => void tavern.openCommissions(),
    gardenHere: () => landDoor && h.view.room.kind === 'shop' && h.view.room.id === tavern.store.view.roomId
      && !ui.classList.contains('away-from-tavern') && !document.body.classList.contains('in-realm3d')
      && innDoorWalkSpot(h.view.room, REALM_DOOR_ID) !== null,
    seedWalk(title) {
      const { view, me } = h;
      const roomId = view.room.id;
      const ready = () => squareEnabled() && !ui.classList.contains('away-from-tavern')
        && !ui.querySelector('.build-frame:not([hidden])')
        && !document.body.classList.contains('in-realm3d') && roomId === view.room.id
        && !me.c.walking && !tavern.pour.control.waiting;
      const target = () => ready() ? seedDoor(view.room, me.pos, tavern.store.view, tavern.store.inv.materials, title) : undefined;
      if (!target()) return;
      return () => {
        if (panels.open !== 'trynext') return;
        const mat = target();
        if (!mat) return toast('Check your bag and finish serving first.');
        panels.close();
        const route = me.c.route;
        const current = () => ready() && !panels.open && me.c.route === route;
        const blocked = () => { if (current()) toast('There is no way to that door.'); };
        void api.walk(mat).then(path => {
          if (!current()) return;
          if (!path) return blocked();
          me.follow(path, null, true);
        }, blocked);
      };
    },
  });
  // UPDATE LETTER (owner 3 Dec): Quill brings it once its disc can be seen, so after the frog's welcome (COMING HOME, 23 Dec).
  // LF1: a save younger than a day gets the welcome letter instead of the update letters.
  const letter = setupUpdateLetter3d({
    storage,
    ui,
    context: () => ({ state: api.state, at: api.now() }),
    saveAgeMs: () => {
      const start = saveStartMs(api.state);
      // 25 Dec: a level 9 save got the welcome letter too: who is this far is no newcomer.
      return start === null || api.state.player.level >= 5 ? null : api.now() - start;
    },
  });
  // COMING HOME (23 Dec): after 2 hours or more away the frog greets you with what is ready; main.ts starts it once the places exist.
  const welcome = setupWelcomeBack3d({ api, storage, ui, panels, gifts: async () => (await onlineLinks()?.giftsWaiting()) ?? 0 });
  // O2 3D CLOUD SAVE: Account tile + autosync on the prefixed 3D storage; nothing without VITE_CLOUD_SAVE=1 + VITE_SERVER_URL.
  setupCloud3d(trialEnv(import.meta.env) as { VITE_CLOUD_SAVE?: string; VITE_SERVER_URL?: string }, // LAND PLATE TRIAL: no cloud
    { storage, toast }, { ui, panels, addToMenu: hud.addToMenu, importSave: (t) => api.importSave(t), saveNow: () => api.save(), storeNow: () => (api.flushSave(), !api.savePending), menu: hud.menu, bootLocalAt: api.openedSavedAt });
  // TRADE WINDOW (docs/PLAN-TRADE.md): debug only (?tradetest), against a local test partner; nothing changes hands.
  if (new URLSearchParams(pageSearch()).has('tradetest')) {
    const trade = setupTrade3d({ api, ui, panels, toast });
    hud.addToMenu('trade', 'Trade (test)', 'Trade window test: a pretend partner, nothing changes hands', () => void trade.open());
  }
  // GOLD EXCHANGE (goldFurni.ts): coins / bags / ingots as furniture; hidden while GOLD_FURNI_ENABLED is off (Settings > Debug turns it on for a session).
  setupGoldExchange3d({ api, ui, panels, toast, menu: hud.menu, changed: (g) => (hud.setTradeGold(g), h.bagChanged()) });
  return { hud, toast, tavern, welcome, letter };
}
