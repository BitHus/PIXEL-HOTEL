// CLAY (animals 24 Dec): makes ONE rounded skin out of round lumps. The lumps (ellipsoids, tapered limbs) melt together (a smooth union of
// distance fields), a coarse net is laid over the result and pulled onto the true surface, so a neck flows into a body without a seam and
// the shading is exact at few triangles. Each lump brings its own colour and the colours blend where lumps meet. Hard-edged things (eyes,
// beak, ears) are BEADS: small smooth meshes set into the skin. Everything ends in ONE vertex-coloured geometry with, per vertex, the joint
// it bends round (animalHerd.ts poses it in the shader). Plain maths, built once per animal. No rules here.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { PaletteName } from '@pixel-hotel/shared';
import { hex } from '../kit.ts';

export type V3 = readonly [number, number, number];
export type Tone = PaletteName | THREE.Color;

/** What a vertex bends round: the head nods, a wing opens and beats, a leg swings, a tail or a claw turns sideways, a
 *  resting head looks round, a long ear nods with the head and swings from its root (w = how far below the root, in blocks: hang()). */
export type JointKind = 'head' | 'wing' | 'leg' | 'tail' | 'look' | 'ear';
export const JOINT_ID: Readonly<Record<JointKind, number>> = { head: 1, wing: 2, leg: 3, tail: 4, look: 5, ear: 6 };
export interface Joint {
  kind: JointKind;
  at: V3;
  /** How far it follows (0..1, a neck bends little by little); negative = the other way (the other leg, the other claw). */
  w: number;
}

export const toneOf = (t: Tone): THREE.Color => (typeof t === 'string' ? new THREE.Color(hex(t)) : t.clone());
/** An in-between shade (3D materials may have them; pixel icons may not). */
export const blend = (a: Tone, b: Tone, k: number): THREE.Color => toneOf(a).lerp(toneOf(b), k);

interface Lump {
  d(p: THREE.Vector3): number;
  c: THREE.Color;
  min: THREE.Vector3;
  max: THREE.Vector3;
}

interface BeadOpts {
  rot?: V3;
  joint?: Joint;
  /** Drawn on both sides (x and -x), turned the other way there. */
  pair?: boolean;
}

const smin = (a: number, b: number, k: number): number => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};

export class Clay {
  private lumps: Lump[] = [];
  private beads: THREE.BufferGeometry[] = [];
  private jointAt: (p: THREE.Vector3) => Joint | null = () => null;
  private paintAt: ((p: THREE.Vector3, n: THREE.Vector3, c: THREE.Color) => void) | null = null;

  /** `cell` = the net's mesh size (smaller = more triangles), `melt` = how wide two lumps flow into each other. */
  constructor(private readonly cell: number, private readonly melt: number) {}

