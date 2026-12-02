// REALM CAMERA (B1 S3; moved from the /voxel.html prototype camera.ts): the game's fixed isometric camera (core/isoCamera.ts maths:
// 30 degrees down, 45 degrees plus quarter turns), locked on the avatar in 3D (it follows the avatar up hills and towers, eased, unlike
// the flat room rig core/cameraRig.ts), PC turns in quarter steps, pinch and wheel zoom.
import * as THREE from 'three';
import { cameraOffset, clampZoom, DRAG_TURN_RAD_PER_PX, ISO_DISTANCE, ISO_VIEW_H, snapStep, springAngle, viewYaw } from '../core/isoCamera.ts';

/** How quickly the view catches up with the avatar (per second). */
const FOLLOW_RATE = 7;

export interface VoxelCamera {
  camera: THREE.OrthographicCamera;
  turn(dir: 1 | -1): void;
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
  let step = 0;
  let yaw = viewYaw(0);
  let vel = 0;
  let dragging = false;
  let dragged = 0;
  let movedAt = 0;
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
    const o = cameraOffset(yaw);
    camera.position.set(shown.x + o.x, shown.y + o.y, shown.z + o.z);
    camera.lookAt(shown);
  };
  place();
  return {
    camera,
    turn(dir) {
      step += dir;
    },
    drag(dx) {
      if (!dragging) {
        dragging = true;
        vel = 0;
        dragged = 0;
      }
      const d = -dx * DRAG_TURN_RAD_PER_PX;
      yaw += d;
      dragged += d;
      movedAt = performance.now();
    },
    dragEnd() {
      if (!dragging) return;
      dragging = false;
      if (performance.now() - movedAt > 80) vel = 0;
      step = snapStep(yaw, vel);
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
      if (dragging) {
        if (dtS > 0) vel += (dragged / dtS - vel) * Math.min(1, dtS * 20);
        dragged = 0;
      } else ({ yaw, vel } = springAngle(yaw, vel, viewYaw(step), dtS));
      shown.lerp(target, Math.min(1, dtS * FOLLOW_RATE));
      place();
    },
    toCamera() {
      const o = cameraOffset(yaw);
      return new THREE.Vector3(o.x, o.y, o.z).normalize();
    },
    get yaw() {
      return yaw;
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
