// The 3D frame clock (no three): how much game time one drawn frame moves on.
// Game time follows real time down to FRAME_DT_MAX_S per frame (10 frames a second). It used to stop at 0.05 s (20 fps): on a slow
// GPU (or headless software GL at 1280x800, about 6 fps) every walk then ran at a third of its speed, so a tap on the stove looked like
// "the avatar stops 4 cells short and nothing opens" (the walk was still going; the panel opened on arrival seconds later). The cap only
// guards against a jump after a hidden tab or a long hitch.

/** The longest step one frame may take, seconds. */
export const FRAME_DT_MAX_S = 0.1;

/** Seconds of game time between two animation-frame timestamps (ms); never negative, at most FRAME_DT_MAX_S. */
export function frameDt(nowMs: number, lastMs: number): number {
  return Math.max(0, Math.min(FRAME_DT_MAX_S, (nowMs - lastMs) / 1000));
}