  /** A round lump; `rot` = Euler xyz. */
  blob(at: V3, r: V3, c: Tone, rot: V3 = [0, 0, 0]): this {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)).invert();
    const o = new THREE.Vector3(...at);
    const v = new THREE.Vector3();
    const w = new THREE.Vector3();
    const R = new THREE.Vector3(...r);
    const reach = Math.max(...r);
    this.lumps.push({
      d: (p) => {
        v.copy(p).sub(o).applyQuaternion(q).divide(R);
        const k0 = v.length();
        const k1 = w.copy(v).divide(R).length();
        return k1 < 1e-9 ? -Math.min(...r) : (k0 * (k0 - 1)) / k1;
      },
      c: toneOf(c),
      min: o.clone().subScalar(reach),
      max: o.clone().addScalar(reach),
    });
    return this;
  }

  /** The same lump on both sides. */
  pair(at: V3, r: V3, c: Tone, rot: V3 = [0, 0, 0]): this {
    return this.blob(at, r, c, rot).blob([-at[0], at[1], at[2]], r, c, [rot[0], -rot[1], -rot[2]]);
  }

  /** A tapered limb from a to b. */
  limb(a: V3, b: V3, ra: number, rb: number, c: Tone): this {
    const A = new THREE.Vector3(...a);
    const ab = new THREE.Vector3(...b).sub(A);
    const len2 = ab.lengthSq();
    const v = new THREE.Vector3();
    const r = Math.max(ra, rb);
    const B = new THREE.Vector3(...b);
    this.lumps.push({
      d: (p) => {
        v.copy(p).sub(A);
        const t = Math.min(1, Math.max(0, v.dot(ab) / len2));
        return v.addScaledVector(ab, -t).length() - (ra + (rb - ra) * t);
      },
      c: toneOf(c),
      min: A.clone().min(B).subScalar(r),
      max: A.clone().max(B).addScalar(r),
    });
    return this;
  }
  limbs(a: V3, b: V3, ra: number, rb: number, c: Tone): this {
    return this.limb(a, b, ra, rb, c).limb([-a[0], a[1], a[2]], [-b[0], b[1], b[2]], ra, rb, c);
  }

  /** Which joint a point of the skin follows. */
  joints(f: (p: THREE.Vector3) => Joint | null): this {
    this.jointAt = f;
    return this;
  }
  /** Recolours the skin by place (patches, a mask): change `c` in place. */
  paint(f: (p: THREE.Vector3, n: THREE.Vector3, c: THREE.Color) => void): this {
    this.paintAt = f;
    return this;
  }

  /** A small smooth mesh set into the skin; `c` null = the geometry brings its own vertex colours. */
  bead(geo: THREE.BufferGeometry, c: Tone | ((p: THREE.Vector3) => Tone) | null, at: V3, o: BeadOpts = {}): this {
    for (const s of o.pair ? [1, -1] : [1]) {
      const g = geo.index ? geo.toNonIndexed() : geo.clone();
      const r = o.rot ?? [0, 0, 0];
      if (s < 0) {
        // A true mirror: flip x and turn the triangles round again.
        const p = g.getAttribute('position');
        const n = g.getAttribute('normal');
        for (const a of [p, n]) for (let i = 0; i < a.count; i++) a.setX(i, -a.getX(i));
        for (const a of c ? [p, n] : [p, n, g.getAttribute('color')])
          for (let i = 0; i < a.count; i += 3) {
            const t = [a.getX(i + 1), a.getY(i + 1), a.getZ(i + 1)] as const;
            a.setXYZ(i + 1, a.getX(i + 2), a.getY(i + 2), a.getZ(i + 2));
            a.setXYZ(i + 2, ...t);
          }
      }
      g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(s * at[0], at[1], at[2]), new THREE.Quaternion().setFromEuler(new THREE.Euler(r[0], s * r[1], s * r[2])), new THREE.Vector3(1, 1, 1)));
      for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal' && (c || name !== 'color')) g.deleteAttribute(name);
      const n = g.getAttribute('position').count;
      const col = new Float32Array(n * 3);
      const p = new THREE.Vector3();
      if (c) {
        for (let i = 0; i < n; i++) toneOf(typeof c === 'function' ? c(p.fromBufferAttribute(g.getAttribute('position'), i)) : c).toArray(col, i * 3);
        g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      }
      const j = o.joint;
      setJoint(g, () => (j ? { ...j, at: [s * j.at[0], j.at[1], j.at[2]], w: j.kind === 'tail' ? s * j.w : j.w } : null));
      this.beads.push(g);
    }
    geo.dispose();
    return this;
  }

  /** Every vertex bead of joint `kind` so far follows by how far it hangs below `rootY` (at most `len`). */
  hang(kind: JointKind, rootY: number, len: number): this {
    for (const g of this.beads) {
      const jt = g.getAttribute('aJoint');
      const p = g.getAttribute('position');
      for (let i = 0; i < jt.count; i++) if (jt.getX(i) === JOINT_ID[kind]) jt.setY(i, Math.min(len, Math.max(0, rootY - p.getY(i))));
    }
    return this;
  }

  /** From `at` (inside the lumps so far) along `dir` to the skin: where it comes out, and the way out there. */
  private hit(at: THREE.Vector3, dir: THREE.Vector3): { p: THREE.Vector3; n: THREE.Vector3 } {
    const p = at.clone();
    for (let i = 0; i < 60; i++) p.addScaledVector(dir, Math.max(0, -this.field(p)) * 0.6);
    return { p, n: this.grad(p, new THREE.Vector3()) };
  }
  /** How far forward (z) the skin is at height y in the middle, seen from z0 inside it. */
  front(y: number, z0: number): number {
    return this.hit(new THREE.Vector3(0, y, z0), new THREE.Vector3(0, 0, 1)).p.z;
  }
  /** A ribbon through pairs of edge points on the skin: a flat top `out` above it and a skirt down into it on both sides. */
  private ribbon(rows: { p: THREE.Vector3; n: THREE.Vector3 }[][], out: number, c: Tone, closed: boolean): this {
    const pos: number[] = [];
    const idx: number[] = [];
    for (const [a, b] of rows as [{ p: THREE.Vector3; n: THREE.Vector3 }, { p: THREE.Vector3; n: THREE.Vector3 }][])
      for (const [q, k] of [[a, -0.6], [a, 1], [b, 1], [b, -0.6]] as const) pos.push(...q.p.clone().addScaledVector(q.n, out * k).toArray());
    const n = rows.length;
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const [a, b] = [i * 4, ((i + 1) % n) * 4];
      for (let k = 0; k < 3; k++) idx.push(a + k, a + k + 1, b + k, a + k + 1, b + k + 1, b + k);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    const flat = g.toNonIndexed();
    flat.computeVertexNormals();
    return this.bead(flat, c, [0, 0, 0]);
  }
  /** A band lying snug round the skin: through `at`, tipped `lean` forward (radians), `w` wide. Call it after the lumps. */
  band(at: V3, lean: number, w: number, out: number, c: Tone, seg: number): this {
    const o = new THREE.Vector3(...at);
    const across = new THREE.Vector3(0, Math.sin(lean), Math.cos(lean)); // the band's width runs this way
    const up = new THREE.Vector3(0, Math.cos(lean), -Math.sin(lean));
    const rows = Array.from({ length: seg }, (_v, i) => {
      const a = (i / seg) * Math.PI * 2;
      const dir = new THREE.Vector3(Math.sin(a), 0, 0).addScaledVector(up, Math.cos(a));
      return [-0.5, 0.5].map((k) => this.hit(o.clone().addScaledVector(across, k * w), dir));
    });
    return this.ribbon(rows, out, c, true);
  }
  /** A strap down the middle of the breast from height y0 to y1, seen from z0 inside the body. */
  strap(y0: number, y1: number, z0: number, w: number, out: number, c: Tone, seg: number): this {
    const rows = Array.from({ length: seg + 1 }, (_v, i) => [0.5, -0.5].map((k) => this.hit(new THREE.Vector3(k * w, y0 + ((y1 - y0) * i) / seg, z0), new THREE.Vector3(0, 0, 1))));
    return this.ribbon(rows, out, c, false);
  }
  private field(p: THREE.Vector3): number {
    let d = Infinity;
    for (const l of this.lumps) d = d === Infinity ? l.d(p) : smin(d, l.d(p), this.melt);
    return d;
  }
  private grad(p: THREE.Vector3, out: THREE.Vector3): THREE.Vector3 {
    const e = this.cell * 0.05;
    const q = p.clone();
    const at = (x: number, y: number, z: number): number => this.field(q.set(p.x + x, p.y + y, p.z + z));
    return out.set(at(e, 0, 0) - at(-e, 0, 0), at(0, e, 0) - at(0, -e, 0), at(0, 0, e) - at(0, 0, -e)).normalize();
  }

  /** The skin: surface nets over the melted lumps, each net point pulled onto the surface. */
  private skin(): THREE.BufferGeometry {
    const h = this.cell;
    const min = new THREE.Vector3(Infinity, Infinity, Infinity);
    const max = min.clone().negate();
    for (const l of this.lumps) {
      min.min(l.min);
      max.max(l.max);
    }
    // The net lies the same left and right of the middle (x 0 is on a grid line).
    const nx = Math.ceil(max.x / h) + 1;
    const [X, Y, Z] = [nx * 2 + 1, Math.ceil((max.y - min.y) / h) + 3, Math.ceil((max.z - min.z) / h) + 3];
    const org = new THREE.Vector3(-nx * h, min.y - h * 1.01, min.z - h * 1.01);
    const val = new Float32Array(X * Y * Z);
    const id = (x: number, y: number, z: number): number => x + X * (y + Y * z);
    const p = new THREE.Vector3();
    for (let z = 0; z < Z; z++) for (let y = 0; y < Y; y++) for (let x = 0; x < X; x++) val[id(x, y, z)] = this.field(p.set(org.x + x * h, org.y + y * h, org.z + z * h));
    const pts: THREE.Vector3[] = [];
    const nor: THREE.Vector3[] = [];
    const cellPt = new Int32Array(X * Y * Z).fill(-1);
    const edges: [number, number, number, number, number, number][] = [];
    for (const [ax, ay, az] of [[1, 0, 0], [0, 1, 0], [0, 0, 1]] as const) for (const u of [0, 1]) for (const v of [0, 1]) edges.push(ax ? [0, u, v, 1, u, v] : ay ? [u, 0, v, u, 1, v] : [u, v, 0, u, v, 1 * az]);
    const g = new THREE.Vector3();
    for (let z = 0; z < Z - 1; z++)
      for (let y = 0; y < Y - 1; y++)
        for (let x = 0; x < X - 1; x++) {
          let n = 0;
          const s = new THREE.Vector3();
          for (const [x0, y0, z0, x1, y1, z1] of edges) {
            const a = val[id(x + x0, y + y0, z + z0)]!;
            const b = val[id(x + x1, y + y1, z + z1)]!;
            if (a < 0 === b < 0) continue;
            const t = a / (a - b);
            s.x += x0 + (x1 - x0) * t;
            s.y += y0 + (y1 - y0) * t;
            s.z += z0 + (z1 - z0) * t;
            n++;
          }
          if (n === 0) continue;
          s.multiplyScalar(h / n).add(p.set(org.x + x * h, org.y + y * h, org.z + z * h));
          for (let k = 0; k < 4; k++) s.addScaledVector(this.grad(s, g), -this.field(s) * 0.9);
          cellPt[id(x, y, z)] = pts.length;
          pts.push(s);
          nor.push(this.grad(s, new THREE.Vector3()));
        }
    const tri: number[] = [];
    const quad = (a: number, b: number, c: number, d: number, flip: boolean): void => {
      if (a < 0 || b < 0 || c < 0 || d < 0) return;
      const q = flip ? [a, d, c, b] : [a, b, c, d];
      const D = (i: number, j: number): number => pts[q[i]!]!.distanceToSquared(pts[q[j]!]!);
      if (D(0, 2) <= D(1, 3)) tri.push(q[0]!, q[1]!, q[2]!, q[0]!, q[2]!, q[3]!);
      else tri.push(q[1]!, q[2]!, q[3]!, q[1]!, q[3]!, q[0]!);
    };
    for (let z = 1; z < Z - 1; z++)
      for (let y = 1; y < Y - 1; y++)
        for (let x = 1; x < X - 1; x++) {
          const a = val[id(x, y, z)]! < 0;
          if (a !== val[id(x + 1, y, z)]! < 0) quad(cellPt[id(x, y - 1, z - 1)]!, cellPt[id(x, y, z - 1)]!, cellPt[id(x, y, z)]!, cellPt[id(x, y - 1, z)]!, !a);
          if (a !== val[id(x, y + 1, z)]! < 0) quad(cellPt[id(x - 1, y, z - 1)]!, cellPt[id(x - 1, y, z)]!, cellPt[id(x, y, z)]!, cellPt[id(x, y, z - 1)]!, !a);
          if (a !== val[id(x, y, z + 1)]! < 0) quad(cellPt[id(x - 1, y - 1, z)]!, cellPt[id(x, y - 1, z)]!, cellPt[id(x, y, z)]!, cellPt[id(x - 1, y, z)]!, !a);
        }
    const geo = new THREE.BufferGeometry();
    const flat = (l: readonly THREE.Vector3[]): THREE.Float32BufferAttribute => new THREE.Float32BufferAttribute(tri.flatMap((i) => l[i]!.toArray()), 3);
    const cols = pts.map((q, i) => {
      const c = new THREE.Color(0, 0, 0);
      let sum = 0;
      for (const l of this.lumps) {
        const w = Math.exp(-Math.max(-0.5, l.d(q) / this.melt) * 9);
        sum += w;
        c.r += l.c.r * w;
        c.g += l.c.g * w;
        c.b += l.c.b * w;
      }
      c.multiplyScalar(1 / sum);
      this.paintAt?.(q, nor[i]!, c);
      return new THREE.Vector3(c.r, c.g, c.b);
    });
    geo.setAttribute('position', flat(pts));
    geo.setAttribute('normal', flat(nor));
    geo.setAttribute('color', flat(cols));
    setJoint(geo, this.jointAt);
    return geo;
  }

  /** One geometry: the skin and the beads, scaled, with a baked soft shade (dark low down and under, light on top). */
  build(scale = 1, shadeLow = 0.74): THREE.BufferGeometry {
    const parts = this.lumps.length ? [this.skin(), ...this.beads] : this.beads;
    const g = mergeGeometries(parts, false)!;
    for (const b of parts) b.dispose();
    g.computeBoundingBox();
    const { min, max } = g.boundingBox!;
    const pos = g.getAttribute('position');
    const nor = g.getAttribute('normal');
    const col = g.getAttribute('color');
    for (let i = 0; i < pos.count; i++) {
      const k = Math.min(1, (pos.getY(i) - min.y) / ((max.y - min.y) * 0.7));
      const s = (shadeLow + (1.06 - shadeLow) * k * (2 - k)) * (0.93 + 0.07 * nor.getY(i));
      col.setXYZ(i, col.getX(i) * s, col.getY(i) * s, col.getZ(i) * s);
    }
    g.scale(scale, scale, scale);
    const pv = g.getAttribute('aPivot');
    for (let i = 0; i < pv.count; i++) pv.setXYZ(i, pv.getX(i) * scale, pv.getY(i) * scale, pv.getZ(i) * scale);
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  }
}

/** Writes the joint attributes (aPivot, aJoint = kind id and follow share). */
export function setJoint(g: THREE.BufferGeometry, f: (p: THREE.Vector3) => Joint | null): void {
  const pos = g.getAttribute('position');
  const pv = new Float32Array(pos.count * 3);
  const jt = new Float32Array(pos.count * 2);
  const p = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    const j = f(p.fromBufferAttribute(pos, i));
    if (!j) continue;
    pv.set(j.at, i * 3);
    jt.set([JOINT_ID[j.kind], j.w], i * 2);
  }
  g.setAttribute('aPivot', new THREE.BufferAttribute(pv, 3));
  g.setAttribute('aJoint', new THREE.BufferAttribute(jt, 2));
}
