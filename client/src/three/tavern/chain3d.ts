// THE KITCHEN CHAIN in the room (shared/stations.ts): a tap on the mill, a prep table or a bread oven walks there; a ready batch is taken at once
// and the message offers the next stop (flour: the prep table, dough: the oven, a raw kroket: the stove). Every action is an API call; look only here.
// Until the mill chapter is open (staging.json) a prep table and an oven are what they were before.
import * as THREE from 'three';
import {
  BUILD_CELL, cookOf, FOOD_TYPES, getFurnitureType, getMaterialType, kitchenRoomRect, OVEN_UID, OVEN_Z0, OVEN_Z1, stationKindOf, stationMaking, STATION_RECIPES, stationUids,
  stoves, wallOvenWorks, workOf, workReady, type FoodId, type FurnitureItem, type GameAPI, type StationKind,
} from '@pixel-hotel/shared';
import type { Toast } from '../../ui/toast.ts';
import { STATION_WORDS } from '../../ui/stationPanel.ts';
import { audio3d } from '../audio/audio3d.ts';
import { stageOpen } from '../game/stageStore.ts';
import { U } from '../kit.ts';
import type { OwnAvatar3d } from '../people/ownAvatar.ts';
import type { RoomView3d } from '../room/roomView.ts';
import type { TavernStore } from './tavernStore.ts';

const REACH_PX = 58;
/** The oven's arch in the wall (room/shell/kitchenShell.ts): height, and how far it stands into the room (units). */
const OVEN_H = 1.45;
const OVEN_IN = 0.45;
const WORK_MS = 1800;
type Spot = Pick<FurnitureItem, 'uid' | 'x' | 'y'>;

export interface ChainHooks {
  api: GameAPI;
  store: TavernStore;
  room: RoomView3d;
  me: OwnAvatar3d;
  toast: Toast;
  walkNear(item: Spot, reach: number, what: string, arrived: () => void): void;
  /** The player stands in the tavern now. */
  here(): boolean;
  openStation(uid: number, kind: StationKind, recipe?: string): void;
  openStove(uid: number, food: FoodId): void;
  /** A dish came out: the message with the way to the counter. */
  dishDone(food: FoodId, qty: number): void;
  panelOpen(): string | null;
  closePanel(): void;
}

