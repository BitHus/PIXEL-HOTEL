// DEV-ONLY (client/three-icons.html; never built): bakes the ICON CHARMS R1 list (fx/iconBakeList.ts) to PNG data URLs.
// Same rig for every icon: the game's ortho camera (yaw 45, pitch 30), a warm key light from the screen's top-left, a soft sky
// hemisphere, no outline, no shadow. Each icon is fitted to its own visible box (centred, FILL of the square) and rendered at 4x,
// then halved twice with smoothing. window.__icons = { [out]: { [size]: url } } (the shipped size plus 128 for the sheet).
// Query: ?only=<substring of out> bakes a subset.
import * as THREE from 'three';
import skillsData from '../../../../shared/data/skills.json';
import { cameraOffset, ISO_PITCH, ISO_YAW0 } from '../core/isoCamera.ts';
import { onFaceSheet } from '../blocks/faceAtlas.ts';
import { fitSquare } from '../thumbs/thumbCache.ts';
import { loadBlockTones } from './seedSkin3d.ts';
import { BLOCK_TYPES, FURNITURE_TYPES, getFurnitureType } from '@pixel-hotel/shared';
import { furnitureModel } from '../models.ts';
import { loadPlaygroundFurniture } from '../models/playgroundFurniture.ts';
import { loadShowpiece, SHOWPIECE_IDS } from '../models/showpieces.ts';
import { loadFish } from './fishModels3d.ts';
import { PLAQUE_ICON_FISH } from './showcaseCharm3d.ts';
import { fatBarrel } from '../models/chunky.ts';
import { iron } from '../models/common.ts';
import { dropFlames } from '../kit.ts';
import { ROD_LEAN } from './toolTiers3d.ts';
import { shapeOf, type Ramp } from './iconCharms3d.ts';
import { HUD_BAKE, HUD_CANDIDATES, HUD_SHAPES } from './hudCharms3d.ts';
import { PACK_BAKE, PACK_EXTRAS, PACK_SHAPES } from './packCharms3d.ts';
import { HUB_BAKE, HUB_SHAPES } from './hubCharms3d.ts';
import { cropProduce } from '../blocks/cropModels3d.ts';
import { seedSack } from './seedSackCharm3d.ts';
import { objectModel, petsReady } from './objectCharms3d.ts';
import { ICON_CROP_BOTTOM, ICON_FRONT, ICON_TURN, bakeList, beerVariants, furnitureReview, iconPitch, surpriseOpenReview, type BakeItem } from './iconBakeList.ts';

const q = new URLSearchParams(location.search);
const ONLY = q.get('only');
/** Share of the square the visible box fills (tools, tabs, skills alike: one size class). */
export const FILL = 0.86;

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setClearColor(0x000000, 0);
renderer.toneMapping = THREE.NoToneMapping;
const scene = new THREE.Scene();
const sky = new THREE.HemisphereLight('#fff4e0', '#5a6988', 1.6);
scene.add(sky);
/** 24 Dec (owner: no warm cast): these sets bake in white light; the others keep the light their shipped icons were made in. */
const NEUTRAL: ReadonlySet<BakeItem['group']> = new Set(['furniture', 'drink', 'dish', 'seedpod'] as const);
const yaw = ISO_YAW0;
const leftDir = new THREE.Vector3(-Math.cos(yaw), 0, Math.sin(yaw));
const toCam = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
const key = new THREE.DirectionalLight('#fff0d8', 2.6);
key.position.copy(leftDir.clone().multiplyScalar(2).add(toCam.clone().multiplyScalar(1.2)).setY(3));
scene.add(key, key.target);
const fill = new THREE.DirectionalLight('#d8e4ff', 0.5);
fill.position.set(Math.cos(yaw) * 2, 0.5, -Math.sin(yaw) * 2 + 1);
scene.add(fill, fill.target);
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
/** The game's own pitch; a model whose top is the read (tables, tubs) is seen from a little higher, a face from lower (iconBakeList ICON_PITCH). */
function aim(pitch: number): void {
  const off = cameraOffset(ISO_YAW0, 20, pitch);
  camera.position.set(off.x, off.y, off.z);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld(true);
}
aim(ISO_PITCH);

const mats = new Map<string, THREE.Material>();
const matOf = (c: string, flat: boolean, shaded = false): THREE.Material => {
  const k = `${c}|${flat}|${shaded}`;
  let m = mats.get(k);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, metalness: 0, flatShading: flat, vertexColors: shaded });
    mats.set(k, m);
  }
  return m;
};

