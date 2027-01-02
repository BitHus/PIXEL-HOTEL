// 3D character maker: small pictures of a clothing choice ON the avatar (pick by looking): the figure rendered once per
// look and crop into a data URL, cached. One small offscreen renderer, made on first use and freed by disposeThumbs().
import * as THREE from 'three';
import { DOLL_LIGHT } from '../core/dollLight.ts';
import type { AvatarLook } from '@pixel-hotel/shared';
import { Character } from '../character.ts';
import { lookKey, lookOf, type Look } from '../people/look3d.ts';

import { type Crop, cropFor, THUMB_YAW } from './thumbCrops.ts';

export type { Crop };
const SIZE = 96;
let sizeNow = SIZE;

let r: { renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.OrthographicCamera } | null = null;

/** Map iteration starts with the least recently viewed picture. Images already on screen keep their own src. */
export class ThumbCache {
  private readonly urls = new Map<string, string>();
  constructor(private readonly limit: number) {}

  get(key: string): string | undefined {
    const url = this.urls.get(key);
    if (url !== undefined) this.set(key, url);
    return url;
  }

  set(key: string, url: string): void {
    this.urls.delete(key);
    this.urls.set(key, url);
    if (this.urls.size > this.limit) this.urls.delete(this.urls.keys().next().value!);
  }
}

const cache = new ThumbCache(200);

function setup(): NonNullable<typeof r> {
  if (r) return r;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(SIZE, SIZE, false);
  sizeNow = SIZE;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(DOLL_LIGHT.sky, DOLL_LIGHT.ground, 1.7));
  const key = new THREE.DirectionalLight(DOLL_LIGHT.key, 2.4);
  key.position.set(-2, 3, 4);
  scene.add(key);
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 30);
  r = { renderer, scene, camera };
  return r;
}

const keyOf = (l: Look, crop: Crop, yaw: number, px: number): string => `${lookKey(l)}#${crop}${yaw === THUMB_YAW ? '' : `@${yaw.toFixed(2)}`}${px === SIZE ? '' : `*${px}`}`;

/** The picture if it was made before (nothing is drawn). */
export const madeThumb = (look: AvatarLook, crop: Crop, yaw = THUMB_YAW, px = SIZE): string | undefined => cache.get(keyOf(lookOf(look), crop, yaw, px));

/** A data URL of the look seen from the front-left, cropped to the part that matters for the choice (`px` = the picture's side). */
export function thumbOf(look: AvatarLook, crop: Crop, yaw = THUMB_YAW, px = SIZE): string {
  return thumbOfLook(lookOf(look), crop, yaw, px);
}

/** The same picture for a ready 3D look (an NPC role: the castle square's seller portraits). */
export function thumbOfLook(l: Look, crop: Crop, yaw = THUMB_YAW, px = SIZE): string {
  const k = keyOf(l, crop, yaw, px);
  const hit = cache.get(k);
  if (hit) return hit;
  const { renderer, scene, camera } = setup();
  if (sizeNow !== px) renderer.setSize((sizeNow = px), px, false);
  const c = new Character(l, { x: 0, y: 0 }, 0, 3);
  // WINGS 10 DEC: yaw = the piece's own view (thumbCrops.ts pieceView: back pieces from behind over the shoulder)
  c.face(yaw);
  c.root.rotation.y = yaw;
  c.update(1, 0);
  c.root.rotation.y = yaw;
  scene.add(c.root);
  // The crop follows the chosen figure (doll or the old body): fixed numbers cut the doll's face in half (owner bug 2 Dec).
  const { y, h } = cropFor(crop);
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

/** Makes doll pictures one a frame: a page full of them never holds the game still. */
export class ThumbQueue {
  private jobs: { img: HTMLImageElement; make: () => string }[] = [];
  private frame = 0;
  /** `idle`: everything asked for is made. */
  constructor(private readonly idle: () => void = () => {}) {}

  add(img: HTMLImageElement, make: () => string): void {
    this.jobs.push({ img, make });
    this.frame ||= requestAnimationFrame(this.step);
  }

  /** What is still waiting is no longer wanted. */
  clear(): void {
    this.jobs = [];
  }

  private readonly step = (): void => {
    this.frame = 0;
    const job = this.jobs.shift();
    if (!job) return this.idle();
    if (job.img.isConnected) job.img.src = job.make();
    this.frame = requestAnimationFrame(this.step);
  };
}

/** Frees the offscreen renderer (the pictures stay cached). */
export function disposeThumbs(): void {
  if (!r) return;
  r.renderer.dispose();
  r.renderer.forceContextLoss();
  r = null;
}
