// FISHING FEEL 17 DEC: the fishing line as a thin round thread (a 3-sided tube through the line's points) instead of a 1-pixel GL line,
// which read as a loose hair on a phone screen. One mesh, one draw call; the points are rewritten every frame (no allocation).
import * as THREE from 'three';

/** The thread's radius in world units (about 1.5 css px at the close fishing view); F1: a taut line is drawn up to LINE_TAUT_K thicker. */
export const LINE_RADIUS = 0.013;
export const LINE_TAUT_K = 1.7;
const SIDES = 3;

export function createFishLine(n: number) {
  const pos = new Float32Array(n * SIDES * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const idx: number[] = [];
  for (let i = 0; i < n - 1; i++)
    for (let j = 0; j < SIDES; j++) {
      const a = i * SIDES + j;
      const b = i * SIDES + ((j + 1) % SIDES);
      idx.push(a, a + SIDES, b, b, a + SIDES, b + SIDES);
    }
  geo.setIndex(idx);
  const material = new THREE.MeshBasicMaterial({ color: 0xead4aa, transparent: true, opacity: 0.95, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geo, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  const t = new THREE.Vector3();
  const u = new THREE.Vector3();
  const v = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const side = new THREE.Vector3(1, 0, 0);
  return {
    mesh,
    material,
    /** Rebuilds the thread through `pts` (n points, x y z each); `strain` 0..1 thickens it. */
    set(pts: ArrayLike<number>, strain = 0): void {
      const radius = LINE_RADIUS * (1 + (LINE_TAUT_K - 1) * strain);
      for (let i = 0; i < n; i++) {
        const a = Math.max(0, i - 1);
        const b = Math.min(n - 1, i + 1);
        t.set(pts[b * 3]! - pts[a * 3]!, pts[b * 3 + 1]! - pts[a * 3 + 1]!, pts[b * 3 + 2]! - pts[a * 3 + 2]!);
        if (t.lengthSq() < 1e-12) t.set(0, -1, 0);
        t.normalize();
        u.crossVectors(t, Math.abs(t.y) > 0.95 ? side : up).normalize();
        v.crossVectors(t, u);
        for (let j = 0; j < SIDES; j++) {
          const ang = (j / SIDES) * Math.PI * 2;
          const c = Math.cos(ang) * radius;
          const s = Math.sin(ang) * radius;
          const k = (i * SIDES + j) * 3;
          pos[k] = pts[i * 3]! + u.x * c + v.x * s;
          pos[k + 1] = pts[i * 3 + 1]! + u.y * c + v.y * s;
          pos[k + 2] = pts[i * 3 + 2]! + u.z * c + v.z * s;
        }
      }
      (geo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    },
  };
}
