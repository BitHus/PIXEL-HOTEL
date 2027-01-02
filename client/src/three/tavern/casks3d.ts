// THE CASKS in 3D (step K2b / CEL-5, the 3D port of the cask part of game/tavernLife.ts): a tap on a keg rack or a loose cellar cask (in the tavern or the
// cellar) walks the avatar next to it (CASK_REACH_PX). A cask at its best goes straight into the bag; else the rack's slots open over it with your own
// bag under them (SLOT + BAG, station/stationBag3d.ts): a tap on a fresh drink puts it in and it ages from that moment, a tap on a slot takes it back.
// Every step is one GameAPI call (fillCask, collectCask). cellarPlace() is the cellar's Place3d: racks first, then seats.
import * as THREE from 'three';
import { CASK_REACH_PX, caskSlotsOn, caskTier, getFurnitureType, getMaterialType, isBaseDrinkId, type Cask, type CaskCap, type CaskTier, type DrinkId, type FurnitureItem, type GameAPI, type Point } from '@pixel-hotel/shared';
import { caskAsk, caskChoice, caskFullLine, caskSlotViews, caskWait, cellarNews, tierLabel } from '../../ui/caskText.ts';
import { caskIconUrl, materialIconUrl } from '../../ui/itemIcon.ts';
import { setReadyProduct, setStationWait } from '../core/cueBubble.ts';
import { createStationBag } from '../station/stationBag3d.ts';
import { fitCasks } from '../station/stationFit.ts';
import { createLedgerPanel } from '../../ui/ledgerPanel.ts';
import { cellarLedger, ledgerTime, tasteLine } from '../../ui/ledgerText.ts';
import type { Particles3d, Preset } from '../core/particles3d.ts';
import { itemColor } from '../core/itemColor.ts';
import { starGeometry } from '../fx/starGlint.ts';
import { reducedMotion, U } from '../kit.ts';
import type { GainPopups } from '../../ui/gainPopups.ts';
import type { Panels } from '../../ui/panels.ts';
import type { Toast } from '../../ui/toast.ts';
import { audio3d } from '../audio/audio3d.ts';
import type { Place3d } from '../game/places3d.ts';
import type { OwnAvatar3d } from '../people/ownAvatar.ts';
import type { RoomView3d } from '../room/roomView.ts';
import { collectGuard } from './collectGuard.ts';
import { maybeStartRats } from './ratsRun3d.ts';
import { CaskHeads3d, type CaskLook } from './caskHeads3d.ts';
import { CaskLife, caskNear, type LivingCask } from './caskLife.ts';
import { LedgerBoard3d } from './ledgerBoard3d.ts';
import type { TavernStore } from './tavernStore.ts';

/** One sip from the cask (R22-KITCHEN-2). */
/** How long the hands are busy with one cask (ms). */
const WORK_MS = 520;
const TASTE_MS = 1_500;
/** Bubbles that slip past a bung; dust that drifts in the cellar's lantern light. */
const BUNG: Preset = { count: 0, life: [0.5, 0.9], speed: [0.02, 0.1], rise: [0.25, 0.45], gravity: -0.05, size: [0.07, 0.12], color: [0.75, 0.68, 0.5], spread: 0.05 };
const MOTE: Preset = { count: 1.6, life: [3.5, 6], speed: [0.03, 0.1], rise: [-0.05, 0.05], gravity: 0, size: [0.022, 0.022], color: [0.42, 0.3, 0.15], spread: 1.1 };
/** How long the plate of a ready cask catches the light (s). */
const GLINT_S = 0.7;

