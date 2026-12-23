// REALM CAMERA (B1 S3; moved from the /voxel.html prototype camera.ts): the game's fixed isometric camera (core/isoCamera.ts maths:
// 30 degrees down, 45 degrees plus quarter turns), locked on the avatar in 3D (it follows the avatar up hills and towers, eased, unlike
// the flat room rig core/cameraRig.ts), PC turns in quarter steps, pinch and wheel zoom.
import * as THREE from 'three';
import { cameraSnap, followShared, rememberYaw, sessionYaw, yawSync } from '../core/cameraPrefs.ts';
import { cameraOffset, clampZoom, DRAG_TURN_RAD_PER_PX, ISO_DISTANCE, ISO_VIEW_H } from '../core/isoCamera.ts';
import { dampK } from '../core/mouseFeel.ts';
import { YawCtl } from '../core/yawCtl.ts';

/** How quickly the view catches up with the avatar (per second). */
const FOLLOW_RATE = 7;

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
  update(dtS: number, target: THREE.Vector3): void;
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
      keep();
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
    update(dtS, target) {
      follow();
      yawCtl.update(dtS);
      shown.lerp(target, dampK(FOLLOW_RATE, dtS));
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
