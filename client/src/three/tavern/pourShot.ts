// POUR FROM CLOSE BY (23 Dec, comparison with other games: the camera went further away while you poured): the camera's view while a pour waits,
// pure numbers for core/cameraRig.ts setShot (the fishing view's way): you at the tap with room for the glass, and the guest you pour for
// when both fit close by. Turning stays free; a zoom by the player wins until the next pour.
import type { FishShot, V3 } from '../game/fishShot.ts';

export const POUR_MAX_ZOOM = 1.25;
/** The guest joins the picture from this zoom up; else it is you and the tap. */
export const POUR_GUEST_ZOOM = 0.72;
/** Under the top bar and the frog's face; above the order card. */
const TOP = 120;
const BOTTOM = 160;
const SIDE = 24;

const post = (p: V3, r: number, low: number, high: number): V3[] => [low, high].flatMap((y) => [-r, r].flatMap((d) => [{ x: p.x + d, y: p.y + y, z: p.z }, { x: p.x, y: p.y + y, z: p.z + d }]));

/** `me` = your feet, `tap` = the top of the tap stand, `guest` = the guest's head (null = gone). */
export function pourShot(o: { key: number; me: V3; tap: V3; guest: V3 | null; w: number; h: number; cut: boolean }): FishShot {
  const top = Math.min(TOP, o.h * 0.2);
  return {
    key: o.key,
    points: [...post(o.me, 0.5, 0, 2.1), ...post(o.tap, 0.8, -1, 1.3)],
    free: { x: SIDE, y: top, w: o.w - 2 * SIDE, h: Math.max(80, o.h - top - BOTTOM) },
    maxZoom: POUR_MAX_ZOOM,
    cut: o.cut,
    settle: true,
    ...(o.guest ? { near: { points: post(o.guest, 0.5, -1.6, 0.9), minZoom: POUR_GUEST_ZOOM } } : {}),
  };
}
