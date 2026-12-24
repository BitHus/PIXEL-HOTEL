// THE LARDER (R22-KITCHEN-2): the plain kitchen pieces do something you can see. The pantry's shelves and the crates hold the player's own
// crops, and a tap opens the Pantry card (ui/pantryCard.ts). Guests' dirty dishes pile up at the sink and a tap washes them: looks and
// sound only, no reward, no chore, nothing saved.
import * as THREE from 'three';
import { barrels, brewOf, cookOf, isDrinkId, STOVE_REACH_PX, stoves, type DrinkId, type FoodId, type FurnitureItem, type MaterialId } from '@pixel-hotel/shared';
import { createPantryCard } from '../../ui/pantryCard.ts';
import type { Panels } from '../../ui/panels.ts';
import type { Toast } from '../../ui/toast.ts';
import { audio3d } from '../audio/audio3d.ts';
import { cropProduce } from '../blocks/cropModels3d.ts';
import type { Particles3d } from '../core/particles3d.ts';
import { hex, U } from '../kit.ts';
import type { OwnAvatar3d } from '../people/ownAvatar.ts';
import type { RoomView3d } from '../room/roomView.ts';
import { mergeBaked } from './carryModels3d.ts';
import { DIRTY_MAX, larderUse, shelfCrops } from './larderPlan.ts';
import type { TavernStore } from './tavernStore.ts';

const WASH_STEP_MS = 320;
/** Close enough to a piece to use it: right in front of it, so the arm is over the basin (world px). */
const LARDER_REACH_PX = 40;
/** Produce on the pantry (its own space): two shelves, each spot one kind; [x, y, z] of the first piece. */
const SHELF_SPOTS = [[-0.62, 0.87, 0.16], [-0.2, 0.87, 0.18], [0.2, 0.87, 0.18], [0.62, 0.87, 0.16], [-0.08, 1.37, 0.02]] as const;
/** A heap in the crate's open top. */
const HEAP = [[-0.18, 0, -0.14], [0.17, 0, -0.12], [-0.14, 0, 0.17], [0.19, 0, 0.15], [0, 0.13, 0]] as const;
const CRATE_TOP = 0.78;

export interface Larder3dHooks {
  ui: HTMLElement;
  panels: Panels;
  store: TavernStore;
  toast: Toast;
  room: RoomView3d;
  me: OwnAvatar3d;
  particles?: Particles3d | undefined;
  walkNear(item: FurnitureItem, reach: number, what: string, arrived: () => void): void;
  openCooking(uid: number, food: FoodId): void;
  openBrewing(uid: number, drink: DrinkId): void;
  hint(id: MaterialId): string | null;
  /** From the cellar: walk back up to the kitchen. */
  upstairs(): void;
}

const plateGeo = [0, 1].map((k) => {
  const geo = new THREE.CylinderGeometry(0.15, 0.11, 0.035, 12).toNonIndexed();
  geo.deleteAttribute('uv');
  const c = new THREE.Color(hex(k ? 'cream' : 'tan')).toArray();
  geo.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: geo.getAttribute('position').count }, () => c).flat(), 3));
  return geo;
});
const plateMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 });

