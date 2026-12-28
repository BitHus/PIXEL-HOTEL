// DEV-ONLY 3D model gallery (client/three-models.html; vite build only builds index.html, so it never ships).
// Every furniture type on a grid, seen with the game's camera: orthographic 2:1 isometric, yaw 45 degrees, 30 degrees down, 90-degree turns.
import * as THREE from 'three';
import { FURNITURE_TYPES } from '@pixel-hotel/shared';
import { flames, hex, U } from '../kit.ts';
import { furnitureModel, HAND_MADE, SURFACE_Y } from '../models.ts';
import { bx, modelStats } from './common.ts';
import { treeGallery, TREE_GALLERY_COLS, TREE_GALLERY_ROWS, tickTreeGallery } from './treeGallery.ts';
import { homesteadGallery } from './homesteadGallery.ts';
import { EXTRA_MODELS } from './extraGallery.ts';
import { cropGallery } from './cropGallery.ts';
import { loadPlaygroundFurniture } from './playgroundFurniture.ts';

await loadPlaygroundFurniture();

const params = new URLSearchParams(location.search);
const only = params.get('only')?.split(',').filter(Boolean);
// ?trees=1: the WG2 tree rows instead of the furniture (models/treeGallery.ts).
const treeMode = params.get('trees') === '1';
// ?homestead=1: the R4 composite of realm ground + trees + outdoor pieces (models/homesteadGallery.ts).
const homeMode = params.get('homestead') === '1';
// ?crops=1[&crop=<id>]: the FV2 crop stages (models/cropGallery.ts).
const cropMode = params.get('crops') === '1';
// Non-furniture models (the cat, statues: models/extraGallery.ts) are shown as fake 1 x 1 types when ?only names them.
const extraTypes = (only ?? []).filter((id) => EXTRA_MODELS[id]).map((id) => ({ id, name: id, w: U, d: U, wall: false, onSurface: false }));
const types = treeMode || homeMode || cropMode ? [] : [...FURNITURE_TYPES.filter((t) => !only || only.includes(t.id)), ...extraTypes];

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(2, devicePixelRatio));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const hemi = new THREE.HemisphereLight();
const sun = new THREE.DirectionalLight();
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.03;
scene.add(hemi, sun, sun.target);

const SLOT = 5;
const treePick = params.get('tree') ?? undefined; // one tree: kind:stage, kind:inst, before:0
const cols = cropMode ? 1 : treeMode ? (treePick ? 1 : TREE_GALLERY_COLS) : Math.min(types.length, Math.max(1, Math.ceil(Math.sqrt(types.length * 1.6))));
const rows = cropMode ? 1 : treeMode ? (treePick ? 1 : TREE_GALLERY_ROWS) : Math.ceil(types.length / cols);
const labels = document.getElementById('labels')!;
const tags: { el: HTMLElement; at: THREE.Vector3 }[] = [];
let tris = 0;
let calls = 0;

const floor = new THREE.Mesh(new THREE.PlaneGeometry(cols * SLOT + 4, rows * SLOT + 4), new THREE.MeshStandardMaterial({ color: hex('outline'), roughness: 1 }));
floor.rotation.x = -Math.PI / 2;
floor.position.set((cols * SLOT) / 2, -0.05, (rows * SLOT) / 2);
floor.receiveShadow = true;
scene.add(floor);
const tile = new THREE.MeshStandardMaterial({ color: hex('walnut'), roughness: 1 });
const wallMat = new THREE.MeshStandardMaterial({ color: hex('sand'), roughness: 1 });
const standMat = new THREE.MeshStandardMaterial({ color: hex('slate'), roughness: 1 });

