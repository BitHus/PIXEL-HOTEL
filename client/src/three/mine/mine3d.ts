// THE DIG MINE in 3D (MG-3 / J4 / J5 / J6 on the shared rules): its own scene and iso camera (core/cameraRig.ts, follows the avatar),
// the run from the GameAPI (mineStart, dungeonAdvance every frame with the elapsed time, dungeonInput for taps), the cave view
// (mineMap3d.ts), enemies and ground drops (mineMobs3d.ts), the HUD (mineHud3d.ts: hp, depth, run bag, portal arrow, Rope up).
// INPUT like the 2D dig mine: a press on a block digs at once and holding keeps digging on the pickaxe beat (sliding moves on to the
// next block), a press on the floor walks and a hold or drag steers, a tap on an enemy hits once (no hold-to-hit). Two fingers zoom
// and turn. The exit choice and the result use the 2D run screens. No rule here: the run is only drawn and fed inputs.
import * as THREE from 'three';
import {
  DUNGEON_BLOCK, DUNGEON_NAV_CELL, DUNGEON_TICK_MS, MINE_UNLOCK_LEVEL, ROPE_UP_MS, digHoldReady, digLightPxOf, runPortalHint, steerCellChange,
  type DungeonInput, type DungeonRun, type GameAPI, type MineBlockId, type RunResult, type RunUpdate,
} from '@pixel-hotel/shared';
import { FogMemory } from '../../dungeon/fog.ts';
import { confirmBuy } from '../../ui/confirmBuy.ts';
import type { GainPopups } from '../../ui/gainPopups.ts';
import { flashScreen, showExitChoice, showResume, showRunResult } from '../../ui/runScreens.ts';
import type { Toast } from '../../ui/toast.ts';
import { createCameraRig } from '../core/cameraRig.ts';
import type { Screen } from '../core/input.ts';
import type { Stage } from '../core/stage.ts';
import { hex } from '../kit.ts';
import type { OwnAvatar3d } from '../people/ownAvatar.ts';
import { cellAtPx, diggableCell } from './mineLayout.ts';
import { createMineHud3d } from './mineHud3d.ts';
import { mineBlockLook } from './mineLooks.ts';
import { MineMap3d } from './mineMap3d.ts';
import { MineMobs3d } from './mineMobs3d.ts';

const U = DUNGEON_BLOCK;
/** Finger slack for tapping an enemy (CSS px). */
const ENEMY_TAP_PX = 40;
/** The mine's start zoom (a little closer than the rooms: the cave is dark, the blocks near). */
const MINE_ZOOM = 1.25;
/** The longest real gap one frame feeds the run (ms): after a hidden tab the run does not jump ahead. */
const RUN_GAP_MAX_MS = 250;
/** The camera's follow slack in the mine (share of the view height; the rooms use FOLLOW_DEADZONE 0.16). */
const MINE_FOLLOW_SLACK = 0.08;

export interface Mine3dHooks {
  api: GameAPI;
  ui: HTMLElement;
  stage: Stage;
  me: OwnAvatar3d;
  toast: Toast;
  popups: GainPopups;
  /** The result button reads "Back to the <this>" (e.g. 'tavern'). */
  backTo(): string;
  /** A sound (audio/audio3d.ts sfx). */
  sfx?(name: 'punch' | 'break'): void;
  /** The visit started (the mine music). */
  entered?(): void;
  /** The visit ended (banked or carried out): the caller refreshes the bag and the room HUD. */
  done(result: RunResult): void | Promise<void>;
}

interface Chip {
  mesh: THREE.Mesh;
  v: THREE.Vector3;
  age: number;
}