/** The model of one bake item, posed: 'face' things turned to the camera (tools -45 degrees), 'stand' things upright. */
function build(item: BakeItem): THREE.Group {
  // FV4: a crop = its harvested 3D model, a crop seed = the seed sack with that crop leaning on it; same rig and turn as 'stand'
  // ICON AUDIT 4 DEC: an 'obj' item = a whole model built by fx/objectCharms3d.ts (dishes, seed pods, garments ...), same turn as 'stand'
  if (item.obj) {
    const g = new THREE.Group();
    const inner = objectModel(item.obj);
    if (inner) {
      inner.rotation.y = -0.12;
      g.add(inner);
    }
    return g;
  }
  if (item.crop || item.seed) {
    const g = new THREE.Group();
    const inner = item.crop ? cropProduce(item.crop, true) : seedSack(item.seed!, new THREE.Vector3(Math.sin(ISO_YAW0 + 0.12), 0, Math.cos(ISO_YAW0 + 0.12)));
    if (inner) {
      inner.rotation.y = -0.12;
      g.add(inner);
    }
    return g;
  }
  if (item.model) {
    // R10: furniture pictures, seat badges and the favicon are the REAL world model (models.ts), same rig and the same small turn as 'stand'.
    // 'barrel_mark' (FAVICON F6) = the world barrel's own body (chunky.ts fatBarrel) without the tankard on its lid: one bold shape at 16 px.
    let m: THREE.Object3D;
    let turn = ICON_FRONT;
    let flat = false;
    if (item.model === 'barrel_mark') {
      m = new THREE.Group();
      fatBarrel(m, 0, 0, 0, 1, 'oak', iron('dusk'));
    } else {
      const t = getFurnitureType(item.model);
      m = furnitureModel(item.model, t.w, t.d);
      // ICONS R11: a WALL piece (banner, clock, mirror, sign) is turned most of the way to the camera, so its painted face reads at 32 px
      // instead of a thin 45-degree sliver (a small side stays, like the stand pieces).
      if (t.wall) turn = ISO_YAW0 - 0.3;
      if (!t.wall && (t.height ?? 99) <= 6) {
        flat = true;
        turn = t.w >= 2 * t.d ? -0.3 : -0.12; // a long rug runs into depth
      }
      // ICONS R12: a piece whose identifying side is not its +z front (swing sign board, anchor, coins, scarecrow) names its own turn.
      const own = ICON_TURN[item.model];
      if (own !== undefined) turn = own;
    }
    const g = new THREE.Group();
    m.rotation.y = turn;
    g.add(m);
    if (flat) g.rotateOnWorldAxis(new THREE.Vector3(Math.cos(ISO_YAW0), 0, -Math.sin(ISO_YAW0)), 0.55);
    return g;
  }
  const shape = HUD_SHAPES[item.shape] ?? PACK_SHAPES[item.shape] ?? HUB_SHAPES[item.shape] ?? shapeOf(item.shape);
  const k = item.ramp;
  const mono = item.group === 'skill';
  const inner = new THREE.Group();
  for (const p of shape.parts(k)) {
    const c = mono && p.c !== k.d && p.c !== k.m && p.c !== k.l && p.c !== k.a ? k.d : p.c;
    const mesh = new THREE.Mesh(p.geo, matOf(c, p.flat ?? false, p.geo.hasAttribute('color'))); // the tools carry a baked shade (toolGeo.ts)
    if (p.p) mesh.position.set(...p.p);
    if (p.r) mesh.rotation.set(...p.r);
    if (p.s) mesh.scale.set(...p.s);
    inner.add(mesh);
  }
  // 9 Dec: a cover with real models on top of its parts (the Block Seeds pack's pips)
  const extra = PACK_EXTRAS[item.shape];
  if (extra) inner.add(extra(shape.turn ?? 0));
  const g = new THREE.Group();
  if (shape.pose === 'face') {
    const isTool = item.shape.startsWith('weapon_') || ['pickaxe', 'axe', 'shovel', 'sword', 'hammer', 'rod', 'rodcharm', 'net'].includes(item.shape.replace(/_(starter|copper|iron|steel|mithril|merrow|star)$/, ''));
    if (isTool) inner.rotation.z = /^rod(_|$)/.test(item.shape) ? -ROD_LEAN : -Math.PI / 4;
    else if (shape.roll) inner.rotation.z = shape.roll;
    const tilt = new THREE.Group();
    tilt.add(inner);
    tilt.rotation.set(-0.28, 0.42, 0);
    g.quaternion.copy(camera.quaternion);
    g.add(tilt);
  } else {
    inner.rotation.y = (shape.turn ?? 0) - 0.12; // a hair past the game angle: the front face a little wider than the side
    g.add(inner);
  }
  return g;
}

function finish(src: HTMLCanvasElement, size: number): string {
  const half = document.createElement('canvas');
  half.width = half.height = size * 2;
  const hctx = half.getContext('2d')!;
  hctx.imageSmoothingQuality = 'high';
  hctx.drawImage(src, 0, 0, size * 2, size * 2);
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(half, 0, 0, size, size);
  return c.toDataURL('image/png');
}

