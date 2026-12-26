// THE FORGE as SLOT + BAG (27 Dec, owner 26 Dec: "at a station the bag slides up, you tap an item and it goes in"): at the smith on the castle
// square your bag slides up, a tap on ore puts three in the fire and the bar comes out into your bag; a hold smelts all of it. Your own doll
// walks to the anvil and works there, the sparks fly, the new bar lies on it. Gear keeps the Workshop's Forge tab ('Make gear'). No rules
// here: stationFit.ts plans, GameAPI.smelt does (the same ore and fee as before).
import * as THREE from 'three';
import { BUILD_CELL, FORGE, getMaterialType, getStall, STALL_D, STALL_W, type BarId, type GameAPI, type Player } from '@pixel-hotel/shared';
import { materialIconUrl } from '../../ui/itemIcon.ts';
import type { Panels } from '../../ui/panels.ts';
import { audio3d } from '../audio/audio3d.ts';
import { itemColor } from '../core/itemColor.ts';
import { reducedMotion } from '../kit.ts';
import type { OwnAvatar3d } from '../people/ownAvatar.ts';
import { createStationBag } from './stationBag3d.ts';
import { fitForge } from './stationFit.ts';
import { ANVIL } from '../square/stallMarks.ts';

export interface Forge3dHooks {
  api: GameAPI;
  ui: HTMLElement;
  panels: Panels;
  me: OwnAvatar3d;
  scene: THREE.Object3D;
  /** The player stands on the castle square. */
  here(): boolean;
  toScreen(p: THREE.Vector3): { x: number; y: number };
  /** Sparks over the anvil after these delays (s). */
  sparks(delays: readonly number[]): void;
  /** Hotbar, bag and wallet follow. */
  bagChanged(): void;
  /** The Workshop's Forge tab: weapons, armor, tools. */
  gear(): void;
}

/** How long the doll works on one bar (ms), and how long the bar takes to drop onto the anvil (s). */
const WORK_MS = 620;
const DROP_S = 0.18;

export function setupForge3d(h: Forge3dHooks): { open(): Promise<void>; tick(now: number): void } {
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

  // The bar on the anvil: one small ingot in the metal's own colour, only while you are at it.
  const ingot = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.105, 0.075, 4, 1).rotateY(Math.PI / 4).scale(1.9, 1, 1), new THREE.MeshStandardMaterial({ flatShading: true, roughness: 0.45, metalness: 0.2 }));
  ingot.visible = false;
  ingot.castShadow = true;
  ingot.raycast = () => {};
  h.scene.add(ingot);
  let drop = DROP_S;
  let last = 0;

  const recipe = () => FORGE.smelting.find((r) => r.bar === bar);
  const bag = createStationBag(h.ui, {
    id: 'forge',
    title: () => 'Forge',
    hint: 'Tap ore: 3 go in, 1 bar comes out.',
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
    put: async (id, _slot, qty) => {
      const r = FORGE.smelting.find((x) => x.ore === id);
      if (!r) return false;
      const want = qty / FORGE.orePerBar;
      let n = 0;
      while (n < want && (await api.smelt(r.bar))) n++;
      if (n > 0) {
        if (bar !== r.bar) made = 0;
        bar = r.bar;
        made += n;
        work(r.bar);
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
  panels.add('forge', bag.el, undefined, () => (ingot.visible = false));

  function work(b: BarId): void {
    audio3d.sfx('chop');
    if (!h.here()) return;
    const at = spot();
    if (at) {
      ingot.material.color.set(itemColor(b));
      ingot.position.set(at.x + 0.05, ANVIL.top + 0.04, at.z);
      ingot.visible = panels.open === 'forge';
      drop = reducedMotion() ? DROP_S : 0;
    }
    h.sparks([0, 0.22]);
    if (me.c.walking || !at) return;
    faceAnvil(at);
    me.c.gesture('stir', WORK_MS);
  }
  function faceAnvil(at: { x: number; z: number }): void {
    me.c.face(Math.atan2(at.x * BUILD_CELL - me.pos.x, at.z * BUILD_CELL - me.pos.y));
  }

  return {
    async open() {
      await read();
      bar = null;
      made = 0;
      bag.open();
      panels.show('forge');
      const at = spot();
      const s = getStall('square_anvil');
      if (!at || !s || !h.here()) return;
      // Beside the anvil, so you see it, the fire and the new bar; in front of it when something stands there.
      const path = (await api.walk({ x: (s.cell.c + STALL_W + 0.5) * BUILD_CELL, y: (s.cell.r + STALL_D - 0.5) * BUILD_CELL }))
        ?? (await api.walk({ x: at.x * BUILD_CELL, y: (s.cell.r + STALL_D + 0.5) * BUILD_CELL }));
      if (!path || panels.open !== 'forge') return;
      me.follow(path, () => faceAnvil(at));
    },
    tick(now) {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (panels.open !== 'forge') return;
      bag.frame();
      if (drop < DROP_S) {
        drop = Math.min(DROP_S, drop + dt);
        ingot.position.y = ANVIL.top + 0.04 + 0.3 * (1 - (drop / DROP_S) ** 2);
      }
    },
  };
}
