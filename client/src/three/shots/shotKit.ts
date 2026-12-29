// Shared by model-shot and anim-shot (dev only): the REAL lights of the places (core/stage.ts, crypt/cryptLook.ts), a neutral studio, the
// orthographic camera and a sheet to draw tiles on. Studio light flatters, so the tools always show the place's own light beside it.
import * as THREE from 'three';
import { SHADOW_ONLY_LAYER } from '../room/mergeStatic.ts';
import { FLOOR_MOODS } from '@pixel-hotel/shared';
import { CRYPT_LOOK } from '../crypt/cryptLook.ts';
import { hex } from '../kit.ts';
import { lookFor, styleMaterial } from '../room/styleLooks.ts';
import { addLamps, createStage } from '../core/stage.ts';
import { ISO_VIEW_H } from '../core/isoCamera.ts';

export type LightId = 'studio' | 'rake' | 'tavern' | 'day' | 'crypt';
export const LIGHT_NAMES: Readonly<Record<LightId, string>> = { studio: 'neutraal', rake: 'scheerlicht', tavern: 'herberg, avond', day: 'buiten, dag', crypt: 'crypte' };

/** Everything stands in the middle of a room the size of the tavern (18 x 16), so its three lamps hang where they do in the game (fire lit). */
const ROOM = { w: 18, d: 16 };
export const SPOT = new THREE.Vector3(ROOM.w / 2, 0, ROOM.d / 2);
/** CSS px per world unit on a phone of 360 x 780 at zoom 1. The tavern opens at about 0.7. */
export const PHONE_PPU = 780 / ISO_VIEW_H;

const host = document.createElement('div');
host.style.display = 'none';
document.body.append(host);
const stage = createStage(host, SPOT.clone());
addLamps(stage, ROOM.w, ROOM.d);
// No frame-time probe and no shadow gate here: one steady quality, the shadow drawn for every picture.
stage.scene.onBeforeRender = () => {};
stage.scene.onAfterRender = () => {};
export const renderer = stage.renderer;
renderer.shadowMap.autoUpdate = true;

function floor(style: string): THREE.Mesh {
  const g = new THREE.PlaneGeometry(24, 24).rotateX(-Math.PI / 2);
  const uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 12, uv.getY(i) * 12); // two cells per texture, like world.ts
  const m = new THREE.Mesh(g, styleMaterial('floor', lookFor('floor', style, 'shop')));
  m.receiveShadow = true;
  m.position.set(SPOT.x, -0.002, SPOT.z);
  return m;
}
const floors = { tavern: floor('bare'), day: floor('grass'), crypt: floor('crypt_flagstones') };

const crypt = new THREE.Scene();
{
  const mood = FLOOR_MOODS[0]!;
  crypt.background = new THREE.Color(mood.fog);
  const moon = new THREE.DirectionalLight('#b9b8d0', CRYPT_LOOK.moon);
  moon.position.set(SPOT.x - 4, 10, SPOT.z - 2);
  moon.target.position.copy(SPOT);
  // The player's torch, a step in front of the model.
  const torch = new THREE.PointLight(hex('orange'), CRYPT_LOOK.torch, CRYPT_LOOK.torchReach, 1.7);
  torch.position.set(SPOT.x + 0.9, 1.3, SPOT.z + 1.5);
  crypt.add(new THREE.HemisphereLight(mood.sky, mood.ground, CRYPT_LOOK.hemi * mood.hemi), moon, moon.target, torch);
}
const studio = new THREE.Scene();
studio.background = new THREE.Color('#c9cdd2');
const key = new THREE.DirectionalLight('#ffffff', 2.2);
const sky = new THREE.HemisphereLight('#ffffff', '#8d9096', 1.7);
key.castShadow = true;
key.shadow.camera.layers.enable(SHADOW_ONLY_LAYER); // the dolls' light shadow twins (people/blocky/dollShadow.ts)
key.shadow.mapSize.set(1024, 1024);
key.shadow.bias = -0.0006;
key.shadow.normalBias = 0.02;
Object.assign(key.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3 });
studio.add(sky, key, key.target);
/** One even light: what you see is the plain colour of the thing. */
const flat = new THREE.Scene();
flat.add(new THREE.AmbientLight('#ffffff', Math.PI));

export const clay = new THREE.MeshStandardMaterial({ color: '#b9b4ab', roughness: 0.85 });
const white = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false });

export interface View {
  /** 0 = from the front (+z), pi / 2 = from its left side (+x), pi = the back. */
  yaw: number;
  pitch: number;
  centre: THREE.Vector3;
  /** World units from the middle to the top edge of the tile. */
  half: number;
}
export interface TileOpts { light: LightId | 'flat' | 'mask'; clay?: boolean; /** Where the raking light comes from, seen from the camera. */ rake?: 'left' | 'top'; floor?: boolean; supersample?: number; background?: string }

const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
function aim(v: View, aspect: number): void {
  const d = new THREE.Vector3(Math.sin(v.yaw) * Math.cos(v.pitch), Math.sin(v.pitch), Math.cos(v.yaw) * Math.cos(v.pitch));
  camera.position.copy(v.centre).addScaledVector(d, 60);
  camera.lookAt(v.centre);
  Object.assign(camera, { left: -v.half * aspect, right: v.half * aspect, top: v.half, bottom: -v.half });
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
}

