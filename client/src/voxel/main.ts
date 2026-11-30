// VOXEL PROTOTYPE (owner idea 30 Nov: an isometric block realm like the block-building games he likes; original look only).
// A separate page (voxel.html): no save, no GameAPI, no shared/ rules. Wiring only: realm -> chunk meshes, avatar, camera, input, HUD.
// URL: ?seed=N picks the realm, ?debug shows fps / draw calls, ?noshadow turns the sun shadow off.
import * as THREE from 'three';
import { attachInput, type Screen } from '../three/core/input.ts';
import { type Hit, intentOf, placeCell, placeProblem, punch } from './actions.ts';
import { VoxelAvatar } from './avatar.ts';
import { createVoxelCamera } from './camera.ts';
import { COLORS, CUT_ABOVE, CUT_RADIUS, CUT_START, createChunks } from './chunks.ts';
import { VoxelFx } from './fx.ts';
import { createHud } from './hud.ts';
import { rayBlock } from './mesher.ts';
import { type Cell, findPath, inReach, standable, standOn, steps } from './path.ts';
import { DIRT, LAVA, makeRealm, nearLava, STONE, type BlockId } from './world.ts';
import './voxel.css';

const PUNCH_MS = 260;
const HOT_EVERY_MS = 900;
/** A half-broken block heals when it is left alone this long. */
const CRACK_HEAL_MS = 3000;

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 20261130;
const showDebug = params.has('debug');

const host = document.getElementById('vx')!;
const uiRoot = document.getElementById('vx-ui')!;
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = !params.has('noshadow');
renderer.shadowMap.type = THREE.PCFShadowMap;
host.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#8fc9ee');
const hemi = new THREE.HemisphereLight('#fff4e0', '#c8a888', 2.3);
const sun = new THREE.DirectionalLight('#ffe9c2', 2.3);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, near: 1, far: 80 });
sun.shadow.bias = -0.0008;
sun.shadow.normalBias = 0.04;
scene.add(hemi, sun, sun.target);

const { realm, spawn } = makeRealm(seed);
const chunks = createChunks(realm);
scene.add(chunks.group);
const fx = new VoxelFx(scene, realm);
const avatar = new VoxelAvatar(scene, spawn);
const cam = createVoxelCamera(new THREE.Vector3(spawn.x + 0.5, spawn.y + 0.8, spawn.z + 0.5));
const hud = createHud(uiRoot, showDebug);
const bag: Record<number, number> = { [DIRT]: 0, [STONE]: 0 };
hud.setCounts(bag);

// A warm light over each lava pool on the surface (a few at most: lights cost on a phone).
for (const p of lavaPools().slice(0, 3)) {
  const l = new THREE.PointLight('#f77622', 6, 7, 1.4);
  l.position.set(p.x + 0.5, p.y + 1.4, p.z + 0.5);
  scene.add(l);
}

function lavaPools(): Cell[] {
  const out: Cell[] = [];
  for (let z = 0; z < realm.d; z += 1)
    for (let x = 0; x < realm.w; x += 1) {
      for (let yy = realm.h - 1; yy >= 0; yy--) {
        const id = realm.get(x, yy, z);
        if (id === 0) continue;
        if (id === LAVA && !out.some((o) => Math.hypot(o.x - x, o.z - z) < 5)) out.push({ x, y: yy, z });
        break;
      }
    }
  return out;
}

// ---------- Picking ----------
const raycaster = new THREE.Raycaster();
function feetCell(): Cell {
  return avatar.cell;
}
/** True when block (x, y, z) is cut away (see-through) right now: taps go through it, like the eye does. */
function cutAway(x: number, y: number, z: number): boolean {
  const c = chunks.cut;
  const p = new THREE.Vector3(x + 0.5, y + 0.5, z + 0.5);
  const v = p.clone().sub(c.uCut.value);
  const t = v.dot(c.uCam.value);
  if (t <= CUT_START || y + 0.5 <= c.uFeet.value + CUT_ABOVE) return false;
  return v.sub(c.uCam.value.clone().multiplyScalar(t)).length() < CUT_RADIUS - 0.25;
}
function pick(at: Screen): Hit | null {
  const ndc = new THREE.Vector2((at.x / innerWidth) * 2 - 1, -(at.y / innerHeight) * 2 + 1);
  raycaster.setFromCamera(ndc, cam.camera);
  const o = raycaster.ray.origin;
  const d = raycaster.ray.direction;
  return rayBlock(realm, [o.x, o.y, o.z], [d.x, d.y, d.z], 400, cutAway);
}

