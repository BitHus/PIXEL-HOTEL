// THE DOG (owner 26 Dec; sheet hond-abc, row A: an English cocker spaniel): a high round skull, a deep square muzzle with soft lips, dark almond
// eyes, long full ears of wavy locks with a scalloped edge, a thick neck with a bib, feathered legs, belly and tail, big paws and a teal harness.
// Every part is a smooth SHEET (a formula over u along it and v round it) laid down in few corners: the corners keep the true, exact normals of
// the formula, so it shades round at 1500 triangles, and locks of hair get their corners exactly on ridge and fold. (Blender's decimate puts
// them anywhere; that is why this is code.) Measured from the sheet: standing 395 px high = 0.61 blocks.
// Two skins (on its feet, sitting) share head, ears, legs and paws. Front = +z, feet on y 0, units = blocks.
// Joints (animalHerd.ts): head = nod, flap = the ears swing, step = legs, tail = wag. Look only, no rules.
import * as THREE from 'three';
import { bean } from '../models/softBake.ts';
import { blend, Clay, type Joint, type Tone, toneOf, type V3 } from './clay.ts';

// The sheet's own shades (tan, gold and cream of the palette, warmed: in-between shades are allowed on 3D).
const HONEY = new THREE.Color('#dda45f');
const CREAM = new THREE.Color('#f6dfb9');
const EAR = new THREE.Color('#d18a48');
const EAR_DEEP = new THREE.Color('#96531f');
const NOSE = new THREE.Color('#25201f');
const EYE = new THREE.Color('#2e170c');
const LIP = new THREE.Color('#8a5230');
const TEAL = blend('pine', 'forest', 0.35);
const RING = blend('silver', 'white', 0.3);
const PALE = blend('white', 'cream', 0.4);

