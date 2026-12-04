// DEV-ONLY (client/three-gem.html; never built): bakes the currency gem icons to PNG data URLs. GS2 (4 Dec): every currency gem is
// its denomination's OWN CUT from fx/gemShapes.ts (the same drawing as the 3D drops):
//   one  = the 1-gem ROUND CHIP (HUD pill; owner rule: pill, prices, shop, quests and rewards only ever show the 1-gem), pile = three
//          round chips, at 32 / 48 / 64 / 128 px;
//   small = one per denomination (1 round chip, 5 baguette, 25 tall kite, 100 wide brilliant, 500 heart), 24 / 48 / 128 px; the 5..500
//          appear only in drops / payouts / pickups (fx/moneyFly3d.ts);
//   pink = the gem MATERIAL (plum / orchid / rose, the old R3 brilliant of fx/gemIcon3d.ts), 32 / 128 px;
//   drops = the five 3D drop gems (GemLayer) in a row, for the GS2 sheet.
// Each is rendered at 4x, halved with smoothing, then gets a 1 px dark warm outline so the silhouette holds on cream.
// window.__gem = { one: { 32: url, ... }, pile, small: { 1: { 24: url, ... }, 5: ... }, pink }. e2e/tools/gem-bake.mjs saves them.
import * as THREE from 'three';
import { GEM_DENOMS, PALETTE, PALETTE_NAMES, type GemDenom } from '@pixel-hotel/shared';
import { cameraOffset, ISO_PITCH, ISO_YAW0 } from '../core/isoCamera.ts';
import { fitSquare } from '../thumbs/thumbCache.ts';
import { GEM_BLUE, GEM_PINK, gemIconModel, type GemIconOpts } from './gemIcon3d.ts';
import { GEM_LOOKS } from './gemLook.ts';
import { GemLayer } from './gems3d.ts';
import { gemShapeGeometry, gemShapeGlint } from './gemShapes.ts';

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
// GEM LOOK 4 DEC (owner: "the underside is very underlit"): a warm BOUNCE from below-right-front (like candlelight off a table) lifts the
// pavilion and gives it a warm rim, so the underside reads as cut stone instead of a dark blob.
const bounce = new THREE.DirectionalLight('#ffc9a0', 3.6);
bounce.position.copy(right.clone().multiplyScalar(1.2).add(toCam.clone().multiplyScalar(1.4))).setY(-2.2);
scene.add(bounce, bounce.target);
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
const off = cameraOffset(ISO_YAW0, 20, ISO_PITCH);
const viewAxis = new THREE.Vector3(off.x, off.y, off.z).normalize(); // turning about this tilts a gem in the picture plane

type Kind = 'one' | 'pile' | 'small' | 'pink';

/** GS2: icon turn per cut (degrees about Y, on top of facing the camera): enough to show a side facet, the silhouette stays clear. */
const CUT_TURN: Record<GemDenom, number> = { 1: 11, 5: 14, 25: 15, 100: 9, 500: -16 };
/** Tip the top AWAY from the camera (degrees) so the pavilion shows (a brilliant seen only from above reads as a coin), and a roll in
 *  the picture plane (the baguette lies on a rising diagonal: bigger in the square, never a thin stick). */
const CUT_TILT: Record<GemDenom, number> = { 1: 4, 5: -8, 25: 4, 100: 8, 500: 0 };
const CUT_ROLL: Record<GemDenom, number> = { 1: 0, 5: 22, 25: -8, 100: 0, 500: 0 };

/** GEM LOOK 4 DEC: the brilliants (1, 100) turn their right-hand crown facets to the dark step (more facet contrast, a deeper body);
 *  the violet and crimson cuts keep few dark facets (their dark step is plum: more of it reads muddy). */
const CUT_MID: Record<GemDenom, number> = { 1: 0.3, 5: 0.1, 25: 0.02, 100: 0.3, 500: 0.02 };

