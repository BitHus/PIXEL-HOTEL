import { createNewPlayer } from '@pixel-hotel/shared';
import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { afterEach, expect, it, vi } from 'vitest';
import { RoomView3d } from '../room/roomView.ts';
import { loadShowpiece, onShowpiece, showpieceLate } from './showpieces.ts';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('shares a bounded retry, then retries on room entry and replaces the stand-in in place', async () => {
  const ctx = new Proxy({}, { get: (_, p) => p === 'canvas' ? undefined : () => ({ data: new Uint8ClampedArray(64 * 64 * 4), width: 64 }) });
  vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => ctx }) });
  const download = vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockRejectedValue(new Error('offline'));
  const state = createNewPlayer(undefined, 0);
  const room = state.rooms.find((r) => r.kind === 'hotel')!;
  const item = { ...state.items[0]!, typeId: 'stone_dragon', roomId: room.id, onItemUid: null, x: 96, y: 96 };
  const view = new RoomView3d(new THREE.Scene(), room, [item]);
  const redraw = vi.fn(() => view.redrawLate());
  onShowpiece(redraw);
  const pending = loadShowpiece(item.typeId);
  expect(loadShowpiece(item.typeId)).toBe(pending);
  await expect(pending).rejects.toThrow('offline');
  expect(download).toHaveBeenCalledTimes(2);
  expect(showpieceLate(item.typeId)).toBe(true);
  expect(redraw).not.toHaveBeenCalled();

  const scene = new THREE.Group().add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial()));
  download.mockRejectedValueOnce(new Error('offline')).mockResolvedValue({ scene } as GLTF);
  view.setRoom(room, [item]);
  const standIn = view.model(item.uid);
  expect(standIn).toBeDefined();
  await vi.waitFor(() => expect(redraw).toHaveBeenCalledTimes(1), { timeout: 5000 });
  expect(download).toHaveBeenCalledTimes(4);
  expect(showpieceLate(item.typeId)).toBe(false);
  expect(view.model(item.uid)).toBeDefined();
  expect(view.model(item.uid)).not.toBe(standIn);
});
