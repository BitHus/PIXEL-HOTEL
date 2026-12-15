// D13 PARKOUR (IDEAS-14DEC J1 J3 J5 J7 J8): THE PRACTICE COURSE by the town park. Ten block pads on the lawn east of the lakeside room
// (shared PARK_COURSE), a green start flag, two blue flags and a gold finish flag. Tap the course: the avatar walks to the start and hops
// on. Then the course holds the avatar (the room stick walk stands down, outdoors/parkourGate.ts): the stick / WASD run, the Jump button,
// Space or a tap on the scene jump, a tap on a pad hops there by itself (tap-to-hop: Tap-mode players can play too). The clock starts at
// the take-off; a fall stands you on the last flag at once (J7); the finish shows the time, the medal (J3) and your best ON THIS DEVICE
// (localStorage, never the save), then you step down into the park. A landing puffs dust (J5, none under reduced motion) and a shadow
// disc under the feet grows clearer the higher you are (J8). Tap the start flag during a run to leave. The rules are shared/src/parkour.ts
// (edge grace, coyote time, jump buffer, the clock = the sum of the ticks). Looks only: no GameAPI change, no save, no prize.
import * as THREE from 'three';
import '../crypt/fightButtons3d.css';
import '../realm/realm3d.css';
import {
  HOTEL_WALK_SPEED, newPkRun, PARK_COURSE, padTop, pkFinishLine, pkMedal, pkTime, PK_BLOCK, pkStandOn, stepCourse, supportAt,
  type GameAPI, type PkBody, type PkInput, type PkRun, type Point, type Room,
} from '@pixel-hotel/shared';
import { el } from '../../ui/dom.ts';
import { pixelIcon } from '../../ui/pixelIcons.ts';
import type { Toast } from '../../ui/toast.ts';
import { audio3d } from '../audio/audio3d.ts';
import { blockSideMaterial } from '../blocks/blocks3d.ts';
import { groundDir, isMoveKey, keysDir } from '../core/moveMode.ts';
import type { Place3d } from '../game/places3d.ts';
import { reducedMotion, U } from '../kit.ts';
import type { OwnAvatar3d } from '../people/ownAvatar.ts';
import { parkOn } from '../square/parkFlag.ts';
import { parkourFeed, setParkourOn } from './parkourGate.ts';
import { FLAG_POLE, flagSpot, flagsGeometry, PAD_BLOCK_IDS, padBlocks } from './parkourModel.ts';

const C = PARK_COURSE;
/** Your best time on this device (ms; a pref like the skip-a-stone best, never the save) and the first-visit line. */
export const PARK_BEST_KEY = 'ph3d:parkourBest';
const SEEN_KEY = 'ph3d:parkourSeen';
/** Hop on / off the course (s), the arc on top (units), farther than this a step off is a poof instead of a hop (units). */
const HOP_S = 0.42;
const HOP_ARC = 0.55;
const HOP_FAR = 2.6;
/** After the finish you stand a moment, then step down into the park (s). */
const FINISH_REST_S = 1.4;
/** You hop on from at most this far from the stand spot (units); farther, you walk there first. */
const STAND_REACH = 0.9;
const PUFF_N = 8;
const PUFF_S = 0.4;
/** J8: the shadow under the feet: radius (units), opacity on a pad and at full height. */
const SHADOW_R = 0.3;
const SHADOW_LOW = 0.22;
const SHADOW_HIGH = 0.62;

export interface ParkourHooks {
  api: GameAPI;
  me: OwnAvatar3d;
  toast: Toast;
  scene: THREE.Object3D;
  ui: HTMLElement;
}

function readBest(): number | null {
  try {
    const n = Number(globalThis.localStorage?.getItem(PARK_BEST_KEY));
    return Number.isFinite(n) && n > 0 ? n : null;
  } catch {
    return null;
  }
}
function writeKey(key: string, v: string): void {
  try {
    globalThis.localStorage?.setItem(key, v);
  } catch {
    /* private mode: it lives for this page only */
  }
}
function seenBefore(): boolean {
  try {
    return globalThis.localStorage?.getItem(SEEN_KEY) === '1';
  } catch {
    return false;
  }
}

const typing = (e: KeyboardEvent): boolean => {
  const t = e.target as HTMLElement | null;
  return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
};

type Mode = 'off' | 'hop' | 'run';
interface Spot {
  x: number;
  z: number;
  h: number;
}

