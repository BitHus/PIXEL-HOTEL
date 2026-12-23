// THE CASKS in 3D (step K2b / CEL-5, the 3D port of the cask part of game/tavernLife.ts): a tap on a keg rack (in the tavern or the
// cellar) walks the avatar next to it (CASK_REACH_PX), then opens the 2D Cask panel (ui/caskPanel): fill a slot with mugs from the bag,
// watch them ripen (fresh, vintage, reserve in a cellar of level 2+), collect them. Every button is one GameAPI call (fillCask,
// collectCask); the panel draws the tavern view the store read. cellarPlace() is the cellar's Place3d: racks first, then seats.
import type * as THREE from 'three';
import { CASK_REACH_PX, caskSlotsOf, caskTier, tapCapOf, getDrinkType, getFurnitureType, getMaterialType, type FurnitureItem, type GameAPI, type Point } from '@pixel-hotel/shared';
import { createCaskPanel } from '../../ui/caskPanel.ts';
import { createLedgerPanel } from '../../ui/ledgerPanel.ts';
import { cellarLedger, tasteLine } from '../../ui/ledgerText.ts';
import { U } from '../kit.ts';
import type { GainPopups } from '../../ui/gainPopups.ts';
import type { Panels } from '../../ui/panels.ts';
import type { Toast } from '../../ui/toast.ts';
import { audio3d } from '../audio/audio3d.ts';
import type { Place3d } from '../game/places3d.ts';
import type { OwnAvatar3d } from '../people/ownAvatar.ts';
import type { RoomView3d } from '../room/roomView.ts';
import { caskTapHint } from './tapCarry.ts';
import { CaskLabels3d, caskLabelSpots } from './caskLabels3d.ts';
import { LedgerBoard3d } from './ledgerBoard3d.ts';
import type { TavernStore } from './tavernStore.ts';

/** One sip from the cask (R22-KITCHEN-2). */
const TASTE_MS = 1_500;

export interface Casks3dHooks {
  api: GameAPI;
  ui: HTMLElement;
  panels: Panels;
  store: TavernStore;
  toast: Toast;
  popups: GainPopups;
  room: RoomView3d;
  me: OwnAvatar3d;
  /** The bag changed (mugs went in or came out): the hotbar and bag redraw. */
  bagChanged(): void;
}

export interface Casks3d {
  rememberBar(): void;
  setUpstairs(walk: () => void): void;
  /** From the cellar back up to the tavern (nothing elsewhere). */
  goUpstairs(): void;
  /** R22-KITCHEN-2: the cellar's crates and barrels (larder3d.ts). */
  setLarder(tap: (item: FurnitureItem | null) => boolean): void;
  /** A tap on this item: true when it is a keg rack (the avatar walks over, then the panel opens). */
  tapRack(item: FurnitureItem | null): boolean;
  /** Redraws the open panel from the store (call when the store changed). */
  sync(): void;
  /** About once a second: the ripening bars. */
  tick(): void;
  /** The cellar's place: a tap on a rack opens its casks, any other tap goes to `fallback` (seats). */
  cellarPlace(fallback: Place3d): Place3d;
}

