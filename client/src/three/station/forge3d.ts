// THE FORGE as SLOT + BAG (27 Dec, owner 26 Dec: "at a station the bag slides up, you tap an item and it goes in"): at the smith on the castle
// square a tap or drag proposes one bar, a hold proposes all affordable bars. Confirm the total before spending.
// OVER YOUR OWN SHOULDER (owner 27 Dec, sheet poppetje-aan-het-werk.png, panel 6): your doll walks up to the anvil, the view glides behind it
// (forgeScene3d.ts) and it holds the new bar with the tongs and beats it: two blows for each, the sparks and the sound on the blow. The slots stand in the
// low panel of the other close looks. Gear keeps the Workshop's Forge tab ('Make gear'). No rules here: stationFit.ts plans, GameAPI.smelt does (the same
// ore and fee as before).
import * as THREE from 'three';
import { BUILD_CELL, FORGE, getMaterialType, getStall, type BarId, type GameAPI, type Player } from '@pixel-hotel/shared';
import { materialIconUrl } from '../../ui/itemIcon.ts';
import { confirmBuy } from '../../ui/confirmBuy.ts';
import type { Panels } from '../../ui/panels.ts';
import { audio3d } from '../audio/audio3d.ts';
import { itemColor } from '../core/itemColor.ts';
import { haptic } from '../core/haptics3d.ts';
import type { OwnAvatar3d } from '../people/ownAvatar.ts';
import { ANVIL, FRONT } from '../square/stallMarks.ts';
import { closeLookOn } from '../tavern/closePanel.ts';
import { ForgeScene3d } from './forgeScene3d.ts';
import { BAR_MS, beatAt, WAIT_MAX, type Beat } from './forgeShot.ts';
import { createStationBag } from './stationBag3d.ts';
import { fitForge } from './stationFit.ts';

export interface Forge3dHooks {
  api: GameAPI;
  ui: HTMLElement;
  panels: Panels;
  me: OwnAvatar3d;
  scene: THREE.Scene;
  /** The player stands on the castle square. */
  here(): boolean;
  toScreen(p: THREE.Vector3): { x: number; y: number };
  /** Hotbar, bag and wallet follow. */
  bagChanged(): void;
  /** The Workshop's Forge tab: weapons, armour, tools. */
  gear(): void;
}

const [AT, AT2] = [new THREE.Vector3(), new THREE.Vector3()];

