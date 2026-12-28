// REALM CAMERA (B1 S3; moved from the /voxel.html prototype camera.ts): the game's fixed isometric camera (core/isoCamera.ts maths:
// 30 degrees down, 45 degrees plus quarter turns), locked on the avatar in 3D (it follows the avatar up hills and towers, eased, unlike
// the flat room rig core/cameraRig.ts), PC turns in quarter steps, pinch and wheel zoom.
import * as THREE from 'three';
import { cameraSnap, followShared, releaseYaw, rememberYaw, sessionYaw, yawSync } from '../core/cameraPrefs.ts';
import { cameraOffset, clampZoom, panGround, DRAG_TURN_RAD_PER_PX, ISO_DISTANCE, ISO_VIEW_H } from '../core/isoCamera.ts';
import { FREE_LOOK_OFF, freeLookPan, freeLookStep } from '../core/freeLook.ts';
import { dampK, GLIDE_REST_MS, stepGlide, trackGlide } from '../core/mouseFeel.ts';
import { YawCtl } from '../core/yawCtl.ts';

/** How quickly the view catches up with the avatar (per second). */
const FOLLOW_RATE = 7;
/** LOOK AROUND ON THE LAND (24 Dec): the view goes at most this many blocks from the avatar. */
export const LOOK_MAX = 14;

export interface VoxelCamera {
  camera: THREE.OrthographicCamera;
  turn(dir: 1 | -1): void;
  /** FREE ROTATION (owner 2 Dec): a held rotate button, a two-finger twist (rad, clockwise positive), the compass reset, the snap setting. */
  spin(dir: -1 | 0 | 1): void;
  rotate(rad: number): void;
  rotateEnd(): void;
  resetYaw(): void;
  snapNow(): void;
  drag(dx: number): void;
  dragEnd(): void;
  zoomBy(f: number): void;
  setSize(w: number, h: number): void;
  /** A finger drags the view off the avatar (CSS px), up to LOOK_MAX; it eases back when the avatar walks, or after 4 s with no block in hand. */
  pan(dx: number, dy: number): void;
  panEnd(): void;
  /** `building` = a block is in the hand: the view stays where the player put it. */
  update(dtS: number, target: THREE.Vector3, building?: boolean): void;
  /** Unit vector from the target toward the camera (the cut-away tube). */
  toCamera(): THREE.Vector3;
  /** The current yaw (for camera-relative keys). */
  readonly yaw: number;
  /** Jumps the view to this point (entering the realm). */
  jumpTo(p: THREE.Vector3): void;
  /** Screen point (CSS px) of a world point. */
  toScreen(p: THREE.Vector3): { x: number; y: number };
}

export function createRealmCamera(start: THREE.Vector3): VoxelCamera {
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, ISO_DISTANCE * 3);
  const yawCtl = new YawCtl(sessionYaw());
  // ONE SHARED YAW (core/cameraPrefs.ts): the realm writes the shared yaw when it settles and adopts another camera's before it turns or draws.
  const me = {};
  const sync = yawSync();
  const keep = (): void => rememberYaw(yawCtl.goal, me);
  const follow = (): void => followShared(yawCtl, sync, me);
  let zoom = 1.15;
  let w = 1;
  let h = 1;
  const shown = start.clone();
  let look = FREE_LOOK_OFF;
  const off = { x: 0, z: 0 };
  let home: { x: number; z: number } | null = null;
  let panning = false;
  let panAt = 0;
  let speed = { x: 0, y: 0 };
  const goal = new THREE.Vector3();
  const frustum = (): void => {
    const hh = ISO_VIEW_H / 2;
    Object.assign(camera, { left: -hh * (w / h), right: hh * (w / h), top: hh, bottom: -hh });
    camera.zoom = zoom;
    camera.updateProjectionMatrix();
  };
  const place = (): void => {
    const o = cameraOffset(yawCtl.yaw);
    camera.position.set(shown.x + o.x, shown.y + o.y, shown.z + o.z);
    camera.lookAt(shown);
    camera.updateMatrixWorld(); // MARKS JITTER FIX (4 Dec, core/cameraRig.ts place): toScreen uses this frame's yaw, not the last one
  };
  const shift = (dx: number, dy: number): void => {
    const g = panGround(dx, dy, yawCtl.yaw, ISO_VIEW_H / zoom / h);
    const x = off.x + g.x;
    const z = off.z + g.z;
    const k = Math.min(1, LOOK_MAX / (Math.hypot(x, z) || 1));
    shown.x += x * k - off.x;
    shown.z += z * k - off.z;
    off.x = x * k;
    off.z = z * k;
    place();
  };
  const endLook = (): void => {
    look = FREE_LOOK_OFF;
    speed = { x: 0, y: 0 };
    off.x = off.z = 0;
  };
  place();
  return {
    camera,
    turn(dir) {
      follow();
      yawCtl.nudge(dir, cameraSnap());
      keep();
    },
    spin(dir) {
      follow();
      yawCtl.spin(dir, cameraSnap());
      if (dir === 0) keep();
    },
    rotate(rad) {
      follow();
      yawCtl.rotate(rad, performance.now());
    },
    rotateEnd() {
      yawCtl.end(performance.now(), cameraSnap());
      keep();
    },
    resetYaw() {
      follow();
      yawCtl.reset();
      endLook();
      releaseYaw(me); // the first view is nobody's own turn: the next place opens at its own (core/cameraPrefs.ts)
    },
    snapNow() {
      follow();
      yawCtl.snapNow();
      keep();
    },
    drag(dx) {
      follow();
      yawCtl.rotate(-dx * DRAG_TURN_RAD_PER_PX, performance.now());
    },
    dragEnd() {
      yawCtl.end(performance.now(), cameraSnap());
      keep();
    },
    zoomBy(f) {
      zoom = clampZoom(zoom * f);
      frustum();
    },
    setSize(nw, nh) {
      w = Math.max(1, nw);
      h = Math.max(1, nh);
      frustum();
    },
    pan(dx, dy) {
      const now = performance.now();
      speed = panning ? trackGlide(speed, dx, dy, (now - panAt) / 1000) : { x: 0, y: 0 };
      panning = true;
      panAt = now;
      look = freeLookPan(look, now, home);
      shift(dx, dy);
    },
    panEnd() {
      if (panning && performance.now() - panAt > GLIDE_REST_MS) speed = { x: 0, y: 0 };
      panning = false;
    },
    update(dtS, target, building = false) {
      follow();
      yawCtl.update(dtS);
      home = { x: target.x, z: target.z };
      const r = freeLookStep(look, { now: performance.now(), avatar: home, dragging: panning || building, hold: false, acted: false });
      look = r.state;
      if (r.recentre) endLook();
      else if (!panning && (speed.x !== 0 || speed.y !== 0)) {
        const g = stepGlide(speed, dtS);
        speed = g.next;
        shift(g.move.x, g.move.y);
      }
      shown.lerp(goal.set(target.x + off.x, target.y, target.z + off.z), dampK(FOLLOW_RATE, dtS));
      place();
    },
    toCamera() {
      const o = cameraOffset(yawCtl.yaw);
      return new THREE.Vector3(o.x, o.y, o.z).normalize();
    },
    get yaw() {
      return yawCtl.yaw;
    },
    jumpTo(p) {
      endLook();
      shown.copy(p);
      place();
    },
    toScreen(p) {
      const v = p.clone().project(camera);
      return { x: ((v.x + 1) / 2) * w, y: ((1 - v.y) / 2) * h };
    },
  };
}

/** The /voxel.html prototype name. */
export const createVoxelCamera = createRealmCamera;
