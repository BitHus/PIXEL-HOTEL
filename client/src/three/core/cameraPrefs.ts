// CAMERA TURN SETTINGS (device, no rules): 'Camera: Free / Snap to quarters' (Settings > Controls, default Free) and the yaw kept for the
// session (sessionStorage, so a reload keeps it, a new visit starts at the first view). One module so the room rig, the crypt and mine rigs
// and the realm camera read the same two things.
// ONE SHARED YAW (REVIEW 2 DEC M2): there is ONE yaw for every camera, no per-place offsets. Whichever camera turns writes it
// (rememberYaw, with itself as the writer); every other camera adopts it (a jump, it was off screen) at its next update or turn
// (followShared), i.e. when it is on screen again. So the tavern, a run and the realm all open at the angle you last left, and a reload
// opens at that same angle. The Snap setting snaps the room rig, which writes the shared yaw, so a run camera follows it too (REVIEW L1).
import { viewYaw } from './isoCamera.ts';
import type { YawCtl } from './yawCtl.ts';

const KEY = 'pb_cam_yaw';
let snap = false;
let yaw: number | null = null;
let restoredYaw = false;
/** Bumped on every new remembered yaw; a camera keeps the last version it saw. */
let version = 0;
let writer: unknown = null;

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
      const raw = sessionStorage.getItem(KEY);
      const v = Number(raw);
      restoredYaw = raw !== null && Number.isFinite(v);
      yaw = restoredYaw ? v : viewYaw(0);
    } catch {
      yaw = viewYaw(0);
    }
  }
  return yaw;
}

/** Automatic arrival views yield to a remembered turn, including one made before reload. */
export function hasChosenYaw(): boolean {
  sessionYaw();
  return restoredYaw || version > 0;
}

/** A camera settled on this yaw (its goal): remember it for the session; `by` = the camera that wrote it. */
export function rememberYaw(v: number, by: unknown = null): void {
  if (v === yaw) return;
  yaw = v;
  version++;
  writer = by;
  try {
    sessionStorage.setItem(KEY, String(v));
  } catch {
    /* private window: the session value lives in memory only */
  }
}

/** What one camera has seen of the shared yaw. */
export interface YawSync {
  seen: number;
}

/** A new camera: it starts at the shared yaw (new YawCtl(sessionYaw())) and has seen this version. */
export function yawSync(): YawSync {
  sessionYaw();
  return { seen: version };
}

/**
 * Call before a camera reads or turns its yaw (its update and every turn call): when another camera wrote a newer shared yaw, this
 * one adopts it at once (it was off screen) and stops any spin it was left with. Its own writes are never adopted back.
 */
export function followShared(ctl: YawCtl, s: YawSync, me: unknown): void {
  if (s.seen === version) return;
  s.seen = version;
  if (writer === me) return;
  ctl.adopt(sessionYaw());
}