const { sin, cos, PI, abs, max, min, sign } = Math;
const step = (a: number, b: number, v: number): number => {
  const k = min(1, max(0, (v - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
/** Values at whole steps joined by a smooth line (Catmull-Rom). */
function flow(list: readonly (readonly number[])[], t: number): number[] {
  const n = list.length - 1;
  const x = min(n, max(0, t));
  const i = min(n - 1, Math.floor(x));
  const f = x - i;
  const [a, b, c, d] = [list[max(0, i - 1)]!, list[i]!, list[i + 1]!, list[min(n, i + 2)]!];
  return b.map((q, k) => q + 0.5 * f * (c[k]! - a[k]! + f * (2 * a[k]! - 5 * q + 4 * c[k]! - d[k]! + f * (3 * (q - c[k]!) + d[k]! - a[k]!))));
}

type Sheet = (u: number, v: number) => V3;
interface SheetOpts {
  /** The middle of the part at u: normals point away from it. */
  mid(u: number): V3;
  tone(u: number, v: number, p: V3): Tone;
  /** v runs round and meets itself. */
  ring?: boolean;
  /** Close the first / last row with a fan to this point. */
  from?: V3;
  to?: V3;
  /** Close an open sheet behind and below, in this tone. */
  back?: Tone;
}
/** A sheet with corners at these u and v. */
function lay(f: Sheet, us: readonly number[], vs: readonly number[], o: SheetOpts): THREE.BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const [P, U, V, N, M] = [0, 1, 2, 3, 4].map(() => new THREE.Vector3()) as [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3];
  const e = 0.012;
  const put = (p: V3, n: THREE.Vector3, c: Tone): number => {
    pos.push(...p);
    nor.push(n.x, n.y, n.z);
    col.push(...toneOf(c).toArray());
    return pos.length / 3 - 1;
  };
  for (const u of us) for (const v of vs) {
    const p = f(u, v);
    U.set(...f(u + e, v)).sub(M.set(...f(u - e, v)));
    V.set(...f(u, v + e)).sub(M.set(...f(u, v - e)));
    N.crossVectors(U, V).normalize();
    if (N.dot(P.set(...p).sub(M.set(...o.mid(u)))) < 0) N.negate();
    put(p, N, o.tone(u, v, p));
  }
  const w = vs.length;
  const h = us.length;
  const at = (i: number, k: number): number => i * w + (k % w);
  /** A face, turned so that it looks the way its corners do. */
  const face = (a: number, b: number, c: number): void => {
    const q = (i: number, t: THREE.Vector3): THREE.Vector3 => t.fromArray(pos, i * 3);
    U.copy(q(b, U)).sub(q(a, P));
    V.copy(q(c, V)).sub(P);
    N.crossVectors(U, V);
    if (N.lengthSq() < 1e-14) return;
    M.set(0, 0, 0);
    for (const i of [a, b, c]) M.add(q(i, P).fromArray(nor, i * 3));
    if (N.dot(M) < 0) idx.push(a, c, b);
    else idx.push(a, b, c);
  };
  for (let i = 0; i + 1 < h; i++)
    for (let k = 0; k < (o.ring ? w : w - 1); k++) {
      const [a, b, c, d] = [at(i, k), at(i, k + 1), at(i + 1, k + 1), at(i + 1, k)];
      const D = (x: number, y: number): number => P.fromArray(pos, x * 3).distanceToSquared(U.fromArray(pos, y * 3));
      if (D(a, c) <= D(b, d)) (face(a, b, c), face(a, c, d));
      else (face(a, b, d), face(b, c, d));
    }
  const fan = (tip: V3, away: V3, loop: readonly number[], closed: boolean): void => {
    N.set(...tip).sub(M.set(...away)).normalize();
    const t = put(tip, N, new THREE.Color().fromArray(col, loop[0]! * 3));
    for (let k = 0; k < (closed ? loop.length : loop.length - 1); k++) face(loop[k]!, loop[(k + 1) % loop.length]!, t);
  };
  const row = (i: number): number[] => Array.from({ length: w }, (_v, k) => at(i, k));
  if (o.from) fan(o.from, o.mid(us[1]!), row(0), !!o.ring);
  if (o.to) fan(o.to, o.mid(us[h - 2]!), row(h - 1), !!o.ring);
  if (o.back) {
    // Its own corners: the inside is flat.
    const own = (i: number, n: V3): number => put([pos[i * 3]!, pos[i * 3 + 1]!, pos[i * 3 + 2]!], N.set(...n), o.back!);
    const [a, b] = [0, w - 1].map((k) => us.map((_u, i) => own(at(i, k), [-1, 0, 0]))) as [number[], number[]];
    for (let i = 0; i + 1 < h; i++) (face(a[i]!, b[i]!, b[i + 1]!), face(a[i]!, b[i + 1]!, a[i + 1]!));
    const under = row(h - 1).map((i) => own(i, [0, -1, 0]));
    for (let k = 1; k + 1 < w; k++) face(under[0]!, under[k]!, under[k + 1]!);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}
const range = (n: number, a = 0, b = 1): number[] => Array.from({ length: n + 1 }, (_v, i) => a + ((b - a) * i) / n);
/** n corners round a ring. */
const round = (n: number, shift = 0): number[] => Array.from({ length: n }, (_v, i) => (i + shift) / n);

// ---------- The head (as on the standing dog; the sitting one moves it) ----------
/** Along the head: z, top, bottom, half width, how square. */
const HEAD: readonly (readonly number[])[] = [
  [0.166, 0.555, 0.455, 0.042, 2], [0.186, 0.592, 0.44, 0.064, 2.1], [0.245, 0.617, 0.427, 0.08, 2.25], [0.305, 0.603, 0.422, 0.074, 2.2],
  [0.338, 0.562, 0.42, 0.058, 2.4], [0.368, 0.538, 0.418, 0.051, 2.7], [0.405, 0.525, 0.418, 0.049, 2.9], [0.436, 0.513, 0.428, 0.043, 2.8], [0.45, 0.494, 0.446, 0.03, 2.4],
];
const headAt: Sheet = (u, v) => {
  const [z, top, low, w, sq] = flow(HEAD, u) as [number, number, number, number, number];
  const a = v * 2 * PI;
  const [s, c] = [sin(a), cos(a)];
  const k = (x: number): number => sign(x) * abs(x) ** (2 / sq);
  // The cheeks are fuller low down on the muzzle (soft hanging lips), the bridge is narrower.
  const lips = 1 + 0.13 * step(3.8, 5.5, u) * (-c);
  return [k(s) * w * lips, (top + low) / 2 + (k(c) * (top - low)) / 2, z];
};
/** The top of a laid part above (x, z), on its flat faces: for what lies on it. */
function drape(g: THREE.BufferGeometry): (x: number, z: number) => number {
  const p = g.getAttribute('position');
  const I = g.getIndex()!.array;
  return (x, z) => {
    let best = -Infinity;
    for (let i = 0; i < I.length; i += 3) {
      const [a, b, c] = [I[i]!, I[i + 1]!, I[i + 2]!];
      const [ax, az, bx, bz, cx, cz] = [p.getX(a), p.getZ(a), p.getX(b), p.getZ(b), p.getX(c), p.getZ(c)];
      const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
      if (abs(d) < 1e-9) continue;
      const s = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d;
      const t = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d;
      if (min(s, t, 1 - s - t) < -1e-4) continue;
      best = max(best, s * p.getY(a) + t * p.getY(b) + (1 - s - t) * p.getY(c));
    }
    return best;
  };
}
/** How far a blot reaches at each corner: no star, no sign. */
const BLOT = [1.2, 0.85, 1.1, 0.8, 1.05, 0.95, 0.85, 1.1, 0.75, 1.05];
/** A ragged spot lying on the bridge. */
function spot(top: (x: number, z: number) => number, x: number, z: number, r: number, n: number): THREE.BufferGeometry {
  const at = (px: number, pz: number): number[] => [px, top(px, pz) + 0.003, pz];
  const pos = at(x, z);
  const idx: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 2 * PI;
    const k = r * BLOT[i]!;
    pos.push(...at(x - sin(a) * k * 0.8, z - cos(a) * k * (n > 5 ? 1.2 : 0.8)));
    idx.push(0, 1 + i, 1 + ((i + 1) % n));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Locks across an ear. */
const LOCKS = 4;
/** The outside of the left ear: u down it, v round it from front to back. Every lock is a ridge that snakes down and ends in its own round tip. */
const EARS: readonly (readonly number[])[] = [[0.578, 0.034, 0.242, 0.03, 0.026], [0.53, 0.058, 0.246, 0.053, 0.036], [0.465, 0.07, 0.246, 0.066, 0.044], [0.405, 0.077, 0.243, 0.076, 0.05], [0.35, 0.08, 0.24, 0.08, 0.054], [0.297, 0.076, 0.24, 0.066, 0.045]];
const earAt: Sheet = (u, v) => {
  const [y0, x, zc, wide, thick] = flow(EARS, u * 5) as [number, number, number, number, number];
  const ridge = abs(sin(v * LOCKS * PI)) ** 0.8; // 1 on a lock, 0 in a fold
  const grown = step(0.1, 0.5, u);
  const zig = cos(u * 5 * PI); // the waves: every row the other way
  const a = PI * (-0.08 + 1.16 * v) + zig * 0.11 * grown;
  const k = 1 - 0.27 * grown * (1 - ridge) + 0.05 * zig * grown;
  // The locks end at their own heights: longest in the middle.
  const y = y0 + 0.032 * step(0.75, 1, u) * (1 - ridge) + 0.035 * step(0.5, 1, u) * (2 * v - 1) ** 2;
  return [x + sin(a) * thick * k, y, zc + cos(a) * wide * k];
};

/** The head, moved by `d` from its place on the standing dog; `hinge` = where the neck nods. */
function head(c: Clay, d: V3, hinge: V3, bow: number): Joint {
  const joint: Joint = { kind: 'head', at: hinge, w: 1 };
  const tip = new THREE.Matrix4().makeTranslation(0, 0.5, 0.24).multiply(new THREE.Matrix4().makeRotationX(bow)).multiply(new THREE.Matrix4().makeTranslation(0, -0.5, -0.24));
  /** A part of the face, bowed with the head. */
  const face = (g: THREE.BufferGeometry, t: Tone | null, at: V3 = [0, 0, 0], rot: V3 = [0, 0, 0], pair = false): void => {
    g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot)).setPosition(...at)).applyMatrix4(tip);
    c.bead(g, t, d, { joint, pair });
  };
  const skull = lay(headAt, range(8, 0, 8), round(12), {
    ring: true, mid: (u) => { const r = flow(HEAD, u); return [0, (r[1]! + r[2]!) / 2, r[0]! - (u > 6.5 ? 0.03 : 0) + (u < 1.5 ? 0.03 : 0)]; },
    from: [0, 0.505, 0.16], to: [0, 0.468, 0.454],
    // Honey, a shade lighter on the lips and between the eyes.
    tone: (u, v) => blend(HONEY, CREAM, 0.5 * step(4, 6, u) * step(0.1, -0.7, cos(v * 2 * PI))),
  });
  const top = drape(skull);
  for (const [x, z, r, n] of [[0, 0.392, 0.025, 10], [0.017, 0.363, 0.006, 5], [-0.014, 0.355, 0.0055, 5]] as const) face(spot(top, x, z, r, n), 'white');
  face(skull, null);
  // A big soft-cornered nose, and the mouth: down from the nose, then back along the lips.
  face(bean(0.0275, 0.022, 0.02, 8, 4), NOSE, [0, 0.492, 0.449]);
  // Along the lips: where on the head's sheet; the corners go up a little.
  const LIPS = [[8, 0.5], [7.75, 0.425], [7, 0.37], [6, 0.35], [5.1, 0.322]];
  const lip: Sheet = (u, v) => {
    const k = u * 5;
    const [hu, hv] = flow(LIPS, max(0, k - 1)) as [number, number];
    const h = headAt(hu, hv);
    const t = max(0, 1 - k); // the first piece hangs from the nose
    return [h[0] * 1.03 + (v - 0.5) * 0.005 * step(1.6, 0.6, k), h[1] + t * 0.024 + (v - 0.5) * 0.005 * step(0, 1.5, k), h[2] + 0.004 + t * 0.004 - 0.004 * u];
  };
  face(lay(lip, range(5), [0, 1], { mid: () => [0, 0.47, 0.38], tone: (u) => blend(LIP, HONEY, u > 0.1 && u < 0.5 ? 0.6 : 0) }), null, [0, 0, 0], [0, 0, 0], true);
  // Dark round-almond eyes with one light each, looking forward and a little outward.
  face(bean(0.0185, 0.018, 0.012, 8, 3), EYE, [0.045, 0.546, 0.338], [-0.15, 0.55, -0.12], true);
  face(bean(0.0055, 0.0055, 0.003, 5, 2), 'white', [0.0475, 0.553, 0.3492], [-0.15, 0.5, 0], true);
  // The ears: corners exactly on ridge and fold.
  const ear = lay(earAt, range(5), range(LOCKS * 3), {
    mid: (u) => [0.05, 0.57 - 0.25 * u, 0.243], back: EAR_DEEP,
    // Deep in the folds, a light on every wave.
    tone: (u, v) => blend(blend(EAR, HONEY, 0.45 * (0.5 - 0.5 * cos(u * 5 * PI)) * abs(sin(v * LOCKS * PI))), EAR_DEEP, (1 - abs(sin(v * LOCKS * PI))) * step(0.05, 0.4, u)),
  });
  c.bead(ear, null, d, { joint: { kind: 'ear', at: hinge, w: 0 }, pair: true });
  c.hang('ear', d[1] + 0.56, 0.24);
  return joint;
}

// ---------- The body ----------
/** Along the back from the rump to the skull: y, z of the middle, tilt (0 = lying, 90 = upright), half width, and how far it reaches up and down. */
type Spine = readonly (readonly number[])[];
const bodyAt = (s: Spine): Sheet => (u, v) => {
  const [y, z, tilt, w, up, down] = flow(s, u) as [number, number, number, number, number, number];
  const a = v * 2 * PI;
  const t = (tilt * PI) / 180;
  const h = cos(a) * (cos(a) > 0 ? up : down);
  return [sin(a) * w, y + h * cos(t), z - h * sin(t)];
};
function body(c: Clay, s: Spine, nod: { from: number; to: number; joint: Joint }, tone: SheetOpts['tone'], end: V3): void {
  const f = bodyAt(s);
  const n = s.length - 1;
  const g = lay(f, range(n, 0, n), round(10), { ring: true, mid: (u) => { const r = flow(s, u); return [0, r[0]!, r[1]! + (u < 0.6 ? 0.04 : 0)]; }, from: end, tone });
  c.bead(g, null, [0, 0, 0], {
    joint: (p) => {
      const w = step(nod.from, nod.to, p.y) * step(end[2] + 0.1, end[2] + 0.25, p.z);
      return w > 0.01 ? { ...nod.joint, w } : null;
    },
  });
}
/** The harness: a strap from the withers (u0 on the back) to the breast (u1), one down the breast to u2, and the ring where they meet. */
function harness(c: Clay, s: Spine, u0: number, u1: number, u2: number): void {
  const f = bodyAt(s);
  const out = (u: number, v: number, k: number): V3 => {
    const [p, m] = [f(u, v), flow(s, u)];
    const d = new THREE.Vector3(p[0], p[1] - m[0]!, p[2] - m[1]!).normalize();
    return [p[0] + d.x * k, p[1] + d.y * k, p[2] + d.z * k];
  };
  // Across a strap: in the coat, up, over, in again.
  const edge = [[-1, -0.012], [-0.8, 0.0135], [0.8, 0.0135], [1, -0.012]] as const;
  // Straight down each side to a V on the breast; as wide on the back as below.
  const on = (v: number): number => u0 + (u1 - u0) * abs(1 - abs(2 * v - 1)) ** 0.9;
  const across = (k: number): readonly [number, number] => flow(edge, k * 3) as [number, number];
  const mid = (u: number): V3 => { const m = flow(s, u); return [0, m[0]!, m[1]!]; };
  const wide = (v: number): number => {
    const [a, b] = [f(on(v) - 0.1, v), f(on(v) + 0.1, v)];
    return min(0.6, (0.0135 / Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])) * 0.2);
  };
  const neck: Sheet = (k, v) => out(on(v) + across(k)[0] * wide(v), v, across(k)[1]);
  c.bead(lay(neck, range(3), round(10), { ring: true, mid: () => mid((u0 + u1) / 2), tone: () => TEAL }), null, [0, 0, 0]);
  const breast: Sheet = (u, k) => out(u, 0.5 + across(k)[0] * 0.026, across(k)[1]);
  c.bead(lay(breast, range(3, u1, u2), range(3), { mid, tone: () => TEAL }), null, [0, 0, 0]);
  const at = out(u1 - 0.08, 0.5, 0.022);
  c.bead(new THREE.TorusGeometry(0.018, 0.0058, 3, 7), RING, at, { rot: [-0.2, 0, 0] });
}

