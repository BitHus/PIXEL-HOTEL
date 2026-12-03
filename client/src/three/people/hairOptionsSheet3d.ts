// DEV-ONLY sheet (client/three-hairopts.html; vite build only builds index.html, so it never ships): the SAME 6 dolls
// (2 skins x 3 outfits: cook cap, fisher hat, no hat) in the 3 hair + brow options of blocky/hairOptions.ts, each seen
// (1) at the avatar-panel angle (perspective, warm stage light), (2) at the game camera (ortho, yaw 45, pitch 30, day
// light) and (3) as the 48 px HUD chip (head crop, yaw -0.45, the thumbs3d.ts lights). Plus a strip of option B's 4 styles.
// Shot: node e2e/tools/hairopts-shot.mjs (vite on PORT, default 5397).
import * as THREE from 'three';
import { guestLook, PALETTE_NAMES, type AvatarLook, type PaletteName } from '@pixel-hotel/shared';
import { lookOf, type Look } from './look3d.ts';
import { BlockyBuilder, blockySkinnedFigure } from './blocky/builder.ts';
import { buildOption, HAIR_MAP_B, SIMPLE_HAIRS, type HairOption } from './blocky/hairOptions.ts';
import { BLOCKY } from './blocky/proportions.ts';
import { cropFor } from '../charMaker/thumbCrops.ts';

const ci = (n: PaletteName): number => PALETTE_NAMES.indexOf(n);
const g3 = guestLook(3);
const dress = (o: Partial<AvatarLook>): AvatarLook => ({ ...g3, hat: undefined, outer: undefined, ...o });
const SKINS: { skin: PaletteName; hair: PaletteName; tag: string }[] = [
  { skin: 'skin', hair: 'walnut', tag: 'light' },
  { skin: 'oak', hair: 'night', tag: 'dark' },
];
const OUTFITS: { tag: string; look: (s: (typeof SKINS)[number], i: number) => AvatarLook }[] = [
  { tag: 'cook cap', look: (s, i) => dress({ skin: ci(s.skin), hair: ci(s.hair), hairStyle: i ? 'bob' : 'short', top: 'tunic', shirt: ci('crimson'), bottoms: 'trousers', legs: ci('walnut'), hat: 'cook_cap' }) },
  { tag: 'fisher hat', look: (s, i) => dress({ skin: ci(s.skin), hair: ci(s.hair), hairStyle: i ? 'long' : 'ponytail', top: 'long_sleeve', shirt: ci('forest'), bottoms: 'overalls', legs: ci('sky'), hat: 'fisher_hat' }) },
  { tag: 'no hat', look: (s, i) => dress({ skin: ci(s.skin), hair: ci(s.hair), hairStyle: i ? 'curly' : 'short', top: 'tunic', shirt: ci('orchid'), bottoms: 'trousers', legs: ci('dusk') }) },
];
const DOLLS: { name: string; look: Look }[] = [];
for (const o of OUTFITS) SKINS.forEach((s, i) => DOLLS.push({ name: `${o.tag}, ${s.tag}`, look: lookOf(o.look(s, i)) }));
const OPTS: { id: HairOption; title: string }[] = [
  { id: 'A', title: 'A  CURRENT (game today)' },
  { id: 'B', title: 'B  NO BROWS + SIMPLE HAIR (4 smooth styles, one tone)' },
  { id: 'C', title: 'C  NO BROWS, NO HAIR (bald doll, hats + clothes are the star)' },
];

/** Face bones that a neutral doll hides (character.ts faceUpdate does the same in the game). */
const HIDDEN = ['eyesJoy', 'browL', 'browR', 'mouthSmile', 'mouthO', 'mouthSad'];
const made = new Map<string, THREE.Object3D[]>();
/** A doll for a look + option, cached per (look, option, slot) so redraws do not rebake. */
function doll(L: Look, opt: HairOption, slot = 0): THREE.Object3D {
  const key = `${JSON.stringify(L)}|${opt}`;
  const list = made.get(key) ?? [];
  made.set(key, list);
  return (list[slot] ??= makeDoll(L, opt));
}
function makeDoll(L: Look, opt: HairOption): THREE.Object3D {
  const f = new BlockyBuilder(BLOCKY);
  buildOption(f, L, opt);
  const { geo, mats } = f.bake();
  const { mesh, bones } = blockySkinnedFigure(geo, mats, BLOCKY);
  for (const b of bones) if (HIDDEN.includes(b.name)) b.scale.setScalar(0.0001);
  const g = new THREE.Group();
  g.add(mesh);
  return g;
}

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
renderer.shadowMap.enabled = true;
renderer.autoClear = false;
document.body.appendChild(renderer.domElement);

// Three light rigs: the avatar panel (preview3d.ts), the game day light (gallery3d.ts), the chip (thumbs3d.ts).
const panel = new THREE.Scene();
panel.add(new THREE.HemisphereLight('#fff1d6', '#4a2a2a', 1.5));
const pKey = new THREE.DirectionalLight('#ffe2b0', 2.6);
pKey.position.set(-2.2, 4, 3);
const pRim = new THREE.PointLight('#f77622', 6, 6, 1.4);
pRim.position.set(1.6, 1.8, -1.4);
const pFill = new THREE.PointLight('#2ce8f5', 1.5, 6, 1.6);
pFill.position.set(2, 1, 2.2);
panel.add(pKey, pRim, pFill);
const game = new THREE.Scene();
game.add(new THREE.HemisphereLight('#fff4e0', '#8a6a4a', 1.6));
const sun = new THREE.DirectionalLight('#ffe9c2', 2.4);
game.add(sun, sun.target);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.MeshStandardMaterial({ color: '#3e8948', roughness: 1 }));
ground.rotation.x = -Math.PI / 2;
game.add(ground);
const chip = new THREE.Scene();
chip.add(new THREE.HemisphereLight('#fff1d6', '#4a2a2a', 1.7));
const cKey = new THREE.DirectionalLight('#ffe2b0', 2.4);
cKey.position.set(-2, 3, 4);
chip.add(cKey);

