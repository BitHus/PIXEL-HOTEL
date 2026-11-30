// THE FREE AREA (PLAN-3D-UI slice 4): the screen rectangle (CSS px) the HUD leaves for the room: below the top bar and the guide line,
// above the hotbar; on a phone the corner stack (Worlds / Catalog / Build, bottom-right) eats the bottom-right, so the area ends above it;
// on a wider screen the stack only keeps the right edge clear. One rectangle for the first view (cameraRig.frame), the outdoor arrival
// frame (outdoors/arrivalView.ts) and the guide peek (game/progress3d.ts). Numbers only, no DOM reads.

/** The top bar plus the compact guide line under it. */
export const FREE_TOP = 104;
/** The hotbar (and bag) with its gap. */
export const FREE_BOTTOM = 84;
/** The corner stack: 3 discs of 52 px (+ gaps) and its column width. */
export const STACK_H = 168;
export const STACK_W = 68;
/** Below this width the screen is a phone (ui/layout.ts data-size uses 680). */
export const PHONE_MAX_W = 680;
const PAD = 12;

export interface FreeArea {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function freeArea(width: number, height: number): FreeArea {
  const phone = width <= PHONE_MAX_W;
  const right = phone ? PAD : STACK_W;
  const bottom = phone ? FREE_BOTTOM + STACK_H : FREE_BOTTOM;
  return { x: PAD, y: FREE_TOP, w: Math.max(120, width - PAD - right), h: Math.max(120, height - FREE_TOP - bottom) };
}
