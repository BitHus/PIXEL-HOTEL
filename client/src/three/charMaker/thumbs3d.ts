// 3D character maker: small pictures of a clothing choice ON the avatar (pick by looking): the figure rendered once per
// look and crop into a data URL, cached. One small offscreen renderer, made on first use and freed by disposeThumbs().
import * as THREE from 'three';
import type { AvatarLook } from '@pixel-hotel/shared';
import { Character } from '../character.ts';
import { lookKey, lookOf } from '../people/look3d.ts';

export type Crop = 'head' | 'body' | 'legs' | 'full';

/** Centre height and view height (units) per crop. */
const CROPS: Record<Crop, { y: number; h: number }> = {
  head: { y: 1.18, h: 0.9 },
  body: { y: 0.74, h: 0.95 },
  legs: { y: 0.3, h: 0.8 },
  full: { y: 0.78, h: 1.8 },
};
const SIZE = 96;

let r: { renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.OrthographicCamera } | null = null;
const cache = new Map<string, string>();

function setup(): NonNullable<typeof r> {
  if (r) return r;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(SIZE, SIZE, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight('#fff1d6', '#4a2a2a', 1.7));
  const key = new THREE.DirectionalLight('#ffe2b0', 2.4);
  key.position.set(-2, 3, 4);
  scene.add(key);
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 30);
  r = { renderer, scene, camera };
  return r;
}

/** A data URL of the look seen from the front-left, cropped to the part that matters for the choice. */
export function thumbOf(look: AvatarLook, crop: Crop): string {
  const l = lookOf(look);
  const k = `${lookKey(l)}#${crop}`;
  const hit = cache.get(k);
  if (hit) return hit;
  const { renderer, scene, camera } = setup();
  const c = new Character(l, { x: 0, y: 0 }, 0, 3);
  c.root.rotation.y = -0.45;
  c.update(1, 0);
  c.root.rotation.y = -0.45;
  scene.add(c.root);
  const { y, h } = CROPS[crop];
  Object.assign(camera, { left: -h / 2, right: h / 2, top: h / 2, bottom: -h / 2 });
  camera.position.set(0, y + 0.6, 6);
  camera.lookAt(0, y, 0);
  camera.updateProjectionMatrix();
  renderer.render(scene, camera);
  const url = renderer.domElement.toDataURL('image/png');
  scene.remove(c.root);
  c.dispose();
  cache.set(k, url);
  return url;
}

/** Frees the offscreen renderer (the pictures stay cached). */
export function disposeThumbs(): void {
  if (!r) return;
  r.renderer.dispose();
  r.renderer.forceContextLoss();
  r = null;
}
