import * as THREE from 'three';
import { expect, it } from 'vitest';
import type { FurnitureItem } from '@pixel-hotel/shared';
import { staticMeshes } from '../room/mergeStatic.ts';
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
  const view = { roomId: 1, cooks: [batch], stash: [] };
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

it('keeps only stocked dishes on their own hatch, following a move and clearing after service', () => {
  const room = station('serving_hatch');
  const dishes = new KitchenDishes3d();
  const slot = { pieceUid: 3, slot: 1, dish: 'roasted_turnip' as const, plates: 4 };
  const view = { roomId: 1, cooks: [], stash: [slot, { ...slot, slot: 0, dish: 'grilled_perch' as const },
    { ...slot, slot: 2, plates: 0 }, { ...slot, pieceUid: 7 }] };
  dishes.sync(room, view, 0);
  const counter = room.model().children[0]!;
  expect(counter.children).toHaveLength(1);
  const merged = (counter.children[0] as THREE.Mesh).geometry;
  merged.computeBoundingBox();
  expect(merged.boundingBox!.min.x).toBeLessThan(-0.4);
  expect(merged.boundingBox!.max.x).toBeGreaterThan(0.4);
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