// ---------- Legs, paws and the feathering ----------
interface Leg { x: number; z: number; j: Joint; /** Rows from the top: y, z shift, half width, half depth, how far the hair stands out behind. */ rows: readonly (readonly number[])[] }
/** A leg in locks of hair: smooth in front, behind and at the sides a skirt with ragged tips hanging over the shin. */
function leg(c: Clay, l: Leg, lo: number, hi: number): void {
  const n = l.rows.length - 1;
  const lock = (v: number): number => 0.5 + 0.5 * cos(v * 8 * PI); // every other corner
  const f: Sheet = (u, v) => {
    const [y, dz, w, d, hair] = flow(l.rows, u) as [number, number, number, number, number];
    const a = v * 2 * PI;
    const back = step(0.8, -0.3, cos(a)) * max(0, hair);
    const k = 1 + 0.1 * (lock(v) - 0.5);
    return [l.x + sin(a) * w * k * (1 + 0.14 * back), y - back * (0.012 + 0.04 * lock(v)), l.z + dz + cos(a) * d * k * (1 + 0.42 * back)];
  };
  c.bead(lay(f, range(n, 0, n), round(8), {
    ring: true, mid: (u) => { const r = flow(l.rows, u); return [l.x, r[0]!, l.z + r[1]!]; },
    // Folds between the locks, and shade under the skirt.
    tone: (u, v, p) => blend(coat(p[1], lo, hi), EAR, u === 3 ? 0.55 * step(0.8, 0, cos(v * 2 * PI)) : u > 0 && u < 3 ? 0.3 * (1 - lock(v)) : 0),
  }), null, [0, 0, 0], { joint: l.j });
  c.bead(paw(), null, [l.x, 0, l.z + l.rows[n]![1]! + 0.012], { joint: l.j });
}
/** A big round paw, four toes in front. */
function paw(): THREE.BufferGeometry {
  const f: Sheet = (u, v) => {
    const a = v * 2 * PI;
    const front = step(0, 0.5, cos(a));
    const toe = 1 + front * (0.2 * abs(sin(a * 4)) - 0.08);
    const r = [0.88, 1.02, 0.78][Math.round(max(0, min(2, u)))]! * toe;
    return [sin(a) * 0.043 * r, [0, 0.022, 0.05][Math.round(max(0, min(2, u)))]!, cos(a) * 0.052 * r];
  };
  const smooth: Sheet = (u, v) => { const [i, k] = [Math.floor(max(0, min(1.999, u))), max(0, min(2, u))]; const [a, b] = [f(i, v), f(i + 1, v)]; return [0, 1, 2].map((q) => a[q]! + (b[q]! - a[q]!) * (k - i)) as unknown as V3; };
  // The front in half toes, the back plain.
  const vs = [0, 0.0625, 0.125, 0.19, 0.35, 0.5, 0.65, 0.81, 0.875, 0.9375];
  return lay(smooth, [0, 1, 2], vs, { ring: true, mid: () => [0, 0.012, 0], tone: (u, v) => blend(CREAM, EAR, u < 0.5 ? 0.25 : (v < 0.2 || v > 0.8) && abs(sin(v * 8 * PI)) < 0.5 ? 0.6 : 0.04) });
}
const coat = (y: number, lo: number, hi: number): THREE.Color => blend(CREAM, HONEY, step(lo, hi, y));

