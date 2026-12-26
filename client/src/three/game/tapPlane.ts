// WHERE YOU TAP (25 Dec): water lies lower than the ground. The point of a tap on the floor plane is up to a cell off there, so a cast asks the
// ray at the height of the water.
import type * as THREE from 'three';
import type { Point } from '@pixel-hotel/shared';
import { U } from '../kit.ts';

/** Where the ray crosses the level plane at height `y`, in room pixels; null = it never does. */
export function tapOnPlane(ray: Pick<THREE.Raycaster, 'ray'>, y: number): Point | null {
  const { origin: o, direction: d } = ray.ray;
  const t = d.y < -1e-6 ? (y - o.y) / d.y : -1;
  return t > 0 ? { x: (o.x + d.x * t) * U, y: (o.z + d.z * t) * U } : null;
}