export function setupMine3d(h: Mine3dHooks) {
  const { api, me, toast } = h;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#07060c');
  const hemi = new THREE.HemisphereLight('#5a5f8a', '#1a1018', 0.55);
  const lantern = new THREE.PointLight(hex('butter'), 7, 9, 1.3);
  scene.add(hemi, lantern);
  const map = new MineMap3d(scene);
  const mobs = new MineMobs3d(scene);
  const rig = createCameraRig({ x: 0, z: 0 });
  h.stage.onResize((w, hh) => rig.setSize(w, hh));
  const ray = new THREE.Raycaster();
  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const fog = new FogMemory();
  const hud = createMineHud3d(h.ui, { potion: () => input({ t: 'drink_potion' }), ropeUp: () => input({ t: 'rope_up' }) });

  let run: DungeonRun | null = null;
  let active = false;
  let halted = false;
  let busy = false;
  let pendingMs = 0;
  /** Where the avatar was in its room before the visit (it comes back there). */
  let home: { x: number; y: number } | null = null;
  let disp = { x: 0, y: 0 };
  let shake = 0;
  const chips: Chip[] = [];
  /** The press: a held dig (cell), a walk, or a tap-only enemy. */
  let press: { kind: 'dig' | 'walk' | 'enemy'; cell: number | null; enemy: number | null; at: Screen } | null = null;
  let steerKey: string | null = null;
  let lastDigSent = -Infinity;
  let zoomed = false;
  /** performance.now() of the last frame (null = the first frame of a visit). */
  let lastFrameAt: number | null = null;
  /** The avatar's room walking speed (the mine drives it by the run's position). */
  let roomSpeed = me.c.speed;

  const rayAt = (s: Screen): THREE.Raycaster => {
    ray.setFromCamera(new THREE.Vector2((s.x / innerWidth) * 2 - 1, -(s.y / innerHeight) * 2 + 1), rig.camera);
    return ray;
  };
  const floorPx = (s: Screen): { x: number; y: number } | null => {
    const p = rayAt(s).ray.intersectPlane(ground, new THREE.Vector3());
    return p ? { x: p.x * U, y: p.z * U } : null;
  };
  /** The diggable block under a screen point: the drawn block hit, else the cell under the floor point (a wall cut low). */
  const blockUnder = (s: Screen): number | null => {
    if (!run) return null;
    const hit = map.pick(rayAt(s));
    if (hit !== null) return diggableCell(run, hit, fog.seen);
    const p = floorPx(s);
    return p ? diggableCell(run, cellAtPx(run, p.x, p.y), fog.seen) : null;
  };

  function input(i: DungeonInput): void {
    if (!run || halted) return;
    void api.dungeonInput(i).then((u) => u && handle(u));
  }

  function sendDig(cell: number): void {
    if (!run) return;
    lastDigSent = run.timeMs + run.carryMs;
    input({ t: 'click_dig', c: cell % run.map.cols, r: Math.floor(cell / run.map.cols) });
  }

  function newFloor(r: DungeonRun): void {
    fog.reset();
    map.setFloor(r);
    mobs.clear();
    disp = { x: r.player.x, y: r.player.y };
    me.c.pos = { ...disp };
    me.c.stop();
    rig.setBounds(r.map.cols, r.map.rows);
    rig.jumpTo({ x: disp.x / U, z: disp.y / U });
  }

  async function enter(r: DungeonRun, paused: boolean): Promise<void> {
    active = true;
    run = r;
    home = { ...me.c.pos };
    roomSpeed = me.c.speed;
    pendingMs = 0;
    lastFrameAt = null;
    busy = false;
    scene.add(me.c.root);
    me.c.hold('pickaxe');
    newFloor(r);
    rig.setSize(innerWidth, innerHeight);
    if (!zoomed) rig.zoomBy(MINE_ZOOM);
    zoomed = true;
    hud.show(true);
    h.entered?.();
    hud.refresh(r);
    if (paused) {
      halted = true;
      const resumed = showResume(h.ui, 'Your mine visit was saved. Tap Resume to go on.');
      skinPanels(h.ui);
      await resumed;
      await api.dungeonResume();
      halted = false;
      pendingMs = 0;
    }
    checkStatus();
  }

  function handle(u: RunUpdate): void {
    const before = run;
    if (!before || !active) return;
    run = u.run;
    if (u.run.map.n !== before.map.n || u.run.map.seed !== before.map.seed) newFloor(u.run);
    h.popups.show(u.gains);
    effects(u.run);
    hud.refresh(u.run);
    if (u.result) void finish(u.result);
    else checkStatus();
  }

  function effects(r: DungeonRun): void {
    for (const e of r.events) {
      if (e.t === 'dig') {
        map.punch(e.cell);
        h.sfx?.('punch');
        spawnChips(e.cell, r.dig?.kinds[e.cell] || 'stone', 4);
        faceCell(e.cell);
      } else if (e.t === 'dig_broken') {
        spawnChips(e.cell, e.kind, 10);
        h.sfx?.('break');
        faceCell(e.cell);
        if (e.kind !== 'stone' && e.kind !== 'dirt' && e.kind !== 'clay') shake = Math.max(shake, 0.12);
      } else if (e.t === 'dig_too_hard') toast('Too hard: mithril needs the steel pickaxe (forge it at the Blacksmith).');
      else if (e.t === 'cave_crack') toast('The floor cracks! Step away.');
      else if (e.t === 'cave_in') {
        shake = 0.25;
        flashScreen(h.ui, 160);
      } else if (e.t === 'enemy_hit') {
        flashScreen(h.ui, 120);
        shake = Math.max(shake, 0.12);
      } else if (e.t === 'hit') mobs.hit(e.enemyId);
      else if (e.t === 'kill') mobs.kill(e.enemyId);
      else if (e.t === 'level_up') toast(`Level ${e.level}!`);
      else if (e.t === 'drop_full') toast('Bag full: that one stays on the ground.');
      else if (e.t === 'rope_start') toast('Roping up: stand still for 3 seconds.');
      else if (e.t === 'rope_broken') toast(e.why === 'hurt' ? 'The rope slipped: you were hurt.' : 'You let go of the rope.');
      else if (e.t === 'potion') toast(`+${e.healed} hp`);
    }
  }

  function faceCell(cell: number): void {
    if (!run) return;
    const cx = ((cell % run.map.cols) + 0.5) * U;
    const cy = (Math.floor(cell / run.map.cols) + 0.5) * U;
    me.c.face(Math.atan2(cx - disp.x, cy - disp.y));
  }

  function spawnChips(cell: number, kind: MineBlockId | '', n: number): void {
    if (!run || !kind) return;
    const look = mineBlockLook(kind);
    const cx = (cell % run.map.cols) + 0.5;
    const cz = Math.floor(cell / run.map.cols) + 0.5;
    // The chips fly away from the avatar (J4).
    const away = Math.atan2(cx - disp.x / U, cz - disp.y / U);
    for (let i = 0; i < n; i++) {
      const mesh = new THREE.Mesh(chipGeo, new THREE.MeshStandardMaterial({ color: hex(i % 3 ? look.base : look.detail), roughness: 1 }));
      mesh.position.set(cx, 0.6, cz);
      const a = away + (i / n - 0.5) * 2.2;
      chips.push({ mesh, v: new THREE.Vector3(Math.sin(a) * 1.8, 2.2 + (i % 4) * 0.5, Math.cos(a) * 1.8), age: 0 });
      scene.add(mesh);
    }
  }

  function checkStatus(): void {
    const r = run;
    if (!r || halted || r.status !== 'exit_choice') return;
    halted = true;
    const asked = showExitChoice(h.ui, { floor: r.floor, maxFloors: r.maxFloors, slots: r.bag.slots.length, gold: r.bag.gold });
    skinPanels(h.ui);
    void asked.then((choice) => {
      halted = false;
      pendingMs = 0;
      input({ t: 'choose_exit', choice });
    });
  }

  async function finish(result: RunResult): Promise<void> {
    halted = true;
    press = null;
    const shown = showRunResult(h.ui, result, h.backTo());
    skinPanels(h.ui);
    await shown;
    active = false;
    halted = false;
    run = null;
    hud.show(false);
    mobs.clear();
    for (const c of chips) scene.remove(c.mesh);
    chips.length = 0;
    me.c.hold(null);
    h.stage.scene.add(me.c.root);
    if (home) me.c.pos = { ...home };
    me.c.stop();
    me.c.speed = roomSpeed;
    h.popups.clear();
    await h.done(result);
  }

  /** The held dig on the pickaxe beat: the rule's clock decides (J4 digHoldReady), one request per accepted swing. */
  function holdDig(): void {
    const r = run;
    if (!r || !press || press.kind !== 'dig' || halted || r.status !== 'active') return;
    let cell = press.cell;
    if (cell === null || !r.dig?.kinds[cell]) {
      // Broken (or slid off): go on with the block under the finger, if any.
      cell = blockUnder(press.at);
      press.cell = cell;
      if (cell === null) return;
    }
    const now = r.timeMs + r.carryMs;
    const p = r.player;
    if (p.pendingDig && p.targetDig === cell) return; // that swing is on its way
    if (!digHoldReady(now, p.pickReadyAt) || now - lastDigSent < DUNGEON_TICK_MS) return;
    sendDig(cell);
  }

  function steer(at: Screen): void {
    const p = floorPx(at);
    if (!p) return;
    const key = steerCellChange(steerKey, p, DUNGEON_NAV_CELL);
    if (key === null) return;
    steerKey = key;
    input({ t: 'click_point', x: p.x, y: p.y });
  }

  return {
    get active(): boolean {
      return active;
    },
    camera: rig.camera,
    scene,
    /** The Worlds card: the level gate, a question, then in. */
    async askEnter(): Promise<void> {
      if (active) return;
      const p = await api.getPlayer();
      if (p.level < MINE_UNLOCK_LEVEL) return toast(`The mine opens at level ${MINE_UNLOCK_LEVEL}.`);
      const detail = 'Free. Dig through the rock with your pickaxe: tap a block, or hold to keep digging. Find the glowing portal to go deeper, mind the cracking floor, and Rope up any time to climb out with everything.';
      if (!(await confirmBuy(h.ui, { name: 'The mine', detail, price: null, yes: 'Enter' }))) return;
      const r = await api.mineStart();
      if (!r) return toast('The mine cannot be entered now.');
      await enter(r, false);
    },
    enter,
    press(at: Screen): boolean {
      const r = run;
      if (!r || halted || r.status !== 'active') return true;
      steerKey = null;
      const enemy = mobs.enemyAt(r, (v) => rig.toScreen(v), at, ENEMY_TAP_PX, fog.lit);
      if (enemy) {
        press = { kind: 'enemy', cell: null, enemy: enemy.id, at };
        return true;
      }
      const cell = blockUnder(at);
      if (cell !== null) {
        press = { kind: 'dig', cell, enemy: null, at };
        sendDig(cell); // a press hits at once
        return true;
      }
      press = { kind: 'walk', cell: null, enemy: null, at };
      steer(at);
      return true;
    },
    move(at: Screen): void {
      if (!press) return;
      press.at = at;
      if (press.kind === 'dig') {
        // Sliding moves on to the block under the finger (never pans).
        const cell = blockUnder(at);
        if (cell !== null) press.cell = cell;
      } else if (press.kind === 'walk') steer(at);
    },
    release(_at: Screen, tap: boolean): void {
      if (press?.kind === 'enemy' && tap && press.enemy !== null) input({ t: 'click_enemy', id: press.enemy });
      press = null;
      steerKey = null;
    },
    turn: (d: 1 | -1) => rig.turn(d),
    drag: (dx: number) => rig.drag(dx),
    dragEnd: () => rig.dragEnd(),
    zoom: (f: number) => rig.zoomBy(f),
    /** One frame: the run advances by the real time, then the cave is drawn. */
    frame(dt: number, t: number): void {
      const r = run;
      if (!active || !r) return;
      // The run's clock takes the REAL elapsed time (the frame dt is capped at 50 ms, which would slow the run on slow frames);
      // a long gap (a hidden tab) is cut to RUN_GAP_MAX_MS.
      const nowMs = performance.now();
      const realMs = lastFrameAt === null ? dt * 1000 : Math.min(RUN_GAP_MAX_MS, nowMs - lastFrameAt);
      lastFrameAt = nowMs;
      if (!halted) {
        pendingMs += realMs;
        if (!busy) {
          const take = pendingMs;
          pendingMs = 0;
          busy = true;
          void api.dungeonAdvance(take).then((u) => {
            busy = false;
            if (u) handle(u);
          });
        }
      }
      holdDig();
      // The avatar glides after the run's position (the rule moves it in 100 ms ticks).
      const tx = r.player.x;
      const ty = r.player.y;
      const d = Math.hypot(tx - disp.x, ty - disp.y);
      if (d > 0.3) {
        const stepPx = Math.min(d, Math.max(90, d * 9) * dt);
        disp = { x: disp.x + ((tx - disp.x) / d) * stepPx, y: disp.y + ((ty - disp.y) / d) * stepPx };
        if (d > 48) disp = { x: tx, y: ty }; // a jump (stairs, a new floor): no glide
        me.c.speed = 1e6;
        me.c.walk([me.c.pos, { ...disp }]);
      }
      me.update(dt, t);
      const ax = disp.x / U;
      const az = disp.y / U;
      const lightPx = digLightPxOf(r.player.skill);
      fog.update(r.map, disp, lightPx);
      const g = rig.ground();
      map.refresh(r, fog.seen, fog.seen.size, { x: ax, z: az }, g);
      const hint = runPortalHint(r);
      map.update(dt, t, { x: ax, z: az }, hint?.near ?? 0);
      mobs.update(dt, t, r, fog.lit, { x: ax, z: az });
      // The lantern hangs a little toward the camera, so the avatar's face and the blocks in front are lit (not only the top of its head).
      lantern.position.set(ax + g.x * 0.7, 2.3, az + g.z * 0.7);
      lantern.distance = (lightPx / U) * 1.35;
      lantern.intensity = 6.5 + Math.sin(t * 9) * 0.25 + Math.sin(t * 23) * 0.15;
      for (let i = chips.length - 1; i >= 0; i--) {
        const c = chips[i]!;
        c.age += dt;
        c.v.y -= 9 * dt;
        c.mesh.position.addScaledVector(c.v, dt);
        if (c.mesh.position.y < 0.04) {
          c.mesh.position.y = 0.04;
          c.v.multiplyScalar(0.4);
        }
        if (c.age > 0.6) {
          scene.remove(c.mesh);
          chips.splice(i, 1);
        }
      }
      // A tight follow (the cave is dark: the avatar stays near the middle; on a narrow phone the slack shrinks with the width).
      rig.update(dt, { x: ax, z: az }, MINE_FOLLOW_SLACK * Math.min(1, innerWidth / innerHeight));
      if (shake > 0) {
        shake = Math.max(0, shake - dt);
        const a = shake * 0.35;
        rig.camera.position.x += Math.sin(t * 70) * a;
        rig.camera.position.z += Math.cos(t * 83) * a;
      }
      const head = rig.toScreen(new THREE.Vector3(ax, 2.2, az));
      h.popups.update(head);
      const portal = rig.toScreen(new THREE.Vector3(r.map.exit.c + 0.5, 0.6, r.map.exit.r + 0.5));
      hud.arrow(hint, rig.toScreen(new THREE.Vector3(ax, 0.8, az)), portal, t);
      const ropeAt = r.player.ropeUpAt;
      hud.rope(ropeAt != null ? Math.max(0, Math.min(1, 1 - (ropeAt - r.timeMs) / ROPE_UP_MS)) : null);
      h.stage.renderer.render(scene, rig.camera);
    },
    /** Draw calls of the last frame (perf check). */
    calls: () => h.stage.renderer.info.render.calls,
    /** For the end-to-end hook. */
    get run(): DungeonRun | null {
      return run;
    },
    seen: () => fog.seen,
  };
}

const chipGeo = new THREE.BoxGeometry(0.09, 0.09, 0.09);

/** The 2D run screens still carry the retired .frame class: give them the Lantern Dark look (lantern.css .confirm-panel.ui-panel). */
export function skinPanels(ui: HTMLElement): void {
  for (const b of ui.querySelectorAll<HTMLElement>('.run-panel:not(.ui-panel)')) b.classList.add('ui-panel');
}

export type Mine3d = ReturnType<typeof setupMine3d>;
