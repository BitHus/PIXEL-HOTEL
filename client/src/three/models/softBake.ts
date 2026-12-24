// SOFT BAKE (docs/RESEARCH-MODELLING-4DEC.md 2.3-2.6, pipeline (a) upgraded): builds a creature / statue part from smooth primitives
// (spheres, capsules, cones), paints each TRIANGLE a palette tone by a small function of where it sits (stripes, muzzle, sock = colour
// bands, never stuck-on boxes), darkens the low vertices a ramp step (a cheap baked occlusion: form reads under soft light) and merges it
// all into ONE geometry with vertex colours and one shared matte material. One draw call per moving joint. No rules here.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { PaletteName } from '@pixel-hotel/shared';
import { hex } from '../kit.ts';

/** Picks a tone for one triangle from its centre and face normal (both in the part's frame). */
export type Paint = PaletteName | ((c: THREE.Vector3, n: THREE.Vector3) => PaletteName);

const linear = new Map<PaletteName, THREE.Color>();
const tone = (n: PaletteName): THREE.Color => {
  let c = linear.get(n);
  if (!c) linear.set(n, (c = new THREE.Color(hex(n))));
  return c;
};

const mats = new Map<string, THREE.MeshStandardMaterial>();
/** One shared vertex-colour material per look (matte for animals; a little metal for bronze). */
export function softMat(rough = 0.85, metal = 0): THREE.MeshStandardMaterial {
  const key = `${rough}|${metal}`;
  let m = mats.get(key);
  if (!m) mats.set(key, (m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: metal })));
  return m;
}

/** A capsule along y (centre at 0), radius r, straight part len. */
export const capsule = (r: number, len: number, radial = 8, cap = 2): THREE.BufferGeometry => new THREE.CapsuleGeometry(r, len, cap, radial);
/** A smooth ellipsoid with radii rx, ry, rz; `alongZ` turns its poles to the front and back (rings then run round the length). */
export function bean(rx: number, ry: number, rz: number, seg = 12, rings = 8, alongZ = false): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(1, seg, rings);
  if (alongZ) g.rotateX(Math.PI / 2);
  return g.scale(rx, ry, rz);
}

export class SoftPart {
  private parts: THREE.BufferGeometry[] = [];

  /** Adds a geometry placed by pos / rot (Euler xyz) / scale, painted by `paint`. */
  add(geo: THREE.BufferGeometry, paint: Paint, pos: readonly number[] = [0, 0, 0], rot: readonly number[] = [0, 0, 0], scale: readonly number[] = [1, 1, 1]): this {
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(pos[0], pos[1], pos[2]),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rot[0], rot[1], rot[2])),
      new THREE.Vector3(scale[0], scale[1], scale[2]),
    );
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    geo.dispose();
    for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
    g.applyMatrix4(m);
    const pos3 = g.getAttribute('position');
    const col = new Float32Array(pos3.count * 3);
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), mid = new THREE.Vector3(), n = new THREE.Vector3();
    for (let i = 0; i + 2 < pos3.count; i += 3) {
      a.fromBufferAttribute(pos3, i);
      b.fromBufferAttribute(pos3, i + 1);
      c.fromBufferAttribute(pos3, i + 2);
      mid.copy(a).add(b).add(c).multiplyScalar(1 / 3);
      n.copy(b).sub(a).cross(c.clone().sub(a)).normalize();
      const t = tone(typeof paint === 'string' ? paint : paint(mid, n));
      for (let k = 0; k < 3; k++) col.set([t.r, t.g, t.b], (i + k) * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.parts.push(g);
    return this;
  }

  /** Adds a leaf kit triangle list (nature/foliage.ts): it brings its own colours. */
  soup(s: { pos: number[]; nrm: number[]; col: number[] }): this {
    const g = new THREE.BufferGeometry();
    for (const [name, list] of [['position', s.pos], ['normal', s.nrm], ['color', s.col]] as const) g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(list), 3));
    this.parts.push(g);
    return this;
  }

  /** Merges into one mesh. `shade(y)` scales the colour by the vertex's height in the REST frame (toRest: part frame -> creature frame). */
  mesh(mat: THREE.Material, shade?: (y: number) => number, toRest?: THREE.Matrix4): THREE.Mesh {
    const g = mergeGeometries(this.parts, false)!;
    for (const p of this.parts) p.dispose();
    this.parts = [];
    if (shade) {
      const pos = g.getAttribute('position');
      const col = g.getAttribute('color');
      const v = new THREE.Vector3();
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i);
        if (toRest) v.applyMatrix4(toRest);
        const k = shade(v.y);
        col.setXYZ(i, col.getX(i) * k, col.getY(i) * k, col.getZ(i) * k);
      }
    }
    const mesh = new THREE.Mesh(g, mat);
    mesh.castShadow = true;
    return mesh;
  }
}

/** Height occlusion: `low` times the colour at y0 and below, `high` at y1 and above (smooth between). */
export const heightShade = (y0: number, y1: number, low = 0.72, high = 1.06) => (y: number): number => {
  const k = Math.min(1, Math.max(0, (y - y0) / (y1 - y0)));
  return low + (high - low) * k * k * (3 - 2 * k);
};
