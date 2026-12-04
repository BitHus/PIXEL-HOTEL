// Shared roof fade (TESTER 3 DEC #2 tavern front, #4 shaft house): a roof with its own mesh + material eases to its goal opacity
// (roofOpacity in tavernFrontPlan.ts: 0 within 5 cells, 1 beyond 8) and is hidden while it is faint.
import type * as THREE from 'three';

/** One eased step toward `goal` (about 6 per second); returns the new opacity. */
export function easeRoof(now: number, goal: number, dtS: number): number {
  const v = now + (goal - now) * Math.min(1, dtS * 6);
  return Math.abs(goal - v) < 0.01 ? goal : v;
}

/** Puts the opacity on the roof mesh and its material. */
export function applyRoofFade(mesh: THREE.Mesh, mat: THREE.Material, v: number): void {
  mesh.visible = v > 0.02;
  // TESTER 4 DEC DAY 2 #1 (the cause): three.js bakes 'opaque' into the shader (alpha forced to 1) while transparent is false, so a
  // flip of `transparent` alone left the faded roof FULLY solid, and with depthWrite off it was drawn after the avatar: on top of it.
  // The roof hid the avatar exactly when it was meant to show it. A flip now asks for the other shader variant (three caches both).
  const see = v < 1;
  if (mat.transparent !== see) {
    mat.transparent = see;
    mat.needsUpdate = true;
  }
  mat.depthWrite = v >= 0.5;
  mat.opacity = v;
}
