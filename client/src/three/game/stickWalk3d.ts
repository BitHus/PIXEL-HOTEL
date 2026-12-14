// 3D STICK IN ROOMS (owner 30 Nov, docs/PLAN-CONTROLS-MOBS.md A2, OWNER-DECISIONS 8): the floating stick (core/stick3d.ts) or the
// WASD / arrow keys walk the own avatar FREELY in a screen direction (the camera stays locked on it). Every RESEND_MS while a
// direction is held this picks a short goal ahead with the pure rule shared/src/stickWalk.ts (wall slide on the room's walk grid,
// shared buildWalkGrid) and sends it to GameAPI.walk: the API checks it and returns the path (the same walk as a tap), the avatar
// follows it. Letting go stops the avatar where it stands (GameAPI.stopWalk). Rooms only: the mine and crypt runs keep their own input.
import * as THREE from 'three';
import { buildWalkGrid, type FurnitureItem, type GameAPI, type NavGrid, type Room } from '@pixel-hotel/shared';
// A new shared file, reached by path (shared/src/index.ts is another coder's file right now; NOTES 3D STICK IN ROOMS).
import { STICK_LOOK_PX, stickGoal } from '@pixel-hotel/shared';
import { groundDir, isMoveKey, keysDir, type StickVec } from '../core/moveMode.ts';
import type { OwnAvatar3d } from '../people/ownAvatar.ts';
import { setDoorSteer } from './doorIntent.ts';

/** How often (ms) a held direction sends a new goal: the goal (STICK_LOOK_PX ahead) is always farther than one resend walks. */
export const RESEND_MS = 100;
/** A direction this different (radians) sends at once (no lag when the thumb turns). */
const TURN_RESEND_RAD = 0.35;
/** A goal closer than this (world px) is a wall straight ahead: stand and face it. */
const MIN_STEP_PX = 1.5;

export interface StickWalk3dHooks {
  api: GameAPI;
  me: OwnAvatar3d;
  camera: () => THREE.Camera;
  room: () => Room;
  items: () => readonly FurnitureItem[];
  /** The floating stick's vector now. */
  stick: () => StickVec;
  /** Moving is allowed now: a room in play mode (no panel or menu, no run, not building or painting). */
  enabled: () => boolean;
  /** False during a mine or crypt run (the avatar is the run's: nothing here touches it). */
  inRoom: () => boolean;
  /** The avatar was moved by the stick or the keys (the first-view framing ends, a cast stops). */
  moved: () => void;
}

export interface StickWalk3d {
  /** Per frame (rooms only). */
  update(now: number): void;
  /** True while the stick or the keys steer. */
  readonly steering: boolean;
}

export function setupStickWalk3d(h: StickWalk3dHooks): StickWalk3d {
  const keys = new Set<string>();
  const typing = (e: KeyboardEvent): boolean => e.target instanceof HTMLElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName);
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || typing(e) || !isMoveKey(e.code)) return;
    if (!h.enabled()) return;
    e.preventDefault();
    keys.add(e.code);
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());

  let grid: NavGrid | null = null;
  let gridRoom: Room | null = null;
  let gridItems: readonly FurnitureItem[] | null = null;
  const walkGrid = (): NavGrid => {
    const room = h.room();
    const items = h.items();
    if (!grid || room !== gridRoom || items !== gridItems) {
      grid = buildWalkGrid(room, items);
      gridRoom = room;
      gridItems = items;
    }
    return grid;
  };

  const toCam = new THREE.Vector3();
  let steering = false;
  let gen = 0;
  let lastSend = -Infinity;
  let lastDir = { x: 0, y: 0 };

  const stop = (): void => {
    steering = false;
    gen++;
    lastSend = -Infinity;
    const at = { ...h.me.pos };
    h.me.c.stop();
    void h.api.stopWalk(at);
  };

  return {
    get steering() {
      return steering;
    },
    update(now) {
      if (!h.inRoom()) {
        // A run took the avatar: forget the steer without walking or stopping anything.
        keys.clear();
        setDoorSteer(null);
        if (steering) {
          steering = false;
          gen++;
        }
        return;
      }
      const s = h.stick();
      const k = keysDir(keys);
      const v = s.m > 0 ? s : { x: k.x, y: k.y, m: Math.hypot(k.x, k.y) };
      if (!h.enabled() || v.m === 0) {
        setDoorSteer(null);
        if (!h.enabled()) keys.clear();
        if (steering) stop();
        return;
      }
      h.camera().getWorldDirection(toCam).negate();
      const g = groundDir(v.x, v.y, toCam.x, toCam.z);
      const dir = { x: g.x, y: g.z };
      setDoorSteer(dir); // DOOR INTENT: a push out through a door (doorIntent.ts)
      const turned = Math.abs(Math.atan2(dir.x * lastDir.y - dir.y * lastDir.x, dir.x * lastDir.x + dir.y * lastDir.y)) > TURN_RESEND_RAD;
      if (steering && !turned && now - lastSend < RESEND_MS) return;
      steering = true;
      lastSend = now;
      lastDir = dir;
      const from = h.me.pos;
      // The speed is the room's walk (the rule's); the stick sets the direction, its dead zone stops.
      const goal = stickGoal(walkGrid(), from, dir, STICK_LOOK_PX);
      if (Math.hypot(goal.x - from.x, goal.y - from.y) < MIN_STEP_PX) {
        // A wall straight ahead: stand and face it.
        if (h.me.c.walking) {
          gen++;
          h.me.c.stop();
          void h.api.stopWalk({ ...from });
        }
        h.me.c.face(Math.atan2(dir.x, dir.y));
        return;
      }
      const my = ++gen;
      h.moved();
      void h.api.walk(goal).then((path) => {
        if (my !== gen || !steering || !path) return;
        h.me.follow(path, null, false);
      });
    },
  };
}
