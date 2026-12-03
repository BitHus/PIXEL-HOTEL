// INPUT ROUTER (3D, split out of main.ts, NOTES MAIN SPLIT): who gets a press, a tap, a hold, a drag, a pinch and the stick.
// A tap acts, a hold walks, a drag moves the view, two fingers zoom AND twist (FREE ROTATION, owner 2 Dec; PC: right-drag or Z / C turns, free).
// 3D STICK IN ROOMS (NOTES): moving is separate from acting. 'Move with' (Settings): Joystick = the floating stick (left part of a
// touch screen) and the keys move, a tap on empty floor only shows a ring; Tap = tap / hold the floor to walk (as before); Both =
// either. Not chosen: Both everywhere (AUDIT 2 DEC). WASD / arrows always move in rooms.
// Order (NOTES 3D MODULE LAYOUT): press = run > paint > pour > build > lake > blocks; tap = panel close > build > cat > usable > place >
// blocks > door > walk; hold = water stop > line place > hold-walk. No rules here.
import type * as THREE from 'three';
import { Box3 } from 'three';
import { BUILD_CELL, type GameAPI } from '@pixel-hotel/shared';
import { loadPrefs } from '../../api/prefs.ts';
import type { SaveStorage } from '../../api/saveStorage.ts';
import type { Panels } from '../../ui/panels.ts';
import type { Build3d } from '../build/build3d.ts';
import type { Paint3d } from '../build/paint3d.ts';
import type { Cat3d } from '../cat/cat3d.ts';
import type { BlockPlay3d } from '../game/blockPlay3d.ts';
import type { Inventory3d } from '../game/inventory3d.ts';
import type { ItemUse3d } from '../game/itemUse3d.ts';
import type { Lake3d } from '../game/lakePlay3d.ts';
import type { Places3d } from '../game/places3d.ts';
import { setupStickWalk3d } from '../game/stickWalk3d.ts';
import type { TapForgive3d } from '../game/tapForgive3d.ts';
import type { OwnAvatar3d } from '../people/ownAvatar.ts';
import type { Realm3d } from '../realm/realm3d.ts';
import type { RoomView3d } from '../room/roomView.ts';
import type { CameraRig } from './cameraRig.ts';
import type { GameMenu } from './gameMenu3d.ts';
import { attachInput, type Screen } from './input.ts';
import { controlsStyle, defaultMode, type MoveMode, placeMode, tapWalkOn, runStickOn } from './moveMode.ts';
import { createStick3d } from './stick3d.ts';
import { secondFingerOnClaim } from './gestures.ts';

/** The move settings: 'Move with' (null = auto) and CONTROLS BY PLACE (trial, NOTES CONTROLS BY PLACE: the Settings row or ?controls=place). */
export interface MoveModes3d {
  /** The stored 'Move with' choice, null = auto. */
  chosen: MoveMode | null;
  /** The stored controls style choice (the flag in the address wins). */
  controlsChosen: ReturnType<typeof loadPrefs>['controls'];
  /** ?controls=... in the address, or null. */
  readonly controlsFlag: string | null;
  controls(): ReturnType<typeof controlsStyle>;
  /** The active mode: the place (a run or a room) and the controls style decide, else the chosen (or auto) mode. */
  moveMode(): MoveMode;
}

export function createMoveModes3d(storage: SaveStorage, inRun: () => boolean): MoveModes3d {
  const touchFirst = matchMedia('(pointer: coarse)').matches;
  const prefs = loadPrefs(storage);
  const m: MoveModes3d = {
    chosen: prefs.moveWith,
    controlsChosen: prefs.controls,
    controlsFlag: new URLSearchParams(location.search).get('controls'),
    controls: () => controlsStyle(m.controlsChosen, m.controlsFlag),
    moveMode: () => placeMode(inRun() ? 'run' : 'room', m.controls(), m.chosen ?? defaultMode(touchFirst, innerWidth, innerHeight)),
  };
  return m;
}

