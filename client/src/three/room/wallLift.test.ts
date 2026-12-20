import * as THREE from 'three';
import { createRoom, type FurnitureItem } from '@pixel-hotel/shared';
import { describe, expect, it, vi } from 'vitest';
import { RoomView3d } from './roomView.ts';

// Real room meshes and picking, with the same headless canvas as roomFade.test.ts.
const ctx = new Proxy({}, { get: (_, p) => p === 'canvas' ? undefined : () => ({ data: new Uint8ClampedArray(64 * 64 * 4), width: 64 }) });
vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => ctx }) });

const wall: FurnitureItem = { uid: 1, typeId: 'mug_shelf', roomId: 1, ownerId: 1, x: 0, y: 400, wallSide: 'left', z: 4, facing: 'down', onItemUid: null };
const barrel: FurnitureItem = { uid: 2, typeId: 'barrel', roomId: 1, ownerId: 1, x: 16, y: 416, facing: 'down', onItemUid: null };
const viewOf = (items: FurnitureItem[]) => new RoomView3d(new THREE.Scene(), createRoom(1, 'shop', 1, 1, 'square_shop'), items);

describe('tavern wall decorations', () => {
  it('clears the barrel, picks the raised shelf and returns to the chosen height when the barrel moves', () => {
    const view = viewOf([wall, barrel]);
    view.cutaway({ x: 1, z: 0 });
    const shelf = view.model(wall.uid)!;
    const bounds = new THREE.Box3().setFromObject(shelf, true);
    const top = new THREE.Box3().setFromObject(view.model(barrel.uid)!, true).max.y;
    expect(bounds.min.y).toBeGreaterThan(top);
    expect(bounds.max.y).toBeLessThan(2.12);
    const raised = shelf.position.y;
    expect(raised).toBeGreaterThan(4 / 32);
    const pickAt = (height: number) => view.pick(new THREE.Raycaster(new THREE.Vector3(3, height + 0.82, 400 / 32), new THREE.Vector3(-1, 0, 0)));
    expect(pickAt(raised)).toEqual(wall);
    view.setItems([wall, barrel]);
    expect(shelf.position.y).toBeCloseTo(raised);
    view.cutaway({ x: -1, z: 0 });
    expect(pickAt(raised)).toBeNull();
    view.cutaway({ x: 1, z: 0 });
    view.setItems([wall, { ...barrel, x: 112 }]);
    expect(shelf.position.y).toBeCloseTo(4 / 32);
    expect(pickAt(raised)).toBeNull();
    expect(pickAt(4 / 32)).toEqual(wall);
  });

  it('keeps the original hook behind a full-height cabinet', () => {
    const view = viewOf([wall, { ...barrel, typeId: 'shelf' }]);
    expect(view.model(wall.uid)!.position.y).toBeCloseTo(4 / 32);
  });
});
