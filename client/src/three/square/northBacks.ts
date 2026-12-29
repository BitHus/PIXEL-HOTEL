// THE NORTH SIDE'S BACKS (29 Dec): once the camera stands more than a hair behind the castle, everything on the castle side sinks and is not drawn
// (squareWorld3d.ts cutaway). So a wall there that looks away from the town is never seen by anyone: its triangles are left out. Pure geometry.
import * as THREE from 'three';

/** Past this (how far the camera stands north, as a share of its flat distance) the castle side sinks. */
export const SINK_AT = -0.1;
/** The camera's own directions (from the town to the camera): round from east over south to west, a little past both, and some play in the tilt. */
const LOOKS = [0.38, 0.5, 0.68].flatMap((up) => Array.from({ length: 19 }, (_v, i) => {
  const a = ((i - 9) / 9) * (Math.PI / 2 + Math.asin(-SINK_AT));
  const flat = Math.sqrt(1 - up * up);
  return [Math.sin(a) * flat, up, Math.cos(a) * flat] as const;
}));
/** A face counts as seen from here on: a back wall at the very edge of the turn is a sliver of a tenth of its width. */
const SLIVER = 0.1;

/** Can a face with this normal be seen while the castle side stands? */
export const northSeen = (x: number, y: number, z: number): boolean => LOOKS.some((d) => x * d[0] + y * d[1] + z * d[2] > SLIVER);

/** The same geometry without the faces north of `zMax` that nobody can see (the old one is disposed when anything went). */
export function dropNorthBacks(geo: THREE.BufferGeometry, zMax = 0): THREE.BufferGeometry {
  const pos = geo.getAttribute('position');
  const at = geo.index ? (i: number): number => geo.index!.getX(i) : (i: number): number => i;
  const count = geo.index?.count ?? pos.count;
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const keep: number[] = [];
  for (let i = 0; i + 2 < count; i += 3) {
    const ids = [at(i), at(i + 1), at(i + 2)] as const;
    [a, b, c].forEach((v, k) => v.fromBufferAttribute(pos, ids[k]!));
    if (Math.max(a.z, b.z, c.z) < zMax) {
      const n = b.sub(a).cross(c.sub(a)).normalize();
      if (!northSeen(n.x, n.y, n.z)) continue;
    }
    keep.push(...ids);
  }
  if (keep.length === count) return geo;
  const out = new THREE.BufferGeometry();
  // Indexed stays indexed (its unused corners go), loose stays loose.
  const used = geo.index ? [...new Set(keep)] : keep;
  const names = Object.keys(geo.attributes);
  for (const n of names) {
    const src = geo.getAttribute(n);
    const v = new Float32Array(used.length * src.itemSize);
    used.forEach((id, k) => { for (let j = 0; j < src.itemSize; j++) v[k * src.itemSize + j] = src.getComponent(id, j); });
    out.setAttribute(n, new THREE.BufferAttribute(v, src.itemSize));
  }
  if (geo.index) {
    const to = new Map(used.map((id, k) => [id, k]));
    out.setIndex(keep.map((id) => to.get(id)!));
  }
  geo.dispose();
  return out;
}
