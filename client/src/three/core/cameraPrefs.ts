// CAMERA TURN SETTINGS (device, no rules): 'Camera: Free / Snap to quarters' (Settings > Controls, default Free) and the yaw kept for the
// session (every room, the crypt, the mine and the realm start where the last one was left; sessionStorage, so a reload keeps it, a new
// visit starts at the first view). One module so the room rig and the realm camera read the same two things.
import { viewYaw } from './isoCamera.ts';

const KEY = 'pb_cam_yaw';
let snap = false;
let yaw: number | null = null;

export function cameraSnap(): boolean {
  return snap;
}

export function setCameraSnap(on: boolean): void {
  snap = on;
}

/** The yaw to start a camera at: the session's, else the first view. */
export function sessionYaw(): number {
  if (yaw === null) {
    try {
      const v = Number(sessionStorage.getItem(KEY));
      yaw = sessionStorage.getItem(KEY) !== null && Number.isFinite(v) ? v : viewYaw(0);
    } catch {
      yaw = viewYaw(0);
    }
  }
  return yaw;
}

/** A camera settled on this yaw (its goal): remember it for the session. */
export function rememberYaw(v: number): void {
  if (v === yaw) return;
  yaw = v;
  try {
    sessionStorage.setItem(KEY, String(v));
  } catch {
    /* private window: the session value lives in memory only */
  }
}
