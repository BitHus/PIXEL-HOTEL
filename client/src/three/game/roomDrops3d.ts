// Room API owns saved drops. Woods and fishing send only confirmed bag rewards.
import * as THREE from 'three';
import { SHOP_TICK_MS, type GameAPI, type RoomDrop, type RoomDropsView } from '@pixel-hotel/shared';
import type { GainPopups } from '../../ui/gainPopups.ts';
import type { Toast } from '../../ui/toast.ts';
import { U } from '../kit.ts';
import { groundDrops, type Reward } from '../fx/groundDrops3d.ts';

const BAG_FULL_GAP_MS = 4000;

export let spawnRoomRewards: (items: readonly Reward[], at: { x: number; y: number }) => void = () => {};

export interface RoomDrops3dHooks {
  api: GameAPI;
  parent: THREE.Object3D;
  toast: Toast;
  popups: GainPopups;
  /** The avatar's feet in scene units (the fly-in target). */
  avatar(): { x: number; z: number };
  /** Height of the staff boards at a drop's room position, in world units. */
  stepY(p: { x: number; y: number }): number;
  /** Something went into the bag (hotbar counts). */
  bagChanged(): void;
  /** False while another scene draws (mine, crypt): no steps then. */
  active(): boolean;
}

export function setupRoomDrops3d(h: RoomDrops3dHooks) {
  const group = new THREE.Group();
  group.name = 'roomDrops';
  h.parent.add(group);
  const ground = groundDrops(group, { scale: 1.6 });
  spawnRoomRewards = (items, at) => {
    if (h.active()) ground.spawn(items, { x: at.x / U, y: h.stepY(at), z: at.y / U });
  };
  let drops: RoomDrop[] = [];
  let roomId: number | null = null;
  let wait = 0;
  let busy = false;
  let lastFull = -Infinity;

  const clear = (): void => {
    ground.clear();
    drops = [];
  };

  const take = (v: RoomDropsView): void => {
    if (roomId !== v.roomId) {
      clear();
      roomId = v.roomId;
    }
    drops = v.drops;
    if (v.gains.length > 0) h.popups.show(v.gains);
    if (v.gains.length > 0) h.bagChanged();
    if (v.bagFull && performance.now() - lastFull > BAG_FULL_GAP_MS) {
      lastFull = performance.now();
      h.toast('Bag full: make room, then walk over it.');
    }
  };

  const step = (): void => {
    if (busy) return;
    busy = true;
    void h.api
      .stepRoomDrops()
      .then(take)
      .catch(() => undefined)
      .finally(() => (busy = false));
  };

  return {
    /** Per frame: steps the rule about every SHOP_TICK_MS and draws the drops. */
    update(dt: number, t: number): void {
      if (!h.active()) return;
      wait -= dt * 1000;
      if (wait <= 0) {
        wait = SHOP_TICK_MS;
        step();
      }
      const me = h.avatar();
      ground.update(dt, t, { ...me, y: h.stepY({ x: me.x * U, y: me.z * U }) },
        drops.map(d => ({ ...d, lvl: h.stepY(d) })));
    },
    /** A room opened: forget the old room's drops at once and step the new one. */
    roomOpened(): void {
      clear();
      roomId = null;
      wait = 0;
    },
    /** Something changed now (a drop from the bag): step on the next frame. */
    poke(): void {
      wait = 0;
    },
    /** The drops drawn now (tests, e2e). */
    get drops(): readonly RoomDrop[] {
      return drops;
    },
  };
}

export type RoomDrops3d = ReturnType<typeof setupRoomDrops3d>;