export interface Casks3dHooks {
  api: GameAPI;
  ui: HTMLElement;
  panels: Panels;
  store: TavernStore;
  toast: Toast;
  popups: GainPopups;
  room: RoomView3d;
  me: OwnAvatar3d;
  particles?: Particles3d | undefined;
  /** Screen spot (CSS px) of a world point. */
  toScreen(p: THREE.Vector3): { x: number; y: number };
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
  /** A tap on this item: true when it is a keg rack or cellar cask (the avatar walks over, then the panel opens). */
  tapRack(item: FurnitureItem | null, ray?: THREE.Raycaster): boolean;
  /** A hold or a right-click: the slots open, also when something is ready. */
  openSlots(item: FurnitureItem | null, ray?: THREE.Raycaster): boolean;
  /** Every frame: the casks of this room stir (a bubble, a glint); in the cellar dust drifts in the light. */
  update(dt: number): void;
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
  /** The rack or cask whose slots are open. */
  let rack: number | null = null;
  const views = (uid: number) => caskSlotViews(store.view.casks, uid, Date.now(), store.view.caskCaps[uid] ?? 'vintage', slotsOf(uid), store.skills);
  /** NOW OR LATER (28 Dec, plan 625 point 6): what one mug brings now and at the next stage, so tapping early is a choice. */
  const worthOf = (cask: Cask, cap: CaskCap): { now: number; next: number | null } => {
    const { now, later } = caskChoice(cask, Date.now(), cap, store.skills);
    return { now: now.each, next: later?.each ?? null };
  };
  /** One cask into the bag; true = done. */
  const takeOut = async (uid: number, slot: number): Promise<{ name: string; mugs: number } | null> => {
    const r = await api.collectCask(uid, slot);
    if (!r) return null;
    audio3d.cask('pop');
    foam(uid, slot, r.item, 14);
    h.popups.show(r.gains);
    return { name: getMaterialType(r.item).name, mugs: r.mugs };
  };
  /** Your own hands do it, when you stand at it (the slate opens a rack from further off). */
  const work = (uid: number): void => {
    const c = h.room.centreOf(uid);
    if (!c || h.me.c.walking || Math.hypot(h.me.pos.x - c.x, h.me.pos.y - c.y) > CASK_REACH_PX) return;
    h.me.c.face(Math.atan2(c.x - h.me.pos.x, c.y - h.me.pos.y));
    h.me.c.gesture('stir', WORK_MS);
  };
  const bag = createStationBag(h.ui, {
    id: 'casks',
    title: () => (rack === null ? 'Casks' : typeOf(rack).name),
    hint: 'Tap a drink to age it. Tap a cask to take it out.',
    splitMugs: true,
    empty: 'Empty: tap a drink in your bag',
    where: 'ageing',
    inventory: () => store.inv,
    slots: () => (rack === null ? [] : views(rack).map((v) => v.cask ? {
      slot: v.slot, icon: caskIconUrl(v.cask.drink, v.tier), name: `${tierLabel(v.tier)} ${getMaterialType(v.cask.drink).name}`, count: v.cask.mugs,
      note: v.nextInMs === 0 ? `${tierLabel(v.tier)}, ready` : `${tierLabel(v.tier === 'fresh' ? 'aged' : v.tier === 'aged' ? 'vintage' : 'reserve')} ${caskWait(v.nextInMs)}`,
      worth: worthOf(v.cask, v.cap), progress: v.progress, done: v.nextInMs === 0,
    } : { slot: v.slot, icon: null, name: '', count: 0 })),
    fit: (id, have, all, picked) => fitCasks(rack === null ? [] : views(rack).filter((v) => v.cask || v.slot < slotsOf(rack!)), id, have, all, picked),
    put: async (id, slot, qty) => {
      if (rack === null || !isBaseDrinkId(id)) return false;
      const ok = await api.fillCask(rack, slot, id, qty);
      if (ok) {
        audio3d.cask('fill');
        work(rack);
        foam(rack, slot, id, 6);
      }
      await after();
      return ok;
    },
    take: async (slot) => {
      if (rack !== null && (await takeOut(rack, slot))) work(rack);
      await after();
    },
    ask: (slot) => {
      const v = rack === null ? undefined : views(rack).find((x) => x.slot === slot);
      const line = v && caskAsk(v, Date.now());
      return line ? { line, label: 'Take now' } : null;
    },
    hold: (slot) => rack !== null && taste(rack, slot),
    need: () => ({ line: views(rack ?? -1).some((v) => !v.cask) ? 'No fresh drink in your bag. Brew one at a barrel and collect it.' : caskFullLine(views(rack ?? -1)) }),
    extra: () => (h.room.room.kind === 'cellar' ? { label: 'All casks', run: openLedger } : null),
    anchor: () => {
      const top = rack === null ? null : h.room.topOf(rack);
      return top && h.toScreen(top);
    },
  });
  function taste(rackUid: number, slot: number): void {
    const cask = store.view.casks.find((k) => k.rackUid === rackUid && k.slot === slot);
    if (!cask) return;
    const cap = store.view.caskCaps[rackUid] ?? 'vintage';
    const tier = caskTier(cask, Date.now(), cap, store.skills);
    panels.close();
    h.me.c.gesture('drink', TASTE_MS);
    audio3d.sfx('pourWater');
    const trip = visit;
    window.setTimeout(() => {
      if (trip === visit && !panels.open) toast(tasteLine(tier, tier === cap));
    }, TASTE_MS * 0.7);
  }
  /** Everything on this piece that is at its best goes straight into the bag. False = nothing is. */
  async function takeReady(uid: number): Promise<boolean> {
    const done: { name: string; mugs: number }[] = [];
    for (const v of views(uid)) {
      const r = v.cask && v.nextInMs === 0 ? await takeOut(uid, v.slot) : null;
      if (r) done.push(r);
    }
    if (done.length === 0) return false;
    await after();
    const notice = `${done.map((d) => `${d.mugs} × ${d.name}`).join(', ')} in your bag.`;
    const walk = upstairs;
    if (h.room.room.kind !== 'cellar' || !walk) toast(notice);
    else toast(notice, { label: 'Upstairs', keepDuringDoubleTap: true, run: walk });
    return true;
  }
  panels.add('casks', bag.el);

