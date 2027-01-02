import { Vector4, type OrthographicCamera, type Scene, type WebGLRenderer } from 'three';
import { CLOUD_SESSION_KEY } from '../../api/cloudSave.ts';
import { HOTEL_PICTURE_KEY, LEGACY_HOTEL_PICTURE_KEY } from '../../api/hotelPicture.ts';
import { THREE_SAVE_PREFIX } from '../core/storage3d.ts';
import type { RoomView3d } from '../room/roomView.ts';
import { U } from '../kit.ts';

const key = THREE_SAVE_PREFIX + HOTEL_PICTURE_KEY;
const sessionKey = THREE_SAVE_PREFIX + CLOUD_SESSION_KEY;
export const SUITE_PHOTO_EVENT = 'suite-photo-updated';
let lastLayout = '';
let turn = 0;

export function suitePicture(): string | null {
  try {
    localStorage.removeItem(THREE_SAVE_PREFIX + LEGACY_HOTEL_PICTURE_KEY);
    const shot = localStorage.getItem(key);
    if (shot && /^data:image\/(webp|jpeg);base64,/.test(shot)) return shot;
  } catch { /* Optional device storage. */ }
  return null;
}

/** The picture as text, made beside the game (28 Dec: toDataURL held the frame you left in). A browser that cannot write webp gives a PNG: then jpeg. */
export async function encodePhoto(canvas: HTMLCanvasElement): Promise<string | null> {
  for (const [type, quality] of [['image/webp', 0.78], ['image/jpeg', 0.8]] as const) {
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, type, quality));
    if (blob?.type !== type) continue;
    return new Promise((done, fail) => {
      const r = new FileReader();
      r.onload = () => done(r.result as string);
      r.onerror = () => fail(r.error);
      r.readAsDataURL(blob);
    });
  }
  return null;
}

// Keep the yaw used by this frame's cutaway. Only the room and lights belong in a private photo.
export function rememberRoom(renderer: WebGLRenderer, scene: Scene, camera: OrthographicCamera, view: RoomView3d, side: { x: number; z: number }): void {
  try {
    const layout = JSON.stringify([view.room, view.items]);
    const mine = ++turn;
    if (layout === lastLayout && suitePicture()) return;
    const x = view.room.w / (2 * U), z = view.room.h / (2 * U);
    const height = (x + z) * 1.03 + 1;
    const overview = camera.clone();
    overview.zoom = 1;
    overview.left = -height * .8;
    overview.right = height * .8;
    overview.top = height / 2;
    overview.bottom = -height / 2;
    overview.position.set(x + 51 * side.x, 42, z + 51 * side.z);
    overview.lookAt(x, 0.7, z);
    overview.updateProjectionMatrix();

    const canvas = renderer.domElement;
    const scale = Math.min(1, canvas.width / 320, canvas.height / 200);
    const w = Math.floor(320 * scale), h = Math.floor(200 * scale);
    const small = document.createElement('canvas');
    small.width = 320;
    small.height = 200;
    const ctx = small.getContext('2d');
    if (!ctx) return;
    const viewport = renderer.getViewport(new Vector4());
    const scissor = renderer.getScissor(new Vector4());
    const test = renderer.getScissorTest();
    const ratio = renderer.getPixelRatio();
    const hidden = scene.children.filter(o => o.visible && o !== view.group && !('isLight' in o));
    try {
      for (const o of hidden) o.visible = false;
      renderer.setViewport(0, 0, w / ratio, h / ratio);
      renderer.setScissor(0, 0, w / ratio, h / ratio);
      renderer.setScissorTest(true);
      renderer.render(scene, overview);
      ctx.drawImage(canvas, 0, canvas.height - h, w, h, 0, 0, 320, 200);
    } finally {
      for (const o of hidden) o.visible = true;
      renderer.setScissorTest(test);
      renderer.setScissor(scissor);
      renderer.setViewport(viewport);
    }
    const session = localStorage.getItem(sessionKey);
    void encodePhoto(small).then((photo) => {
      // A session change clears the picture even when no newer photo was taken.
      if (!photo || mine !== turn || session !== localStorage.getItem(sessionKey)) return;
      localStorage.setItem(key, photo);
      lastLayout = layout;
      globalThis.dispatchEvent?.(new Event(SUITE_PHOTO_EVENT));
    }).catch(() => { /* Full or closed storage, a picture that failed: the old one stays. */ });
  } catch { /* A missing picture must never block travel. */ }
}
