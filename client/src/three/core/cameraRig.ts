// 3D camera rig (owner 29 Nov): an ORTHOGRAPHIC camera at the fixed isometric angle (isoCamera.ts). The tilt never changes; the room turns
// only in eased quarter steps (turn), zoom is free between ISO_ZOOM_MIN and ISO_ZOOM_MAX, and the camera follows the avatar only as far as needed.
import * as THREE from 'three';
import { backWallStep, cameraOffset, clampZoom, DRAG_TURN_RAD_PER_PX, FOLLOW_DEADZONE, followTarget, frameZoom, ISO_DISTANCE, ISO_VIEW_H, snapStep, springAngle, viewYaw } from './isoCamera.ts';

export interface CameraRig {
  camera: THREE.OrthographicCamera;
  /** Turns one quarter (+1 or -1), eased. */
  turn(dir: 1 | -1): void;
  /** The pointer drags the room sideways by dx CSS px: it turns with it until dragEnd. */
  drag(dx: number): void;
  /** The drag ended: glide on to the nearest quarter view (a flick carries further). */
  dragEnd(): void;
  /** Multiplies the zoom (pinch, wheel). */
  zoomBy(f: number): void;
  setSize(w: number, h: number): void;
  /** Eases the turn and the follow; `avatar` in world units (x, z), or null while it stands (the view stays put). */
  update(dtS: number, avatar: { x: number; z: number } | null): void;
  /** The camera direction on the ground (from the target to the camera), for the wall cut-away. */
  ground(): { x: number; z: number };
  /** Screen point (CSS px) of a world point. */
  toScreen(p: THREE.Vector3): { x: number; y: number };
  /** Turns to the nearest quarter view where the back walls show (wall items are placed there). */
  showBackWalls(): void;
  /** Zooms and moves (at once) so these world points fit in the free screen rectangle (CSS px), at most zoom `maxZoom`. */
  frame(points: readonly THREE.Vector3[], free: { x: number; y: number; w: number; h: number }, maxZoom?: number): void;
  /** Jumps the view to this ground point (a room change). */
  jumpTo(p: { x: number; z: number }): void;
}

export function createCameraRig(start: { x: number; z: number }): CameraRig {
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, ISO_DISTANCE * 2.5);
  let step = 0;
  let yaw = viewYaw(0);
  let vel = 0;
  let dragging = false;
  /** How far the pointer has turned the room since the last frame, and when it last moved. */
  let dragged = 0;
  let movedAt = 0;
  let target = { ...start };
  let shown = { ...start };
  let zoom = 1;
  let w = 1;
  let h = 1;

  const frustum = (): void => {
    const hh = ISO_VIEW_H / 2;
    const hw = hh * (w / h);
    Object.assign(camera, { left: -hw, right: hw, top: hh, bottom: -hh });
    camera.zoom = zoom;
    camera.updateProjectionMatrix();
  };
  const place = (): void => {
    const o = cameraOffset(yaw);
    camera.position.set(shown.x + o.x, o.y, shown.z + o.z);
    camera.lookAt(shown.x, 0, shown.z);
  };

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
      place();
    },
    dragEnd() {
      if (!dragging) return;
      dragging = false;
      // A pointer that rested before letting go does not flick.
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
      place();
    },
    update(dtS, avatar) {
      if (dragging) {
        // The turning speed, smoothed, for the flick on release.
        if (dtS > 0) vel += (dragged / dtS - vel) * Math.min(1, dtS * 20);
        dragged = 0;
      } else ({ yaw, vel } = springAngle(yaw, vel, viewYaw(step), dtS));
      const visible = ISO_VIEW_H / zoom;
      if (avatar) target = followTarget(target, avatar, visible * FOLLOW_DEADZONE);
      const k = Math.min(1, dtS * 4);
      shown = { x: shown.x + (target.x - shown.x) * k, z: shown.z + (target.z - shown.z) * k };
      place();
    },
    ground() {
      return { x: Math.sin(yaw), z: Math.cos(yaw) };
    },
    toScreen(p) {
      const v = p.clone().project(camera);
      return { x: ((v.x + 1) / 2) * w, y: ((1 - v.y) / 2) * h };
    },
    showBackWalls() {
      step = backWallStep(step);
    },
    frame(points, free, maxZoom = 1) {
      if (points.length === 0) return;
      // The camera's screen axes on the world at the view this turn settles on.
      const y0 = dragging ? yaw : viewYaw(step);
      const o = cameraOffset(y0);
      const f = new THREE.Vector3(-o.x, -o.y, -o.z).normalize();
      const r = new THREE.Vector3().crossVectors(f, new THREE.Vector3(0, 1, 0)).normalize();
      const u = new THREE.Vector3().crossVectors(r, f);
      let rx0 = Infinity;
      let rx1 = -Infinity;
      let uy0 = Infinity;
      let uy1 = -Infinity;
      for (const p of points) {
        rx0 = Math.min(rx0, p.dot(r));
        rx1 = Math.max(rx1, p.dot(r));
        uy0 = Math.min(uy0, p.dot(u));
        uy1 = Math.max(uy1, p.dot(u));
      }
      const fit = frameZoom(rx1 - rx0, uy1 - uy0, free.w, free.h, h);
      zoom = clampZoom(Math.min(maxZoom, fit));
      frustum();
      const ppu = (h * zoom) / ISO_VIEW_H;
      // The middle of the points lands on the middle of the free rectangle; then slide along the view line down to the ground.
      const mid = r.clone().multiplyScalar((rx0 + rx1) / 2).add(u.clone().multiplyScalar((uy0 + uy1) / 2));
      const ox = free.x + free.w / 2 - w / 2;
      const oy = free.y + free.h / 2 - h / 2;
      const c = mid.sub(r.clone().multiplyScalar(ox / ppu)).add(u.clone().multiplyScalar(oy / ppu));
      const t = -c.y / f.y;
      c.add(f.clone().multiplyScalar(t));
      target = { x: c.x, z: c.z };
      shown = { ...target };
      place();
    },
    jumpTo(p) {
      target = { ...p };
      shown = { ...p };
      place();
    },
  };
}
