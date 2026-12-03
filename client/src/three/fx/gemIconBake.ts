// DEV-ONLY (client/three-gem.html; never built): bakes the GEM R3 currency icons (fx/gemIcon3d.ts) to PNG data URLs:
//   one  = the big brilliant (HUD pill, 28 px and up), pile = three of them, at 32 / 48 / 64 / 128 px;
//   small = the 6-sided kite for 18-24 px (price tags, chips, the +N chip), one per denomination ramp (1 blue .. 500 crimson), 24 / 48 / 128 px;
//   pink = the gem MATERIAL (plum / orchid / rose big brilliant), 32 / 128 px.
// Each is rendered at 4x, halved with smoothing, then gets a 1 px dark warm outline so the silhouette holds on cream.
// window.__gem = { one: { 32: url, ... }, pile, small: { 1: { 24: url, ... }, 5: ... }, pink }. e2e/tools/gem-bake.mjs saves them.
import * as THREE from 'three';
import { GEM_DENOMS, PALETTE, PALETTE_NAMES } from '@pixel-hotel/shared';
import { cameraOffset, ISO_PITCH, ISO_YAW0 } from '../core/isoCamera.ts';
import { fitSquare } from '../thumbs/thumbCache.ts';
import { GEM_BLUE, GEM_ICON_SMALL, GEM_PINK, gemIconModel, type GemIconOpts } from './gemIcon3d.ts';
import { GEM_LOOKS } from './gemLook.ts';

const q = new URLSearchParams(location.search);
const TURN = ((Number(q.get('turn') ?? 20) || 0) * Math.PI) / 180;
const OUTLINE = PALETTE[PALETTE_NAMES.indexOf('outline')]!;

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setClearColor(0x000000, 0);
renderer.toneMapping = THREE.NoToneMapping; // keep the ramp close to the Endesga colours
const scene = new THREE.Scene();
scene.add(new THREE.HemisphereLight('#fff1d6', '#8b9bb4', 1.9));
const yaw = ISO_YAW0;
const leftDir = new THREE.Vector3(-Math.cos(yaw), 0, Math.sin(yaw));
const toCam = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
// screen top-left: left, up, and a little BEHIND the gem (screen-up at a 30 degree pitch leans away from the camera)
const keyPos = leftDir.clone().multiplyScalar(2).add(toCam.clone().multiplyScalar(-0.4)).setY(3);
const key = new THREE.DirectionalLight('#ffe6bf', 5.5); // warm key from the screen's top-left
key.position.copy(keyPos);
scene.add(key, key.target);
const fill = new THREE.DirectionalLight('#cfe0ff', 0.6);
fill.position.set(Math.cos(yaw) * 2, 1, -Math.sin(yaw) * 2);
scene.add(fill, fill.target);
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
const off = cameraOffset(ISO_YAW0, 20, ISO_PITCH);
const viewAxis = new THREE.Vector3(off.x, off.y, off.z).normalize(); // turning about this tilts a gem in the picture plane

type Kind = 'one' | 'pile' | 'small' | 'pink';

/** One gem (turned), the pile of three, the small kite or the pink material gem; positions use the camera's right / toward-camera axes. */
function build(kind: Kind, opts: GemIconOpts): THREE.Group {
  const g = new THREE.Group();
  const put = (s: number, r: number, t: number, y: number, turn: number, glint = true, tiltDeg = 0): void => {
    const m = gemIconModel(TURN + turn, keyPos, glint, kind === 'pile' ? { ...opts, shape: GEM_ICON_SMALL } : opts);
    m.scale.setScalar(s);
    if (tiltDeg) m.rotateOnWorldAxis(viewAxis, (tiltDeg * Math.PI) / 180);
    m.position.copy(right.clone().multiplyScalar(r).add(toCam.clone().multiplyScalar(t))).setY(y);
    g.add(m);
  };
  if (kind !== 'pile') put(1, 0, 0, 0, 0);
  else {
    // R3 (critic: the even 2-over-1 read as a clover): an uneven heap. Back-left biggest of the back two and highest, back-right smaller,
    // dropped lower and tipped over to the right; the front gem a little left of centre; ONE glint (the front gem)
    put(0.95, -0.66, -0.6, 0.48, 0.3, false);
    put(0.78, 0.86, -0.35, 0.12, -0.25, false, -24);
    put(1, -0.08, 0.75, -0.32, 0);
  }
  return g;
}