export function setupCasks3d(h: Casks3dHooks): Casks3d {
  const { api, store, toast, panels } = h;
  const after = async (): Promise<void> => {
    await store.refresh();
    h.bagChanged();
  };
  // getItems only includes the current room. Keep the tavern layout on departure, read stock live.
  let bar: readonly FurnitureItem[] | null = null;
  let upstairs: (() => void) | undefined;
  let larder: ((item: FurnitureItem | null) => boolean) | undefined;
  let visit = 0;
  let collecting = false;
  const panel = createCaskPanel(h.ui, {
    skills: () => store.skills,
    tapHint: (item, mugs) => caskTapHint(h.room.room.id === store.view.roomId ? h.room.items : bar,
      store.view, item, mugs, tapCapOf(store.skills)),
    fill: (rackUid, slot, drink, qty) => {
      void api.fillCask(rackUid, slot, drink, qty).then(async (ok) => {
        audio3d.sfx(ok ? 'collect' : 'click');
        toast(ok ? `${qty} x ${getDrinkType(drink).name} ripening.` : 'That did not fit in the cask.');
        await after();
      });
    },
    taste: (rackUid, slot) => {
      const cask = store.view.casks.find((k) => k.rackUid === rackUid && k.slot === slot);
      const c = h.room.centreOf(rackUid);
      if (!cask || !c) return;
      const cap = store.view.caskCaps[rackUid] ?? 'vintage';
      const tier = caskTier(cask, Date.now(), cap, store.skills);
      panels.close();
      h.me.c.gesture('drink', TASTE_MS);
      audio3d.sfx('pourWater');
      const trip = visit;
      window.setTimeout(() => {
        if (trip === visit && !panels.open) toast(tasteLine(tier, tier === cap));
      }, TASTE_MS * 0.7);
    },
    collect: (rackUid, slot) => {
      if (collecting) return;
      collecting = true;
      const room = h.room.room;
      const trip = visit;
      const here = () => trip === visit && room.id === h.room.room.id && panel.rackUid === rackUid && panels.open === 'casks';
      void api.collectCask(rackUid, slot).then(async (r) => {
        if (!here()) return after();
        if (!r) return toast('There is nothing to collect.');
        audio3d.sfx('collect');
        h.popups.show(r.gains);
        await after();
        if (!here()) return;
        const notice = `${r.mugs} × ${getMaterialType(r.item).name} in your bag.`;
        const walk = upstairs;
        if (room.kind !== 'cellar' || !walk) return toast(notice + ' Load them on a tap.');
        toast(notice, {
          label: 'Upstairs',
          keepDuringDoubleTap: true,
          run() {
            if (!here()) return;
            panels.close();
            walk();
          },
        });
      }).finally(() => { collecting = false; });
    },
  });
  panels.add('casks', panel.el);

  const sync = (): void => {
    panel.update(store.view.casks, store.inv.materials, store.view.caskCaps, caskSlotsOf(store.skills));
  };
  // R21-CELLAR-1a: a stage label on every filled cask (caskLabels3d.ts), redrawn on a store change and about once a second.
  const labels = new CaskLabels3d(h.room.group);
  const syncLabels = (): void => {
    const here = h.room.room.id;
    const racks = new Set(h.room.items.filter((i) => i.roomId === here && getFurnitureType(i.typeId).casks === true).map((i) => i.uid));
    const now = Date.now();
    const filled = racks.size === 0 ? [] : store.view.casks.map((c) => {
      const cap = store.view.caskCaps[c.rackUid] ?? 'vintage';
      const tier = caskTier(c, now, cap, store.skills);
      return { rackUid: c.rackUid, slot: c.slot, tier, best: tier === cap };
    });
    labels.sync(caskLabelSpots(filled, racks, caskSlotsOf(store.skills)), (uid) => h.room.topOf(uid));
  };
  // R22-KITCHEN-2 THE LEDGER: the slate over the keg rack shows every cask at a glance; a tap opens it up close.
  const ledger = createLedgerPanel(h.ui, {
    openRack: (uid, slot) => {
      if (h.room.items.some((i) => i.uid === uid)) void arrived(uid, slot);
    },
    upstairs: () => {
      panels.close();
      upstairs?.();
    },
  });
  panels.add('ledger', ledger.el);
  const board = new LedgerBoard3d(h.room.group);
  const boardAt = (): THREE.Vector3 | null => (h.room.room.kind === 'cellar' ? h.room.world.ledgerBoard?.() ?? null : null);
  const readLedger = () => cellarLedger(store.view.casks, store.view.caskCaps, Date.now(), h.room.room, store.view.guests, store.skills);
  const syncLedger = (): void => {
    if (h.room.room.kind !== 'cellar') return void board.sync(null, []);
    const now = readLedger();
    board.sync(boardAt(), now.rows);
    if (panels.open === 'ledger') ledger.update(now);
  };
  const tapBoard = (ray: THREE.Raycaster): boolean => {
    const at = boardAt();
    if (!at || !board.under(ray, at)) return false;
    const show = (): void => {
      ledger.update(readLedger());
      panels.show('ledger');
    };
    const spot = { x: at.x * U, y: 2.2 * U };
    if (Math.hypot(h.me.pos.x - spot.x, h.me.pos.y - spot.y) <= CASK_REACH_PX && !h.me.c.walking) {
      show();
      return true;
    }
    void api.walk(spot).then((path) => {
      if (!path) show();
      else h.me.follow(path, show, true);
    });
    return true;
  };
  store.onChange(() => {
    syncLabels();
    syncLedger();
    if (panels.open === 'casks') sync();
  });

  const arrived = async (uid: number, slot?: number): Promise<void> => {
    await store.refresh();
    panel.open(uid, slot);
    sync();
    panels.show('casks');
  };

  const tapRack = (item: FurnitureItem | null): boolean => {
    if (!item || getFurnitureType(item.typeId).casks !== true) return false;
    const c = h.room.centreOf(item.uid) ?? item;
    if (Math.hypot(h.me.pos.x - c.x, h.me.pos.y - c.y) <= CASK_REACH_PX && !h.me.c.walking) {
      void arrived(item.uid);
      return true;
    }
    void api.walk({ x: item.x, y: item.y + 16 }).then((path) => {
      if (!path) toast('There is no way to the keg rack.');
      else h.me.follow(path, () => void arrived(item.uid), true);
    });
    return true;
  };

  return {
    rememberBar() {
      visit++;
      bar = h.room.items.filter(i => i.roomId === store.view.roomId && (getFurnitureType(i.typeId).taps || getFurnitureType(i.typeId).servedFromBehind));
    },
    setUpstairs(walk) { upstairs = walk; },
    goUpstairs() { upstairs?.(); },
    setLarder(tap) { larder = tap; },
    tapRack,
    sync,
    tick() {
      syncLabels();
      syncLedger();
      if (panels.open === 'casks') panel.tick();
    },
    cellarPlace(fallback) {
      return {
        tap(ray: THREE.Raycaster, ground: Point | null) {
          const item = h.room.pick(ray);
          return tapRack(item) || (!item && tapBoard(ray)) || larder?.(item) === true || fallback.tap(ray, ground);
        },
        claims: (ray) => !h.room.pick(ray) && board.under(ray, boardAt()),
        update: (dt, t, yaw) => {
          board.mesh.visible = boardAt() !== null; // it goes with its wall
          fallback.update(dt, t, yaw);
        },
        enter: (room) => {
          fallback.enter?.(room);
          void store.refresh();
        },
        leave() { visit++; fallback.leave?.(); },
      };
    },
  };
}