/** O18: half the width (world units) of the own figure's tap box while seated or lying. */
const SELF_HALF = 0.35;

/** A run that owns the screen and the input (the mine, the crypt or the realm). */
interface RunInput {
  press(at: Screen): boolean;
  move(at: Screen): void;
  release(at: Screen, tap: boolean): void;
  zoom(f: number): void;
  turn(d: number): void;
  drag(dx: number): void;
  dragEnd(): void;
  /** FREE ROTATION (owner 2 Dec): the camera's yaw controls, the same on the room rig, the crypt, the mine and the realm. */
  spin(dir: -1 | 0 | 1): void;
  rotate(rad: number): void;
  rotateEnd(): void;
  resetYaw(): void;
  readonly yaw: number;
}

export interface InputRouter3dHooks {
  api: GameAPI;
  canvas: HTMLElement;
  ui: HTMLElement;
  panels: Panels;
  menu: GameMenu;
  rig: CameraRig;
  view: RoomView3d;
  me: OwnAvatar3d;
  modes: MoveModes3d;
  rayAt(s: Screen): THREE.Raycaster;
  /** The first view stops at the first walk or pan. */
  walked(): void;
  /** The run on screen, or null in a room. */
  runOn(): RunInput | null;
  mineOrCrypt(): boolean;
  realm: Realm3d;
  build: Build3d;
  paint: Paint3d;
  blocks: BlockPlay3d;
  lake: Lake3d;
  places: Places3d;
  cat: Cat3d;
  usables: ItemUse3d;
  forgive: TapForgive3d;
  inventory: Inventory3d;
  /** The tavern's pour (a press anywhere in the tavern while a pour waits). */
  pour: { claims(at: Screen): boolean; down(at: Screen): void; up(): void };
  /** C1 Lantern Glass: while on, a tap shows an info card and a press never punches or walks. */
  glass?: { on(): boolean; tap(at: Screen): boolean };
}