/** The tail: a curved plume with three ragged tips below. `at` = y, z, half width, half height along it. */
function tail(c: Clay, line: readonly (readonly number[])[], end: V3, tone: SheetOpts['tone'], rot: V3, root: V3): void {
  const f: Sheet = (u, v) => {
    const [y, z, w, h] = flow(line, u) as [number, number, number, number];
    const a = v * 2 * PI;
    const low = max(0, -cos(a));
    return [sin(a) * w, y + cos(a) * h * (1 + 0.45 * low * (0.5 - 0.5 * cos(u * PI))), z];
  };
  const n = line.length - 1;
  c.bead(lay(f, range(n, 0, n), round(6), { ring: true, mid: (u) => { const r = flow(line, u); return [0, r[0]!, r[1]!]; }, to: end, tone }), null, root, { rot, joint: { kind: 'tail', at: root, w: 1 } });
}
/** The fringe under the belly: one ragged curtain, its tips swept back. z from `a` to `b`, hanging from `y`. */
function fringe(c: Clay, a: number, b: number, y: number, long: number, tips: number): void {
  const f: Sheet = (u, v) => {
    const tip = abs(sin(u * tips * PI)) ** 0.7;
    const down = 1 - abs(2 * v - 1);
    return [(v - 0.5) * 0.15, y - down * long * (1 - 0.35 * u) * (0.62 + 0.38 * tip), a + (b - a) * u - down * 0.012 * tip];
  };
  c.bead(lay(f, range(tips * 3), [0, 0.5, 1], { mid: (u) => [0, y + 0.05, a + (b - a) * u], tone: (_u, v) => blend(HONEY, CREAM, 0.45 + 0.4 * (1 - abs(2 * v - 1))) }), null, [0, 0, 0]);
}

