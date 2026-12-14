// VOXEL PROTOTYPE (owner idea 30 Nov: an isometric block realm like the block-building games he likes; original look only).
// A separate page (voxel.html): no save, no GameAPI. The realm rules come from shared/src/realm (REALM S1: grid, terrain, walk, reach,
// target); this file is wiring only: realm -> chunk meshes, avatar, camera, input, HUD. The mesher, chunks, fx and camera moved to
// client/src/three/realm/ (REALM S3: the realm in the real game); this page imports them from there until it is deleted after B3.
// URL: ?seed=N picks the realm, ?debug shows fps / draw calls, ?noshadow turns the sun shadow off.
import * as THREE from 'three';
import {
  breakable,
  decodeRealm,
  type Face as Hit,
  feetCell as cellUnder,
  findRealmPath,
  findSpawn,
  getCell,
  inRealmReach as inReach,
  intentOf,
  nearLava,
  newRealmTerrain,
  openCellProblem,
  placeCellOf,
  R_DIRT as DIRT,
  R_LAVA as LAVA,
  R_STONE as STONE,
  REALM_HOP_PAUSE_MS,
  REALM_MOVE_SPEED as MOVE_SPEED,
  type RealmCell as Cell,
  type RealmTarget as Target,
  moveStep,
  setCell,
  settle,
  standable,
  standCell,
  standOn,
  bodyCells,
} from '@pixel-hotel/shared';
import type { Screen } from '../three/core/input.ts';
import { groundDir, type StickVec } from '../three/core/moveMode.ts';
import { Aim } from './aim.ts';
import { VoxelAvatar } from './avatar.ts';
import { HAZE } from '../three/blocks/heightReads.ts';
import { createVoxelCamera } from '../three/realm/realmCamera.ts';
import { CUT_ABOVE, CUT_RADIUS, CUT_START, createChunks } from '../three/realm/realmChunks.ts';
import { BASE_COLORS as COLORS, meshLookOf } from '../three/realm/realmLooks.ts';
import { attachControls } from './controls.ts';
import { defaultMode, MOVE_MODES, type MoveMode, slid, stickOn, tapDoes, tapWalkOn } from './fingers.ts';
import { VoxelFx } from '../three/realm/realmFx.ts';
import { createHud, TOOLS } from './hud.ts';
import { rayBlock } from '../three/realm/realmMesher.ts';
import { hitsOf, punch } from './protoPunch.ts';
import { createTouchUi } from './touchUi.ts';
import './voxel.css';
import { pageSearch } from '../api/pageQuery.ts';

/** The cooldown a held punch repeats at. */
const PUNCH_MS = 260;
/** A placing finger draws at most one block per this long. */
const PLACE_MS = 130;
/** Where the "Move with" choice is kept (this browser only). */
const MODE_KEY = 'pocketbarrel.voxel.move';
const HOT_EVERY_MS = 900;
/** A half-broken block heals when it is left alone this long. */
const CRACK_HEAL_MS = 3000;

const params = new URLSearchParams(pageSearch());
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
scene.fog = new THREE.Fog('#8fc9ee', HAZE.near, HAZE.far); // depth haze (VS 17), tuned in three/blocks/heightReads.ts
const hemi = new THREE.HemisphereLight('#fff4e0', '#c8a888', 2.3);
const sun = new THREE.DirectionalLight('#ffe9c2', 2.3);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, near: 1, far: 80 });
sun.shadow.bias = -0.0008;
sun.shadow.normalBias = 0.04;
scene.add(hemi, sun, sun.target);

const realm = decodeRealm(newRealmTerrain(seed));
const spawn = findSpawn(realm);
const chunks = createChunks(realm, meshLookOf(() => realm.palette));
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
  for (let z = realm.z0; z < realm.z0 + realm.size; z += 1)
    for (let x = realm.x0; x < realm.x0 + realm.size; x += 1) {
      for (let yy = realm.h - 1; yy >= 0; yy--) {
        const id = getCell(realm, x, yy, z);
        if (id === 0) continue;
        if (id === LAVA && !out.some((o) => Math.hypot(o.x - x, o.z - z) < 5)) out.push({ x, y: yy, z });
        break;
      }
    }
  return out;
}

