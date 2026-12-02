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
  mat.transparent = v < 1;
  mat.depthWrite = v >= 0.5;
  mat.opacity = v;
}