const STAND: Spine = [
  [0.318, -0.2, 0, 0.05, 0.046, 0.06], [0.308, -0.162, 0, 0.086, 0.078, 0.084], [0.302, -0.095, 0, 0.094, 0.092, 0.08], [0.3, -0.01, 0, 0.096, 0.095, 0.094], [0.3, 0.075, 6, 0.102, 0.1, 0.122],
  [0.32, 0.137, 32, 0.108, 0.1, 0.136], [0.365, 0.176, 58, 0.103, 0.092, 0.13], [0.425, 0.202, 74, 0.09, 0.082, 0.102], [0.495, 0.218, 80, 0.072, 0.062, 0.075],
];
const SIT: Spine = [
  [0.075, -0.2, 18, 0.062, 0.05, 0.062], [0.108, -0.158, 34, 0.1, 0.085, 0.09], [0.16, -0.11, 46, 0.114, 0.1, 0.1], [0.222, -0.062, 54, 0.108, 0.1, 0.1], [0.28, -0.022, 60, 0.103, 0.095, 0.11],
  [0.33, 0.005, 66, 0.102, 0.09, 0.12], [0.378, 0.024, 71, 0.097, 0.086, 0.116], [0.43, 0.04, 77, 0.085, 0.077, 0.096], [0.495, 0.055, 80, 0.07, 0.06, 0.073],
];
/** The body's tone: honey above, paler low down, and one narrow light streak on the breast. */
const bodyTone = (lo: number, hi: number, u0: number): SheetOpts['tone'] => (u, v, p) => blend(coat(p[1], lo, hi), PALE, abs(v - 0.5) < 0.02 && u > u0 ? 0.55 * step(u0, u0 + 1, u) : 0);

