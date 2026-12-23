// WONDER KIT (24 Dec): the parametric builder of the giants (kegWyrm.ts, skyCarp.ts, waterClock.ts). Thousands of small parts (bevelled
// boxes, lathes, tubes, gears, scales, ropes, fins) go into ONE merged mesh with palette colours per vertex. A part that moves goes into a
// second mesh with its own spin, sway or flow in the vertex data, so any number of wheels and gears still costs one draw call (wonder3d.ts).
// `hi` false = the far model: fewer sides, no small parts. No three.js scene here, no rules.
import * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import { hex } from '../kit.ts';

export type Rgb = readonly [number, number, number];
export type V3 = readonly [number, number, number];
export type Paint = Rgb | ((x: number, y: number, z: number, i: number) => Rgb);

const cols = new Map<string, Rgb>();
/** A palette colour (linear), or a mix of two. */
export function tint(a: PaletteName, b?: PaletteName, k = 0.5, gain = 1): Rgb {
  const key = `${a}:${b}:${k}:${gain}`;
  let c = cols.get(key);
  if (!c) {
    const m = new THREE.Color(hex(a));
    if (b) m.lerp(new THREE.Color(hex(b)), k);
    cols.set(key, (c = [m.r * gain, m.g * gain, m.b * gain]));
  }
  return c;
}
export const blend = (a: Rgb, b: Rgb, k: number): Rgb => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

