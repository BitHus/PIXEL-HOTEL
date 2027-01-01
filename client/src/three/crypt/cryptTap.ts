import type { Mesh, Object3D, Raycaster } from 'three';

type Target = { kind: 'enemy' | 'chest' | 'smash'; id: number };

/** Test the visible models before using finger slack. Ignore labels and translucent ground effects. */
export function directCryptHit(ray: Raycaster, targets: (Target & { root: Object3D | null })[]): Target | null {
  let best: Target | null = null;
  let distance = Infinity;
  for (const { kind, id, root } of targets) {
    root?.traverseVisible((part) => {
      const mesh = part as Mesh;
      if (!mesh.isMesh) return;
      const mat = mesh.material;
      if (!Array.isArray(mat) && (!mat.visible || mat.opacity < 1)) return;
      const hit = ray.intersectObject(mesh, false)[0];
      if (hit && hit.distance < distance) {
        distance = hit.distance;
        best = { kind, id };
      }
    });
  }
  return best;
}