export function buildDog(): THREE.BufferGeometry {
  const c = new Clay(1, 1);
  const h = head(c, [0, 0, 0], [0, 0.4, 0.19], 0.06);
  body(c, STAND, { from: 0.38, to: 0.47, joint: h }, bodyTone(0.17, 0.32, 5), [0, 0.316, -0.216]);
  fringe(c, 0.12, -0.12, 0.225, 0.088, 4);
  for (const s of [1, -1]) {
    leg(c, { x: s * 0.06, z: 0.15, j: { kind: 'leg', at: [s * 0.06, 0.25, 0.15], w: s }, rows: [[0.32, 0, 0.018, 0.03, 0], [0.235, 0, 0.05, 0.058, 0.15], [0.092, 0, 0.049, 0.05, 1], [0.082, 0.004, 0.045, 0.044, 0], [0.03, 0.008, 0.042, 0.044, 0]] }, 0.14, 0.3);
    leg(c, { x: s * 0.062, z: -0.14, j: { kind: 'leg', at: [s * 0.062, 0.27, -0.14], w: -s }, rows: [[0.35, 0.005, 0.02, 0.05, 0], [0.25, 0.005, 0.052, 0.08, 0.15], [0.12, -0.012, 0.049, 0.054, 1], [0.11, -0.018, 0.042, 0.043, 0], [0.03, -0.016, 0.042, 0.044, 0]] }, 0.14, 0.3);
  }
  tail(c, [[0.015, 0.05, 0.022, 0.026], [-0.012, -0.012, 0.03, 0.044], [-0.062, -0.07, 0.038, 0.05], [-0.108, -0.122, 0.038, 0.058], [-0.158, -0.172, 0.022, 0.028]], [0, -0.175, -0.196], (_u, v, p) => coat(p[1] + (v > 0.3 && v < 0.7 ? -0.06 : 0), -0.2, 0), [0, 0, 0], [0, 0.345, -0.195]);
  harness(c, STAND, 4.3, 6.2, 4.7);
  return c.build(1, 0.94);
}

