import { afterEach, expect, it, vi } from 'vitest';
import { Group, OrthographicCamera, Scene, Vector4, type WebGLRenderer } from 'three';
import type { RoomView3d } from '../room/roomView.ts';
import { encodePhoto, rememberRoom, suitePicture } from './suitePhoto.ts';

afterEach(() => { vi.unstubAllGlobals(); });

it('falls back to JPEG when WebP returns PNG, never storing PNG', () => {
  const png = 'data:image/png;base64,abc';
  const jpeg = 'data:image/jpeg;base64,abc';
  const toDataURL = vi.fn().mockReturnValue(png).mockReturnValueOnce(png).mockReturnValueOnce(jpeg);
  const canvas = { toDataURL } as unknown as HTMLCanvasElement;
  expect(encodePhoto(canvas)).toBe(jpeg);
  expect(toDataURL.mock.calls[1]?.[0]).toBe('image/jpeg');
  expect(encodePhoto(canvas)).toBeNull();
});

it('uses the cutaway side, excludes visitors, restores state and only redraws changed or missing photos', () => {
  const scene = new Scene();
  const group = new Group(), visitor = new Group();
  scene.add(group, visitor);
  const camera = new OrthographicCamera();
  const view = { room: { w: 320, h: 320 }, group, items: [] } as unknown as RoomView3d;
  const jpeg = 'data:image/jpeg;base64,abc';
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', { getItem: store.get.bind(store), setItem: store.set.bind(store), removeItem: store.delete.bind(store) });
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => ({ drawImage() {} }), toDataURL: () => jpeg }) });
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
  const leave = () => rememberRoom(renderer, scene, camera, view, { x: -0.707, z: -0.707 });
  leave();
  expect(suitePicture()).toBe(jpeg);
  expect(captured).toEqual([[true, true, false, true]]);
  expect(visitor.visible).toBe(true);
  expect(setViewport).toHaveBeenCalledWith(0, 0, 320, 200);
  expect(setViewport).toHaveBeenLastCalledWith(viewport);
  leave();
  expect(captured).toHaveLength(1);
  view.items.push({ uid: 1 } as RoomView3d['items'][number]);
  leave();
  expect(captured).toHaveLength(2);
  store.clear();
  leave();
  expect(captured).toHaveLength(3);
});