const persp = new THREE.PerspectiveCamera(24, 1, 0.1, 50);
const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, -50, 100);
const H = 1770;
const W = 1240;
renderer.setSize(W, H);
const labels = document.getElementById('labels')!;
function label(text: string, x: number, y: number, cls = 'lbl'): void {
  const el = document.createElement('div');
  el.className = cls;
  el.textContent = text;
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  labels.appendChild(el);
}
/** Renders `scene` with `cam` into the box (x, y from the top-left, w, h) on a background colour. */
function cell(scene: THREE.Scene, cam: THREE.Camera, x: number, y: number, w: number, h: number, bg: string): void {
  const yb = H - y - h;
  renderer.setViewport(x, yb, w, h);
  renderer.setScissor(x, yb, w, h);
  renderer.setScissorTest(true);
  renderer.setClearColor(bg);
  renderer.clear();
  renderer.render(scene, cam);
}

const X0 = 30;
const PW = 190;
function draw(): void {
labels.textContent = '';
renderer.setScissorTest(true);
renderer.setScissor(0, 0, W, H);
renderer.setViewport(0, 0, W, H);
renderer.setClearColor('#181425');
renderer.clear();
let y = 10;
for (const o of OPTS) {
  label(o.title, X0, y, 'head');
  y += 26;
  DOLLS.forEach((d, i) => {
    const x = X0 + i * (PW + 10);
    // (1) avatar panel: figure turned -0.45, perspective fov 24, aim at 0.6, camera a little above.
    const m1 = doll(d.look, o.id, 0);
    m1.rotation.y = -0.45;
    panel.add(m1);
    persp.aspect = PW / 230;
    persp.position.set(0, 0.6 + 4.2 * 0.28, 4.2);
    persp.lookAt(0, 0.6, 0);
    persp.updateProjectionMatrix();
    cell(panel, persp, x, y, PW, 230, '#2a2238');
    panel.remove(m1);
    label(d.name, x + 4, y + 2);
    // (2) game camera: ortho yaw 45 pitch 30, about 1 head = 40 px (a phone at the walking zoom).
    const m2 = doll(d.look, o.id, 1);
    game.add(m2);
    const yaw = Math.PI / 4;
    const pitch = Math.PI / 6;
    const tgt = new THREE.Vector3(0, 0.6, 0);
    ortho.position.copy(tgt).add(new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(20));
    ortho.lookAt(tgt);
    const half = 0.95;
    Object.assign(ortho, { left: -half * (PW / 140), right: half * (PW / 140), top: half, bottom: -half });
    ortho.updateProjectionMatrix();
    sun.position.set(Math.sin(yaw - 0.9) * 20, 30, Math.cos(yaw - 0.9) * 20);
    cell(game, ortho, x, y + 236, PW, 140, '#3e8948');
    game.remove(m2);
    // (3) the HUD chip at its real size: 48 px, head crop (charMaker/thumbs3d.ts), and the same picture at x2 beside it.
    const m3 = doll(d.look, o.id, 2);
    m3.rotation.y = -0.45;
    chip.add(m3);
    const { y: cy, h: ch } = cropFor('head');
    Object.assign(ortho, { left: -ch / 2, right: ch / 2, top: ch / 2, bottom: -ch / 2 });
    ortho.position.set(0, cy + 0.6, 6);
    ortho.lookAt(0, cy, 0);
    ortho.updateProjectionMatrix();
    cell(chip, ortho, x + 8, y + 384, 48, 48, '#262b44');
    cell(chip, ortho, x + 70, y + 384, 96, 96, '#262b44');
    chip.remove(m3);
  });
  label('chips: 48 px (real size) + the same at x2', X0, y + 482, 'note');
  y += 504;
}
// Option B's four styles bare (light skin), front-left at the panel angle.
label(`B styles: ${SIMPLE_HAIRS.join(' / ')}  (old ids map: ${Object.entries(HAIR_MAP_B).map(([a, b]) => `${a}>${b}`).join(' ')})`, X0, y - 6, 'note');
SIMPLE_HAIRS.forEach((s, i) => {
  const id = Object.keys(HAIR_MAP_B).find((k) => HAIR_MAP_B[k] === s)!;
  const L = lookOf(dress({ skin: ci('skin'), hair: ci(i % 2 ? 'gold' : 'walnut'), hairStyle: id, top: 'tunic', shirt: ci('sky'), bottoms: 'trousers', legs: ci('walnut') }));
  for (const [j, ry] of [-0.45, 2.6].entries()) {
    const m = doll(L, 'B', j);
    m.rotation.y = ry;
    panel.add(m);
    persp.aspect = 140 / 170;
    persp.position.set(0, 0.6 + 4.2 * 0.28, 4.2);
    persp.lookAt(0, 0.6, 0);
    persp.updateProjectionMatrix();
    cell(panel, persp, X0 + i * 300 + j * 145, y + 14, 140, 170, '#2a2238');
    panel.remove(m);
  }
  label(s, X0 + i * 300 + 4, y + 16);
});
}
let frames = 0;
function loop(): void {
  draw();
  if (++frames >= 4) document.body.dataset.done = '1';
  requestAnimationFrame(loop);
}
loop();
