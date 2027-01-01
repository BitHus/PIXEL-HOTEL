import * as THREE from 'three';
import { BREW_MUG, STATION_MODELS } from '../models/stations.ts';
import { expect, it } from 'vitest';
import { DRINK_TYPES, type FurnitureItem } from '@pixel-hotel/shared';
import { staticMeshes } from '../room/mergeStatic.ts';
import { drawCalls } from './carryModels3d.ts';
import { KitchenDishes3d } from './kitchenDishes3d.ts';

function station(typeId: string) {
  const piece: FurnitureItem = { uid: 3, roomId: 1, typeId, ownerId: 0, x: 0, y: 0, facing: 'down', onItemUid: null };
  const model = new THREE.Group();
  return { items: [piece], model: () => model };
}

it('shows one ready plate per stove, outside the static furniture batch, until collection', () => {
  const room = station('stove');
  const dishes = new KitchenDishes3d();
  const batch = { stoveUid: 3, food: 'grilled_perch' as const, qty: 3, readyAt: 1000 };
  const view = { roomId: 1, brews: [], cooks: [batch], stash: [] };
  dishes.sync(room, view, 999);
  expect(room.model().children).toHaveLength(0);
  dishes.sync(room, view, 1000);
  const group = room.model().children[0]!;
  expect(group.children).toHaveLength(1);
  expect(staticMeshes(room.model())).toHaveLength(0);
  dishes.sync(room, view, 1100);
  expect(room.model().children[0]).toBe(group);
  dishes.sync(room, { ...view, cooks: [] }, 1200);
  expect(room.model().children).toHaveLength(0);
});

it('shows a single ready drink on the stool of the matching tub and clears it on collection', () => {
  const room = station('brewing_barrel');
  const dishes = new KitchenDishes3d();
  const batch = { barrelUid: 3, drink: 'root_ale' as const, readyAt: 1000 };
  const other = { ...batch, barrelUid: 4, readyAt: 0 };
  const view = { roomId: 1, cooks: [], brews: [other, batch], stash: [] };
  dishes.sync(room, view, 999);
  expect(room.model().children).toHaveLength(0);
  dishes.sync(room, view, 1000);
  const mug = room.model().children[0]!;
  expect(drawCalls(mug)).toEqual({ main: 1, shadow: 0 });
  expect(staticMeshes(room.model())).toHaveLength(0);
  const bounds = new THREE.Box3().setFromObject(mug);
  expect(bounds.min.y).toBeCloseTo(BREW_MUG[1], 2);
  expect(bounds.max.y).toBeGreaterThan(BREW_MUG[1] + 0.2);
  dishes.sync(room, view, 1001);
  expect(room.model().children[0]).toBe(mug);
  dishes.sync(room, { ...view, brews: [other] }, 1002);
  expect(room.model().children).toHaveLength(0);
});

it('keeps every barrel recipe to one main call and no additional shadow pass', () => {
  const room = station('brewing_barrel');
  const dishes = new KitchenDishes3d();
  for (const { id } of DRINK_TYPES) {
    const brews = [{ barrelUid: 3, drink: id, readyAt: 0 }];
    dishes.sync(room, { roomId: 1, cooks: [], brews, stash: [] }, 1);
    expect(drawCalls(room.model()), id).toEqual({ main: 1, shadow: 0 });
  }
  dishes.clear();
});

it('keeps only stocked dishes on their own hatch, following a move and clearing after service', () => {
  const room = station('serving_hatch');
  const dishes = new KitchenDishes3d();
  const slot = { pieceUid: 3, slot: 1, dish: 'roasted_turnip' as const, plates: 4 };
  const view = { roomId: 1, brews: [], cooks: [], stash: [slot, { ...slot, slot: 0, dish: 'grilled_perch' as const },
    { ...slot, slot: 2, plates: 0 }, { ...slot, pieceUid: 7 }] };
  dishes.sync(room, view, 0);
  const counter = room.model().children[0]!;
  expect(counter.children).toHaveLength(1);
  const merged = (counter.children[0] as THREE.Mesh).geometry;
  merged.computeBoundingBox();
  expect(merged.boundingBox!.min.x).toBeLessThan(-0.4);
  expect(merged.boundingBox!.max.x).toBeLessThan(0); // slots 0 and 1 occupy the left half
  let disposed = false;
  merged.addEventListener('dispose', () => { disposed = true; });
  const moved = station('serving_hatch');
  dishes.sync(moved, view, 1);
  expect(room.model().children).toHaveLength(0);
  expect(disposed).toBe(true);
  expect(moved.model().children[0]!.children).toHaveLength(1);
  dishes.sync(moved, { ...view, stash: [] }, 2);
  expect(moved.model().children).toHaveLength(0);
  dishes.sync(moved, view, 3);
  dishes.clear();
  expect(moved.model().children).toHaveLength(0);
});

