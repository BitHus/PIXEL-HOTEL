// DEV-ONLY (client/three-gems.html; never built): GEM BLOCKS 19 DEC gallery. Shows the gem family (gemLooks.ts GEM_LOOKS) as real block
// cubes with the game's materials and the live shimmer, at phone scale (zoom 1 on a 780 px tall phone: ISO_VIEW_H units per screen height),
// a small wall of each (the jewels read as separate stones), the flat 32 faces at 4x, and BEFORE / AFTER of the precious blocks that now
// wear the cut. URL: ?rank=common|rare|ultra_rare|legendary (the rank the family is shown at, default ultra_rare), ?t=<s> freezes the clock
// at t (sheet shots), ?reduced=1 parks the shimmer. window.__gemGallery = { ready: true } once drawn.
import * as THREE from 'three';
import { getBlockType, type Rank } from '@pixel-hotel/shared';
import { cameraOffset, ISO_PITCH, ISO_VIEW_H, ISO_YAW0 } from '../core/isoCamera.ts';
import { BLOCK_H, BLOCK_W } from './blockLayout.ts';
import { BLOCK_LOOK_DATA, makeLook, type BlockLook, type BlockLookEntry } from './blockLooks.ts';
import { lookMaterials } from './blocks3d.ts';
import { lookFaces } from './blockTextures.ts';
import { GEM_KINDS, GEM_LOOKS } from './gemLooks.ts';
import { updateGemShimmer } from './gemShimmer3d.ts';

const q = new URLSearchParams(location.search);
const RANK = (['common', 'rare', 'ultra_rare', 'legendary'].includes(q.get('rank') ?? '') ? q.get('rank') : 'ultra_rare') as Rank;
const FREEZE = q.get('t');
const REDUCED = q.get('reduced') === '1';
const PRECIOUS = ['hearthstar', 'moonwell', 'sunstone', 'starcore', 'tidestone', 'amber_block', 'quartz', 'rime', 'gilt'];

/** Phone scale: css px per world unit at zoom 1 on a 780 px tall phone. */
const PX_PER_UNIT = 780 / ISO_VIEW_H;
const CELL = 96;

const gemLook = (k: (typeof GEM_KINDS)[number]): BlockLook => makeLook(`gem_${k}`, k, [], k === 'prism' ? 'legendary' : RANK, GEM_LOOKS[k] as BlockLookEntry);
function preciousLook(id: string, before: boolean): BlockLook {
  const t = getBlockType(id);
  const e = { ...(BLOCK_LOOK_DATA[id] ?? {}) };
  if (before) delete e.gem;
  return makeLook(id, t.name, t.icon.colors, t.rank, e);
}

const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setScissorTest(true);
document.getElementById('gl')!.appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.add(new THREE.HemisphereLight('#fff4e0', '#3a4466', 1.1));
const sun = new THREE.DirectionalLight('#fff1d6', 2.0);
sun.position.set(-4, 8, 3);
scene.add(sun);

const off = cameraOffset(ISO_YAW0, 20, ISO_PITCH);
function camFor(w: number, h: number): THREE.OrthographicCamera {
  const hw = w / 2 / PX_PER_UNIT;
  const hh = h / 2 / PX_PER_UNIT;
  const c = new THREE.OrthographicCamera(-hw, hw, hh, -hh, 0.1, 100);
  c.position.set(off.x, off.y + 0.35, off.z);
  c.lookAt(0, 0.35, 0);
  c.updateMatrixWorld(true);
  return c;
}

interface Cell { x: number; y: number; w: number; h: number; group: THREE.Group; cam: THREE.OrthographicCamera; }
const cells: Cell[] = [];
const geo = new THREE.BoxGeometry(BLOCK_W, BLOCK_H, BLOCK_W);

function cube(look: BlockLook, x = 0, y = 0, z = 0): THREE.Mesh {
  const m = new THREE.Mesh(geo, lookMaterials(look));
  m.position.set(x, y + BLOCK_H / 2, z);
  return m;
}