// ---------- Walking ----------
let walkGoalKey = '';
function walkTo(hit: Hit, then: (() => void) | null = null, near: Cell | null = null): void {
  const from = avatar.next;
  const goal = near ?? standOn(realm, hit) ?? { x: hit.x + hit.n[0], y: hit.y + hit.n[1], z: hit.z + hit.n[2] };
  const done = near ? (c: Cell) => inReach(c, near) && !(c.x === near.x && c.z === near.z) : (c: Cell) => c.x === goal.x && c.y === goal.y && c.z === goal.z;
  const { path, reached } = findPath(realm, from, done, goal);
  avatar.follow(path, reached ? then : null);
  hud.hideHint();
}
function holdWalk(at: Screen): void {
  const hit = pick(at);
  if (!hit) return;
  const key = `${hit.x},${hit.y},${hit.z}`;
  if (key === walkGoalKey && avatar.walking) return;
  walkGoalKey = key;
  walkTo(hit);
}

// ---------- Punch and place ----------
let punching: { x: number; y: number; z: number; hits: number } | null = null;
let punchHeld = false;
let lastPunch = -Infinity;
let lastHot = -Infinity;
let clock = 0;

function doPunch(b: Cell): void {
  if (!punching || punching.x !== b.x || punching.y !== b.y || punching.z !== b.z) punching = { ...b, hits: 0 };
  const id = realm.get(b.x, b.y, b.z) as BlockId;
  const res = punch(realm, b, punching.hits);
  avatar.faceTo(b.x + 0.5, b.z + 0.5);
  avatar.c.gesture('cheer', 180);
  lastPunch = clock;
  if (!res) {
    hud.toast(id === LAVA ? 'Too hot to punch' : 'Too hard: the bottom layer stays');
    punching = null;
    return;
  }
  punching.hits = res.hits;
  if (res.broke) {
    fx.hideCrack();
    fx.burst(b.x, b.y, b.z, COLORS[id]!.side, 12);
    chunks.changed(b.x, b.y, b.z);
    if (res.drop !== null) {
      bag[res.drop] = (bag[res.drop] ?? 0) + 1;
      hud.setCounts(bag);
      hud.toast(`+1 ${res.drop === DIRT ? 'dirt' : 'stone'}`);
    }
    punching = null;
  } else {
    fx.hit(b.x, b.y, b.z, res.hits / (id === STONE ? 3 : 2), clock);
    fx.burst(b.x, b.y, b.z, COLORS[id]!.side, 3);
  }
}

function doPlace(hit: Hit): void {
  const tool = hud.tool as BlockId;
  const target = realm.get(hit.x, hit.y, hit.z) === LAVA ? { x: hit.x, y: hit.y, z: hit.z } : placeCell(hit);
  if ((bag[tool] ?? 0) <= 0) return hud.toast(`No ${tool === DIRT ? 'dirt' : 'stone'} in the bag: punch some first`);
  const problem = placeProblem(realm, target, [avatar.cell, avatar.next]);
  if (problem) return hud.toast(problem === 'avatar' ? 'You are standing there' : problem === 'outside' ? 'The edge of the realm' : 'Something is there');
  realm.set(target.x, target.y, target.z, tool);
  bag[tool] = bag[tool]! - 1;
  hud.setCounts(bag);
  chunks.changed(target.x, target.y, target.z);
  avatar.faceTo(target.x + 0.5, target.z + 0.5);
  fx.burst(target.x, target.y, target.z, COLORS[tool]!.top, 4);
  hud.hideHint();
}

/** A press on a block in reach acts at once (punch or place) and owns the press; else the press is a walk tap or hold. */
function act(at: Screen, fromTap: boolean): boolean {
  const hit = pick(at);
  if (!hit) return false;
  const intent = intentOf(feetCell(), hit, hud.tool === 'fist' ? 'fist' : hud.tool);
  if (intent === 'punch') {
    avatar.stop();
    doPunch(hit);
    punchHeld = !fromTap;
    hud.hideHint();
    return true;
  }
  if (intent === 'place') {
    avatar.stop();
    doPlace(hit);
    return true;
  }
  return false;
}

let pointer: Screen = { x: 0, y: 0 };
renderer.domElement.addEventListener('pointermove', (e) => {
  pointer = { x: e.clientX, y: e.clientY };
  if (e.pointerType === 'mouse') {
    const hit = pick(pointer);
    fx.mark(hit && hud.tool !== 'fist' && intentOf(feetCell(), hit, hud.tool) === 'place' ? hit : null);
  }
});

attachInput(renderer.domElement, {
  press: (at) => act(at, false),
  move(at) {
    // Sliding while punching moves on to the block under the finger (if it is in reach).
    const hit = pick(at);
    if (hit && punchHeld && intentOf(feetCell(), hit, 'fist') === 'punch' && (!punching || hit.x !== punching.x || hit.y !== punching.y || hit.z !== punching.z)) {
      punching = { ...hit, hits: 0 };
      fx.hideCrack();
    }
  },
  release() {
    punchHeld = false;
  },
  tap(at) {
    const hit = pick(at);
    if (hit) walkTo(hit);
  },
  hold: holdWalk,
  pan: () => holdWalk(pointer),
  turn: (d) => cam.turn(d),
  drag: (dx) => cam.drag(dx),
  dragEnd: () => cam.dragEnd(),
  zoom: (f) => cam.zoomBy(f),
  blocked: () => false,
});