/** A stable 0..1 hash. */
export function rnd(a: number, b = 0, c = 0): number {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 1274126177)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export const smooth = (x: number, a: number, b: number): number => {
  const k = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

/** How the parts added now move. spin: round a pivot; sway: how far a vertex swings with the wonder's own wave (0 none, 1 full);
 *  flow: the part travels `to` over and over, growing and shrinking on the way (water drops, smoke). */
export interface Move {
  spin?: { at: V3; axis: V3; rate: number };
  sway?: number | ((x: number, y: number, z: number) => number);
  flow?: { at: V3; to: V3; rate: number; phase: number };
}
export interface PartOpts {
  /** 0..1: shines by itself (lamps, windows, eyes). */
  glow?: number;
  /** 0..1: a metal sheen band. */
  metal?: number;
}

/** One station of a tube. `up` = where its back points. */
export interface Station {
  p: THREE.Vector3;
  r: number;
  /** Tangent, back (up) and side. */
  t: THREE.Vector3;
  n: THREE.Vector3;
  b: THREE.Vector3;
}

const v = new THREE.Vector3();
const n3 = new THREE.Matrix3();
const M = new THREE.Matrix4();
const QUAT = new THREE.Quaternion();
const EUL = new THREE.Euler();
const ONE = new THREE.Vector3(1, 1, 1);

class Buf {
  pos: number[] = [];
  nrm: number[] = [];
  col: number[] = [];
  idx: number[] = [];
  mv: number[] = [];
  ax: number[] = [];
}

export class Parts {
  readonly still = new Buf();
  readonly moving = new Buf();
  /** Bends every finished point (a crooked spire). */
  warp: ((p: THREE.Vector3) => void) | null = null;
  private stack = [new THREE.Matrix4()];
  private move: Move | null = null;
  parts = 0;

  constructor(readonly hi: boolean) {}
  /** The near or the far number. */
  n(near: number, far: number): number {
    return this.hi ? near : far;
  }

  /** Runs `f` with the parts placed at (x, y, z), turned (Euler XYZ, rad) and scaled. */
  at(p: V3, rot: V3, f: () => void, s = 1): void {
    this.with(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(s, s, s)), f);
  }
  /** Runs `f` in a frame given by three axes and an origin. */
  frame(o: THREE.Vector3, x: THREE.Vector3, y: THREE.Vector3, z: THREE.Vector3, f: () => void, s = 1): void {
    this.with(new THREE.Matrix4().makeBasis(x, y, z).scale(v.set(s, s, s)).setPosition(o), f);
  }
  private with(m: THREE.Matrix4, f: () => void): void {
    this.stack.push(this.stack[this.stack.length - 1]!.clone().multiply(m));
    f();
    this.stack.pop();
  }
  /** Runs `f`; its parts move (in the frame of now). */
  moves(m: Move, f: () => void): void {
    const old = this.move;
    const top = this.stack[this.stack.length - 1]!;
    const pt = (p: V3): V3 => new THREE.Vector3(...p).applyMatrix4(top).toArray() as unknown as V3;
    const dir = (p: V3, unit: boolean): V3 => {
      const d = new THREE.Vector3(...p).transformDirection(top);
      return (unit ? d : d.multiplyScalar(Math.hypot(...p))).toArray() as unknown as V3;
    };
    this.move = {
      ...(m.spin ? { spin: { at: pt(m.spin.at), axis: dir(m.spin.axis, true), rate: m.spin.rate } } : {}),
      ...(m.flow ? { flow: { ...m.flow, at: pt(m.flow.at), to: dir(m.flow.to, false) } } : {}),
      ...(m.sway !== undefined ? { sway: m.sway } : {}),
    };
    f();
    this.move = old;
  }

  /** Any three.js geometry (disposed here). */
  add(g: THREE.BufferGeometry, paint: Paint, o: PartOpts = {}, local?: THREE.Matrix4): void {
    this.parts++;
    const m = local ? M.multiplyMatrices(this.stack[this.stack.length - 1]!, local) : this.stack[this.stack.length - 1]!;
    n3.getNormalMatrix(m);
    const P = g.getAttribute('position');
    const N = g.getAttribute('normal');
    const mv = this.move;
    const b = mv ? this.moving : this.still;
    const base = b.pos.length / 3;
    // alpha carries two things (wonder3d.ts): 1 plain, 1..0.5 metal, under 0.5 glow
    const a = o.glow ? 0.45 - 0.45 * o.glow : 1 - 0.5 * (o.metal ?? 0);
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i);
      const c = typeof paint === 'function' ? paint(v.x, v.y, v.z, i) : paint;
      v.applyMatrix4(m);
      if (this.warp) this.warp(v);
      b.pos.push(v.x, v.y, v.z);
      const { x, y, z } = v;
      v.fromBufferAttribute(N, i).applyMatrix3(n3).normalize();
      b.nrm.push(v.x, v.y, v.z);
      // light from above is baked in a little: undersides darker, so small parts read at phone size
      const k = o.glow ? 1 : 0.9 + 0.1 * v.y;
      b.col.push(Math.min(1, c[0] * k), Math.min(1, c[1] * k), Math.min(1, c[2] * k), a);
      if (mv) {
        if (mv.flow) {
          b.mv.push(...mv.flow.at, -mv.flow.rate);
          b.ax.push(...mv.flow.to, mv.flow.phase);
        } else {
          b.mv.push(...(mv.spin?.at ?? [0, 0, 0]), 100 + (mv.spin?.rate ?? 0));
          b.ax.push(...(mv.spin?.axis ?? [0, 1, 0]), typeof mv.sway === 'function' ? mv.sway(x, y, z) : (mv.sway ?? 0));
        }
      }
    }
    const I = g.getIndex();
    if (I) for (let i = 0; i < I.count; i++) b.idx.push(base + I.getX(i));
    else for (let i = 0; i < P.count; i++) b.idx.push(base + i);
    g.dispose();
  }

  // ---------- shapes (all closed, all right from every side) ----------

  /** A box round its middle; `bevel` cuts its edges (44 triangles, else 12). */
  box(w: number, h: number, d: number, p: V3, paint: Paint, o: PartOpts & { rot?: V3; bevel?: number } = {}): void {
    const c = this.hi ? Math.min(o.bevel ?? 0, w / 2.2, h / 2.2, d / 2.2) : 0;
    const g = c > 0 ? bevelBox(w, h, d, c) : new THREE.BoxGeometry(w, h, d);
    this.add(g, paint, o, new THREE.Matrix4().compose(new THREE.Vector3(...p), QUAT.setFromEuler(EUL.set(...(o.rot ?? [0, 0, 0]))), ONE));
  }
  /** A ball or egg round `p`. */
  ball(r: number | V3, p: V3, paint: Paint, o: PartOpts & { seg?: number } = {}): void {
    const s = o.seg ?? this.n(10, 6);
    const [x, y, z] = typeof r === 'number' ? [r, r, r] : r;
    this.add(new THREE.SphereGeometry(1, s, Math.max(4, Math.ceil(s * 0.65))), paint, o, new THREE.Matrix4().makeScale(x, y, z).setPosition(...p));
  }
  /** A turned shape round its own y: [radius, y] from low to high. */
  lathe(prof: readonly (readonly [number, number])[], seg: number, paint: Paint, o: PartOpts = {}): void {
    const pts = prof.map(([r, y]) => new THREE.Vector2(Math.max(r, 0.0001), y));
    const g = new THREE.LatheGeometry(pts, seg);
    this.add(g, paint, o);
  }
  /** A round stick from a to b. */
  stick(a: V3, b: V3, r0: number, r1: number, seg: number, paint: Paint, o: PartOpts = {}): void {
    const A = new THREE.Vector3(...a);
    const d = new THREE.Vector3(...b).sub(A);
    const l = d.length();
    const g = new THREE.CylinderGeometry(Math.max(0.001, r1), r0, l, seg, 1).translate(0, l / 2, 0);
    this.add(g, paint, o, new THREE.Matrix4().compose(A, new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), ONE));
  }
  /** A thin rope; `sag` lets its middle hang. */
  rope(a: V3, b: V3, sag: number, r: number, paint: Paint, seg = 6): void {
    const n = sag > 0 ? this.n(seg, 3) : 1;
    const q = (k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k - sag * 4 * k * (1 - k), a[2] + (b[2] - a[2]) * k];
    for (let i = 0; i < n; i++) this.stick(q(i / n), q((i + 1) / n), r, r, this.n(5, 3), paint);
  }
  ring(R: number, r: number, paint: Paint, o: PartOpts & { seg?: number; arc?: number } = {}): void {
    this.add(new THREE.TorusGeometry(R, r, this.n(6, 4), o.seg ?? this.n(24, 12), o.arc ?? Math.PI * 2), paint, o);
  }

  /** Stations along a line with a stable back direction. */
  static stations(count: number, at: (t: number) => { p: V3; r: number }, back: (t: number) => V3): Station[] {
    const P = Array.from({ length: count + 1 }, (_, i) => at(i / count));
    return P.map((s, i) => {
      const a = new THREE.Vector3(...P[Math.max(0, i - 1)]!.p);
      const c = new THREE.Vector3(...P[Math.min(count, i + 1)]!.p);
      const t = c.sub(a).normalize();
      const n = new THREE.Vector3(...back(i / count));
      n.addScaledVector(t, -n.dot(t)).normalize();
      return { p: new THREE.Vector3(...s.p), r: s.r, t, n, b: new THREE.Vector3().crossVectors(t, n) };
    });
  }
  /** A skin round the stations. angle 0 = the back, PI = the belly. `r` scales the radius, `paint` colours (station, angle). */
  tube(st: readonly Station[], sides: number, paint: (i: number, a: number) => Rgb, r: (i: number, a: number) => number = () => 1, o: PartOpts & { caps?: boolean } = {}): void {
    const pos: number[] = [];
    const idx: number[] = [];
    const c: Rgb[] = [];
    st.forEach((s, i) => {
      for (let k = 0; k <= sides; k++) {
        const a = (k / sides) * Math.PI * 2;
        const R = s.r * r(i, a);
        v.copy(s.p).addScaledVector(s.n, Math.cos(a) * R).addScaledVector(s.b, Math.sin(a) * R);
        pos.push(v.x, v.y, v.z);
        c.push(paint(i, a));
        if (i > 0 && k > 0) {
          const q = i * (sides + 1) + k;
          const w = q - sides - 1;
          idx.push(w - 1, w, q - 1, w, q, q - 1);
        }
      }
    });
    if (o.caps !== false)
      for (const [i, f] of [[0, false], [st.length - 1, true]] as const) {
        const mid = pos.length / 3;
        pos.push(...st[i]!.p.toArray());
        c.push(paint(i, 0));
        for (let k = 0; k < sides; k++) {
          const q = i * (sides + 1) + k;
          if (f) idx.push(mid, q, q + 1);
          else idx.push(mid, q + 1, q);
        }
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    // close the seam's shading
    const N = g.getAttribute('normal') as THREE.BufferAttribute;
    for (let i = 0; i < st.length; i++) {
      const a = i * (sides + 1);
      const b = a + sides;
      v.set(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize();
      N.setXYZ(a, v.x, v.y, v.z);
      N.setXYZ(b, v.x, v.y, v.z);
    }
    this.add(g, (_x, _y, _z, i) => c[i]!, o);
  }
  /** A simple bent tube through points, thick to thin. */
  limb(ps: readonly V3[], r0: number, r1: number, sides: number, seg: number, paint: (k: number) => Rgb, o: PartOpts = {}): void {
    const c = new THREE.CatmullRomCurve3(ps.map((p) => new THREE.Vector3(...p)));
    const st = Parts.stations(seg, (t) => ({ p: c.getPoint(t).toArray() as unknown as V3, r: r0 + (r1 - r0) * t }), () => [0.13, 0.31, 0.94]);
    this.tube(st, sides, (i) => paint(i / seg), undefined, o);
  }

  /** A flat outline in x, y given a thickness: fins, flags, gears, blades. `dome` lifts nothing: both faces are flat, the rim is closed. */
  slab(outline: readonly (readonly [number, number])[], thick: number, paint: Paint, o: PartOpts & { holes?: (readonly [number, number])[][] } = {}): void {
    const s = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
    for (const h of o.holes ?? []) s.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y))));
    this.add(new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false, curveSegments: 1 }).translate(0, 0, -thick / 2), paint, o);
  }
  /** A webbed fin in x, y from the origin: ribs fan out, cloth hangs between them. `ribs` = [angle, length]. */
  fin(ribs: readonly (readonly [number, number])[], cloth: Paint, rib: Paint, base = 0.12, thick = 0.05): void {
    const tip = ribs.map(([a, l]): [number, number] => [Math.cos(a) * l, Math.sin(a) * l]);
    const edge: [number, number][] = [];
    tip.forEach((p, i) => {
      edge.push(p);
      const q = tip[i + 1];
      if (q) edge.push([(p[0] + q[0]) * 0.43, (p[1] + q[1]) * 0.43]);
    });
    const [a0] = ribs[0]!;
    const [a1] = ribs[ribs.length - 1]!;
    this.slab([[Math.cos(a0 - 1.2) * base, Math.sin(a0 - 1.2) * base], ...edge, [Math.cos(a1 + 1.2) * base, Math.sin(a1 + 1.2) * base]], thick, cloth);
    for (const [x, y] of tip) this.stick([0, 0, 0], [x * 1.05, y * 1.05, 0], thick * 1.25, thick * 0.5, this.n(5, 3), rib);
  }

  /** A gear in the x, y plane round the origin: `teeth` x `mod` / 2 = its pitch radius. Turn it with `phase`. */
  gear(teeth: number, mod: number, w: number, phase: number, paint: Paint, hub: Paint, spokes = 5): void {
    const R = (teeth * mod) / 2;
    const out: [number, number][] = [];
    const step = (Math.PI * 2) / teeth;
    for (let i = 0; i < teeth; i++) {
      const a = phase + i * step;
      for (const [k, r] of [[-0.29, R - mod * 0.55], [-0.15, R + mod * 0.42], [0.15, R + mod * 0.42], [0.29, R - mod * 0.55]] as const) out.push([Math.cos(a + k * step) * r, Math.sin(a + k * step) * r]);
    }
    const ri = R - mod * 1.25;
    const rh = R * 0.24;
    const holes: [number, number][][] = [];
    const arc = this.n(4, 2);
    for (let s = 0; s < spokes; s++) {
      const a0 = phase + ((s + 0.14) / spokes) * Math.PI * 2;
      const a1 = phase + ((s + 0.86) / spokes) * Math.PI * 2;
      const h: [number, number][] = [];
      for (let i = 0; i <= arc; i++) h.push([Math.cos(a0 + ((a1 - a0) * i) / arc) * ri, Math.sin(a0 + ((a1 - a0) * i) / arc) * ri]);
      const p = 0.16;
      for (let i = arc; i >= 0; i--) h.push([Math.cos(a0 + p + ((a1 - a0 - 2 * p) * i) / arc) * rh * 1.5, Math.sin(a0 + p + ((a1 - a0 - 2 * p) * i) / arc) * rh * 1.5]);
      holes.push(h);
    }
    this.slab(out, w, paint, { holes, metal: 1 });
    this.at([0, 0, 0], [Math.PI / 2, 0, 0], () => this.lathe([[0, -w], [rh, -w], [rh, w * 0.8], [rh * 0.6, w], [0, w]], this.n(12, 8), hub, { metal: 1 }));
    if (this.hi) for (let s = 0; s < spokes; s++) this.ball(mod * 0.24, [Math.cos(phase + (s / spokes) * Math.PI * 2) * (ri + mod * 0.32), Math.sin(phase + (s / spokes) * Math.PI * 2) * (ri + mod * 0.32), w * 0.55], hub, { seg: 6, metal: 1 });
  }

  /** A leaf-shaped scale lying on a skin: root at the origin, tip along +z, back +y. 8 triangles, a raised ridge. */
  scale(w: number, l: number, lift: number, paint: Rgb, tip: Rgb): void {
    const g = new THREE.BufferGeometry();
    const p = [-w * 0.42, 0, 0, w * 0.42, 0, 0, -w * 0.5, lift * 0.5, l * 0.55, w * 0.5, lift * 0.5, l * 0.55, 0, lift, l, 0, lift * 0.9, l * 0.35, 0, -lift * 0.6, l * 0.5];
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setIndex([0, 5, 1, 0, 2, 5, 5, 3, 1, 2, 4, 5, 5, 4, 3, 2, 6, 4, 4, 6, 3]);
    g.computeVertexNormals();
    this.add(g, (_x, _y, _z, i) => (i === 4 ? tip : i === 5 ? blend(paint, tip, 0.35) : i === 6 ? paint : paint));
  }

  /** A barrel standing on the origin: staves in two browns, hoops. */
  barrel(r: number, h: number, wood: Rgb, wood2: Rgb, hoop: Rgb, lid = true): void {
    const seg = this.n(16, 9);
    this.lathe([[0, 0], [r * 0.8, 0], [r * 0.95, h * 0.25], [r, h * 0.5], [r * 0.95, h * 0.75], [r * 0.8, h], [r * 0.7, h], [r * 0.68, h * 0.95], [0, h * 0.95]], seg, (x, y, z) => (lid && y > h * 0.94 ? blend(wood, wood2, 0.6) : Math.round((Math.atan2(z, x) / (Math.PI * 2)) * seg) & 1 ? wood : wood2));
    for (const [y, k] of this.hi ? ([[0.12, 0.89], [0.32, 0.985], [0.68, 0.985], [0.88, 0.89]] as const) : ([[0.3, 0.98], [0.7, 0.98]] as const))
      this.at([0, h * y, 0], [0, 0, 0], () => this.lathe([[r * k, -h * 0.03], [r * (k + 0.05), -h * 0.03], [r * (k + 0.05), h * 0.03], [r * k, h * 0.03]], seg, hoop, { metal: 1 }));
  }
  /** A hanging lantern: its ring at the origin. */
  lantern(s: number, metal: Rgb, light: Rgb): void {
    this.stick([0, 0, 0], [0, -0.12 * s, 0], 0.02 * s, 0.02 * s, 4, metal);
    this.at([0, -0.5 * s, 0], [0, 0.4, 0], () => {
      this.lathe([[0.13 * s, 0.28 * s], [0.2 * s, 0.26 * s], [0.05 * s, 0.4 * s], [0, 0.4 * s]], 6, metal);
      this.lathe([[0, 0], [0.13 * s, 0], [0.15 * s, 0.14 * s], [0.13 * s, 0.28 * s], [0, 0.28 * s]], 6, light, { glow: 1 });
      this.lathe([[0, -0.07 * s], [0.17 * s, -0.05 * s], [0.17 * s, 0], [0, 0]], 6, metal);
      if (this.hi) for (let i = 0; i < 3; i++) this.box(0.025 * s, 0.3 * s, 0.32 * s, [0, 0.14 * s, 0], metal, { rot: [0, (i / 3) * Math.PI, 0] });
    });
  }
}