/** GS2: one currency gem of its own cut (fx/gemShapes.ts), the front facing the camera, lit from the top-left; matte like GEM R3. */
function cutModel(denom: GemDenom, turn: number, glint: boolean): THREE.Group {
  const grp = new THREE.Group();
  const rad = Math.PI / 180;
  const orient = new THREE.Matrix4()
    .makeRotationAxis(viewAxis, CUT_ROLL[denom] * rad)
    .multiply(new THREE.Matrix4().makeRotationAxis(right, -CUT_TILT[denom] * rad))
    .multiply(new THREE.Matrix4().makeRotationY(yaw + CUT_TURN[denom] * rad + turn));
  const mat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.4, metalness: 0, specularIntensity: 0.2, flatShading: true });
  grp.add(new THREE.Mesh(gemShapeGeometry(denom, GEM_LOOKS[denom].ramp, keyPos, { orient, lightCut: 0.6, midCut: CUT_MID[denom], deep: GEM_LOOKS[denom].deep, glow: GEM_LOOKS[denom].glow }), mat));
  if (glint) grp.add(gemShapeGlint(denom, orient, denom === 500 ? 1.1 : 1.45));
  return grp;
}

/** One gem, the pile of three round chips, a denomination's small gem, or the pink material gem (old R3 brilliant). */
function build(kind: Kind, opts: GemIconOpts, denom: GemDenom = 1): THREE.Group {
  const g = new THREE.Group();
  const put = (s: number, r: number, t: number, y: number, turn: number, glint = true, tiltDeg = 0): void => {
    const m = kind === 'pink' ? gemIconModel(TURN + turn, keyPos, glint, opts) : cutModel(denom, turn, glint);
    m.scale.setScalar(s);
    if (tiltDeg) m.rotateOnWorldAxis(viewAxis, (tiltDeg * Math.PI) / 180);
    m.position.copy(right.clone().multiplyScalar(r).add(toCam.clone().multiplyScalar(t))).setY(y);
    g.add(m);
  };
  if (kind !== 'pile') put(1, 0, 0, 0, 0);
  else {
    // an uneven heap of three round chips: back-left biggest and highest, back-right smaller and tipped, front a little left; ONE glint
    put(0.95, -0.66, -0.6, 0.55, 0.3, false);
    put(0.8, 0.9, -0.35, 0.18, -0.25, false, -24);
    put(1, -0.08, 0.75, -0.3, 0);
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

function bake(kind: Kind, sizes: readonly number[], opts: GemIconOpts, fillShare: number, outlineOf: (size: number) => number, denom: GemDenom = 1): Record<number, string> {
  const g = build(kind, opts, denom);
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
for (const d of GEM_DENOMS) small[d] = bake('small', [24, 48, 128], {}, 0.86, smallOutline, d);
const result = {
  one: bake('one', [32, 48, 64, 128], { ramp: GEM_BLUE }, 0.8, bigOutline),
  pile: bake('pile', [32, 48, 64, 128], { ramp: GEM_BLUE }, 0.82, bigOutline),
  small,
  pink: bake('pink', [32, 128], { ramp: GEM_PINK }, 0.8, bigOutline),
};
/** GS2: the five 3D DROP gems (fx/gems3d.ts GemLayer, the in-game instanced models) in a row on the iso camera, 640 x 200, plus a 4x zoom. */
function bakeDrops(w: number, h: number, zoom: number): string {
  const holder = new THREE.Group();
  const layer = new GemLayer(holder, 8);
  layer.begin();
  GEM_DENOMS.slice().reverse().forEach((d, i) => {
    const p = right.clone().multiplyScalar((i - 2) * 0.62);
    layer.gem(d, p.x, 0, p.z, 0.35, 1, 0);
  });
  layer.end(0);
  scene.add(holder);
  const aspect = w / h;
  const halfH = 0.26 / zoom;
  camera.position.set(off.x, off.y + 0.1, off.z);
  camera.lookAt(0, 0.1, 0);
  Object.assign(camera, { left: -halfH * aspect * 1.9, right: halfH * aspect * 1.9, top: halfH * 1.9, bottom: -halfH * 1.9 });
  camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
  renderer.render(scene, camera);
  const url = renderer.domElement.toDataURL('image/png');
  scene.remove(holder);
  layer.dispose();
  return url;
}
(result as Record<string, unknown>).drops = bakeDrops(640, 200, 1);
const show = document.getElementById('show')!;
for (const url of [...Object.values(result.one), ...Object.values(result.pile), ...Object.values(result.small[1]!), ...Object.values(result.pink)]) {
  const img = document.createElement('img');
  img.src = url;
  show.append(img);
}
(globalThis as unknown as { __gem: typeof result }).__gem = result;