const ui = document.getElementById('ui')!;
function label(text: string, x: number, y: number, w: number, cls = ''): void {
  const d = document.createElement('div');
  d.className = `lab ${cls}`;
  d.textContent = text;
  Object.assign(d.style, { left: `${x}px`, top: `${y}px`, width: `${w}px` });
  ui.appendChild(d);
}
function addCell(x: number, y: number, w: number, h: number, objs: THREE.Object3D[]): void {
  const group = new THREE.Group();
  for (const o of objs) group.add(o);
  cells.push({ x, y, w, h, group, cam: camFor(w, h) });
}
function faceCanvas(look: BlockLook, x: number, y: number, scale: number): void {
  const src = lookFaces(look).side.image as HTMLCanvasElement;
  const c = document.createElement('canvas');
  c.width = c.height = 32 * scale;
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  g.drawImage(src, 0, 0, 32 * scale, 32 * scale);
  c.className = 'face';
  Object.assign(c.style, { left: `${x}px`, top: `${y}px` });
  ui.appendChild(c);
}

const W = 1040;
let y = 8;
label(`GEM BLOCKS 19 DEC: our gem family at phone scale (zoom 1, 780 px tall phone); family shown as ${RANK}, prism = legendary`, 8, y, W - 16, 'head');
y += 26;
// Row 1: one cube of each gem + its name
GEM_KINDS.forEach((k, i) => {
  addCell(8 + i * (CELL + 52), y, CELL + 44, CELL, [cube(gemLook(k))]);
  label(k, 8 + i * (CELL + 52), y + CELL, CELL + 44);
});
y += CELL + 22;
// Row 2: a small wall of each (2 x 2 + one on top) so the notches between jewels show
GEM_KINDS.forEach((k, i) => {
  const l = gemLook(k);
  const objs = [cube(l, -0.48, 0, 0.48), cube(l, 0.48, 0, -0.48), cube(l, 0.48, 0, 0.48), cube(l, -0.48, 0, -0.48), cube(l, 0.48, BLOCK_H, 0.48)];
  addCell(8 + i * (CELL + 52), y, CELL + 44, CELL + 40, objs);
});
y += CELL + 48;
// Row 3: the flat faces at 4x (craft check)
label('Faces at 4x (one texel = 4 px)', 8, y, W, 'head');
y += 22;
GEM_KINDS.forEach((k, i) => faceCanvas(gemLook(k), 8 + i * 148, y, 4));
y += 32 * 4 + 16;
// Row 4: before / after of the precious blocks
label('Precious blocks: BEFORE (top) and AFTER (bottom, the gem cut round their emblem)', 8, y, W, 'head');
y += 22;
const PW = 112;
PRECIOUS.forEach((id, i) => {
  addCell(8 + i * PW, y, PW - 8, CELL, [cube(preciousLook(id, true))]);
  addCell(8 + i * PW, y + CELL + 4, PW - 8, CELL, [cube(preciousLook(id, false))]);
  label(id, 8 + i * PW, y + 2 * CELL + 6, PW - 8);
});
y += 2 * CELL + 28;
PRECIOUS.forEach((id, i) => {
  faceCanvas(preciousLook(id, true), 8 + i * PW, y, 3);
  faceCanvas(preciousLook(id, false), 8 + i * PW, y + 100, 3);
});
y += 200;
const H = y;
renderer.setSize(W, H);
document.body.style.height = `${H}px`;

function frame(ms: number): void {
  const t = FREEZE !== null ? Number(FREEZE) : ms / 1000;
  updateGemShimmer(t, REDUCED);
  renderer.setScissorTest(false);
  renderer.setClearColor('#262b44');
  renderer.clear();
  renderer.setScissorTest(true);
  for (const c of cells) {
    const by = H - c.y - c.h;
    renderer.setViewport(c.x, by, c.w, c.h);
    renderer.setScissor(c.x, by, c.w, c.h);
    renderer.setClearColor('#3a4466');
    renderer.clear();
    scene.add(c.group);
    renderer.render(scene, c.cam);
    scene.remove(c.group);
  }
  (globalThis as { __gemGallery?: unknown }).__gemGallery = { ready: true, height: H };
  if (FREEZE === null) requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
