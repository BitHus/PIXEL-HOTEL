// THUMBS 3D: renders a furniture type's REAL 3D model (models.ts furnitureModel) into a small transparent PNG data URL, seen with the
// game's camera angle (orthographic, yaw ISO_YAW0 45 degrees, pitch ISO_PITCH 30 degrees down), no podium, no shadow disc, a soft key light
// from the screen's top-left. ONE shared offscreen WebGL renderer, made on first use and freed after THUMB_IDLE_MS without a render
// (phones have few WebGL contexts). The pictures themselves are cached by thumbCache.ts.
import * as THREE from 'three';
import { DOLL_LIGHT } from '../core/dollLight.ts';
import { getFurnitureType } from '@pixel-hotel/shared';
import { dropFlames } from '../kit.ts';
import { furnitureModel, HAND_MADE } from '../models.ts';
import { cameraOffset, ISO_PITCH, ISO_YAW0 } from '../core/isoCamera.ts';
import { fitSquare, type ThumbSize } from './thumbCache.ts';

/** Free the offscreen renderer after this long without a thumbnail. */
export const THUMB_IDLE_MS = 8000;

let r: { renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.OrthographicCamera; size: number } | null = null;
let idle: ReturnType<typeof setTimeout> | null = null;

function setup(): NonNullable<typeof r> {
  if (r) return r;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(1);
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(DOLL_LIGHT.sky, DOLL_LIGHT.ground, 1.6));
  // Key light from the screen's top-left: camera right = (cos yaw, 0, -sin yaw), so screen-left + toward the camera + up.
  const yaw = ISO_YAW0;
  const left = new THREE.Vector3(-Math.cos(yaw), 0, Math.sin(yaw));
  const toCam = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
  const key = new THREE.DirectionalLight(DOLL_LIGHT.key, 2.2);
  key.position.copy(left.multiplyScalar(2).add(toCam.multiplyScalar(1.4))).setY(3.2);
  scene.add(key, key.target);
  const fill = new THREE.DirectionalLight('#cfe0ff', 0.35); // a faint cool fill from the right so the dark side keeps its shape
  fill.position.set(Math.cos(yaw) * 2, 1, -Math.sin(yaw) * 2);
  scene.add(fill, fill.target);
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  r = { renderer, scene, camera, size: 0 };
  return r;
}

function armIdle(): void {
  if (idle) clearTimeout(idle);
  idle = setTimeout(disposeThumbRenderer, THUMB_IDLE_MS);
}

/** True when the type (or the type it reuses, modelOf) has a hand-made 3D model; boxes-only types keep their old icon. */
export function hasRealModel(typeId: string): boolean {
  if (HAND_MADE[typeId]) return true;
  try {
    const of = getFurnitureType(typeId).modelOf;
    return !!of && !!HAND_MADE[of];
  } catch {
    return false;
  }
}

const corners = Array.from({ length: 8 }, () => new THREE.Vector3());

/** Renders one thumbnail; null when there is no WebGL or the type is unknown. */
export function renderFurnitureThumb(typeId: string, size: ThumbSize): string | null {
  let type;
  try {
    type = getFurnitureType(typeId);
  } catch {
    return null;
  }
  const s = setup();
  if (s.size !== size) {
    s.renderer.setSize(size, size, false);
    s.size = size;
  }
  const g = furnitureModel(typeId, type.w, type.d);
  s.scene.add(g);
  g.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(g, true);
  const mid = box.getCenter(new THREE.Vector3());
  const off = cameraOffset(ISO_YAW0, 20, ISO_PITCH);
  const cam = s.camera;
  cam.position.set(mid.x + off.x, mid.y + off.y, mid.z + off.z);
  cam.lookAt(mid);
  cam.updateMatrixWorld(true);
  const pts: { x: number; y: number }[] = [];
  let i = 0;
  for (const x of [box.min.x, box.max.x])
    for (const y of [box.min.y, box.max.y])
      for (const z of [box.min.z, box.max.z]) {
        const v = corners[i++]!.set(x, y, z).applyMatrix4(cam.matrixWorldInverse);
        pts.push({ x: v.x, y: v.y });
      }
  const f = fitSquare(pts, 0.06);
  Object.assign(cam, { left: f.cx - f.half, right: f.cx + f.half, top: f.cy + f.half, bottom: f.cy - f.half });
  cam.updateProjectionMatrix();
  let url: string | null = null;
  try {
    s.renderer.render(s.scene, cam);
    url = s.renderer.domElement.toDataURL('image/png');
  } finally {
    s.scene.remove(g);
    dropFlames(g); // the clone's flames leave kit's flicker list (geometry and materials stay shared with the game)
    armIdle();
  }
  return url;
}

/** Frees the offscreen renderer (the cached pictures stay). */
export function disposeThumbRenderer(): void {
  if (idle) clearTimeout(idle);
  idle = null;
  if (!r) return;
  r.renderer.dispose();
  r.renderer.forceContextLoss();
  r = null;
}