/** A box with cut edges (44 triangles), flat faces. */
function bevelBox(w: number, h: number, d: number, c: number): THREE.BufferGeometry {
  const H = [w / 2, h / 2, d / 2];
  const pos: number[] = [];
  const nrm: number[] = [];
  const idx: number[] = [];
  const face = (ps: V3[]): void => {
    const o = pos.length / 3;
    const n = new THREE.Vector3(...ps[1]!).sub(new THREE.Vector3(...ps[0]!)).cross(new THREE.Vector3(...ps[2]!).sub(new THREE.Vector3(...ps[0]!))).normalize();
    const out = ps.reduce((s, p) => s + p[0] * n.x + p[1] * n.y + p[2] * n.z, 0) > 0;
    if (!out) n.negate();
    for (const p of ps) {
      pos.push(...p);
      nrm.push(n.x, n.y, n.z);
    }
    for (let i = 2; i < ps.length; i++) idx.push(o, o + (out ? i - 1 : i), o + (out ? i : i - 1));
  };
  /** The corner point of signs s that lies on the face of axis k. */
  const q = (s: V3, k: number): V3 => [0, 1, 2].map((i) => s[i]! * (H[i]! - (i === k ? 0 : c))) as unknown as V3;
  const S = [-1, 1] as const;
  for (let k = 0; k < 3; k++) {
    const i = (k + 1) % 3;
    const j = (k + 2) % 3;
    const s = (a: number, b: number, e: number): V3 => {
      const o = [0, 0, 0];
      o[k] = a;
      o[i] = b;
      o[j] = e;
      return o as unknown as V3;
    };
    for (const a of S) face([q(s(a, -1, -1), k), q(s(a, 1, -1), k), q(s(a, 1, 1), k), q(s(a, -1, 1), k)]);
    // the edge between faces k and i, running along j
    for (const a of S) for (const b of S) face([q(s(a, b, -1), k), q(s(a, b, 1), k), q(s(a, b, 1), i), q(s(a, b, -1), i)]);
  }
  for (const a of S) for (const b of S) for (const e of S) face([q([a, b, e], 0), q([a, b, e], 1), q([a, b, e], 2)]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setIndex(idx);
  return g;
}

/** The phase of a gear that meshes with another: gear 1 (teeth n1, phase f1) at the origin, gear 2 (n2) in direction `dir` from it. */
export function meshPhase(n1: number, f1: number, n2: number, dir: number): number {
  const u1 = ((dir - f1) * n1) / (Math.PI * 2);
  return dir + Math.PI - ((0.5 - u1) * Math.PI * 2) / n2;
}