// ---------- Keys: 1-3 pick the tool, WASD / arrows walk one cell at a time (camera-relative) ----------
const keys = new Set<string>();
addEventListener('keydown', (e) => {
  if (e.key >= '1' && e.key <= '3') hud.select((['fist', DIRT, STONE] as const)[Number(e.key) - 1]!);
  keys.add(e.key.toLowerCase());
});
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
addEventListener('blur', () => keys.clear());
function keyWalk(): void {
  let f = 0;
  let s = 0;
  if (keys.has('w') || keys.has('arrowup')) f++;
  if (keys.has('s') || keys.has('arrowdown')) f--;
  if (keys.has('d') || keys.has('arrowright')) s++;
  if (keys.has('a') || keys.has('arrowleft')) s--;
  if ((f === 0 && s === 0) || avatar.walking) return;
  // Screen up = away from the camera on the ground; screen right = 90 degrees clockwise of it.
  const y = cam.yaw;
  const dx = -Math.sin(y) * f + Math.cos(y) * s;
  const dz = -Math.cos(y) * f - Math.sin(y) * s;
  const from = avatar.next;
  let best: Cell | null = null;
  let bestDot = 0.5;
  for (const st of steps(realm, from)) {
    const vx = st.cell.x - from.x;
    const vz = st.cell.z - from.z;
    const dot = (vx * dx + vz * dz) / (Math.hypot(vx, vz) * Math.hypot(dx, dz));
    if (dot > bestDot) {
      bestDot = dot;
      best = st.cell;
    }
  }
  if (best) avatar.follow([from, best]);
  hud.hideHint();
}

// ---------- Frame ----------
const resize = (): void => {
  renderer.setSize(innerWidth, innerHeight);
  cam.setSize(innerWidth, innerHeight);
};
addEventListener('resize', resize);
resize();

let last = performance.now();
let frames = 0;
let fpsT = 0;
let fps = 0;
renderer.info.autoReset = false;
const debugApi = {
  fps: 0,
  calls: 0,
  tris: 0,
  meshes: 0,
  feet: spawn as Cell,
  bag,
  /** Debug only (?debug): puts a block at an offset from the feet (screenshots of builds and the cut-away). */
  put(dx: number, dy: number, dz: number, id: BlockId): void {
    const f = avatar.cell;
    realm.set(f.x + dx, f.y + dy, f.z + dz, id);
    chunks.changed(f.x + dx, f.y + dy, f.z + dz);
  },
};
if (showDebug) Object.assign(window, { __vx: debugApi });

renderer.setAnimationLoop(() => {
  const now = performance.now();
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  clock = now / 1000;
  keyWalk();
  if (punching && !punchHeld && now - lastPunch * 1000 > CRACK_HEAL_MS) {
    punching = null;
    fx.hideCrack();
  }
  if (punchHeld && punching && now - lastPunch * 1000 >= PUNCH_MS && inReach(feetCell(), punching)) doPunch(punching);
  avatar.update(dt, clock);
  const feet = avatar.feet;
  cam.update(dt, new THREE.Vector3(feet.x, feet.y + 0.8, feet.z));
  chunks.cut.uCut.value.set(feet.x, feet.y + 0.9, feet.z);
  chunks.cut.uCam.value.copy(cam.toCamera());
  chunks.cut.uFeet.value = feet.y;
  chunks.flush();
  chunks.update(clock);
  fx.update(dt, clock);
  // The sun and its shadow box follow the avatar (whole units: no shadow shimmer).
  const sx = Math.round(feet.x);
  const sz = Math.round(feet.z);
  sun.position.set(sx - 2, feet.y + 22, sz + 14);
  sun.target.position.set(sx, Math.round(feet.y), sz);
  const fc = avatar.cell;
  if (standable(realm, fc.x, fc.y, fc.z) && nearLava(realm, fc.x, fc.y, fc.z) && now - lastHot > HOT_EVERY_MS) {
    lastHot = now;
    hud.hot();
    hud.toast('Hot! Lava next to you');
  }
  renderer.info.reset();
  renderer.render(scene, cam.camera);
  frames++;
  fpsT += dt;
  if (fpsT >= 0.5) {
    fps = Math.round(frames / fpsT);
    frames = 0;
    fpsT = 0;
    Object.assign(debugApi, { fps, calls: renderer.info.render.calls, tris: renderer.info.render.triangles, meshes: chunks.meshCount, feet: fc });
    if (showDebug) hud.debug(`fps ${fps}\ncalls ${debugApi.calls}\ntris ${debugApi.tris}\nchunk meshes ${debugApi.meshes}\nfeet ${fc.x},${fc.y},${fc.z}`);
  }
});