  /** The piece with this uid in this room, and how many casks it holds. */
  const typeOf = (uid: number) => getFurnitureType(h.room.items.find((i) => i.uid === uid)?.typeId ?? 'keg_rack');
  const slotsOf = (uid: number): number => caskSlotsOn(typeOf(uid), store.skills);
  const sync = (): void => bag.update();
  // THE CASKS THEMSELVES (caskHeads3d.ts): every place of a rack is one of its barrels; its head says empty, young or old.
  const heads = new CaskHeads3d(h.room);
  const life = new CaskLife();
  let living: LivingCask[] = [];
  const syncLabels = (): void => {
    const here = h.room.room.id;
    const now = Date.now();
    living = [];
    const racks = new Map<number, CaskLook[]>();
    for (const rack of h.room.items) {
      if (rack.roomId !== here || getFurnitureType(rack.typeId).casks !== true) continue;
      const cap = store.view.caskCaps[rack.uid] ?? 'vintage';
      const looks = Array.from({ length: slotsOf(rack.uid) }, (_, slot): CaskLook => ({ slot, tier: null, best: false }));
      for (const c of store.view.casks) {
        if (c.rackUid !== rack.uid) continue;
        const tier = caskTier(c, now, cap, store.skills);
        const best = tier === cap;
        // A cask above the slots (after a skill reset) keeps its barrel.
        looks[c.slot] = { slot: c.slot, tier, best };
        living.push({ rackUid: rack.uid, slot: c.slot, tier, best, startedAt: c.startedAt });
      }
      racks.set(rack.uid, looks.filter(Boolean));
      // The one ready cue of the game (core/cueBubble.ts): what is at its best here, a tap takes it.
      const best = living.find((c) => c.rackUid === rack.uid && c.best);
      const item = best && store.view.casks.find((c) => c.rackUid === rack.uid && c.slot === best.slot);
      setReadyProduct(rack.uid, best && item ? materialIconUrl(best.tier === 'fresh' ? item.drink : `${item.drink}_${best.tier}` as DrinkId) : null);
      // Beside it: what ripens first and how long still, without opening it.
      const next = views(rack.uid).filter((v) => v.cask && v.nextInMs > 0).sort((a, b) => a.nextInMs - b.nextInMs)[0];
      setStationWait(rack.uid, next?.cask ? { icon: caskIconUrl(next.cask.drink, next.tier), time: ledgerTime(next.nextInMs) } : null);
    }
    heads.sync(racks, (uid) => typeOf(uid).id);
  };
  /** Foam at the bung, in the drink's colour. */
  const foam = (rackUid: number, slot: number, drink: Parameters<typeof itemColor>[0], n: number): void => {
    const p = heads.at(rackUid, slot, 'bung');
    const c = new THREE.Color(itemColor(drink));
    if (p) h.particles?.burst('foam', p.x, p.y, p.z, n, [Math.min(1, c.r + 0.35), Math.min(1, c.g + 0.35), Math.min(1, c.b + 0.3)]);
  };
  const glintMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending });
  const glint = new THREE.Mesh(starGeometry(0.26, 0.045), glintMat);
  glint.visible = false;
  glint.userData.dynamic = true;
  glint.raycast = () => {};
  glint.onBeforeRender = (_r, _s, camera) => {
    glint.quaternion.copy(camera.quaternion);
    glint.rotateZ(glintT * 0.9);
    glint.updateMatrixWorld();
  };
  h.room.group.add(glint);
  let glintT = GLINT_S;
  const shine = (rackUid: number, slot: number, tier: CaskTier): void => {
    const p = heads.at(rackUid, slot, 'head');
    if (!p) return;
    glint.position.copy(p);
    glintMat.color.set(tier === 'reserve' ? '#fee761' : tier === 'aged' ? '#feae34' : '#ffffff');
    glintT = 0;
  };
  let motes = 0;
  // R22-KITCHEN-2 THE LEDGER: the slate over the keg rack shows every cask at a glance; a tap opens it up close.
  const ledger = createLedgerPanel(h.ui, {
    openRack: (uid, slot) => {
      if (h.room.items.some((i) => i.uid === uid)) void arrived(uid, slot, true);
    },
    upstairs: () => {
      panels.close();
      upstairs?.();
    },
  });
  panels.add('ledger', ledger.el);
  const board = new LedgerBoard3d(h.room.group);
  const boardAt = (): THREE.Vector3 | null => (h.room.room.kind === 'cellar' ? h.room.world.ledgerBoard?.() ?? null : null);
  const readLedger = () => cellarLedger(store.view.casks, store.view.caskCaps, Date.now(), h.room.room, store.view.guests, store.skills, h.room.items, store.inv.furniture, store.player.seen);
  const syncLedger = (): void => {
    if (h.room.room.kind !== 'cellar') return void board.sync(null, []);
    const now = readLedger();
    board.sync(boardAt(), now.rows);
    if (panels.open === 'ledger') ledger.update(now);
  };
  function openLedger(): void {
    ledger.update(readLedger());
    panels.show('ledger');
  }
  const tapBoard = (ray: THREE.Raycaster): boolean => {
    const at = boardAt();
    if (!at || !board.under(ray, at)) return false;
    const show = openLedger;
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

  const oneCollect = collectGuard();
  const arrived = (uid: number, slot?: number, slotsOnly = false): Promise<void> => oneCollect.run(uid, async () => {
    await store.refresh();
    // Knuckles on the cask you point at: hollow = empty, bright = young, deep = old.
    if (slot !== undefined) audio3d.cask('knock', living.find((c) => c.rackUid === uid && c.slot === slot)?.tier ?? null);
    if (!slotsOnly && (await takeReady(uid))) return true;
    rack = uid;
    bag.open(slot !== undefined && !store.view.casks.some((c) => c.rackUid === uid && c.slot === slot) ? slot : null);
    panels.show('casks');
    return false;
  });

  const tapRack = (item: FurnitureItem | null, ray?: THREE.Raycaster, slotsOnly = false): boolean => {
    if (!item || getFurnitureType(item.typeId).casks !== true) return false;
    const slot = ray ? heads.under(item.uid, ray.ray, Math.max(slotsOf(item.uid), ...living.filter((c) => c.rackUid === item.uid).map((c) => c.slot + 1))) ?? undefined : undefined;
    const c = h.room.centreOf(item.uid) ?? item;
    if (Math.hypot(h.me.pos.x - c.x, h.me.pos.y - c.y) <= CASK_REACH_PX && !h.me.c.walking) {
      void arrived(item.uid, slot, slotsOnly);
      return true;
    }
    void api.walk({ x: item.x, y: item.y + 16 }).then((path) => {
      if (!path) toast(`There is no way to the ${getFurnitureType(item.typeId).name.toLowerCase()}.`);
      else h.me.follow(path, () => void arrived(item.uid, slot, slotsOnly), true);
    });
    return true;
  };

  /** Down the stair you look at the steps, not at your casks: one line says what is ready and takes you there, or what comes first. */
  const tellNews = (): void => {
    const news = cellarNews(readLedger().rows);
    const at = news && h.room.items.find((i) => i.uid === news.rackUid);
    if (news) toast(news.line, at ? { label: 'Collect', run: () => void tapRack(at) } : undefined);
  };

  const update = (dt: number): void => {
    if (panels.open === 'casks') bag.frame();
    const pt = h.particles;
    const calm = reducedMotion();
    for (const s of life.tick(Math.min(dt, 0.25), living, Math.random)) {
      const p = heads.at(s.rackUid, s.slot, 'bung');
      if (!p) continue;
      const near = caskNear(Math.hypot(h.me.pos.x / U - p.x, h.me.pos.y / U - p.z));
      if (s.kind !== 'glint') {
        audio3d.caskPlop(s.tier, near);
        for (let i = s.kind === 'turn' ? 9 : 3; i > 0 && !calm; i--) pt?.one(BUNG, p.x, p.y, p.z);
      }
      if (s.kind !== 'plop' && !calm) shine(s.rackUid, s.slot, s.tier);
    }
    if (glintT < GLINT_S) {
      glintT += dt;
      const k = Math.sin(Math.PI * Math.min(1, glintT / GLINT_S));
      glintMat.opacity = k;
      glint.scale.setScalar(0.4 + 0.6 * k);
    }
    glint.visible = glintT < GLINT_S;
    const at = h.room.room.kind === 'cellar' && pt && !calm ? boardAt() : null;
    if (!at || !pt) return;
    motes += dt * MOTE.count * (pt.effects === 'full' ? 1 : 0.5);
    if (motes < 1) return;
    motes = 0;
    pt.one(MOTE, at.x + (Math.random() - 0.5) * 1.6, 0.7 + Math.random() * 1.1, at.z + 0.9);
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
    openSlots: (item, ray) => tapRack(item, ray, true),
    sync,
    tick() {
      syncLabels();
      syncLedger();
      if (panels.open === 'casks') bag.update();
    },
    update,
    cellarPlace(fallback) {
      let rats: AbortController | undefined;
      return {
        tap(ray: THREE.Raycaster, ground: Point | null) {
          const item = h.room.pick(ray);
          return tapRack(item, ray) || (!item && tapBoard(ray)) || larder?.(item) === true || fallback.tap(ray, ground);
        },
        claims: (ray) => !h.room.pick(ray) && board.under(ray, boardAt()),
        update: (dt, t, yaw) => {
          board.mesh.visible = boardAt() !== null; // it goes with its wall
          fallback.update(dt, t, yaw);
          update(dt);
        },
        enter: (room) => {
          fallback.enter?.(room);
          rats?.abort();
          rats = new AbortController();
          void maybeStartRats(h, rats.signal);
          const trip = visit;
          void store.refresh().then(() => {
            if (trip === visit && h.room.room.kind === 'cellar') tellNews();
          });
        },
        leave() {
          rats?.abort();
          visit++;
          fallback.leave?.();
        },
      };
    },
  };
}
