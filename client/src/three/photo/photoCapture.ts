// I4 PHOTO MODE: the render side. Every scene (room, land, square) draws through renderer.render, so one wrapper (like the door push's)
// remembers the last scene + camera on screen, swaps in a framing preset's camera while the photo overlay is open, and a shot re-draws
// that same scene at PHOTO_SCALE x into a 2D canvas (copied in the same task as the draw, so no preserveDrawingBuffer cost on every
// frame), then puts the pixel ratio back. The caption card is drawn on the 2D canvas. No rules here (presets: shared/src/photoMode.ts).
import * as THREE from 'three';
import { photoPose, photoSize, type PhotoPreset } from '@pixel-hotel/shared';
import { ISO_DISTANCE } from '../core/isoCamera.ts';

export interface PhotoCapture {
  /** The overlay opened / closed: presets swap the camera only while it is open (closing goes back to the live view). */
  open(on: boolean): void;
  setPreset(p: PhotoPreset): void;
  readonly preset: PhotoPreset;
  /** True once a scene has been drawn (a shot needs one). */
  readonly ready: boolean;
  /** Renders the shot; `caption` = the full card text (shared photoCaption) or null for none. */
  shoot(opts: { caption: string | null; pixel: boolean }): Promise<{ blob: Blob; w: number; h: number } | null>;
}

const proxy = new THREE.OrthographicCamera();
const live = new THREE.Vector3();
const dir = new THREE.Vector3();

/** The preset camera for `cam` (an orthographic iso camera), or `cam` itself for 'current' or any other camera type. */
function presetCamera(cam: THREE.Camera, preset: PhotoPreset): THREE.Camera {
  if (preset === 'current' || !(cam instanceof THREE.OrthographicCamera)) return cam;
  cam.updateMatrixWorld();
  cam.getWorldPosition(live);
  cam.getWorldDirection(dir);
  const at = live.clone().addScaledVector(dir, ISO_DISTANCE);
  const p = photoPose(preset, { pos: { x: live.x, y: live.y, z: live.z }, at: { x: at.x, y: at.y, z: at.z }, zoom: cam.zoom });
  proxy.copy(cam, false);
  proxy.up.set(p.up.x, p.up.y, p.up.z);
  proxy.position.set(p.pos.x, p.pos.y, p.pos.z);
  proxy.zoom = p.zoom;
  proxy.lookAt(p.at.x, p.at.y, p.at.z);
  proxy.updateProjectionMatrix();
  proxy.updateMatrixWorld();
  return proxy;
}

function drawCard(ctx: CanvasRenderingContext2D, w: number, h: number, text: string): void {
  const u = Math.max(1, Math.round(Math.min(w, h) / 360)); // one design px at 360 wide
  const font = getComputedStyle(document.body).fontFamily || 'sans-serif';
  const size = 14 * u;
  ctx.font = `${size}px ${font}`;
  const padX = 12 * u;
  const cardW = Math.ceil(ctx.measureText(text).width) + padX * 2;
  const cardH = size + 16 * u;
  const x = 12 * u;
  const y = h - cardH - 12 * u;
  ctx.fillStyle = 'rgba(24, 16, 12, 0.78)';
  ctx.beginPath();
  ctx.roundRect(x, y, cardW, cardH, 8 * u);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 214, 140, 0.7)';
  ctx.lineWidth = Math.max(1, u);
  ctx.stroke();
  ctx.fillStyle = '#fff1d6';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + padX, y + cardH / 2 + u);
}

export function createPhotoCapture(renderer: THREE.WebGLRenderer): PhotoCapture {
  let preset: PhotoPreset = 'current';
  let active = false;
  let lastScene: THREE.Object3D | null = null;
  let lastCam: THREE.Camera | null = null;
  const draw = renderer.render.bind(renderer);
  renderer.render = (scene: THREE.Object3D, camera: THREE.Camera): void => {
    if (renderer.getRenderTarget() !== null || !active) {
      if (renderer.getRenderTarget() === null) {
        lastScene = scene;
        lastCam = camera;
      }
      draw(scene, camera);
      return;
    }
    const cam = presetCamera(camera, preset);
    lastScene = scene;
    lastCam = cam;
    draw(scene, cam);
  };
  return {
    open(on) {
      active = on;
      if (!on) preset = 'current';
    },
    setPreset(p) {
      preset = p;
    },
    get preset() {
      return preset;
    },
    get ready() {
      return lastScene !== null && lastCam !== null;
    },
    async shoot({ caption, pixel }) {
      if (!lastScene || !lastCam) return null;
      const css = renderer.getSize(new THREE.Vector2());
      const size = photoSize(css.x, css.y);
      const prev = renderer.getPixelRatio();
      const out = document.createElement('canvas');
      out.width = size.w;
      out.height = size.h;
      const ctx = out.getContext('2d');
      if (!ctx) return null;
      try {
        // The chunky pixel look keeps its low resolution (scaled up without smoothing); else the real 2x render.
        if (!pixel) renderer.setPixelRatio(size.ratio);
        draw(lastScene, lastCam);
        ctx.imageSmoothingEnabled = !pixel;
        ctx.drawImage(renderer.domElement, 0, 0, size.w, size.h);
      } finally {
        renderer.setPixelRatio(prev);
        draw(lastScene, lastCam); // the screen gets its normal frame back at once
      }
      if (caption !== null) drawCard(ctx, size.w, size.h, caption);
      const blob = await new Promise<Blob | null>((res) => out.toBlob(res, 'image/png'));
      return blob ? { blob, w: size.w, h: size.h } : null;
    },
  };
}