export function setupLarder3d(h: Larder3dHooks) {
  const shown = new Map<number, { key: string; group: THREE.Group }>();
  let dirty = 0;
  let washing = 0;
  const drop = (g: THREE.Group): void => {
    g.removeFromParent();
    for (const m of g.children) if (m instanceof THREE.Mesh) m.geometry.dispose();
  };
  /** Gives a piece its merged extras; the same key on the same model stays as it is. */
  const dress = (uid: number, key: string, parts: () => THREE.Object3D[]): void => {
    const model = h.room.model(uid);
    const old = shown.get(uid);
    if (old && old.key === key && old.group.parent === model) return;
    if (old) drop(old.group);
    shown.delete(uid);
    if (!model || !key) return;
    const group = new THREE.Group();
    group.userData.dynamic = true;
    const made = parts();
    for (const p of made) p.updateMatrixWorld();
    mergeBaked(made, group);
    model.add(group);
    shown.set(uid, { key, group });
  };
  const produce = (id: MaterialId, x: number, y: number, z: number, size: number, turn: number): THREE.Object3D[] => {
    const m = cropProduce(id);
    if (!m) return [];
    m.scale.setScalar(size);
    m.position.set(x, y, z);
    m.rotation.y = turn;
    return [m];
  };

  const sync = (): void => {
    const room = h.room.room;
    const bag = h.store.inv.materials;
    const crops = shelfCrops(bag);
    const keep = new Set<number>();
    let crate = 0;
    for (const item of h.room.items) {
      const use = larderUse(item, room);
      if (!use || item.typeId === 'barrel') continue;
      keep.add(item.uid);
      if (use === 'wash') {
        dress(item.uid, dirty ? `d${dirty}` : '', () => Array.from({ length: dirty }, (_, i) => {
          const p = new THREE.Mesh(plateGeo[i % 2]!, plateMat);
          p.position.set(-0.24 + (i % 3) * 0.02, 0.92 + i * 0.04, 0.12);
          p.rotation.z = (i % 2 ? -1 : 1) * 0.06;
          return p;
        }));
      } else if (item.typeId === 'pantry') {
        const on = crops.slice(0, SHELF_SPOTS.length);
        dress(item.uid, on.map((id) => `${id}${Math.min(3, bag[id] ?? 0)}`).join(), () => on.flatMap((id, i) => {
          const [x, y, z] = SHELF_SPOTS[i]!;
          return Array.from({ length: Math.min(3, bag[id] ?? 0) }, (_, k) => produce(id, x + (k - 1) * 0.13, y, z - (k % 2) * 0.09, 0.8, k * 1.9)).flat();
        }));
      } else {
        // Each crate holds the next crop; a crate with something standing on it stays shut.
        const id = crops.length ? crops[crate++ % crops.length]! : null;
        const covered = h.room.items.some((i) => i.onItemUid === item.uid);
        const n = id && !covered ? Math.min(HEAP.length, bag[id] ?? 0) : 0;
        dress(item.uid, n ? `${id}${n}` : '', () => HEAP.slice(0, n).flatMap(([x, y, z], k) => produce(id!, x, CRATE_TOP + y, z, 0.95, k * 2.1)));
      }
    }
    for (const [uid, s] of shown) if (!keep.has(uid)) {
      drop(s.group);
      shown.delete(uid);
    }
  };

  const near = (list: FurnitureItem[]): FurnitureItem | undefined =>
    list.sort((a, b) => Math.hypot(a.x - h.me.pos.x, a.y - h.me.pos.y) - Math.hypot(b.x - h.me.pos.x, b.y - h.me.pos.y))[0];
  /** Closes the card and goes to a free machine; from the cellar it first goes up. */
  const go = (free: () => FurnitureItem[], what: string, open: (uid: number) => void): void => {
    h.panels.close();
    if (h.room.room.id !== h.store.view.roomId) return h.upstairs();
    const at = near(free());
    if (!at) return h.toast(`Every ${what} is busy.`);
    h.walkNear(at, STOVE_REACH_PX, what, () => {
      void h.store.refresh().then(() => {
        if (h.panels.open || h.me.c.walking || !free().some((s) => s.uid === at.uid)) return;
        open(at.uid);
      });
    });
  };
  const cook = (food: FoodId): void => go(() => stoves(h.room.items, h.store.view.roomId).filter((s) => !cookOf(h.store.view.cooks, s.uid)), 'stove', (uid) => h.openCooking(uid, food));
  const brew = (drink: DrinkId): void => go(() => barrels(h.room.items, h.store.view.roomId).filter((b) => !brewOf(h.store.view.brews, b.uid)), 'barrel', (uid) => h.openBrewing(uid, drink));
  const card = createPantryCard(h.ui, { cook, brew, hint: h.hint });
  h.panels.add('pantry', card.el);

  const wash = (item: FurnitureItem): void => {
    if (washing) return;
    const model = h.room.model(item.uid);
    const c = h.room.centreOf(item.uid);
    if (!model || !c) return;
    h.me.c.face(Math.atan2(c.x - h.me.pos.x, c.y - h.me.pos.y));
    const steps = Math.max(2, dirty + 1);
    h.me.c.gesture('stir', steps * WASH_STEP_MS);
    audio3d.sfx('pourWater');
    const at = new THREE.Vector3();
    let n = 0;
    washing = window.setInterval(() => {
      n++;
      model.localToWorld(at.set(-0.05, 0.92, 0));
      h.particles?.burst('foam', at.x, at.y, at.z, 4, [0.75, 0.92, 1]);
      if (dirty > 0) {
        dirty--;
        audio3d.sfx('splash', 1 + n * 0.06);
        sync();
      }
      if (n < steps) return;
      window.clearInterval(washing);
      washing = 0;
      audio3d.sfx('perfect');
    }, WASH_STEP_MS);
  };

  h.store.onChange(() => {
    if (h.panels.open === 'pantry') card.update(h.store.inv.materials);
    sync();
  });

  return {
    sync,
    /** Goes to a free stove or barrel with this dish or drink open (the recipe book). */
    make: (item: string): void => (isDrinkId(item) ? brew(item) : cook(item as FoodId)),
    /** A guest is done: one more dish for the sink. */
    dirtyDish(): void {
      if (dirty >= DIRTY_MAX) return;
      dirty++;
      sync();
    },
    /** A tap on a larder piece: true when it was one. */
    tap(item: FurnitureItem | null): boolean {
      const use = item ? larderUse(item, h.room.room) : null;
      if (!item || !use) return false;
      if (use === 'wash') h.walkNear(item, LARDER_REACH_PX, 'sink', () => wash(item));
      else h.walkNear(item, LARDER_REACH_PX, item.typeId, () => {
        audio3d.sfx('click');
        void h.store.refresh().then(() => {
          card.update(h.store.inv.materials);
          h.panels.show('pantry');
        });
      });
      return true;
    },
  };
}