export function buildDogSit(): THREE.BufferGeometry {
  const c = new Clay(1, 1);
  const h = head(c, [0, -0.004, -0.163], [0, 0.4, 0.03], 0.2);
  body(c, SIT, { from: 0.37, to: 0.46, joint: h }, bodyTone(0.03, 0.26, 5), [0, 0.06, -0.222]);
  // The folded thighs, with a ragged hem, and the hind paws in front of them.
  const thigh: Sheet = (u, v) => {
    const a = v * 2 * PI;
    const q = ((u + 0.25) / 3.25) * PI * 0.5;
    const r = sin(q) * (1 + 0.09 * step(0.5, 1.5, u) * cos(v * 10 * PI));
    return [0.086 + 0.066 * cos(q), 0.105 + cos(a) * 0.092 * r, -0.055 + sin(a) * 0.115 * r];
  };
  c.bead(lay(thigh, [0.3, 1.5, 3], round(10), { ring: true, mid: () => [0.03, 0.105, -0.055], from: [0.153, 0.105, -0.055], tone: (u, v, p) => blend(coat(p[1], 0.01, 0.17), EAR, u > 1 ? 0.2 - 0.2 * cos(v * 10 * PI) : 0) }), null, [0, 0, 0], { pair: true });
  c.bead(paw(), null, [0.13, 0, 0.055], { rot: [0, 0.3, 0], pair: true });
  for (const s of [1, -1]) {
    leg(c, { x: s * 0.055, z: 0.09, j: { kind: 'leg', at: [s * 0.055, 0.25, 0.08], w: 0 }, rows: [[0.33, -0.05, 0.02, 0.03, 0], [0.24, -0.018, 0.052, 0.058, 0.2], [0.092, 0, 0.049, 0.05, 1], [0.082, 0.004, 0.045, 0.044, 0], [0.03, 0.008, 0.042, 0.044, 0]] }, 0.1, 0.3);
  }
  // The tail lies on the ground behind it, a little to one side.
  tail(c, [[0, 0.03, 0.022, 0.02], [0, -0.03, 0.034, 0.024], [-0.002, -0.09, 0.04, 0.026], [-0.006, -0.14, 0.028, 0.02]], [0, -0.012, -0.185], (u) => blend(HONEY, CREAM, 0.25 + u * 0.2), [0, 0.5, 0], [0, 0.038, -0.2]);
  harness(c, SIT, 4.5, 6, 4.3);
  return c.build(1, 0.94);
}
