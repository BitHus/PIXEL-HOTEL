// Dev only (three-stalls.html, not in the build): one market stall alone, as the game bakes and paints it, with its seller, under the town's day
// light (e2e/tools/stall-alone.mjs makes the sheet beside the drawing). seen() tells which triangles any camera can see (stallHidden.json).
import * as THREE from 'three';
import { SHADOW_ONLY_LAYER } from '../room/mergeStatic.ts';
import { BUILD_CELL, STALLS, STALL_W, type StallId } from '@pixel-hotel/shared';
import { Character } from '../character.ts';
import { YAW } from '../core/facing.ts';

import { bakedGlow, bakedSolid } from './squareBake.ts';
import { bakeStall, shapeSum } from './stallBake.ts';
import { SELLER_STEP, SELLER_Z } from './stallBooths3d.ts';
import { sellerLook } from './townDress3d.ts';

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.body.append(renderer.domElement);

const TILT = Math.PI / 6;
/** The town camera: 30 degrees down; `half` = half the height of the picture in cells. */
function camera(yaw: number, half: number, aspect: number, tilt = TILT, y = 1.55): THREE.OrthographicCamera {
  const c = new THREE.OrthographicCamera(-half * aspect, half * aspect, half, -half, 0.1, 60);
  const a = (yaw * Math.PI) / 180;
  const at = new THREE.Vector3(STALL_W / 2, y, 0.85);
  c.position.set(Math.sin(a) * Math.cos(tilt), Math.sin(tilt), Math.cos(a) * Math.cos(tilt)).multiplyScalar(25).add(at);
  c.lookAt(at);
  return c;
}

function shot(id: StallId, yaw: number, w: number, h: number, half = 2.45, snow = false): string {
  renderer.setPixelRatio(1);
  renderer.setSize(w, h);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#cfcfd4');
  const sun = new THREE.DirectionalLight('#ffe9c2', 2.4);
  sun.position.set(-14 + 1.5, 24, 10);
  sun.target.position.set(1.5, 0, 1);
  sun.castShadow = true;
  sun.shadow.camera.layers.enable(SHADOW_ONLY_LAYER); // the dolls' light shadow twins (people/blocky/dollShadow.ts)
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.03;
  scene.add(new THREE.HemisphereLight('#fff4e0', '#8a6a4a', 1.7), sun, sun.target);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#b9b4b0' }));
  floor.receiveShadow = true;
  scene.add(floor);
  const b = bakeStall(id, snow);
  if (b.solid) {
    const m = new THREE.Mesh(b.solid, bakedSolid);
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
  }
  if (b.glow) {
    // The town merges its glow with a "gone" number per vertex (townNight3d.ts); alone it is always there.
    b.glow.setAttribute('aGone', new THREE.BufferAttribute(new Float32Array(b.glow.getAttribute('position').count), 1));
    scene.add(new THREE.Mesh(b.glow, bakedGlow));
  }
  const s = STALLS.find((x) => x.id === id)!;
  const c = new Character(sellerLook(s.seller.role), { x: (STALL_W / 2) * BUILD_CELL, y: SELLER_Z * BUILD_CELL }, 0, 40);
  c.face(YAW.down);
  c.root.rotation.y = YAW.down;
  c.groundY = SELLER_STEP;
  for (let i = 0; i < 20; i++) c.update(1 / 30, i / 30);
  scene.add(c.root);
  renderer.render(scene, camera(yaw, half, w / h));
  c.dispose();
  return renderer.domElement.toDataURL('image/png');
}

/** Pixels of this big picture (270 a cell) in the best view: less is under one pixel on a phone held close (about 60 a cell). */
const SLIVER = 24;
/** For every triangle of the whole bake: 1 = some camera sees it (round about, a little under and over the game's tilt), with the roof on or
 * with the roof open round the player. */
function seen(id: StallId): { n: number; sum: number; bits: string } {
  const { solid, bodyTris } = bakeStall(id, false, true);
  const geo = solid!;
  const sum = shapeSum(geo, geo.getAttribute('position').count / 3);
  const n = geo.getAttribute('position').count / 3;
  const col = new Float32Array(n * 9);
  for (let i = 0; i < n; i++) for (let v = 0; v < 3; v++) for (let k = 0; k < 3; k++) col[i * 9 + v * 3 + k] = (((i + 1) >> (k * 8)) & 255) / 255;
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.ShaderMaterial({ vertexShader: 'attribute vec3 color; flat varying vec3 c; void main() { c = color; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'flat varying vec3 c; void main() { gl_FragColor = vec4(c, 1.0); }' });
  const size = 1400;
  const rt = new THREE.WebGLRenderTarget(size, size, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const px = new Uint8Array(size * size * 4);
  const best = new Uint32Array(n);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0);
  scene.add(new THREE.Mesh(geo, mat));
  const old = renderer.getRenderTarget();
  for (const roof of [true, false])
    for (const tilt of [26, 30, 38])
      for (let yaw = 0; yaw < 360; yaw += 12) {
        geo.setDrawRange(0, (roof ? n : bodyTris) * 3);
        renderer.setRenderTarget(rt);
        renderer.render(scene, camera(yaw + 3, 2.6, 1, (tilt * Math.PI) / 180));
        renderer.readRenderTargetPixels(rt, 0, 0, size, size, px);
        const hits = new Uint32Array(n);
        for (let p = 0; p < px.length; p += 4) {
          const i = px[p]! + (px[p + 1]! << 8) + (px[p + 2]! << 16);
          if (i > 0) hits[i - 1]!++;
        }
        for (let i = 0; i < n; i++) if (hits[i]! > best[i]!) best[i] = hits[i]!;
      }
  renderer.setRenderTarget(old);
  geo.dispose();
  let bits = '';
  for (let i = 0; i < n; i += 4) bits += [0, 1, 2, 3].reduce((v, k) => v + ((best[i + k] ?? 0) > SLIVER ? 1 << k : 0), 0).toString(16);
  return { n, sum, bits };
}

Object.assign(window, { __stalls: { shot, seen, ids: STALLS.map((s) => s.id) } });
document.title = 'stalls-ready';
