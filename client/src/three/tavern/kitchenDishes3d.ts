import * as THREE from 'three';
import { COUNTER_STEP } from '../models/shopCraft.ts';
import { BREW_MUG, STOVE_DISH } from '../models/stations.ts';
import { brewReady, cookReady, getFurnitureType, recalled, STASH_SLOTS, stationRecipe, workReady, type MaterialId, type TavernView } from '@pixel-hotel/shared';
import { RoomBatch } from '../room/roomBatch.ts';
import type { RoomView3d } from '../room/roomView.ts';
import { bakedCarryModel, mergeBaked } from './carryModels3d.ts';
import { hex } from '../kit.ts';

// At kitchen scale use one finish for the whole counter. Steam already comes from
// the station and the fixture casts the shadow. Leave cached tray geometry alone.
const finish = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
function counterPlate(dish: MaterialId, empty = false): THREE.Group {
  const plate = bakedCarryModel(dish, empty);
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

/** THE TAVERN LOOP: slot 0..3 of the food counter: two plates on the front step, two on the back step (models/shopCraft.ts foodCounter). */
const COUNTER_SPOTS: readonly (readonly [number, number, number])[] = [COUNTER_STEP.front, COUNTER_STEP.back].flatMap(({ y, z }) => [-0.22, 0.22].map((x) => [x, y + 0.003, z] as const));

/** The dish stands on a pile of its own plates, one per portion: how high = how many are left (THE TAVERN LOOP, at a glance). */
const PLATE_STEP = 0.034;
/** Pale and darker plates by turns: a pile reads as separate plates, also on the counter's pale cloth. */
const sparePlates = (['steel', 'cream'] as const).map((name) => {
  const geo = new THREE.CylinderGeometry(0.2, 0.16, PLATE_STEP, 14).toNonIndexed().translate(0, PLATE_STEP / 2, 0);
  const c = new THREE.Color(hex(name)).toArray();
  geo.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: geo.getAttribute('position').count }, () => c).flat(), 3));
  geo.deleteAttribute('uv');
  return geo;
});
function platePile(dish: MaterialId, portions: number): THREE.Group {
  const pile = new THREE.Group();
  for (let i = 1; i < portions; i++) {
    const p = new THREE.Mesh(sparePlates[i % 2]!, finish);
    p.position.y = (i - 1) * PLATE_STEP;
    pile.add(p);
  }
  const top = counterPlate(dish);
  top.position.y = Math.max(0, portions - 1) * PLATE_STEP;
  pile.add(top);
  return pile;
}

type Kitchen = Pick<TavernView, 'brews' | 'cooks' | 'stash' | 'roomId'> & Partial<Pick<TavernView, 'lastLoaded' | 'works'>>;
type Stations = Pick<RoomView3d, 'items' | 'model'> & Partial<Pick<RoomView3d, 'group'>>;

/** Local to each fixture so hiding, turning and moving the furniture moves the plates too. */
export class KitchenDishes3d {
  private readonly shown = new Map<number, { key: string; group: THREE.Group }>();
  /** 29 Dec: the dishes of all fixtures in one draw call (a few hundred triangles, collected again only when a dish comes or goes). */
  private readonly draw = new RoomBatch(() => [...this.shown.values()].flatMap(({ group }) => group.children));

  clear(): void {
    this.draw.release();
    this.draw.removeFromParent();
    for (const { group } of this.shown.values()) remove(group);
    this.shown.clear();
  }

  sync(room: Stations, view: Kitchen, now: number): void {
    const keep = new Set<number>();
    if (room.group && this.draw.parent !== room.group) room.group.add(this.draw);
    let changed = false;
    for (const { uid, typeId, roomId } of room.items) {
      const barrel = typeId === 'brewing_barrel';
      if (roomId !== view.roomId || (!barrel && typeId !== 'stove' && typeId !== 'serving_hatch' && typeId !== 'food_counter' && typeId !== 'prep_table' && typeId !== 'brick_oven')) continue;
      const counter = getFurnitureType(typeId).foodCounter === true;
      let slots: number[] = [];
      let portions: number[] = [];
      const stove = typeId === 'stove';
      const food: MaterialId[] = [];
      const chain = typeId === 'prep_table' || typeId === 'brick_oven';
      if (chain) {
        // THE KITCHEN CHAIN: what is made lies there until you collect it.
        const work = view.works?.find((w) => w.uid === uid);
        const made = work && workReady(work, now) ? stationRecipe(work.recipe) : undefined;
        if (made) food.push(made.makes);
      } else if (barrel) {
        const batch = view.brews.find(b => b.barrelUid === uid);
        if (batch && brewReady(batch, now)) food.push(batch.drink);
      } else if (stove) {
        const batch = view.cooks.find(c => c.stoveUid === uid);
        if (batch && cookReady(batch, now)) food.push(batch.food);
      } else {
        // One pile per filled slot, in the same order as the hatch panel; on the counter a slot that ran dry keeps its bare plate (0).
        const stock = view.stash.filter(s => s.pieceUid === uid && s.plates > 0).map(s => ({ slot: s.slot, dish: s.dish, plates: s.plates }));
        if (counter) for (let slot = 0; slot < STASH_SLOTS; slot++) {
          const was = recalled(view.lastLoaded, 'stash', uid, slot);
          if (was && !stock.some(s => s.slot === slot)) stock.push({ slot, dish: was, plates: 0 });
        }
        stock.sort((a, b) => a.slot - b.slot);
        for (const s of stock) food.push(s.dish);
        slots = stock.map(s => s.slot);
        portions = stock.map(s => s.plates);
      }
      if (!food.length) continue;
      const model = room.model(uid);
      if (!model) continue;
      keep.add(uid);
      const key = food.map((f, i) => `${slots[i] ?? ''}:${f}:${portions[i] ?? ''}`).join(',');
      const prev = this.shown.get(uid);
      if (prev?.key === key && prev.group.parent === model) continue;
      if (prev) remove(prev.group);
      changed = true;
      const group = new THREE.Group();
      group.userData.dynamic = true; // Keep the food out of the static room batch.
      const pitch = Math.min(0.82, 1.9 / food.length);
      const plates = food.map((dish, i) => {
        const left = portions[i];
        const plate = left === undefined ? counterPlate(dish) : left === 0 ? counterPlate(dish, true) : platePile(dish, left);
        if (chain) {
          if (typeId === 'prep_table') plate.position.set(0.12, 0.96, 0.14);
          else plate.position.set(0.44, 0.56, 0.12);
          plate.scale.setScalar(1.25);
        } else if (barrel) {
          // On the step stool before the tub (its lid is off and foam stands over the rim).
          plate.position.set(BREW_MUG[0], BREW_MUG[1] + 0.002, BREW_MUG[2]);
          plate.rotation.y = Math.PI;
          plate.scale.setScalar(1.24);
        } else if (stove) {
          plate.position.set(...STOVE_DISH);
          plate.scale.setScalar(1.3);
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
      changed = true;
    }
    if (changed) this.draw.refresh();
  }
}