// ---------- Picking ----------
const raycaster = new THREE.Raycaster();
/** The cell reach is measured from (the same one the target pick uses). */
function feetCell(): Cell {
  return cellUnder(avatar.body);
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
let stick: StickVec = { x: 0, y: 0, m: 0 };
/** True while the stick or the keys push: they own the walking, a tap-walk waits. */
let steering = false;

function walkTo(hit: Hit): void {
  if (steering) return;
  const goal = standOn(realm, hit) ?? { x: hit.x + hit.n[0], y: hit.y + hit.n[1], z: hit.z + hit.n[2] };
  const { path } = findRealmPath(realm, avatar.next, (c) => c.x === goal.x && c.y === goal.y && c.z === goal.z, goal);
  avatar.follow(path);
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
/** The stick (analog) or else the keys, both screen directions: free movement with wall slide and auto hop. */
function steer(dt: number): void {
  const k = controls.keyDir();
  const v = stick.m > 0 ? stick : { x: k.x, y: k.y, m: Math.hypot(k.x, k.y) };
  steering = v.m > 0;
  if (!steering) return;
  const toCam = cam.toCamera();
  const g = groundDir(v.x, v.y, toCam.x, toCam.z);
  const from = settle(realm, avatar.body);
  // Ledge stop (a soft push never drops 2+) and no auto hop just after a place (REALM_HOP_PAUSE_MS).
  const to = moveStep(realm, from, g.x * MOVE_SPEED * dt, g.z * MOVE_SPEED * dt, { ledgeStop: true, push: v.m, noHop: clock - lastPlaceAt < REALM_HOP_PAUSE_MS / 1000 });
  if (Math.hypot(to.x - from.x, to.z - from.z) > 1e-4) {
    avatar.moveFree(to, standCell(realm, to));
    hud.hideHint();
  } else {
    // Against a wall: stand and face it (it becomes the target).
    avatar.standFree(from, standCell(realm, from));
    avatar.faceTo(from.x + g.x, from.z + g.z);
  }
}

// ---------- Punch and place ----------
let punching: { x: number; y: number; z: number; hits: number } | null = null;
let lastPunch = -Infinity;
let lastPlaceAt = -Infinity;
let lastHot = -Infinity;
let clock = 0;
const aim = new Aim();
/** The Action button or E / F is down; lastAction = when it last acted. */
let actionHeld = false;
let lastAction = -Infinity;

/**
 * A finger or the mouse that is punching or placing. `cell` is a WORLD cell: it changes only when the finger itself slides (`anchor`),
 * never because the camera or the avatar moved under it. `placed` = the blocks this press put down (a slide never stacks on them).
 */
interface Held {
  kind: 'punch' | 'place';
  cell: Cell;
  face: Hit['n'];
  anchor: Screen;
  placedAt: number;
  placed: Set<string>;
  warned: boolean;
}
let held: Held | null = null;
const keyOf = (c: Cell): string => `${c.x},${c.y},${c.z}`;
const bodyNow = (): Cell[] => [...bodyCells(avatar.body), avatar.next];

function tooFar(c: Cell): void {
  fx.tooFar(c, clock);
  hud.toast('Too far');
}

function doPunch(b: Cell): void {
  if (!punching || punching.x !== b.x || punching.y !== b.y || punching.z !== b.z) {
    fx.hideCrack();
    punching = { x: b.x, y: b.y, z: b.z, hits: 0 };
  }
  const id = getCell(realm, b.x, b.y, b.z);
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
  hud.hideHint();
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
    fx.hit(b.x, b.y, b.z, res.hits / hitsOf(id), clock);
    fx.burst(b.x, b.y, b.z, COLORS[id]!.side, 3);
  }
}

/** Puts the selected block into `target`; false = refused (it says why, unless quiet: a repeat does not nag). */
function doPlace(target: Cell, quiet = false): boolean {
  const tool = hud.tool as number;
  const refuse = (text: string): boolean => {
    if (!quiet) hud.toast(text);
    return false;
  };
  if ((bag[tool] ?? 0) <= 0) return refuse(`No ${tool === DIRT ? 'dirt' : 'stone'} in the bag: punch some first`);
  const problem = openCellProblem(realm, target, bodyNow());
  if (problem) return refuse(problem === 'avatar' ? 'You are standing there' : problem === 'outside' ? 'The edge of the realm' : 'Something is there');
  setCell(realm, target.x, target.y, target.z, tool);
  lastPlaceAt = clock;
  bag[tool] = bag[tool]! - 1;
  hud.setCounts(bag);
  chunks.changed(target.x, target.y, target.z);
  avatar.faceTo(target.x + 0.5, target.z + 0.5);
  fx.burst(target.x, target.y, target.z, COLORS[tool]!.top, 4);
  hud.hideHint();
  return true;
}

/** The cell a block tapped onto this face goes into (a tap on lava fills it). */
const buildCell = (hit: Hit): Cell => (getCell(realm, hit.x, hit.y, hit.z) === LAVA ? { x: hit.x, y: hit.y, z: hit.z } : placeCellOf(hit));

/** A press on a block in reach acts at once (punch or place) and owns the press; else it may walk (tap-to-walk) or says too far. */
function press(at: Screen): boolean {
  const hit = pick(at);
  if (!hit) return false;
  const does = tapDoes(realm, feetCell(), hit, hud.tool, tapWalkOn(mode));
  if (does !== 'punch' && does !== 'place') return false;
  if (!steering) avatar.stop();
  held = { kind: does, cell: { x: hit.x, y: hit.y, z: hit.z }, face: hit.n, anchor: at, placedAt: clock, placed: new Set(), warned: false };
  if (does === 'punch') {
    // A tap in reach makes it THE target.
    aim.lock({ ...held.cell, kind: 'punch', n: hit.n }, avatar.body);
    doPunch(held.cell);
  } else {
    const c = buildCell(hit);
    if (doPlace(c)) held.placed.add(keyOf(c));
  }
  return true;
}

/** The finger itself slid: a punch moves on to the block under it, a placing finger draws a line (one block per new cell). */
function slide(at: Screen): void {
  if (!held || !slid(held.anchor, at)) return;
  const hit = pick(at);
  if (!hit || !inReach(feetCell(), hit)) return;
  if (held.kind === 'punch') {
    held.anchor = at;
    if (keyOf(hit) === keyOf(held.cell)) return;
    held.cell = { x: hit.x, y: hit.y, z: hit.z };
    held.face = hit.n;
    held.warned = false;
    return;
  }
  if (hud.tool === 'fist' || held.placed.has(keyOf(hit)) || clock - held.placedAt < PLACE_MS / 1000) return;
  held.anchor = at;
  const c = buildCell(hit);
  if (openCellProblem(realm, c, bodyNow()) || (bag[hud.tool] ?? 0) <= 0) return;
  if (doPlace(c)) {
    held.placed.add(keyOf(c));
    held.placedAt = clock;
  }
}

/** A short press that did not act: walk there (tap-to-walk, a floor) or the red "too far". */
function tap(at: Screen): void {
  const hit = pick(at);
  if (!hit) return;
  const does = tapDoes(realm, feetCell(), hit, hud.tool, tapWalkOn(mode));
  if (does === 'walk') walkTo(hit);
  else if (does === 'far') tooFar(hud.tool === 'fist' ? hit : buildCell(hit));
}

/** The Action button / E / F: acts on the one highlighted target. */
function actOnTarget(repeated = false): void {
  lastAction = clock;
  const t: Target | null = aim.update(realm, avatar.body, avatar.facing, hud.tool, true);
  if (!t) {
    if (!repeated) hud.toast(hud.tool === 'fist' ? 'Nothing to punch in front' : 'No free spot in front');
    return;
  }
  if (!steering) avatar.stop();
  if (t.kind === 'punch') doPunch(t);
  else doPlace(t, repeated);
}
function setAction(down: boolean): void {
  if (down === actionHeld) return;
  actionHeld = down;
  if (down) actOnTarget();
}

/** A held Action and a held punching finger repeat at the cooldown; the finger's target stays its world cell. */
function repeat(): void {
  if (actionHeld && clock - lastAction >= PUNCH_MS / 1000) actOnTarget(true);
  if (held?.kind !== 'punch' || clock - lastPunch < PUNCH_MS / 1000) return;
  const c = held.cell;
  if (!breakable(realm, c.x, c.y, c.z)) return;
  if (inReach(feetCell(), c)) {
    held.warned = false;
    aim.lock({ ...c, kind: 'punch', n: held.face }, avatar.body);
    doPunch(c);
  } else if (!held.warned) {
    held.warned = true;
    tooFar(c);
  }
}

// ---------- Controls: the stick and the keys move; the other finger, the mouse and Action act ----------
const touchFirst = matchMedia('(pointer: coarse)').matches;
let chosen: MoveMode | null = readMode();
let mode: MoveMode = chosen ?? defaultMode(touchFirst, innerWidth, innerHeight);
let sawTouch = touchFirst;

function readMode(): MoveMode | null {
  try {
    const v = localStorage.getItem(MODE_KEY) as MoveMode | null;
    return v && MOVE_MODES.includes(v) ? v : null;
  } catch {
    return null;
  }
}

const touchUi = createTouchUi(uiRoot, {
  action: setAction,
  pickMode(m) {
    chosen = m;
    try {
      localStorage.setItem(MODE_KEY, m);
    } catch {
      // Private window: the choice lasts for this visit.
    }
    controls.reset();
    applyMode(m);
  },
});
const controls = attachControls(renderer.domElement, {
  mode: () => mode,
  stick(view, vec) {
    stick = vec;
    touchUi.stick(view);
  },
  press,
  slide,
  release() {
    held = null;
  },
  tap,
  stickTap(at) {
    const hit = pick(at);
    if (hit && standOn(realm, hit)) walkTo(hit);
  },
  hold: holdWalk,
  action: setAction,
  tool: (i) => hud.select(TOOLS[i]!.tool),
  hover(at) {
    const hit = pick(at);
    fx.mark(hit && hud.tool !== 'fist' && intentOf(feetCell(), hit, hud.tool) === 'place' ? hit : null);
  },
  turn: (d) => cam.turn(d),
  drag: (dx) => cam.drag(dx),
  dragEnd: () => cam.dragEnd(),
  zoom: (f) => cam.zoomBy(f),
});
// A touch screen that did not say so (a laptop with touch) gets the touch HUD at its first touch.
addEventListener(
  'pointerdown',
  (e) => {
    if (e.pointerType === 'mouse' || sawTouch) return;
    sawTouch = true;
    applyMode(mode);
  },
  true,
);
hud.onTool(() => {
  aim.clear();
  held = null;
  fx.mark(null);
});

function applyMode(m: MoveMode): void {
  mode = m;
  touchUi.mode(m);
  touchUi.rest(sawTouch && stickOn(m));
  touchUi.showAction(sawTouch);
  if (!sawTouch) {
    hud.hint(`WASD or arrows to move${tapWalkOn(m) ? ', or click the floor' : ''}. Click a block next to you to punch or build. E or F acts on the yellow block.`);
    return;
  }
  const move = m === 'joystick' ? 'Left thumb moves.' : m === 'tap' ? 'Tap the floor to walk.' : 'Left thumb moves, or tap the floor.';
  hud.hint(`${move} Right thumb: tap a block next to you, or use the big button.`);
}
applyMode(mode);

// ---------- Frame ----------
let wide = innerWidth > innerHeight;
const resize = (): void => {
  renderer.setSize(innerWidth, innerHeight);
  cam.setSize(innerWidth, innerHeight);
  if (wide === innerWidth > innerHeight) return;
  // The phone was turned: let go of every finger, and take the new way's default unless a choice was made.
  wide = innerWidth > innerHeight;
  touchUi.release();
  controls.reset();
  applyMode(chosen ?? defaultMode(touchFirst, innerWidth, innerHeight));
};
addEventListener('resize', resize);
resize();
addEventListener('blur', () => touchUi.release());
document.addEventListener('visibilitychange', () => document.hidden && touchUi.release());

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
  put(dx: number, dy: number, dz: number, id: number): void {
    const f = avatar.cell;
    setCell(realm, f.x + dx, f.y + dy, f.z + dz, id);
    chunks.changed(f.x + dx, f.y + dy, f.z + dz);
  },
};
if (showDebug) Object.assign(window, { __vx: debugApi });

renderer.setAnimationLoop(() => {
  const now = performance.now();
  // Real time down to 10 fps (a 50 ms cap made a slow device walk in slow motion).
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  clock = now / 1000;
  steer(dt);
  repeat();
  if (punching && clock - lastPunch > CRACK_HEAL_MS / 1000) {
    punching = null;
    fx.hideCrack();
  }
  avatar.update(dt, clock);
  const shownTarget = aim.update(realm, avatar.body, avatar.facing, hud.tool, actionHeld || held !== null);
  // While a finger holds a block, that block wears the outline (the stick must not make it flicker).
  const fingerOn = held?.kind === 'punch' && breakable(realm, held.cell.x, held.cell.y, held.cell.z) && inReach(feetCell(), held.cell) ? held.cell : null;
  fx.target(fingerOn ?? shownTarget);
  touchUi.action(hud.tool === 'fist' ? 'Punch' : 'Place', shownTarget !== null);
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
