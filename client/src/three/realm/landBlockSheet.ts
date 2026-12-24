// DEV-ONLY (client/three-landblocks.html; never built): CONTACT SHEET of the blocks as the LAND draws them (the real chunk mesher, atlas,
// toys, placed finds and rare emblems under the 11 o'clock sky), each with its shipped bag icon at 48 css px (2x) under it.
// URL: ?ids=a,b (default every block)  &yaw=0..3 (quarter turns)  &wall=1 (each block large: a wall of 3 x 3 x 2 with a loose one before it;
// repeats, corners and stacks show here).
// window.__landSheet = [{ png, ids }] pages of 60; e2e/tools/land-block-sheet.mjs saves them.
import { pageSearch } from '../../api/pageQuery.ts';
import * as THREE from 'three';
import { BLOCK_TYPES, kindIndex, newGrid, placedKind, REALM_MAX, setCell, skyAt } from '@pixel-hotel/shared';
import { cameraOffset, ISO_PITCH, ISO_YAW0 } from '../core/isoCamera.ts';
import { RareBlocks3d } from '../blocks/rareBlocks3d.ts';
import { createChunks } from './realmChunks.ts';
import { meshLookOf } from './realmLooks.ts';
import { realmRareSpots } from './realmRares.ts';
import { RealmToys3d } from './realmToys3d.ts';
import { skyLook } from './skyLook.ts';
import { createWildFinds3d } from './wildFinds3d.ts';

const q = new URLSearchParams(pageSearch());
const only = (q.get('ids') ?? '').split(',').filter(Boolean);
const ids = BLOCK_TYPES.map((b) => b.id as string).filter((id) => !only.length || only.includes(id));
const yaw = ISO_YAW0 + Number(q.get('yaw') ?? 0) * (Math.PI / 2);
const wall = q.get('wall') === '1';
const W = wall ? 400 : 176;
const H = W;
const CELL_H = H + 120;
const COLS = wall ? 4 : 10;
const PAGE = wall ? 12 : 60;

const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
r.setSize(W, H, false);
r.toneMapping = THREE.ACESFilmicToneMapping;
r.shadowMap.enabled = true;
const icon = (id: string): Promise<HTMLImageElement | null> => new Promise((ok) => {
  const i = new Image();
  i.onload = () => ok(i);
  i.onerror = () => ok(null);
  i.src = `./src/assets/sprites/icons/${id}.png?t=${Date.now()}`;
});

async function page(list: string[]): Promise<{ png: string; ids: string[] }> {
  const scene = new THREE.Scene();
  const sky = skyLook(skyAt(11, 1, 1, { override: 'day' }));
  const hemi = new THREE.HemisphereLight();
  hemi.color.setRGB(sky.hemi[0], sky.hemi[1], sky.hemi[2], THREE.SRGBColorSpace);
  hemi.groundColor.setRGB(sky.ground[0], sky.ground[1], sky.ground[2], THREE.SRGBColorSpace);
  hemi.intensity = sky.hemiI;
  const sun = new THREE.DirectionalLight();
  sun.color.setRGB(sky.sun[0], sky.sun[1], sky.sun[2], THREE.SRGBColorSpace);
  sun.intensity = sky.sunI;
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6 });
  sun.shadow.bias = -0.0008;
  sun.shadow.normalBias = 0.04;
  scene.add(hemi, sun, sun.target);
  scene.background = new THREE.Color('#7fb8c9');
  const g = newGrid(1, 1, REALM_MAX);
  for (let x = g.x0; x < g.x0 + g.size; x++) for (let z = g.z0; z < g.z0 + g.size; z++) setCell(g, x, 9, z, 4);
  const at = list.map((id, i) => {
    const x = g.x0 + 3 + (i % 8) * 7;
    const z = g.z0 + 3 + Math.floor(i / 8) * 7;
    const k = kindIndex(g, placedKind(id, 2));
    if (wall) {
      for (let a = 0; a < 3; a++) for (let b = 0; b < 2; b++) for (let h = 0; h < 3; h++) if (h < 2 || a < 2) setCell(g, x + a, 10 + h, z + b, k);
      setCell(g, x + 1, 10, z + 3, k);
      setCell(g, x + 4, 10, z + 1, k);
      return { x: x + 1.7, z: z + 1.4 };
    }
    // two wide with one on top; a shape nothing stands on stays a row of two
    setCell(g, x, 10, z, k);
    setCell(g, x + 1, 10, z, k);
    if (placedKind(id, 2) === id && !(BLOCK_TYPES.find((b) => b.id === id) as { shape?: string }).shape) setCell(g, x, 11, z, k);
    return { x: x + 1, z: z + 0.5 };
  });
  const view = createChunks(g, meshLookOf(() => g.palette));
  scene.add(view.group);
  view.flush();
  await view.whenReady(8000);
  view.flush();
  const rares = new RareBlocks3d(scene);
  const toys = new RealmToys3d(scene as never);
  toys.set(g);
  let me = { x: 0, y: 10, z: 0 };
  const wild = createWildFinds3d({ api: { getRealmWild: async () => ({ finds: [], ring: null }) } as never, parent: scene, toast: (() => {}) as never, toScreen: () => ({ x: 0, y: 0 }), avatar: () => me, follow: () => {}, faceTo: () => {}, taken: () => {}, ringEvent: () => {}, active: () => true, grid: () => g });
  const cam = new THREE.OrthographicCamera(...(wall ? ([-3, 3, 3, -3] as const) : ([-1.7, 1.7, 1.7, -1.7] as const)), 0.1, 100);
  const spots = realmRareSpots(g);
  const sheet = document.createElement('canvas');
  sheet.width = COLS * W;
  sheet.height = Math.ceil(list.length / COLS) * CELL_H;
  const c = sheet.getContext('2d')!;
  c.fillStyle = '#262b44';
  c.fillRect(0, 0, sheet.width, sheet.height);
  c.font = '15px sans-serif';
  c.textAlign = 'center';
  for (const [i, id] of list.entries()) {
    const p = at[i]!;
    me = { x: p.x, y: 10, z: p.z };
    const o = cameraOffset(yaw, 40, ISO_PITCH);
    cam.position.set(p.x + o.x, 10.9 + o.y, p.z + o.z);
    cam.lookAt(p.x, 10.9, p.z);
    sun.position.set(p.x - 7, 22, p.z + 5);
    sun.target.position.set(p.x, 10, p.z);
    rares.set(spots, me);
    rares.update(0, 0, me, false, true);
    wild.poke();
    toys.update(0, me);
    wild.update(i * 10, true);
    r.render(scene, cam);
    const X = (i % COLS) * W;
    const Y = Math.floor(i / COLS) * CELL_H;
    c.drawImage(r.domElement, X + 2, Y + 2, W - 4, H - 4);
    const im = await icon(id);
    if (im) { c.imageSmoothingEnabled = im.width > 64; c.drawImage(im, X + W / 2 - 48, Y + H, 96, 96); }
    c.fillStyle = '#ead4aa';
    c.fillText(id, X + W / 2, Y + H + 112, W - 4);
  }
  rares.dispose();
  view.dispose();
  return { png: sheet.toDataURL('image/png'), ids: list };
}

const out: { png: string; ids: string[] }[] = [];
for (let i = 0; i < ids.length; i += PAGE) out.push(await page(ids.slice(i, i + PAGE)));
for (const p of out) {
  const i = new Image();
  i.src = p.png;
  document.body.append(i);
}
(globalThis as unknown as { __landSheet: unknown }).__landSheet = out;
