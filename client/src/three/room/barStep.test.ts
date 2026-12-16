import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { createNewPlayer, createRoom, type FurnitureItem } from '@pixel-hotel/shared';
import { barStepMeshes, barSteps } from './barStep.ts';
import { RoomView3d } from './roomView.ts';

const ctx = new Proxy({}, { get: (_t, p) => () => ({ data: new Uint8ClampedArray(64 * 64 * 4), width: 64, addColorStop() {} }), set: () => true });
vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => ctx }) });

const bar: FurnitureItem = { uid: 1, typeId: 'bar', ownerId: 1, roomId: 1, x: 240, y: 352, facing: 'down', onItemUid: null };
const room = createRoom(1, 'shop', 1, 1);

describe('staff step', () => {
  it.each([
    ['down', 224, 288], ['up', 224, 352], ['left', 256, 320], ['right', 192, 320],
  ] as const)('puts one cell behind a bar facing %s', (facing, x, y) => {
    const steps = barSteps(room, [{ ...bar, facing }], new Set());
    expect(steps).toEqual([{ facing, x, y, w: 32, h: 32 }]);
    const bounds = new THREE.Box3();
    for (const mesh of barStepMeshes(steps)) bounds.expandByObject(mesh);
    expect(bounds.min.x).toBeCloseTo(x / 32);
    expect(bounds.min.z).toBeCloseTo(y / 32);
    expect(bounds.max.x).toBeCloseTo(x / 32 + 1);
    expect(bounds.max.z).toBeCloseTo(y / 32 + 1);
  });

  it('raises the starter counter run only, even under the tap stand', () => {
    const state = createNewPlayer();
    const shop = state.rooms.find(r => r.id === state.player.shopRoomId)!;
    const view = new RoomView3d(new THREE.Scene(), shop, state.items);
    for (let x = 160; x < 352; x++) expect(view.barStepY({ x, y: 216 })).toBe(0.38);
    expect(view.barStepY({ x: 352, y: 216 })).toBe(0);
    expect(view.barStepY({ x: 240, y: 224 })).toBe(0);
  });

  it('does not pick the step and refreshes the lift on drag, block and furniture edits', () => {
    const view = new RoomView3d(new THREE.Scene(), room, [bar]);
    const lift = () => view.barStepY({ x: 240, y: 304 });
    expect(lift()).toBe(0.38);
    expect(view.pick(new THREE.Raycaster(new THREE.Vector3(7.5, 5, 9.5), new THREE.Vector3(0, -1, 0)))).toBeNull();
    view.setHidden(new Set([1]));
    expect(lift()).toBe(0);
    view.setHidden(new Set());
    expect(lift()).toBe(0.38);
    view.setBlockRoom({ ...room, blocks: { '7,9': [{ id: 'stone', hits: 0, hitAt: 0 }] } });
    expect(lift()).toBe(0);
    view.setBlockRoom(room);
    expect(lift()).toBe(0.38);
    view.setItems([bar, { ...bar, uid: 2, typeId: 'bar_stool', y: 320 }]);
    expect(lift()).toBe(0);
    view.setItems([{ ...bar, facing: 'up' }]);
    expect(lift()).toBe(0);
    expect(view.barStepY({ x: 240, y: 368 })).toBe(0.38);
    expect(barSteps(createRoom(1, 'hotel', 1, 1), [bar], new Set())).toEqual([]);
  });
});
