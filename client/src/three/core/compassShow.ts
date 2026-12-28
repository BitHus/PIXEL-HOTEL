// CALM SCREEN 20 DEC (owner phone shot: too much on screen): the compass shows only while the view is TURNED off its first view (the
// yaw a compass tap turns back to). Straight on, it has nothing to do, so it stays away. Pure.

/** How far (rad) the view must be turned off the first view before the compass shows (about 7 degrees). */
export const COMPASS_SHOW_RAD = 0.12;

/** True when the compass has to look again: the view turned, or the place (its first view `home`) changed under the same angle. */
export function compassStale(shown: { yaw: number; home: number } | null, yaw: number, home: number): boolean {
  return shown === null || Math.abs(yaw - shown.yaw) >= 0.002 || home !== shown.home;
}

/** True when `yaw` is turned more than COMPASS_SHOW_RAD off `home` (whole turns do not count: 2 pi round is the same view). */
export function compassShown(yaw: number, home: number): boolean {
  const full = Math.PI * 2;
  let d = (yaw - home) % full;
  if (d > Math.PI) d -= full;
  if (d < -Math.PI) d += full;
  return Math.abs(d) > COMPASS_SHOW_RAD;
}