/** The lakeside place (game/lakePlay3d.ts): while a fishing line is out every tap stays the fishing's own. */
export function addParkour(place: Place3d & { readonly fishing?: boolean }, h: ParkourHooks): void {
  const { tap, update, enter, leave } = place;
  const group = new THREE.Group();
  group.name = 'parkour-course';
  let built = false;

  // J8 the shadow disc and J5 the landing puff (shown only while the course holds you).
  const shadowMat = new THREE.MeshBasicMaterial({ color: 0x181425, transparent: true, opacity: SHADOW_LOW, depthWrite: false });
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(SHADOW_R, 16).rotateX(-Math.PI / 2), shadowMat);
  shadow.renderOrder = 2;
  shadow.visible = false;
  const puffMat = new THREE.MeshBasicMaterial({ color: 0xead4aa, transparent: true, depthWrite: false });
  const puff = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.07, 0), puffMat, PUFF_N);
  puff.frustumCulled = false;
  puff.visible = false;
  let puffAt: { x: number; y: number; z: number; age: number } | null = null;
  const m4 = new THREE.Matrix4();
  const v3 = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const s3 = new THREE.Vector3();

  /** Pick boxes: the whole stack of each pad, and the start flag. */
  const padBoxes = C.pads.map((p) => {
    const hx = (p.nx * PK_BLOCK) / 2;
    const hz = (p.nz * PK_BLOCK) / 2;
    return new THREE.Box3(new THREE.Vector3(p.x - hx, 0, p.z - hz), new THREE.Vector3(p.x + hx, padTop(p) + 0.05, p.z + hz));
  });
  const start = C.pads.findIndex((p) => p.kind === 'start');
  const sp = C.pads[start]!;
  // The start flag: pole and cloth only (above the pad top, so a tap on the pad itself is a jump, never a leave).
  const pole = flagSpot(C, start);
  const startFlagBox = new THREE.Box3(
    new THREE.Vector3(pole.x - 0.62, pole.y + 0.25, pole.z - 0.15),
    new THREE.Vector3(pole.x + 0.15, pole.y + FLAG_POLE + 0.12, pole.z + 0.15),
  );

  function build(): void {
    if (built) return;
    built = true;
    const blocks = padBlocks(C);
    const geo = new THREE.BoxGeometry(PK_BLOCK, PK_BLOCK, PK_BLOCK);
    for (const id of PAD_BLOCK_IDS) {
      const mine = blocks.filter((b) => b.id === id);
      if (mine.length === 0) continue;
      const mesh = new THREE.InstancedMesh(geo, blockSideMaterial(id), mine.length);
      mine.forEach((b, i) => mesh.setMatrixAt(i, m4.makeTranslation(b.x, b.y, b.z)));
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.name = `parkour-${id}`;
      group.add(mesh);
    }
    const flags = new THREE.Mesh(flagsGeometry(C), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0 }));
    flags.castShadow = true;
    flags.name = 'parkour-flags';
    group.add(flags, shadow, puff);
  }

  // The Jump button (the realm's look: crypt/fightButtons3d.css + realm/realm3d.css) and the run clock.
  const wrap = el('div', 'rl3d pk3d');
  wrap.hidden = true;
  const jumpBtn = el('button', 'fb3d-btn rl3d-jump');
  jumpBtn.type = 'button';
  jumpBtn.title = 'Jump [Space]';
  const icon = pixelIcon('jump');
  icon.classList.add('rl3d-icon');
  jumpBtn.append(icon, el('span', 'rl3d-label', 'Jump'));
  wrap.append(jumpBtn);
  const clock = el('div', 'pk3d-clock');
  Object.assign(clock.style, {
    position: 'absolute', left: '50%', top: 'calc(64px + env(safe-area-inset-top))', transform: 'translateX(-50%)', zIndex: '3',
    pointerEvents: 'none', fontFamily: 'var(--font)', fontSize: '18px', color: '#ffffff',
    textShadow: '1px 1px 0 #181425, -1px 1px 0 #181425, 1px -1px 0 #181425, -1px -1px 0 #181425',
  } satisfies Partial<CSSStyleDeclaration>);
  clock.hidden = true;
  h.ui.append(wrap, clock);

  let shown = false;
  let mode: Mode = 'off';
  let body: PkBody = pkStandOn(C, start);
  let run: PkRun = newPkRun();
  /** The feet height drawn now (the avatar's ground while the course holds it). */
  let shownH = 0;
  let hop: { a: Spot; b: Spot; k: number; then: () => void } | null = null;
  /** Tap-to-hop: the pad it runs to by itself (null = the stick, the keys or nothing). */
  let steer: number | null = null;
  let jumpQueued = false;
  let finishedAt: number | null = null;
  let warnedFlags = false;
  let now = 0;
  const keys = new Set<string>();
  const toCam = new THREE.Vector3();

  // The avatar's ground follows the course while it holds the avatar (the room's block stacks otherwise).
  let wrapped = false;
  const wrapGround = (): void => {
    if (wrapped) return;
    wrapped = true;
    const base = h.me.ground;
    h.me.ground = (p: Point) => (mode !== 'off' ? shownH : (base?.(p) ?? 0));
  };

  jumpBtn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (mode === 'run') jumpQueued = true;
  });
  addEventListener(
    'keydown',
    (e) => {
      if (mode !== 'run' || e.ctrlKey || e.metaKey || e.altKey || typing(e)) return;
      if (e.code === 'Space') {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (!e.repeat) jumpQueued = true;
      } else if (isMoveKey(e.code)) {
        keys.add(e.code);
        steer = null;
      }
    },
    true,
  );
  addEventListener('keyup', (e) => keys.delete(e.code), true);
  addEventListener('blur', () => keys.clear());

  const showUi = (on: boolean): void => {
    wrap.hidden = !on;
    if (!on) clock.hidden = true;
  };

  /** Puts the figure at (x, z) on height y: a one-frame walk from where it was, so the stride follows and the room camera follows. */
  function drive(from: { x: number; z: number }, x: number, z: number, y: number, dt: number): void {
    const c = h.me.c;
    c.groundY = y;
    shownH = y;
    const d = Math.hypot(x - from.x, z - from.z) * U;
    if (d > 0.05 && dt > 0) {
      const ux = ((x - from.x) * U) / d;
      const uz = ((z - from.z) * U) / d;
      c.pos = { x: from.x * U, y: from.z * U };
      c.speed = d / dt;
      // A hair past the goal: the walk is never quite done inside the frame, so the room camera keeps following.
      c.walk([c.pos, { x: x * U + ux * 2, y: z * U + uz * 2 }]);
    } else {
      c.stop();
      c.pos = { x: x * U, y: z * U };
    }
  }

  /** Stands the figure at once (a respawn, a poof). */
  function standAt(x: number, z: number, y: number): void {
    const c = h.me.c;
    c.stop();
    c.pos = { x: x * U, y: z * U };
    c.groundY = y;
    shownH = y;
  }

  function dust(x: number, y: number, z: number): void {
    if (reducedMotion()) return;
    puffAt = { x, y, z, age: 0 };
    puff.visible = true;
  }

  function stepPuff(dt: number): void {
    if (!puffAt) return;
    puffAt.age += dt;
    const k = puffAt.age / PUFF_S;
    if (k >= 1) {
      puffAt = null;
      puff.visible = false;
      return;
    }
    for (let i = 0; i < PUFF_N; i++) {
      const a = (i / PUFF_N) * Math.PI * 2 + 0.3;
      const r = 0.16 + 0.34 * (1 - (1 - k) ** 2);
      v3.set(puffAt.x + Math.cos(a) * r, puffAt.y + 0.05 + 0.12 * k, puffAt.z + Math.sin(a) * r);
      s3.setScalar(1.3 - 0.7 * k);
      puff.setMatrixAt(i, m4.compose(v3, q, s3));
    }
    puff.instanceMatrix.needsUpdate = true;
    puffMat.opacity = 0.75 * (1 - k);
  }

  function stepShadow(): void {
    shadow.visible = mode !== 'off';
    if (!shadow.visible) return;
    const x = h.me.c.pos.x / U;
    const z = h.me.c.pos.y / U;
    const top = supportAt(C, x, z, shownH + 1e-3, 0).top;
    const k = Math.min(1, Math.max(0, shownH - top) / 1.2);
    shadow.position.set(x, top + 0.02, z);
    shadow.scale.setScalar(1 - 0.25 * k);
    shadowMat.opacity = SHADOW_LOW + (SHADOW_HIGH - SHADOW_LOW) * k;
  }

  function setClock(text: string | null): void {
    clock.hidden = text === null;
    if (text !== null && clock.textContent !== text) clock.textContent = text;
  }

  function hopTo(a: Spot, b: Spot, then: () => void): void {
    mode = 'hop';
    setParkourOn(true);
    hop = { a, b, k: 0, then };
    h.me.c.face(Math.atan2(b.x - a.x, b.z - a.z));
  }

  function stepHop(dt: number): void {
    if (!hop) return;
    const from = { x: h.me.c.pos.x / U, z: h.me.c.pos.y / U };
    hop.k = Math.min(1, hop.k + dt / HOP_S);
    const k = hop.k;
    const e = 1 - (1 - k) ** 2;
    const x = hop.a.x + (hop.b.x - hop.a.x) * e;
    const z = hop.a.z + (hop.b.z - hop.a.z) * e;
    const arc = reducedMotion() ? 0 : 4 * HOP_ARC * k * (1 - k);
    drive(from, x, z, hop.a.h + (hop.b.h - hop.a.h) * k + arc, dt);
    if (k >= 1) {
      const { then, b } = hop;
      hop = null;
      dust(b.x, b.h, b.z);
      then();
    }
  }

  /** On the start: the course holds the avatar now. */
  function begin(): void {
    body = pkStandOn(C, start);
    run = newPkRun();
    steer = null;
    jumpQueued = false;
    finishedAt = null;
    warnedFlags = false;
    keys.clear();
    standAt(body.x, body.z, body.h);
    mode = 'run';
    showUi(true);
    const best = readBest();
    if (!seenBefore()) {
      writeKey(SEEN_KEY, '1');
      h.toast('Practice course: run to the gold flag, past both blue flags. Jump with the button, Space or a tap; tap a block to hop to it.');
    } else h.toast(best === null ? 'Go when you are ready. The clock starts when you jump.' : `Your best is ${pkTime(best)}. The clock starts when you jump.`);
  }

  /** Off the course into the park at this room spot. */
  function end(at: { x: number; z: number }): void {
    mode = 'off';
    hop = null;
    steer = null;
    keys.clear();
    setParkourOn(false);
    showUi(false);
    shadow.visible = false;
    const c = h.me.c;
    c.speed = HOTEL_WALK_SPEED;
    standAt(at.x, at.z, 0);
    void h.api.stopWalk({ x: at.x * U, y: at.z * U });
  }

  /** Steps down off the course to the nearer exit (a hop; from far away a poof). */
  function stepOff(): void {
    const x = h.me.c.pos.x / U;
    const z = h.me.c.pos.y / U;
    const ex = Math.hypot(x - C.exitStart.x, z - C.exitStart.z) <= Math.hypot(x - C.exitFinish.x, z - C.exitFinish.z) ? C.exitStart : C.exitFinish;
    setClock(null);
    if (Math.hypot(x - ex.x, z - ex.z) > HOP_FAR) {
      dust(x, shownH, z);
      end(ex);
      dust(ex.x, 0, ex.z);
      return;
    }
    hopTo({ x, z, h: shownH }, { x: ex.x, z: ex.z, h: 0 }, () => end(ex));
  }

  function readInput(): PkInput {
    const f = parkourFeed();
    const sv = f?.stick() ?? { x: 0, y: 0, m: 0 };
    const k = keysDir(keys);
    const v = sv.m > 0 ? sv : { x: k.x, y: k.y, m: Math.hypot(k.x, k.y) };
    const jump = jumpQueued;
    jumpQueued = false;
    if (v.m > 0 && f) {
      steer = null;
      f.camera().getWorldDirection(toCam).negate();
      const g = groundDir(v.x, v.y, toCam.x, toCam.z);
      const l = Math.hypot(g.x, g.z) || 1;
      const push = Math.min(1, v.m);
      return { dx: (g.x / l) * push, dz: (g.z / l) * push, jump };
    }
    if (steer !== null) {
      const p = C.pads[steer]!;
      const dx = p.x - body.x;
      const dz = p.z - body.z;
      const d = Math.hypot(dx, dz);
      if (body.grounded && body.pad === steer && d < 0.08) steer = null;
      else if (d > 1e-6) {
        const push = Math.min(1, d / 0.3);
        return { dx: (dx / d) * push, dz: (dz / d) * push, jump, auto: true };
      }
    }
    return { dx: 0, dz: 0, jump };
  }

  function finish(): void {
    const best = readBest();
    const ms = run.ms;
    if (best === null || ms < best) writeKey(PARK_BEST_KEY, String(Math.round(ms)));
    const medal = pkMedal(C, ms);
    h.toast(pkFinishLine(C, ms, best));
    audio3d.sfx(medal === 'gold' ? 'perfect' : 'confirm');
    setClock(medal ? `${pkTime(ms)}  ${medal[0]!.toUpperCase()}${medal.slice(1)}` : pkTime(ms));
    finishedAt = now;
  }

  function stepRun(dt: number): void {
    const from = { x: body.x, z: body.z };
    const s = stepCourse(C, run, body, readInput(), dt * 1000);
    run = s.run;
    body = s.body;
    let teleported = false;
    for (const ev of s.events) {
      if (ev === 'jump') audio3d.sfx('place', 0.7);
      else if (ev === 'land') {
        dust(body.x, body.h, body.z);
        audio3d.sfx('step');
      } else if (ev === 'start') setClock(pkTime(0));
      else if (ev === 'flag') {
        audio3d.sfx('ready');
        h.toast('Flag! A fall brings you back here.');
      } else if (ev === 'fall') {
        // J7: straight back on the last flag; the clock runs on, nothing else is lost.
        teleported = true;
        steer = null;
        dust(body.x, body.h, body.z);
        audio3d.sfx('unripe');
      } else if (ev === 'needFlags' && !warnedFlags) {
        warnedFlags = true;
        h.toast('Touch both blue flags first, then the gold one.');
      } else if (ev === 'finish') finish();
      else if (ev === 'leave') {
        standAt(body.x, body.z, 0);
        return stepOff();
      }
    }
    if (teleported) standAt(body.x, body.z, body.h);
    else drive(from, body.x, body.z, body.h, dt);
    if (run.phase === 'running') setClock(pkTime(run.ms));
    if (run.phase === 'done' && finishedAt !== null && now - finishedAt > FINISH_REST_S && body.grounded) stepOff();
  }

  /** The nearest pad a tap ray hits (-1 = none). */
  function padHit(ray: THREE.Raycaster): number {
    let best = -1;
    let bestD = Infinity;
    padBoxes.forEach((b, i) => {
      const p = ray.ray.intersectBox(b, v3);
      if (!p) return;
      const d = p.distanceTo(ray.ray.origin);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    });
    return best;
  }

  /** Off the course: a tap on it walks to the start and hops on. */
  function goToStart(): void {
    const p = h.me.pos;
    const near = Math.hypot(p.x / U - C.stand.x, p.y / U - C.stand.z) <= STAND_REACH;
    const hopOn = (): void => {
      if (mode !== 'off' || !shown) return;
      const at = h.me.pos;
      // A later tap took the avatar elsewhere: no hop from there.
      if (Math.hypot(at.x / U - C.stand.x, at.y / U - C.stand.z) > STAND_REACH) return;
      wrapGround();
      hopTo({ x: at.x / U, z: at.y / U, h: 0 }, { x: sp.x, z: sp.z, h: padTop(sp) }, begin);
    };
    if (near) return hopOn();
    void h.api.walk({ x: C.stand.x * U, y: C.stand.z * U }).then((path) => {
      if (!path) return void h.toast('You cannot reach the course from here.');
      h.me.follow(path, hopOn, true);
    });
  }

  place.tap = (ray: THREE.Raycaster, ground: Point | null): boolean => {
    if (!shown || place.fishing) return tap.call(place, ray, ground);
    if (mode === 'hop') return true;
    if (mode === 'run') {
      if (ray.ray.intersectsBox(startFlagBox)) {
        if (run.phase === 'done') return true;
        h.toast('You left the course.');
        stepOff();
        return true;
      }
      const at = padHit(ray);
      if (at >= 0 && at !== body.pad) steer = at;
      else jumpQueued = true;
      return true;
    }
    if (ray.ray.intersectsBox(startFlagBox) || padHit(ray) >= 0) {
      goToStart();
      return true;
    }
    return tap.call(place, ray, ground);
  };

  place.update = (dt: number, t: number, yaw: number): void => {
    update.call(place, dt, t, yaw);
    if (!shown) return;
    now = t;
    const d = Math.min(dt, 0.1);
    if (mode === 'hop') stepHop(d);
    else if (mode === 'run') stepRun(d);
    stepPuff(d);
    stepShadow();
  };

  place.enter = (room: Room): void => {
    enter?.call(place, room);
    if (!parkOn()) return;
    build();
    if (!shown) h.scene.add(group);
    shown = true;
  };

  place.leave = (): void => {
    leave?.call(place);
    if (mode !== 'off') {
      // A room change under the course: the new room sets the position; only let go of the avatar.
      mode = 'off';
      hop = null;
      setParkourOn(false);
      h.me.c.speed = HOTEL_WALK_SPEED;
      h.me.c.groundY = 0;
      shownH = 0;
    }
    showUi(false);
    keys.clear();
    shown = false;
    puffAt = null;
    puff.visible = false;
    shadow.visible = false;
    group.removeFromParent();
  };
}
