import { afterEach, expect, it, vi } from 'vitest';
import { Group, OrthographicCamera, Scene, Vector4, type WebGLRenderer } from 'three';
import type { RoomView3d } from '../room/roomView.ts';
import { CLOUD_SESSION_KEY } from '../../api/cloudSave.ts';
import { THREE_SAVE_PREFIX } from '../core/storage3d.ts';
import { encodePhoto, rememberRoom, suitePicture } from './suitePhoto.ts';

afterEach(() => { vi.unstubAllGlobals(); });

/** A browser whose canvas can write only `types` (else a PNG, as the standard says). */
function browser(...types: string[]): { toBlob: (done: (b: Blob) => void, type: string) => void } {
  vi.stubGlobal('FileReader', class {
    result = '';
    onload?: () => void;
    readAsDataURL(b: Blob): void {
      this.result = `data:${b.type};base64,abc`;
      queueMicrotask(() => this.onload?.());
    }
  });
  return { toBlob: (done, type) => queueMicrotask(() => done(new Blob(['x'], { type: types.includes(type) ? type : 'image/png' }))) };
}
const written = (): Promise<void> => new Promise((r) => { setTimeout(r, 0); });

it('falls back to JPEG when WebP returns PNG, never storing PNG', async () => {
  const shot = (...types: string[]) => encodePhoto(browser(...types) as unknown as HTMLCanvasElement);
  expect(await shot('image/webp', 'image/jpeg')).toBe('data:image/webp;base64,abc');
  expect(await shot('image/jpeg')).toBe('data:image/jpeg;base64,abc');
  expect(await shot()).toBeNull();
});

it('uses the cutaway side, excludes visitors, restores state and only redraws changed or missing photos', async () => {
  const scene = new Scene();
  const group = new Group(), visitor = new Group();
  scene.add(group, visitor);
  const camera = new OrthographicCamera();
  const view = { room: { w: 320, h: 320 }, group, items: [] } as unknown as RoomView3d;
  const jpeg = 'data:image/jpeg;base64,abc';
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', { getItem: store.get.bind(store), setItem: store.set.bind(store), removeItem: store.delete.bind(store) });
  const canvas = browser('image/jpeg');
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => ({ drawImage() {} }), ...canvas }) });
  const captured: unknown[] = [];
  const viewport = new Vector4(0, 0, 360, 780);
  const setViewport = vi.fn();
  const renderer = {
    domElement: { width: 360, height: 780 }, getPixelRatio: () => 1,
    getViewport: () => viewport, getScissor: () => viewport, getScissorTest: () => false,
    setScissor: vi.fn(), setScissorTest: vi.fn(), setViewport,
    render: (_scene: Scene, eye: OrthographicCamera) => {
      captured.push([eye.position.x < 5, eye.position.z < 5, visitor.visible, group.visible]);
    },
  } as unknown as WebGLRenderer;
  const leave = () => {
    rememberRoom(renderer, scene, camera, view, { x: -0.707, z: -0.707 });
    return written();
  };
  await leave();
  expect(suitePicture()).toBe(jpeg);
  expect(captured).toEqual([[true, true, false, true]]);
  expect(visitor.visible).toBe(true);
  expect(setViewport).toHaveBeenCalledWith(0, 0, 320, 200);
  expect(setViewport).toHaveBeenLastCalledWith(viewport);
  await leave();
  expect(captured).toHaveLength(1);
  view.items.push({ uid: 1 } as RoomView3d['items'][number]);
  await leave();
  expect(captured).toHaveLength(2);
  store.clear();
  await leave();
  expect(captured).toHaveLength(3);

  // Switching accounts clears the picture while the old canvas is still encoding.
  const sessionKey = THREE_SAVE_PREFIX + CLOUD_SESSION_KEY;
  store.set(sessionKey, JSON.stringify({ username: 'Ann', token: 'A' }));
  view.items.pop();
  const pending = leave();
  expect(captured).toHaveLength(4);
  store.clear();
  store.set(sessionKey, JSON.stringify({ username: 'Ben', token: 'B' }));
  await pending;
  expect(suitePicture()).toBeNull();
  await leave();
  expect(suitePicture()).toBe(jpeg);
});
