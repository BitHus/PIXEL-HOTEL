// CAMERA TURN SETTINGS (device, no rules): 'Camera: Free / Snap to quarters' (Settings > Controls, default Free) and the yaw kept while
// the page is open. FIRST MINUTE 23 DEC: a load always starts at the first view (it kept the last turn: the doll at the edge, the tavern out of sight). One module so the room rig, the crypt and mine rigs
// and the realm camera read the same two things.
// ONE SHARED YAW (REVIEW 2 DEC M2): there is ONE yaw for every camera, no per-place offsets. Whichever camera turns writes it
// (rememberYaw, with itself as the writer); every other camera adopts it (a jump, it was off screen) at its next update or turn
// (followShared), i.e. when it is on screen again. So the tavern, a run and the realm all open at the angle you last left. The Snap setting snaps the room rig, which writes the shared yaw, so a run camera follows it too (REVIEW L1).
import { viewYaw } from './isoCamera.ts';
import type { YawCtl } from './yawCtl.ts';

let snap = false;
let yaw: number | null = null;
/** Bumped on every new remembered yaw; a camera keeps the last version it saw. */
let version = 0;
let writer: unknown = null;
/** The yaw is the player's own turn (false = never turned, or a compass tap gave it back). */
let chosen = false;

export function cameraSnap(): boolean {
  return snap;
}

export function setCameraSnap(on: boolean): void {
  snap = on;
}

/** The yaw to start a camera at: the last turn since the page loaded, else the first view. */
export function sessionYaw(): number {
  yaw ??= viewYaw(0);
  return yaw;
}

/** Automatic arrival views yield to a turn the player made since the page loaded (until a compass tap lets it go). */
export function hasChosenYaw(): boolean {
  return chosen;
}

/** A camera settled on this yaw (its goal): remember it for the session; `by` = the camera that wrote it. */
export function rememberYaw(v: number, by: unknown = null): void {
  if (v === yaw) return;
  yaw = v;
  version++;
  writer = by;
  chosen = true;
}

/** A compass tap: back to the first view, HERE and in the next places (each opens at its own first view again until the next turn). */
export function releaseYaw(by: unknown = null): void {
  chosen = false;
  const first = viewYaw(0);
  if (yaw === first) return;
  yaw = first;
  version++;
  writer = by;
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