/** The picture in `size` px: 4x render, smooth downscale, then the outline (dilated alpha in OUTLINE under the gem). */
function finish(src: HTMLCanvasElement, size: number, outlinePx: number): string {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  const gem = document.createElement('canvas');
  gem.width = gem.height = size;
  const gctx = gem.getContext('2d')!;
  gctx.imageSmoothingEnabled = true;
  gctx.imageSmoothingQuality = 'high';
  // two halving steps (4x -> 2x -> 1x) keep the facet edges clean
  const half = document.createElement('canvas');
  half.width = half.height = size * 2;
  const hctx = half.getContext('2d')!;
  hctx.imageSmoothingQuality = 'high';
  hctx.drawImage(src, 0, 0, size * 2, size * 2);
  gctx.drawImage(half, 0, 0, size, size);
  if (outlinePx > 0) {
    const sil = document.createElement('canvas');
    sil.width = sil.height = size;
    const sctx = sil.getContext('2d')!;
    sctx.drawImage(gem, 0, 0);
    sctx.globalCompositeOperation = 'source-in';
    sctx.fillStyle = OUTLINE;
    sctx.fillRect(0, 0, size, size);
    for (let dy = -outlinePx; dy <= outlinePx; dy++) {
      for (let dx = -outlinePx; dx <= outlinePx; dx++) {
        if ((dx || dy) && dx * dx + dy * dy <= outlinePx * outlinePx + 0.5) ctx.drawImage(sil, dx, dy);
      }
    }
  }
  ctx.drawImage(gem, 0, 0);
  return c.toDataURL('image/png');
}

function bake(kind: Kind, sizes: readonly number[], opts: GemIconOpts, fillShare: number, outlineOf: (size: number) => number): Record<number, string> {
  const g = build(kind, opts);
  scene.add(g);
  g.updateMatrixWorld(true);
  camera.position.set(off.x, off.y, off.z);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld(true);
  const pts: { x: number; y: number }[] = [];
  const v = new THREE.Vector3();
  g.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const p = o.geometry.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
      pts.push({ x: v.x, y: v.y });
    }
  });
  const f = fitSquare(pts, 1 / fillShare - 1);
  Object.assign(camera, { left: f.cx - f.half, right: f.cx + f.half, top: f.cy + f.half, bottom: f.cy - f.half });
  camera.updateProjectionMatrix();
  const out: Record<number, string> = {};
  for (const size of sizes) {
    renderer.setSize(size * 4, size * 4, false);
    renderer.render(scene, camera);
    out[size] = finish(renderer.domElement, size, outlineOf(size));
  }
  scene.remove(g);
  return out;
}

const bigOutline = (): number => 1; // 1 px at every size: 2 px left a warm halo at 96 px on NIGHT / INK (critic r3)
const smallOutline = (): number => 1;
const small: Record<number, Record<number, string>> = {};
for (const d of GEM_DENOMS) small[d] = bake('small', [24, 48, 128], { shape: GEM_ICON_SMALL, ramp: GEM_LOOKS[d].ramp }, 0.84, smallOutline);
const result = {
  one: bake('one', [32, 48, 64, 128], { ramp: GEM_BLUE }, 0.8, bigOutline),
  pile: bake('pile', [32, 48, 64, 128], { ramp: GEM_BLUE }, 0.82, bigOutline),
  small,
  pink: bake('pink', [32, 128], { ramp: GEM_PINK }, 0.8, bigOutline),
};
const show = document.getElementById('show')!;
for (const url of [...Object.values(result.one), ...Object.values(result.pile), ...Object.values(result.small[1]!), ...Object.values(result.pink)]) {
  const img = document.createElement('img');
  img.src = url;
  show.append(img);
}
(globalThis as unknown as { __gem: typeof result }).__gem = result;