export function setupInputRouter3d(h: InputRouter3dHooks) {
  const { api, panels, menu, rig, view, me, modes, rayAt, realm, build, paint, blocks, lake, places, cat, usables, forgive, inventory } = h;
  const moveMode = modes.moveMode;
  /** The stick and the keys may move the avatar: a room in play mode, nothing open, not building or painting. */
  const freeToMove = (): boolean => !h.mineOrCrypt() && !realm.active && panels.open === null && !menu.isOpen && !build.busy && !paint.active && !inventory.drawer.isOpen;
  /** Q8: in a run the stick always works (no panel or menu open); By place feeds it to the run's stick(), Same to its Q8 steerer. */
  const stickMayTake = (): boolean => (h.mineOrCrypt() ? panels.open === null && !menu.isOpen : freeToMove());
  let holdCell = '';
  // O18 NEVER STUCK ON A SEAT: seated or lying, a tap on your own figure stands up (GameAPI.walk to where you are: the rule picks the
  // nearest cell the door reaches, never a shut pocket), and in Joystick mode a floor tap stands up too instead of only the ring.
  const seatedNow = (): boolean => me.c.seated || me.c.lying;
  const standUp = (): void => {
    h.walked();
    void api.walk({ ...me.pos }).then((path) => path && me.follow(path, null, false));
  };
  const selfBox = new Box3();
  const tapsSelf = (r: THREE.Raycaster): boolean => {
    const p = me.c.root.position;
    selfBox.min.set(p.x - SELF_HALF, p.y, p.z - SELF_HALF);
    selfBox.max.set(p.x + SELF_HALF, me.c.headTopY() + 0.1, p.z + SELF_HALF);
    return r.ray.intersectsBox(selfBox);
  };
  const walkTo = (s: Screen, ring: boolean): void => {
    const p = view.floorPoint(rayAt(s));
    if (!p) return;
    // Joystick only: a tap on empty floor never walks (a ring shows where it landed); taps on things still walk there and use them.
    if (!tapWalkOn(moveMode())) {
      if (seatedNow()) return standUp();
      if (ring) me.mark(p);
      return;
    }
    h.walked();
    void api.walk(p).then((path) => path && me.follow(path, null, ring));
  };
  /** The normal room tap (set where attachInput is wired below); a quick stick tap in a room uses it too (AUDIT 2 DEC). */
  let roomTap: (at: Screen) => void = () => {};
  const stick = createStick3d(h.canvas, h.ui, {
    // A run's own press handles taps; the stick must still be on there (Q8), so the run counts as Both (Same) or Joystick (By place).
    mode: () => (h.mineOrCrypt() && !runStickOn(modes.controls()) ? 'both' : moveMode()),
    // In the realm the stick moves the realm avatar (realm/realmInput3d.ts reads stick.vec).
    allowed: () => stickMayTake() || (realm.active && panels.open === null && !menu.isOpen),
    tapWalk: (at) => {
      if (realm.active) return realm.tapWalk(at);
      if (h.mineOrCrypt()) return;
      holdCell = '';
      walkTo(at, true);
    },
    // REVIEW M1: in the crypt and the mine a short stick tap is a normal run tap (hit an enemy, open a chest, dig, walk there).
    tapActs: () => h.mineOrCrypt(),
    inRealm: () => realm.active,
    // AUDIT 2 DEC: in a room a quick tap by the stick thumb is the normal room tap (a guest or a thing in the stick zone is served / used).
    act: (at) => {
      const rn = h.runOn();
      if (rn) {
        if (rn.press(at)) rn.release(at, true);
        return;
      }
      roomTap(at);
    },
  });
  const stickWalk = setupStickWalk3d({
    api,
    me,
    camera: () => rig.camera,
    room: () => view.room,
    items: () => view.items,
    stick: () => stick.vec,
    enabled: freeToMove,
    inRoom: () => !h.mineOrCrypt() && !realm.active,
    moved: () => {
      h.walked();
      if (view.room.kind === 'lakeside') lake.walkedAway();
    },
  });
  /** Who owns the press now: the pour, building, the lake, the blocks or the paint. */
  let owner: 'pour' | 'build' | 'lake' | 'blocks' | 'paint' | null = null;
  /** The camera a held Z / C spins (REVIEW L2). */
  let spunOn: { spin(dir: -1 | 0 | 1): void } | null = null;
  attachInput(h.canvas, {
    press: (at) => {
      const rn = h.runOn();
      if (rn) return rn.press(at);
      owner = null;
      blocks.pressEnded();
      if (h.glass?.on()) return false;
      if (paint.press(at)) {
        owner = 'paint';
        return true;
      }
      if (view.room.kind === 'shop' && h.pour.claims(at)) {
        h.pour.down(at);
        owner = 'pour';
      } else if (build.press(at)) owner = 'build';
      else if (view.room.kind === 'lakeside') {
        const r = rayAt(at);
        if (lake.press(at, r, view.groundPoint(r))) owner = 'lake';
      } else if (blocks.press(at)) owner = 'blocks';
      return owner !== null;
    },
    move: (at) => {
      const rn = h.runOn();
      if (rn) return rn.move(at);
      if (owner === 'paint') paint.move(at);
      if (owner === 'build') build.move(at);
      if (owner === 'blocks') blocks.move(at);
      if (owner === 'lake') {
        const r = rayAt(at);
        lake.move(at, r, view.groundPoint(r));
      }
    },
    release: (at, tap) => {
      const rn = h.runOn();
      if (rn) return rn.release(at, tap);
      if (owner === 'pour') h.pour.up();
      if (owner === 'paint') paint.release(at, tap);
      if (owner === 'build') build.release(at, tap);
      if (owner === 'blocks') blocks.release();
      if (owner === 'lake') lake.release();
      owner = null;
    },
    blocked: () => panels.open !== null,
    own: (e) => stick.own(e),
    // REVIEW M4: two thumbs that land together twist / pinch: the stick lets go of the first one (nobody walks).
    disown: () => stick.release(),
    // REVIEW M5: a second finger never places a dragged piece at the half-way cell, nor ends a held pour (gestures.ts).
    keepsClaim: () => !h.runOn() && secondFingerOnClaim(owner) === 'keep',
    tap: (roomTap = (at) => {
      // A tap on the room with a panel open only closes the panel.
      if (panels.open !== null) return panels.close();
      if (h.glass?.tap(at)) return;
      if (build.tap(at)) return;
      if (cat.tap(rayAt(at))) return;
      // rayAt shares one Raycaster: aim() runs before the rayAt that sets r. A place's own exact hit (a stall) skips the forgiveness.
      const exact = blocks.selected !== null || view.room.kind === 'lakeside' || (places.current.claims?.(rayAt(at)) ?? false);
      const r = rayAt(exact ? at : forgive.aim(at));
      const ground = view.groundPoint(r);
      if (seatedNow() && tapsSelf(r)) return standUp();
      if (usables.tap(r)) return;
      if (places.current.tap(r, ground)) return;
      if (blocks.tap(at)) return;
      if (places.tapDoor(r, ground)) return;
      holdCell = '';
      walkTo(at, true);
    }),
    hold: (at) => {
      if (build.busy || h.glass?.on()) return;
      // A press on the pond never hold-walks (a tap casts); with a block selected a hold places a line.
      if (view.room.kind === 'lakeside' && lake.waterAt(view.groundPoint(rayAt(at)))) return;
      if (blocks.holdPlace(at)) return;
      // Hold-to-walk only exists with tap-to-walk on (Tap or Both).
      if (!tapWalkOn(moveMode())) return;
      const p = view.floorPoint(rayAt(at));
      if (!p) return;
      const cell = `${Math.floor(p.x / BUILD_CELL)}:${Math.floor(p.y / BUILD_CELL)}`;
      if (cell === holdCell) return;
      holdCell = cell;
      walkTo(at, false);
    },
    turn: (d) => (h.runOn() ?? rig).turn(d),
    // REVIEW L2: a key spin stops on the camera it started on (a run that began or ended meanwhile never keeps spinning).
    spin: (dir) => {
      spunOn?.spin(0);
      spunOn = dir === 0 ? null : (h.runOn() ?? rig);
      spunOn?.spin(dir);
    },
    // Two fingers twist the room (with the pinch zoom); an open panel never turns it (input.ts, REVIEW L3).
    twist: (rad) => {
      if (!h.runOn()) h.walked();
      (h.runOn() ?? rig).rotate(rad);
    },
    twistEnd: () => (h.runOn() ?? rig).rotateEnd(),
    // PC: the right mouse button dragged sideways turns the room FREELY (owner 2 Dec; Settings 'Camera: Snap to quarters' settles it on a quarter).
    drag: (dx) => (h.runOn() ?? rig).drag(dx),
    dragEnd: () => (h.runOn() ?? rig).dragEnd(),
    pan: (dx, dy) => {
      // REVIEW L5: a run (crypt, mine, realm) steers its own camera; a middle drag there never moves the hidden room view.
      if (h.runOn()) return;
      // The player took over the view: the first-view framing stops.
      h.walked();
      rig.pan(dx, dy);
    },
    panEnd: () => rig.panEnd(),
    // PC MOUSE: in a room the zoom eases to its goal (wheel softer, pinch tighter); runs keep their own camera.
    zoom: (f, pinch) => {
      const rn = h.runOn();
      if (rn) rn.zoom(f);
      else rig.zoomEased(f, pinch);
    },
  });
  return { stick, stickWalk };
}

export type InputRouter3d = ReturnType<typeof setupInputRouter3d>;