/** Renders `root` (standing on SPOT) and gives the picture back on a canvas of its own. */
export function tile(root: THREE.Object3D, v: View, w: number, h: number, o: TileOpts): HTMLCanvasElement {
  const scene = o.light === 'mask' || o.light === 'flat' ? flat : o.light === 'crypt' ? crypt : o.light === 'tavern' || o.light === 'day' ? stage.scene : studio;
  const game = scene === stage.scene || scene === crypt;
  renderer.toneMapping = game ? THREE.ACESFilmicToneMapping : THREE.NoToneMapping;
  if (scene === stage.scene) {
    stage.setNight(o.light === 'tavern');
    for (const l of scene.children) if (l instanceof THREE.PointLight) l.visible = o.light === 'tavern';
  } else if (scene === crypt) renderer.toneMappingExposure = 1.25;
  if (scene === studio) {
    const right = new THREE.Vector3(Math.cos(v.yaw), 0, -Math.sin(v.yaw));
    const front = new THREE.Vector3(Math.sin(v.yaw), 0, Math.cos(v.yaw));
    const dir = o.rake === 'left' ? right.multiplyScalar(-1).addScaledVector(front, 0.16).setY(0.12) : o.rake === 'top' ? new THREE.Vector3(0, 1, 0).addScaledVector(front, 0.16) : right.multiplyScalar(-0.7).addScaledVector(front, 0.7).setY(1.2);
    key.position.copy(SPOT).addScaledVector(dir.normalize(), 20);
    key.target.position.copy(SPOT);
    key.intensity = o.rake ? 4 : 2.2;
    sky.intensity = o.rake ? 0.35 : 1.7;
  }
  const back = scene.background;
  if (scene === flat) scene.background = new THREE.Color(o.background ?? '#000000');
  scene.overrideMaterial = o.light === 'mask' ? white : o.clay ? clay : null;
  const ground = o.floor === false || !game ? null : floors[o.light as 'tavern' | 'day' | 'crypt'];
  if (ground) scene.add(ground);
  const parent = root.parent;
  scene.add(root);
  aim(v, w / h);
  const ss = o.supersample ?? 2;
  renderer.setPixelRatio(1);
  renderer.setSize(w * ss, h * ss, false);
  renderer.render(scene, camera);
  const c = canvas(w, h);
  const g = c.getContext('2d')!;
  g.imageSmoothingQuality = 'high';
  g.drawImage(renderer.domElement, 0, 0, w, h);
  scene.overrideMaterial = null;
  scene.background = back;
  if (ground) scene.remove(ground);
  scene.remove(root);
  parent?.add(root);
  return c;
}

/** Triangles and draw calls the card really gets for this thing alone. */
export function cost(root: THREE.Object3D, v: View): { tris: number; calls: number } {
  tile(root, v, 64, 64, { light: 'flat', supersample: 1 });
  return { tris: renderer.info.render.triangles, calls: renderer.info.render.calls };
}

export function canvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}
export async function picture(url: string): Promise<HTMLImageElement> {
  const i = new Image();
  i.src = url;
  await i.decode();
  return i;
}

export const GOOD = '#8fd16a';
export const WARN = '#ffb347';
export const BAD = '#ff6b6b';
export interface Line { text: string; color?: string }

/** The sheet: dark paper, tiles with a small caption. */
export class Sheet {
  readonly c: HTMLCanvasElement;
  readonly g: CanvasRenderingContext2D;
  constructor(w: number, h: number) {
    this.c = canvas(w, h);
    this.g = this.c.getContext('2d')!;
    this.g.fillStyle = '#1d2030';
    this.g.fillRect(0, 0, w, h);
  }
  put(img: CanvasImageSource, x: number, y: number, caption = '', color = '#fff6e0'): void {
    this.g.drawImage(img, x, y);
    if (caption) this.text(caption, x + 6, y + 16, color, 13, true);
  }
  text(s: string, x: number, y: number, color = '#fff6e0', size = 14, halo = false): void {
    this.g.font = `600 ${size}px system-ui, sans-serif`;
    if (halo) {
      this.g.lineWidth = 3;
      this.g.strokeStyle = '#000b';
      this.g.strokeText(s, x, y);
    }
    this.g.fillStyle = color;
    this.g.fillText(s, x, y);
  }
  /** Lines under each other, wrapped to `w`; returns the y after the last one. */
  lines(list: readonly Line[], x: number, y: number, w: number, size = 14): number {
    this.g.font = `600 ${size}px system-ui, sans-serif`;
    for (const l of list) {
      let row = '';
      for (const word of l.text.split(' ')) {
        if (row && this.g.measureText(`${row} ${word}`).width > w) {
          this.text(row, x, y, l.color, size);
          y += size * 1.35;
          row = `   ${word}`;
        } else row = row ? `${row} ${word}` : word;
      }
      this.text(row, x, y, l.color, size);
      y += size * 1.35;
    }
    return y;
  }
  url(): string {
    return this.c.toDataURL('image/png');
  }
}