export function setupForge3d(h: Forge3dHooks) {
  const { api, panels, me } = h;
  let player: Player | null = null;
  let inv: Awaited<ReturnType<GameAPI['getInventory']>> | null = null;
  /** The bar being made on this visit, and how many. */
  let bar: BarId | null = null;
  let made = 0;
  const read = async (): Promise<void> => {
    [player, inv] = await Promise.all([api.getPlayer(), api.getInventory()]);
  };
  const spot = (): { x: number; z: number } | null => {
    const at = getStall('square_anvil')?.cell;
    return at ? { x: at.c + ANVIL.x, z: at.r + ANVIL.z } : null;
  };

  const scene = new ForgeScene3d(h.scene, () => me.c.root);
  let last = 0;
  /** At the anvil: the view is, or goes, behind the doll. */
  let look = false;
  /** The bars that wait for the hammer; the first is the one on the anvil, since `since` (0 = not yet). */
  let queue: BarId[] = [];
  let since = 0;
  /** What lies on the anvil, and what has been heard of it. */
  let metal: string | null = null;
  let beat: Beat | null = null;
  let heard = 0;
  let ourArm = false;

  const recipe = () => FORGE.smelting.find((r) => r.bar === bar);
  const bag = createStationBag(h.ui, {
    id: 'forge',
    title: () => 'Forge',
    hint: `${FORGE.orePerBar} ore make 1 bar`,
    low: () => h.here(),
    shows: (id) => FORGE.smelting.some((x) => x.ore === id),
    empty: 'Empty: tap ore in your bag',
    inventory: () => inv!,
    slots: () => {
      const r = recipe();
      return [
        { slot: 0, icon: r ? materialIconUrl(r.ore) : null, name: r ? getMaterialType(r.ore).name : '', count: FORGE.orePerBar, note: r ? `${r.fee} gems` : 'Ore', act: 'Tap to smelt one more' },
        { slot: 1, icon: r && made > 0 ? materialIconUrl(r.bar) : null, name: r ? getMaterialType(r.bar).name : '', count: made, note: r ? getMaterialType(r.bar).name : 'Bar', act: 'Tap to make gear', out: true },
      ];
    },
    fit: (id, _have, all) => fitForge(player?.materials ?? {}, player?.wallet.gems ?? 0, id, all),
    confirmPut: async (id, qty) => {
      const r = FORGE.smelting.find((x) => x.ore === id);
      if (!r) return false;
      const bars = qty / FORGE.orePerBar;
      return await confirmBuy(h.ui, {
        title: 'Smelt ore?', yes: 'Smelt', image: materialIconUrl(r.bar),
        name: `${bars} × ${getMaterialType(r.bar).name}`,
        detail: `Uses ${qty} × ${getMaterialType(r.ore).name}`,
        price: bars * r.fee, gold: player?.wallet.gems ?? 0,
      }) === true;
    },
    put: async (id, _slot, qty) => {
      const r = FORGE.smelting.find((x) => x.ore === id);
      if (!r) return false;
      const want = qty / FORGE.orePerBar;
      let n = 0;
      while (n < want && (await api.smelt(r.bar, n))) n++;
      if (n > 0) {
        if (bar !== r.bar) made = 0;
        bar = r.bar;
        made += n;
        work(r.bar, n);
      }
      await read();
      h.bagChanged();
      return n === want;
    },
    take: async () => {},
    press: (slot) => {
      const r = recipe();
      if (slot === 0 && r) bag.tap(r.ore);
      else if (slot === 1) h.gear();
      return true;
    },
    need: () => {
      const ore = FORGE.smelting.find((r) => (player?.materials[r.ore] ?? 0) > 0);
      const why = ore && fitForge(player?.materials ?? {}, player?.wallet.gems ?? 0, ore.ore).why;
      return { line: why ?? 'No ore in your bag. Dig some in the mine.' };
    },
    extra: () => ({ label: 'Make gear', run: () => h.gear() }),
    anchor: () => {
      const at = h.here() ? spot() : null;
      return at && h.toScreen(new THREE.Vector3(at.x, 1.8, at.z));
    },
  });
  const stop = (): void => {
    look = false;
    queue = [];
    if (me.c.held === 'hammer') me.c.hold(null); // what you had in the hand comes back
  };
  panels.add('forge', bag.el, undefined, stop);

  function work(b: BarId, n: number): void {
    if (!h.here() || panels.open !== 'forge') return audio3d.act('anvil');
    for (let i = 0; i < n && queue.length < WAIT_MAX; i++) queue.push(b);
  }
  /** One bar after the other while there are any; on the way to the anvil they wait. */
  function hammer(now: number): void {
    if (!look) return;
    if (since > 0 && now - since >= BAR_MS) {
      queue.shift();
      since = queue.length > 0 ? since + BAR_MS : 0;
      heard = 0;
    } else if (since === 0 && queue.length > 0) {
      since = now;
      heard = 0;
    }
    if (since > 0 && queue.length > 0) {
      // A slow frame never skips a bar's picture.
      since = Math.max(since, now - BAR_MS);
      metal = itemColor(queue[0]!);
      beat = beatAt(now - since);
    } else if (beat) beat = { ...beat, blow: null, there: 1, done: true };
    if (beat && beat.hits > heard && since > 0) {
      heard = beat.hits;
      audio3d.act('anvil', heard === 1 ? 1 : 1.12);
      haptic('tap');
    }
  }
  /** The doll on its step before the anvil: the hammer in the hand at our side (the doll's L bone), the tongs in the other. After its own update of this frame. */
  function smithPose(): void {
    const c = me.c;
    c.handsBusy = scene.on;
    if (!scene.on || c.walking) {
      if (ourArm && c.gestureNow === 'hammer') c.gesture(null);
      ourArm = false;
      return;
    }
    // The body goes along with the blow; the arms are ours.
    const blow = beat?.blow ?? null;
    if (blow !== null && !ourArm) {
      c.gesture('hammer');
      ourArm = true;
    } else if (blow === null && ourArm) {
      if (c.gestureNow === 'hammer') c.gesture(null);
      ourArm = false;
    }
    c.face(scene.look());
    c.root.position.lerp(scene.smith(AT), scene.there);
    c.root.updateMatrixWorld(true);
    c.reachTo('L', scene.fist(AT), scene.there, Infinity, ...scene.arms('hammer'));
    c.reachTo('R', scene.grip(AT), scene.there, Infinity, ...scene.arms('tongs'));
    c.root.updateMatrixWorld(true);
    scene.grab(c.socket('palmL').getWorldPosition(AT), c.socket('palmR').getWorldPosition(AT2));
  }

  return {
    scene,
    /** How far the fists are off the work (cells): for the play script. */
    get off(): number[] {
      return [scene.fist(AT).distanceTo(me.c.socket('palmL').getWorldPosition(AT2)), scene.grip(AT).distanceTo(me.c.socket('palmR').getWorldPosition(AT2))];
    },
    /** The lens while the close look is (partly) on screen, after the place's own camera moved this frame. */
    eye(from: THREE.OrthographicCamera): THREE.Camera | null {
      if (!scene.on) return null;
      scene.aim(from, innerWidth, innerHeight);
      return scene.camera;
    },
    async open(): Promise<void> {
      await read();
      bar = null;
      made = 0;
      metal = beat = null;
      queue = [];
      since = 0;
      bag.open();
      panels.show('forge');
      const at = spot();
      if (!at || !h.here()) return;
      me.c.hold('hammer');
      const reach = (x: number, z: number) => api.walk({ x: (at.x + x) * BUILD_CELL, y: (at.z + z) * BUILD_CELL });
      const path = (await reach(...FRONT)) ?? (await reach(0.3, 0.9));
      if (panels.open !== 'forge') return;
      const there = (): void => {
        if (panels.open !== 'forge') return;
        scene.place(at.x, at.z);
        me.c.hold(null); // the set has its own, in the hand you see
        look = true;
      };
      if (path?.length) me.follow(path, there);
      else there();
    },
    tick(now: number): void {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (panels.open === 'forge') bag.frame();
      else if (!scene.on) return;
      // Walking off ends it.
      if (look && me.c.walking) panels.close();
      hammer(now);
      scene.update(dt, { open: look, metal, beat });
      closeLookOn(h.ui, scene, look);
      smithPose();
    },
  };
}