export function setupChain3d(h: ChainHooks) {
  /** The west wall's oven in the room, or null (no kitchen, or a piece stands in it). */
  const wallOven = (): { x: number; y: number } | null => {
    const room = h.room.room;
    const k = kitchenRoomRect(room);
    return k && wallOvenWorks(room, h.room.items) ? { x: k.x, y: k.y + ((OVEN_Z0 + OVEN_Z1) / 2) * BUILD_CELL } : null;
  };
  const spotOf = (uid: number): Spot | null => {
    if (uid !== OVEN_UID) return h.room.items.find((i) => i.uid === uid) ?? null;
    const o = wallOven();
    return o && { uid, x: o.x + BUILD_CELL * 0.75, y: o.y - 16 }; // walkNear goes 16 px below the point it gets
  };
  const kindOf = (uid: number): StationKind | null => {
    if (uid === OVEN_UID) return 'oven';
    const item = h.room.items.find((i) => i.uid === uid);
    return item && item.roomId === h.store.view.roomId ? stationKindOf(getFurnitureType(item.typeId)) : null;
  };

  /** Takes a ready batch: a dish goes the way of every dish, an ingredient names its next stop. */
  const collect = async (uid: number): Promise<void> => {
    const got = await h.api.collectWork(uid);
    await h.store.refresh();
    if (!got) return;
    audio3d.sfx('collect');
    const made = stationMaking(got.item);
    if (made?.dish) return h.dishDone(got.item as FoodId, got.qty);
    const next = STATION_RECIPES.find((r) => r.inputs[got.item]);
    const food = next ? undefined : FOOD_TYPES.find((f) => f.inputs[got.item]);
    const to = next ? STATION_WORDS[next.station].name.toLowerCase() : 'stove';
    const text = `${got.qty} × ${getMaterialType(got.item).name} in your bag.`;
    if (!next && !food) return h.toast(text);
    h.toast(text, { label: `To the ${to}`, run: () => { if (h.here()) go(next ? next.makes : food!.id); } });
  };

  const arrived = async (uid: number, recipe?: string): Promise<void> => {
    await h.store.refresh();
    const kind = kindOf(uid);
    if (!kind || !h.here() || h.panelOpen()) return;
    const work = workOf(h.store.view.works, uid);
    if (work && workReady(work, Date.now())) return collect(uid);
    h.openStation(uid, kind, recipe);
  };
  const visit = (uid: number, recipe?: string): boolean => {
    const spot = spotOf(uid);
    const kind = kindOf(uid);
    if (!spot || !kind || !h.here()) return false;
    h.walkNear(spot, REACH_PX, STATION_WORDS[kind].name.toLowerCase(), () => void arrived(uid, recipe));
    return true;
  };

  /** Goes to the work place that makes this, or for a stove dish to a stove. */
  const go = (item: string): void => {
    h.closePanel();
    const made = stationMaking(item);
    const dist = (uid: number): number => { const s = spotOf(uid)!; return Math.hypot(s.x - h.me.pos.x, s.y - h.me.pos.y); };
    if (!made) {
      const all = stoves(h.room.items, h.store.view.roomId);
      const stove = all.find((s) => !cookOf(h.store.view.cooks, s.uid)) ?? all[0];
      if (!stove) return h.toast('Place a stove first.');
      return h.walkNear(stove, REACH_PX, 'stove', () => { if (!h.panelOpen()) h.openStove(stove.uid, item as FoodId); });
    }
    const all = stationUids(h.room.room, h.room.items, made.station).sort((a, b) => dist(a) - dist(b));
    const uid = all.find((u) => !workOf(h.store.view.works, u)) ?? all[0];
    if (uid === undefined && made.station === 'oven' && kitchenRoomRect(h.room.room)) return h.toast('Something stands in front of the bread oven. Move it first.');
    if (uid === undefined) return h.toast(made.station === 'mill' ? 'Place a hand mill in the kitchen first. The Hoop & Stave sells one.' : `Place a ${STATION_WORDS[made.station].name.toLowerCase()} in the kitchen first.`);
    visit(uid, made.id);
  };

  const box = new THREE.Box3();
  const ovenHit = (ray: THREE.Ray): boolean => {
    const o = wallOven();
    if (!o) return false;
    const z = o.y / U;
    const half = (OVEN_Z1 - OVEN_Z0) / 2;
    box.min.set(o.x / U - 0.2, 0, z - half);
    box.max.set(o.x / U + OVEN_IN, OVEN_H, z + half);
    return ray.intersectsBox(box);
  };

  /** Is this a work place of the open chain? No item = the oven in the wall, by the ray. */
  const claims = (item: FurnitureItem | null, ray: THREE.Ray): boolean => h.here() && stageOpen('mill') && (item ? kindOf(item.uid) !== null : ovenHit(ray));

  return {
    claims,
    /** A tap: true when it was a station of the open chain. */
    tap(item: FurnitureItem | null, ray: THREE.Ray): boolean {
      return claims(item, ray) && visit(item?.uid ?? OVEN_UID);
    },
    visit: (uid: number): void => void visit(uid),
    /** The recipe book and the counter slate: goes to the station for this dish; false = not made at one. */
    make(item: string): boolean {
      if (!stationMaking(item)) return false;
      if (h.here()) go(item);
      else h.toast('Go back to the tavern kitchen to make this.');
      return true;
    },
    collect,
    /** The doll puts its hands to it. */
    started(kind: StationKind): void {
      if (kind === 'oven') return audio3d.kitchenCue('pan'); // the dish slides in: metal, not beer
      h.me.c.gesture('stir', WORK_MS);
      audio3d.sfx('chop');
    },
    /** Where the oven's timer floats, and where the oven is (px). */
    ovenTop(): { top: THREE.Vector3; x: number; y: number } | null {
      const o = wallOven();
      return o && { top: new THREE.Vector3(o.x / U + 0.15, OVEN_H, o.y / U), x: o.x, y: o.y };
    },
  };
}
