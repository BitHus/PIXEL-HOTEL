// HEARTH GLITCH 15 DEC (owner: 'the stones above the big fireplace glitch'): a headless check for Z-FIGHTING between box parts. Two
// box faces that lie in the SAME plane, face the SAME way and overlap with real area fight for the same pixels (the depth test cannot
// pick one: they flicker as the camera moves). Opposite faces in one plane are fine (FrontSide: the back one is culled), and so are two
// faces of the same colour (the same pixels either way). Geometry only, no WebGL: used by tests.
import * as THREE from 'three';

/** One box part in world space (its axis-aligned bounds), its colour key and a name for the report. */
export interface FaceBox {
  name: string;
  key: string;
  min: THREE.Vector3;
  max: THREE.Vector3;
}

/** A coplanar overlap: two parts whose faces on `axis` at `at` (facing `dir`) share an area of `area` square units. */
export interface CoplanarHit {
  a: string;
  b: string;
  axis: 'x' | 'y' | 'z';
  dir: 1 | -1;
  at: number;
  area: number;
}

/** A face direction the camera can see: `${axis}${sign}`, e.g. 'z+' = facing +z. */
export type FaceDir = 'x+' | 'x-' | 'y+' | 'y-' | 'z+' | 'z-';

const AXES = ['x', 'y', 'z'] as const;

const keyOf = (m: THREE.Mesh): string => {
  const mt = m.material as THREE.MeshStandardMaterial;
  return mt.color ? `${mt.color.getHexString()}:${mt.emissive?.getHexString() ?? ''}` : mt.uuid;
};

/** Every box-shaped mesh under `root` (BoxGeometry or RoundedBoxGeometry, turned only by quarter turns) as world bounds. */
export function faceBoxes(root: THREE.Object3D): FaceBox[] {
  root.updateMatrixWorld(true);
  const out: FaceBox[] = [];
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const quarter = (a: number): boolean => Math.abs(Math.round(a / (Math.PI / 2)) * (Math.PI / 2) - a) < 1e-4;
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || (o as THREE.InstancedMesh).isInstancedMesh) return;
    const g = o.geometry as THREE.BufferGeometry;
    if (!/Box/.test(g.type)) return;
    o.getWorldQuaternion(q);
    e.setFromQuaternion(q);
    if (!quarter(e.x) || !quarter(e.y) || !quarter(e.z)) return;
    g.computeBoundingBox();
    const b = g.boundingBox!.clone().applyMatrix4(o.matrixWorld);
    const s = b.getSize(new THREE.Vector3());
    const name = `${keyOf(o).slice(0, 6)} ${s.x.toFixed(2)}x${s.y.toFixed(2)}x${s.z.toFixed(2)} at ${b.min.x.toFixed(2)},${b.min.y.toFixed(2)},${b.min.z.toFixed(2)}`;
    out.push({ name, key: keyOf(o), min: b.min, max: b.max });
  });
  return out;
}

/**
 * Same-facing coplanar faces of DIFFERENT colours that overlap by more than `minArea` (eps = how close two planes count as one). Only the
 * `seen` directions count (a wall part's outward face or a bottom on the floor is never seen), and an overlap covered by a third box
 * (a box right in front of it, or round it) is skipped.
 */
export function coplanarHits(boxes: readonly FaceBox[], seen: readonly FaceDir[] = ['x+', 'x-', 'y+', 'z+'], eps = 1e-4, minArea = 1e-4): CoplanarHit[] {
  const hits: CoplanarHit[] = [];
  const p = new THREE.Vector3();
  const covered = (a: FaceBox, b: FaceBox): boolean =>
    boxes.some((c) => c !== a && c !== b && p.x > c.min.x - eps && p.x < c.max.x + eps && p.y > c.min.y - eps && p.y < c.max.y + eps && p.z > c.min.z - eps && p.z < c.max.z + eps);
  for (let i = 0; i < boxes.length; i++)
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i]!;
      const b = boxes[j]!;
      if (a.key === b.key) continue;
      for (const axis of AXES) {
        const [u, v] = AXES.filter((k) => k !== axis) as ['x' | 'y' | 'z', 'x' | 'y' | 'z'];
        const u0 = Math.max(a.min[u], b.min[u]);
        const u1 = Math.min(a.max[u], b.max[u]);
        const v0 = Math.max(a.min[v], b.min[v]);
        const v1 = Math.min(a.max[v], b.max[v]);
        if (u1 <= u0 || v1 <= v0) continue;
        const area = (u1 - u0) * (v1 - v0);
        if (area <= minArea) continue;
        for (const dir of [1, -1] as const) {
          if (!seen.includes(`${axis}${dir > 0 ? '+' : '-'}` as FaceDir)) continue;
          const at = dir > 0 ? a.max[axis] : a.min[axis];
          if (Math.abs(at - (dir > 0 ? b.max[axis] : b.min[axis])) >= eps) continue;
          // The middle of the shared patch, nudged a hair off the face toward the viewer: inside a third box = covered.
          p[axis] = at + dir * 4 * eps;
          p[u] = (u0 + u1) / 2;
          p[v] = (v0 + v1) / 2;
          if (covered(a, b)) continue;
          hits.push({ a: a.name, b: b.name, axis, dir, at, area });
        }
      }
    }
  return hits;
}
