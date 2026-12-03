// DEV-ONLY (client/three-icons.html; never built): bakes the ICON CHARMS R1 list (fx/iconBakeList.ts) to PNG data URLs.
// Same rig for every icon: the game's ortho camera (yaw 45, pitch 30), a warm key light from the screen's top-left, a soft sky
// hemisphere, no outline, no shadow. Each icon is fitted to its own visible box (centred, FILL of the square) and rendered at 4x,
// then halved twice with smoothing. window.__icons = { [out]: { [size]: url } } (the shipped size plus 128 for the sheet).
// Query: ?only=<substring of out> bakes a subset.
import * as THREE from 'three';
import skillsData from '../../../../shared/data/skills.json';
import { cameraOffset, ISO_PITCH, ISO_YAW0 } from '../core/isoCamera.ts';
import { fitSquare } from '../thumbs/thumbCache.ts';
import { getFurnitureType } from '@pixel-hotel/shared';
import { furnitureModel } from '../models.ts';
import { fatBarrel } from '../models/chunky.ts';
import { iron } from '../models/common.ts';
import { dropFlames } from '../kit.ts';
import { shapeOf, type Ramp } from './iconCharms3d.ts';
import { bakeList, beerVariants, type BakeItem } from './iconBakeList.ts';

const q = new URLSearchParams(location.search);
const ONLY = q.get('only');
/** Share of the square the visible box fills (tools, tabs, skills alike: one size class). */
export const FILL = 0.86;

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setClearColor(0x000000, 0);
renderer.toneMapping = THREE.NoToneMapping;
const scene = new THREE.Scene();
scene.add(new THREE.HemisphereLight('#fff4e0', '#5a6988', 1.6));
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
const off = cameraOffset(ISO_YAW0, 20, ISO_PITCH);
camera.position.set(off.x, off.y, off.z);
camera.lookAt(0, 0, 0);
camera.updateMatrixWorld(true);

const mats = new Map<string, THREE.Material>();
const matOf = (c: string, flat: boolean): THREE.Material => {
  const k = `${c}|${flat}`;
  let m = mats.get(k);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, metalness: 0, flatShading: flat });
    mats.set(k, m);
  }
  return m;
};

/** The model of one bake item, posed: 'face' things turned to the camera (tools -45 degrees), 'stand' things upright. */
function build(item: BakeItem): THREE.Group {
  if (item.model) {
    // R10: furniture pictures, seat badges and the favicon are the REAL world model (models.ts), same rig and the same small turn as 'stand'.
    // 'barrel_mark' (FAVICON F6) = the world barrel's own body (chunky.ts fatBarrel) without the tankard on its lid: one bold shape at 16 px.
    let m: THREE.Object3D;
    if (item.model === 'barrel_mark') {
      m = new THREE.Group();
      fatBarrel(m, 0, 0, 0, 1, 'oak', iron('dusk'));
    } else {
      const t = getFurnitureType(item.model);
      m = furnitureModel(item.model, t.w, t.d);
    }
    const g = new THREE.Group();
    m.rotation.y = -0.12;
    g.add(m);
    return g;
  }
  const shape = shapeOf(item.shape);
  const k = item.ramp;
  const mono = item.group === 'skill';
  const inner = new THREE.Group();
  for (const p of shape.parts(k)) {
    const c = mono && p.c !== k.d && p.c !== k.m && p.c !== k.l && p.c !== k.a ? k.d : p.c;
    const mesh = new THREE.Mesh(p.geo, matOf(c, p.flat ?? false));
    if (p.p) mesh.position.set(...p.p);
    if (p.r) mesh.rotation.set(...p.r);
    if (p.s) mesh.scale.set(...p.s);
    inner.add(mesh);
  }
  const g = new THREE.Group();
  if (shape.pose === 'face') {
    const isTool = ['pickaxe', 'axe', 'shovel', 'sword', 'hammer', 'rod', 'rodcharm'].includes(item.shape);
    if (isTool) inner.rotation.z = -Math.PI / 4;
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

function bake(item: BakeItem): Record<number, string> {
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
  const out: Record<number, string> = {};
  for (const size of [item.size, 128]) {
    renderer.setSize(size * 4, size * 4, false);
    renderer.render(scene, camera);
    out[size] = finish(renderer.domElement, size);
  }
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
const list = (SET === 'beer' ? beerVariants() : bakeList(nodeBranch).filter((it) => !SET || it.group === SET)).filter((it) => !ONLY || it.out.includes(ONLY));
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
