import * as THREE from 'three';
import { brewReady, cookReady, getFurnitureType, type MaterialId, type TavernView } from '@pixel-hotel/shared';
import type { RoomView3d } from '../room/roomView.ts';
import { bakedCarryModel, mergeBaked } from './carryModels3d.ts';

// At kitchen scale use one finish for the whole counter. Steam already comes from
// the station and the fixture casts the shadow. Leave cached tray geometry alone.
const finish = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
function counterPlate(dish: MaterialId): THREE.Group {
  const plate = bakedCarryModel(dish);
  plate.traverse(o => {
    if (!(o instanceof THREE.Mesh)) return;
    if (o.userData.shadowProxy || o.material.transparent) {
      o.visible = false;
      return;
    }
    // The tonic's glowing body normally has a separate material. Bake just its colour
    // into a temporary copy so the lid sample merges without changing the tray model.
    if (!o.geometry.hasAttribute('color')) {
      const geo = o.geometry.clone();
      const count = geo.getAttribute('position').count;
      const colors = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) o.material.color.toArray(colors, i * 3);
      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      o.geometry = geo;
    }
    o.material = finish;
  });
  return plate;
}

function remove(group: THREE.Group): void {
  group.removeFromParent();
  for (const mesh of group.children) if (mesh instanceof THREE.Mesh) mesh.geometry.dispose();
}

/** THE TAVERN LOOP: slot 0..3 of the food counter: two plates on the front step, two on the back step (models/chunky.ts foodCounter). */
const COUNTER_SPOTS: readonly (readonly [number, number, number])[] = [[-0.22, 0.108, 0.2], [0.22, 0.108, 0.2], [-0.22, 0.348, -0.23], [0.22, 0.348, -0.23]];

type Kitchen = Pick<TavernView, 'brews' | 'cooks' | 'stash' | 'roomId'>;
type Stations = Pick<RoomView3d, 'items' | 'model'>;

/** Local to each fixture so hiding, turning and moving the furniture moves the plates too. */
export class KitchenDishes3d {
  private readonly shown = new Map<number, { key: string; group: THREE.Group }>();

  clear(): void {
    for (const { group } of this.shown.values()) remove(group);
    this.shown.clear();
  }

  sync(room: Stations, view: Kitchen, now: number): void {
    const keep = new Set<number>();
    for (const { uid, typeId, roomId } of room.items) {
      const barrel = typeId === 'brewing_barrel';
      if (roomId !== view.roomId || (!barrel && typeId !== 'stove' && typeId !== 'serving_hatch' && typeId !== 'food_counter')) continue;
      const counter = getFurnitureType(typeId).foodCounter === true;
      let slots: number[] = [];
      const stove = typeId === 'stove';
      const food: MaterialId[] = [];
      if (barrel) {
        const batch = view.brews.find(b => b.barrelUid === uid);
        if (batch && brewReady(batch, now)) food.push(batch.drink);
      } else if (stove) {
        const batch = view.cooks.find(c => c.stoveUid === uid);
        if (batch && cookReady(batch, now)) food.push(batch.food);
      } else {
        // One sample per filled slot, in the same order as the hatch panel.
        const stock = view.stash.filter(s => s.pieceUid === uid && s.plates > 0).sort((a, b) => a.slot - b.slot);
        for (const s of stock) food.push(s.dish);
        slots = stock.map(s => s.slot);
      }
      if (!food.length) continue;
      const model = room.model(uid);
      if (!model) continue;
      keep.add(uid);
      const key = counter ? food.map((f, i) => `${slots[i]}:${f}`).join(',') : food.join(',');
      const prev = this.shown.get(uid);
      if (prev?.key === key && prev.group.parent === model) continue;
      if (prev) remove(prev.group);
      const group = new THREE.Group();
      group.userData.dynamic = true; // Keep the food out of the static room batch.
      const pitch = Math.min(0.82, 1.9 / food.length);
      const plates = food.map((dish, i) => {
        const plate = counterPlate(dish);
        if (barrel) {
          // On the raised fatBarrel lid, just forward of the brass airlock.
          plate.position.set(-0.15, 0.925 * 1.15 + 0.002, 0.18);
          plate.rotation.y = Math.PI;
          plate.scale.setScalar(1.24);
        } else if (stove) {
          plate.position.set(-0.28, 1.012, 0.15);
          plate.scale.setScalar(1.4);
        } else if (counter) {
          plate.position.set(...COUNTER_SPOTS[slots[i]!]!); // a dish keeps its own spot when another one runs out
          plate.scale.setScalar(0.95);
        } else {
          plate.position.set((i - (food.length - 1) / 2) * pitch, 0.902, 0.12);
          plate.scale.setScalar(Math.min(1.55, pitch * 2.2));
        }
        plate.updateMatrixWorld();
        return plate;
      });
      mergeBaked(plates, group);
      model.add(group);
      this.shown.set(uid, { key, group });
    }
    for (const [uid, { group }] of this.shown) {
      if (keep.has(uid)) continue;
      remove(group);
      this.shown.delete(uid);
    }
  }
}
