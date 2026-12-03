// COPLANAR CAPS (owner 2 Dec: "the top of the barrels is glitching"): two faces of DIFFERENT materials in the same plane, facing the
// same way and overlapping, z-fight (they flicker as the camera moves). The classic case: a lid disc whose top sits exactly on the
// barrel body's top cap. This finds them in a built model (dev check + models/coplanar.test.ts). Pure maths on the meshes, no drawing.
import * as THREE from 'three';

export interface CoplanarHit {
  a: string;
  b: string;
  /** The shared plane: normal and distance (rounded). */
  plane: string;
}

interface Tri { a: THREE.Vector3; b: THREE.Vector3; c: THREE.Vector3; n: THREE.Vector3; d: number }

const EPS_D = 0.0012; // closer than this in depth = the same plane at game zoom (ortho depth step is about 1e-5, but bevels and scale add up)

function trisOf(mesh: THREE.Mesh): Tri[] {
  const geo = mesh.geometry as THREE.BufferGeometry;
  const pos = geo.attributes.position as THREE.BufferAttribute | undefined;
  if (!pos) return [];
  const idx = geo.index;
  const n = idx ? idx.count : pos.count;
  const out: Tri[] = [];
  const e = mesh.matrixWorld;
  for (let i = 0; i + 2 < n; i += 3) {
    const a = new THREE.Vector3().fromBufferAttribute(pos, idx ? idx.getX(i) : i).applyMatrix4(e);
    const b = new THREE.Vector3().fromBufferAttribute(pos, idx ? idx.getX(i + 1) : i + 1).applyMatrix4(e);
    const c = new THREE.Vector3().fromBufferAttribute(pos, idx ? idx.getX(i + 2) : i + 2).applyMatrix4(e);
    const nn = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a));
    const area = nn.length() / 2;
    if (area < 1e-5) continue;
    nn.normalize();
    // The game camera always looks DOWN on furniture: a face that points down is never seen (back-face), so it cannot flicker.
    if (nn.y < -0.3) continue;
    out.push({ a, b, c, n: nn, d: nn.dot(a) });
  }
  return out;
}

const tmpTri = new THREE.Triangle();
function inside(t: Tri, p: THREE.Vector3): boolean {
  tmpTri.set(t.a, t.b, t.c);
  // Shrink tolerance: a point on a shared edge is no overlap.
  const bc = tmpTri.getBarycoord(p, new THREE.Vector3());
  return bc !== null && bc.x > 0.002 && bc.y > 0.002 && bc.z > 0.002;
}

/** Sample points well inside a triangle (centroid and three points between it and the corners). */
function samples(t: Tri): THREE.Vector3[] {
  const g = new THREE.Vector3().add(t.a).add(t.b).add(t.c).multiplyScalar(1 / 3);
  return [g, g.clone().lerp(t.a, 0.6), g.clone().lerp(t.b, 0.6), g.clone().lerp(t.c, 0.6)];
}

/** Every pair of meshes with different materials that share a visible plane (same facing, overlapping). Glow / transparent parts count too. */
export function coplanarHits(root: THREE.Object3D): CoplanarHit[] {
  root.updateMatrixWorld(true);
  const meshes: { name: string; mat: THREE.Material; tris: Tri[] }[] = [];
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || !o.visible) return;
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    meshes.push({ name: `${o.name || 'mesh'}#${meshes.length}:${(m as THREE.MeshStandardMaterial).color?.getHexString?.() ?? '?'}`, mat: m as THREE.Material, tris: trisOf(o) });
  });
  const hits: CoplanarHit[] = [];
  for (let i = 0; i < meshes.length; i++)
    for (let j = i + 1; j < meshes.length; j++) {
      const A = meshes[i]!;
      const B = meshes[j]!;
      if (A.mat === B.mat) continue;
      let found: string | null = null;
      for (const ta of A.tris) {
        for (const tb of B.tris) {
          if (ta.n.dot(tb.n) < 0.999 || Math.abs(ta.d - tb.d) > EPS_D) continue;
          if (samples(ta).some((p) => inside(tb, p)) || samples(tb).some((p) => inside(ta, p))) {
            found = `n(${ta.n.x.toFixed(2)},${ta.n.y.toFixed(2)},${ta.n.z.toFixed(2)}) d ${ta.d.toFixed(3)} at (${samples(ta)[0]!.toArray().map((v) => v.toFixed(2)).join(",")})`;
            break;
          }
        }
        if (found) break;
      }
      if (found) hits.push({ a: A.name, b: B.name, plane: found });
    }
  return hits;
}