types.forEach((t, i) => {
  const cx = (i % cols) * SLOT + SLOT / 2;
  const cz = Math.floor(i / cols) * SLOT + SLOT / 2;
  const w = t.w / U;
  const d = t.d / U;
  const pad = new THREE.Group();
  bx(pad, Math.max(1, w) + 0.4, 0.04, Math.max(1, d) + 0.4, tile, 0, -0.04, 0, 0);
  let y = 0;
  let z = cz;
  if (t.wall) {
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(w + 1.2, 2.2), wallMat); // one-sided: seen from behind it vanishes, like the game cut-away
    wall.position.set(0, 1.1, -0.06);
    wall.receiveShadow = true;
    pad.add(wall);
    y = 0.45;
    z = cz + 0.04;
  } else if (t.onSurface) {
    y = SURFACE_Y.table!;
    bx(pad, 1, y, 1, standMat, 0, 0, 0, 0.03);
  }
  pad.position.set(cx, 0, cz);
  pad.traverse((o) => { if (o instanceof THREE.Mesh) { o.receiveShadow = true; o.castShadow = true; } });
  scene.add(pad);
  const extra = EXTRA_MODELS[t.id];
  const m = extra ? new THREE.Group() : furnitureModel(t.id, t.w, t.d);
  if (extra) extra(m as THREE.Group);
  m.position.set(cx, y, z);
  scene.add(m);
  const s = modelStats(m);
  tris += s.tris;
  calls += s.calls;
  const el = document.createElement('div');
  el.className = 'lbl';
  el.innerHTML = `${t.name}<small>${t.id} ${HAND_MADE[t.id] ? '' : '(fallback) '}${s.tris} tris / ${s.calls} calls</small>`;
  labels.appendChild(el);
  tags.push({ el, at: new THREE.Vector3(cx, 0, cz + Math.max(1, d) / 2 + 0.5) });
});
if (treeMode) {
  const s = treeGallery(scene, SLOT, treePick, (text, at) => {
    const el = document.createElement('div');
    el.className = 'lbl';
    el.innerHTML = text;
    labels.appendChild(el);
    tags.push({ el, at });
  });
  tris += s.tris;
  calls += s.calls;
}
if (homeMode) homesteadGallery(scene, 0, 0);
if (cropMode) {
  const s = cropGallery(scene, SLOT / 2, SLOT / 2, params.get('crop') ?? undefined, (text, at) => {
    const el = document.createElement('div');
    el.className = 'lbl';
    el.innerHTML = text;
    labels.appendChild(el);
    tags.push({ el, at });
  });
  tris += s.tris;
  calls += s.calls;
}
const hand = types.filter((t) => HAND_MADE[t.id]).length;
document.getElementById('count')!.textContent = `${types.length} types: ${hand} hand-made, ${types.length - hand} fallback; ${tris} triangles, ${calls} draw calls, ${flames.filter((f) => f.light).length} point lights`;

// ---------- camera: orthographic 2:1 isometric ----------
const PITCH = (30 * Math.PI) / 180;
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -200, 400);
const target = new THREE.Vector3(Math.min(cols, 3) * SLOT / 2, 0.8, Math.min(rows, 2) * SLOT / 2);
let turn = Number(params.get('turn') ?? 0);
let yaw = Math.PI / 4 + (turn * Math.PI) / 2;
let zoom = Number(params.get('zoom') ?? (only ? 60 : 20));
// ?fit=1 with one type: zoom so its footprint fills the view (sheets: e2e/_furn-tiles.mjs).
if (params.get('fit') === '1' && types.length === 1) zoom = Math.min(112, (innerWidth * 0.86) / ((types[0]!.w + types[0]!.d) / U * 0.7071 + 0.5));
target.set((cols * SLOT) / 2, 0.8, (rows * SLOT) / 2);
if (homeMode) target.set(6, 0.4, 5);
if (cropMode) target.y = 0.25;