/** The visible (alpha > 20) box of a 256 px render with the current camera, as two corners in camera view units. */
function alphaBox(): { x: number; y: number }[] | null {
  const W = 256;
  renderer.setSize(W, W, false);
  renderer.render(scene, camera);
  const c = document.createElement('canvas');
  c.width = c.height = W;
  const ctx = c.getContext('2d')!;
  ctx.drawImage(renderer.domElement, 0, 0, W, W);
  const d = ctx.getImageData(0, 0, W, W).data;
  let x0 = W, x1 = -1, y0 = W, y1 = -1;
  for (let y = 0; y < W; y++) {
    for (let x = 0; x < W; x++) {
      if (d[(y * W + x) * 4 + 3]! <= 20) continue;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
  }
  if (x1 < 0) return null;
  const u = (px: number): number => camera.left + (px / W) * (camera.right - camera.left);
  const v = (py: number): number => camera.top - (py / W) * (camera.top - camera.bottom);
  return [{ x: u(x0), y: v(y0) }, { x: u(x1 + 1), y: v(y1 + 1) }];
}

function bake(item: BakeItem): Record<number, string> {
  const white = NEUTRAL.has(item.group);
  sky.color.set(white ? '#f8f8fa' : '#fff4e0');
  key.color.set(white ? '#fbf8f4' : '#fff0d8');
  aim(item.model && item.out.startsWith('sprites/icons/') ? iconPitch(item.model) : ISO_PITCH);
  const g = build(item);
  scene.add(g);
  g.updateMatrixWorld(true);
  const pts: { x: number; y: number }[] = [];
  const v = new THREE.Vector3();
  g.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const p = o.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
      pts.push({ x: v.x, y: v.y });
    }
  });
  const f = fitSquare(pts, 1 / FILL - 1);
  Object.assign(camera, { left: f.cx - f.half, right: f.cx + f.half, top: f.cy + f.half, bottom: f.cy - f.half });
  camera.updateProjectionMatrix();
  // ICONS R11: a world model can draw past its vertices (flame cards, glows: lamp, torch, candles, brazier), so model items are fitted
  // a second time to the PIXELS of a first render: centred, same FILL, never touching the 2 px margin.
  // HUD ICONS R15: the HUD charms too (their discs are held to 0.5 px centring by hudIconCentre.test.ts: pixels, not vertices).
  if (item.model || item.crop || item.seed || item.obj || HUD_BAKE.includes(item)) {
    let box = alphaBox();
    // TP5: CLIP the bottom share of the picture away (trophy plinths: a screen-level cut through the plinth), then fit the rest, so the
    // topper reads bigger and the icon keeps the family frame (centred, 2 px margin)
    const cut = item.model ? ICON_CROP_BOTTOM(item.model) : 0;
    if (box && cut > 0) {
      const yc = box[1]!.y + cut * (box[0]!.y - box[1]!.y);
      const up = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
      renderer.clippingPlanes = [new THREE.Plane(up, -(yc + up.dot(camera.position)))];
      box = alphaBox();
    }
    if (box) {
      const g2 = fitSquare(box, 1 / FILL - 1);
      Object.assign(camera, { left: g2.cx - g2.half, right: g2.cx + g2.half, top: g2.cy + g2.half, bottom: g2.cy - g2.half });
      camera.updateProjectionMatrix();
    }
  }
  const out: Record<number, string> = {};
  for (const size of [item.size, 128]) {
    renderer.setSize(size * 4, size * 4, false);
    renderer.render(scene, camera);
    out[size] = finish(renderer.domElement, size);
  }
  renderer.clippingPlanes = [];
  scene.remove(g);
  if (item.model) {
    dropFlames(g); // world model geometry stays shared with the model cache
    return out;
  }
  g.traverse((o) => {
    if (o instanceof THREE.Mesh) o.geometry.dispose();
  });
  return out;
}

const nodeBranch: Record<string, string> = {};
for (const n of (skillsData as { nodes: { icon: string; branch: string }[] }).nodes) nodeBranch[n.icon] = n.branch;
const SET = q.get('set');
/** ICONS R12 dev: ?set=furnall&ids=a,b bakes only those furniture types. */
const IDS = q.get('ids')?.split(',');
const list = (SET === 'surpriseopen' ? surpriseOpenReview() : SET === 'beer' ? beerVariants() : SET === 'hud' ? [...HUD_BAKE] : SET === 'hudcand' ? [...HUD_CANDIDATES] : SET === 'packs' ? [...PACK_BAKE] : SET === 'hub' ? [...HUB_BAKE] : SET === 'furnall' ? furnitureReview(FURNITURE_TYPES.map((t) => t.id).filter((id) => !IDS || IDS.includes(id))) : bakeList(nodeBranch).filter((it) => !SET || it.group === SET)).filter((it) => !ONLY || it.out.includes(ONLY)).filter((it) => !IDS || SET === 'furnall' || IDS.some((id) => it.out.endsWith('/' + id + '.png'))); // MI: --ids also picks icons of the other sets
await Promise.all([loadPlaygroundFurniture(), petsReady(), ...[...SHOWPIECE_IDS].map(loadShowpiece), loadFish(PLAQUE_ICON_FISH)]);
await new Promise<void>((ok) => onFaceSheet(ok)); // the seeds wear the faces of their blocks
await loadBlockTones(BLOCK_TYPES.map((b) => b.id));
const result: Record<string, Record<number, string>> = {};
for (const it of list) result[it.out] = bake(it);
const show = document.getElementById('show')!;
for (const r of Object.values(result)) {
  const img = document.createElement('img');
  img.src = r[128]!;
  img.width = 64;
  show.append(img);
}
(globalThis as unknown as { __icons: typeof result }).__icons = result;
export type { Ramp };
