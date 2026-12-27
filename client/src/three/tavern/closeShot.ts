// A CLOSE LOOK over your own doll's shoulder, the pure numbers every one of them shares (pouring, the pan; later the forge and the casks): what a view
// is and how the room's view glides into it and back. The lens itself is closeLook3d.ts, the low panel closePanel.ts.

/** The view at rest (cells, in the set's own frame) and its lens. */
export interface View { eye: readonly [number, number, number]; look: readonly [number, number, number]; fov: number }

/** The glide in and out (s): in is quick (the finger may already hold), out a touch calmer. */
export const GLIDE_IN_S = 0.3;
export const GLIDE_OUT_S = 0.26;
/** How far the glide is after `dt` more seconds, and its eased place. */
export const glide = (k: number, open: boolean, dt: number, still: boolean): number =>
  still ? (open ? 1 : 0) : Math.max(0, Math.min(1, k + (open ? dt / GLIDE_IN_S : -dt / GLIDE_OUT_S)));
export const easeGlide = (k: number): number => 1 - (1 - k) ** 3;
