import * as THREE from 'three';
import { createRoom, type FurnitureItem } from '@pixel-hotel/shared';
import { describe, expect, it, vi } from 'vitest';
import { RoomView3d } from './roomView.ts';

// Real room meshes and picking, with the same headless canvas as roomFade.test.ts.
const ctx = new Proxy({}, { get: (_, p) => p === 'canvas' ? undefined : () => ({ data: new Uint8ClampedArray(64 * 64 * 4), width: 64 }) });
vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => ctx }) });

const wall: FurnitureItem = { uid: 1, typeId: 'mug_shelf', roomId: 1, ownerId: 1, x: 0, y: 400, wallSide: 'left', z: 4, facing: 'down', onItemUid: null };
const barrel: FurnitureItem = { uid: 2, typeId: 'barrel', roomId: 1, ownerId: 1, x: 16, y: 416, facing: 'down', onItemUid: null };
const cabinet: FurnitureItem = { ...barrel, typeId: 'shelf', x: 32 };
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
    expect(view.wallCovered(wall.uid)).toBe(false);
    view.setItems([wall, barrel]);
    expect(shelf.position.y).toBeCloseTo(raised);
    view.cutaway({ x: -1, z: 0 });
    expect(pickAt(raised)).toBeNull();
    expect(view.wallCovered(wall.uid)).toBe(false);
    view.cutaway({ x: 1, z: 0 });
    view.setItems([wall, { ...barrel, x: 112 }]);
    expect(shelf.position.y).toBeCloseTo(4 / 32);
    expect(pickAt(raised)).toBeNull();
    expect(pickAt(4 / 32)).toEqual(wall);
  });

  it('keeps the covered hook in Pieces and restores its drawing and tap after the cabinet moves', () => {
    const view = viewOf([wall]);
    const shelf = view.model(wall.uid)!;
    const pick = () => view.pick(new THREE.Raycaster(new THREE.Vector3(3, 4 / 32 + 0.82, 400 / 32), new THREE.Vector3(-1, 0, 0)));
    view.cutaway({ x: 1, z: 0 });
    expect(pick()).toEqual(wall);
    view.setItems([wall, cabinet]);
    expect(view.item(wall.uid)).toEqual(wall);
    expect(view.wallCovered(wall.uid)).toBe(true);
    expect(view.wallCovered(cabinet.uid)).toBe(false);
    expect(shelf.position.y).toBeCloseTo(4 / 32);
    expect(shelf.visible).toBe(false);
    expect(view['batchWall'].left.children).toHaveLength(0);
    expect(pick()).toEqual(cabinet);

    // A cancelled drag and a camera turn must not leave a stray tap target.
    view.setHidden(new Set([cabinet.uid]));
    expect(pick()).toBeNull();
    expect(view.wallCovered(wall.uid)).toBe(true);
    expect(view['batchWall'].left.children).toHaveLength(0);
    view.setHidden(new Set());
    view.cutaway({ x: -1, z: 0 });
    expect(view.wallCovered(wall.uid)).toBe(true);
    view.cutaway({ x: 1, z: 0 });
    expect(shelf.visible).toBe(false);
    expect(pick()).toEqual(cabinet);

    view.setItems([wall, { ...cabinet, x: 160 }]);
    expect(view.wallCovered(wall.uid)).toBe(false);
    expect(shelf.visible).toBe(true);
    expect(shelf.position.y).toBeCloseTo(4 / 32);
    expect(view['batchWall'].left.children.length).toBeGreaterThan(0);
    expect(pick()).toEqual(wall);
  });

  it('keeps a dragged hook out of the mesh and restores it exactly once after a turn', () => {
    const view = viewOf([wall]);
    const batch = view['batchWall'].left;
    const vertices = () => batch.children.reduce((sum, mesh) =>
      sum + (mesh as THREE.Mesh).geometry.getAttribute('position').count, 0);
    const original = vertices();
    expect(original).toBeGreaterThan(0);
    const pick = () => view.pick(new THREE.Raycaster(new THREE.Vector3(3, 4 / 32 + 0.82, 400 / 32), new THREE.Vector3(-1, 0, 0)));
    view.setItems([wall, cabinet]);
    view.setHidden(new Set([wall.uid]));
    view.cutaway({ x: -1, z: 0 });
    // A layout update frees the hook while its own drag is still active.
    view.setItems([wall]);
    expect(view.wallCovered(wall.uid)).toBe(false);
    view.cutaway({ x: 1, z: 0 });
    expect(pick()).toBeNull();
    expect(vertices()).toBe(0);
    view.setHidden(new Set());
    for (let i = 0; i < 2; i++) {
      view.cutaway({ x: -1, z: 0 });
      expect(batch.visible).toBe(false);
      expect(pick()).toBeNull();
      view.setItems([wall]);
      view.cutaway({ x: 1, z: 0 });
      expect(batch.visible).toBe(true);
      expect(vertices()).toBe(original);
      expect(pick()).toEqual(wall);
    }
  });

  it('does not bring a covered decoration back after it was picked up from Pieces', () => {
    const view = viewOf([cabinet, wall]);
    expect(view.model(wall.uid)!.visible).toBe(false);
    expect(view.wallCovered(wall.uid)).toBe(true);
    view.setItems([cabinet]);
    expect(view.wallCovered(wall.uid)).toBe(false);
    view.setItems([]);
    expect(view.item(wall.uid)).toBeUndefined();
    expect(view.model(wall.uid)).toBeUndefined();
    expect(view['batchWall'].left.children).toHaveLength(0);
  });
});
