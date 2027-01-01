import type { Object3D, Raycaster } from 'three';

/** At a stall only a direct hit on a visible doll in front beats the shop. The usual
 * generous radius would steal taps beside a walker's shoulders from the counter. */
export function folkAtStall<T extends { c: { root: Object3D } }>(ray: Raycaster, distance: number, folk: readonly T[]): T | null {
  let first: T | null = null;
  for (const t of folk) {
    for (const part of t.c.root.children) {
      if (!part.visible || part.name === 'contactShadow') continue;
      const hit = ray.intersectObject(part, false)[0];
      if (hit && hit.distance < distance) {
        first = t;
        distance = hit.distance;
      }
    }
  }
  return first;
}