it('keeps the last hatch dish in place and at the same size when the other slots empty', () => {
  const room = station('serving_hatch');
  const dishes = new KitchenDishes3d();
  const stash = [0, 1, 2, 3].map(slot => ({ slot, pieceUid: 3, dish: 'roasted_turnip' as const, plates: 1 }));
  const bounds = (from: number) => {
    dishes.sync(room, { roomId: 1, cooks: [], brews: [], stash: stash.slice(from) }, 0);
    return new THREE.Box3().setFromObject(room.model());
  };
  const full = bounds(0);
  const last = bounds(3);
  expect(last.min.x).toBeGreaterThan(0.4);
  expect(last.max.x).toBeCloseTo(full.max.x);
  expect(last.max.y).toBeCloseTo(full.max.y);
  dishes.clear();
});

it('leaves the brick oven peel empty before baking finishes and after collection', () => {
  const room = station('brick_oven');
  const model = room.model();
  STATION_MODELS.brick_oven!(model, 2, 1);
  const fixtures = new Set(model.children);
  const batch = () => model.children.filter(child => !fixtures.has(child));
  const dishes = new KitchenDishes3d();
  const view = { roomId: 1, cooks: [], brews: [], stash: [] };
  const works = [{ uid: 3, recipe: 'bread', qty: 1, readyAt: 100 }];
  const height = () => {
    model.updateMatrixWorld(true);
    const ray = new THREE.Raycaster(new THREE.Vector3(0.35, 1, 0.13), new THREE.Vector3(0, -1, 0));
    return ray.intersectObject(model)[0]!.point.y;
  };
  dishes.sync(room, { ...view, works }, 99);
  expect(batch()).toHaveLength(0);
  expect(height()).toBeCloseTo(0.545);
  dishes.sync(room, { ...view, works }, 100);
  // Merged dishes disable raycasting. Check their geometry above the peel.
  expect(batch()).toHaveLength(1);
  const bread = new THREE.Box3().setFromObject(batch()[0]!);
  expect(bread.min.x).toBeLessThan(0.44);
  expect(bread.max.x).toBeGreaterThan(0.44);
  expect(bread.max.y).toBeGreaterThan(0.56);
  dishes.sync(room, view, 101);
  expect(batch()).toHaveLength(0);
  expect(height()).toBeCloseTo(0.545);
  dishes.clear();
});

it('stands a dish on its own spot of the food counter: it does not move when another dish runs out', () => {
  const room = station('food_counter');
  const dishes = new KitchenDishes3d();
  const back = { pieceUid: 3, slot: 3, dish: 'grilled_perch' as const, plates: 2 };
  const box = (stash: (typeof back | { pieceUid: number; slot: number; dish: 'roasted_turnip'; plates: number })[]) => {
    dishes.sync(room, { roomId: 1, brews: [], cooks: [], stash }, 0);
    const g = (room.model().children[0]!.children[0] as THREE.Mesh).geometry;
    g.computeBoundingBox();
    return g.boundingBox!;
  };
  expect(box([{ pieceUid: 3, slot: 0, dish: 'roasted_turnip', plates: 1 }, back]).min.x).toBeLessThan(-0.1);
  const alone = box([back]);
  expect(alone.min.x).toBeGreaterThan(0); // slot 3 = right on the back step
  expect(alone.max.x).toBeLessThan(0.5);
  expect(alone.min.y).toBeGreaterThan(0.3);
  expect(alone.max.z).toBeLessThan(0.02);
  dishes.clear();
});