function placeCamera(): void {
  const dir = new THREE.Vector3(Math.sin(yaw) * Math.cos(PITCH), Math.sin(PITCH), Math.cos(yaw) * Math.cos(PITCH));
  camera.position.copy(target).addScaledVector(dir, 100);
  camera.lookAt(target);
  const W = innerWidth / zoom / 2;
  const H = innerHeight / zoom / 2;
  Object.assign(camera, { left: -W, right: W, top: H, bottom: -H });
  camera.updateProjectionMatrix();
  // Light from the top-left of the screen, whatever the turn.
  const light = new THREE.Vector3(Math.sin(yaw - 0.9) * 0.8, 1.4, Math.cos(yaw - 0.9) * 0.8).normalize();
  sun.position.copy(target).addScaledVector(light, 40);
  sun.target.position.copy(target);
  const r = Math.max(W, H) * 1.6 + 6;
  Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 1, far: 120 });
  sun.shadow.camera.updateProjectionMatrix();
}

let night = params.get('night') === '1';
function setNight(on: boolean): void {
  night = on;
  scene.background = new THREE.Color(on ? '#141a33' : '#3a4466');
  hemi.color.set(on ? '#6f7fc4' : '#fff4e0');
  hemi.groundColor.set(on ? '#2a1a24' : '#8a6a4a');
  hemi.intensity = on ? 1.1 : 1.6;
  sun.color.set(on ? '#8ea4ff' : '#ffe9c2');
  sun.intensity = on ? 0.6 : 2.4;
  renderer.toneMappingExposure = on ? 1.25 : 1;
  document.getElementById('night')!.textContent = on ? 'Day' : 'Night';
}
setNight(night);

function turnBy(n: number): void {
  turn += n;
}
document.getElementById('tl')!.onclick = () => turnBy(-1);
document.getElementById('tr')!.onclick = () => turnBy(1);
document.getElementById('night')!.onclick = () => setNight(!night);
addEventListener('keydown', (e) => {
  if (e.key === 'q' || e.key === 'Q') turnBy(-1);
  if (e.key === 'e' || e.key === 'E') turnBy(1);
});
addEventListener('wheel', (e) => { zoom = Math.min(260, Math.max(8, zoom * (e.deltaY < 0 ? 1.12 : 1 / 1.12))); }, { passive: true });
let drag: { x: number; y: number } | null = null;
renderer.domElement.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY }; });
addEventListener('pointerup', () => { drag = null; });
addEventListener('pointermove', (e) => {
  if (!drag) return;
  const dx = (e.clientX - drag.x) / zoom;
  const dy = (e.clientY - drag.y) / zoom / Math.sin(PITCH);
  drag = { x: e.clientX, y: e.clientY };
  const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
  const fwd = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
  target.addScaledVector(right, -dx).addScaledVector(fwd, -dy);
});

const v = new THREE.Vector3();
const clock = new THREE.Clock();
function frame(): void {
  const t = clock.getElapsedTime();
  if (treeMode || homeMode) tickTreeGallery(t);
  const goal = Math.PI / 4 + (turn * Math.PI) / 2;
  yaw += (goal - yaw) * 0.18;
  renderer.setSize(innerWidth, innerHeight, false);
  renderer.domElement.style.width = `${innerWidth}px`;
  renderer.domElement.style.height = `${innerHeight}px`;
  placeCamera();
  for (const f of flames) {
    const k = 1 + Math.sin(t * 9 + f.phase) * 0.08 + Math.sin(t * 23 + f.phase * 2) * 0.05;
    f.mesh.scale.set(1, k, 1);
    if (f.light) f.light.intensity = (night ? f.base * 1.6 : f.base * 0.5) * k;
  }
  renderer.render(scene, camera);
  for (const tag of tags) {
    v.copy(tag.at).project(camera);
    const on = v.x > -1.1 && v.x < 1.1 && v.y > -1.1 && v.y < 1.1 && zoom > 18;
    tag.el.style.display = on ? '' : 'none';
    if (on) tag.el.style.transform = `translate(${((v.x + 1) / 2) * innerWidth}px, ${((1 - v.y) / 2) * innerHeight}px) translate(-50%, 0)`;
  }
  requestAnimationFrame(frame);
}
frame();
