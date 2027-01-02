// FISH BODIES (24 Dec, sheet Bladen/fish-bodies.png): the six body types of every fish (pike, bream, catfish, perch, eel, puffer), each ONE
// faceted mesh of 300-600 triangles with a colour per corner (no textures, one draw call). Built in body space: x = share of the total
// length (0 = nose, 1 = tail tip), y up, z to the sides; at the end scaled to `long` units, centred, head to -x (an eel is bent there).
// Which species has which body, colours and extras: fx/fishCharms3d.ts.
import * as THREE from 'three';

export type FishBody = 'pike' | 'bream' | 'catfish' | 'perch' | 'eel' | 'puffer';
export type Dorsal = 'spiky' | 'round' | 'back' | 'low' | 'sail' | 'flames' | 'plates' | 'ridge';
export type Tail = 'fork' | 'fan' | 'round' | 'shark' | 'veil';
export type Marks = 'stripes' | 'spots' | 'moss' | 'scales' | 'line' | 'band' | 'patches' | 'glow' | 'aurora' | 'hourglass' | 'bolts';
export interface FishSpec {
  readonly body: FishBody;
  /** Back, flank, belly, accent (fin tips, marks). */
  readonly d: string;
  readonly m: string;
  readonly l: string;
  readonly a: string;
  /** Fin tips when they are not the accent. */
  readonly fin?: string;
  readonly eye?: string;
  /** Height of the body against its type (1 = the sheet) and fin size. */
  readonly deep?: number;
  readonly fins?: number;
  /** Total length in model units (default per type). */
  readonly long?: number;
  readonly dorsal?: Dorsal;
  readonly tail?: Tail;
  readonly marks?: Marks;
  readonly whiskers?: number;
  /** Pike type only: a short nose instead of the long snout (trout, minnows). */
  readonly blunt?: boolean;
  /** Original sculpted eyes on the untextured Big tipper stand-in and dish art. */
  readonly raisedEyes?: boolean;
  readonly blind?: boolean;
  readonly crown?: boolean;
  /** For a 32 px picture: the same fish with a big eye, a fuller body, larger marks and clearer colours (small details would turn to mud). */
  readonly bold?: boolean;
}

/** x, top, bottom, half width (shares of the total length), measured on the sheet's side and top views. */
type Station = readonly [number, number, number, number];
interface BodyDef {
  readonly long: number;
  readonly st: readonly Station[];
  readonly gill: number;
  /** x, y (share of the half height) and radius of the eye. */
  readonly eye: readonly [number, number, number];
  readonly rings: number;
  readonly dorsal: Dorsal;
  readonly dorsalAt: readonly [number, number];
  readonly tail: Tail;
  readonly tailHalf: number;
}
const BODIES: Readonly<Record<FishBody, BodyDef>> = {
  pike: {
    long: 2.35, gill: 0.29, eye: [0.215, 0.5, 0.036], rings: 7, dorsal: 'back', dorsalAt: [0.64, 0.78], tail: 'fork', tailHalf: 0.15,
    st: [[0, 0.004, -0.03, 0.026], [0.05, 0.02, -0.036, 0.034], [0.12, 0.036, -0.048, 0.04], [0.2, 0.082, -0.08, 0.066], [0.3, 0.104, -0.104, 0.08], [0.45, 0.11, -0.11, 0.082], [0.62, 0.095, -0.098, 0.07], [0.76, 0.058, -0.058, 0.044], [0.87, 0.032, -0.032, 0.02]],
  },
  bream: {
    long: 1.85, gill: 0.27, eye: [0.13, 0.3, 0.05], rings: 7, dorsal: 'round', dorsalAt: [0.36, 0.68], tail: 'fork', tailHalf: 0.22,
    st: [[0, 0.0, -0.045, 0.03], [0.05, 0.062, -0.09, 0.055], [0.14, 0.16, -0.165, 0.09], [0.27, 0.255, -0.24, 0.115], [0.42, 0.29, -0.275, 0.12], [0.56, 0.25, -0.24, 0.1], [0.68, 0.16, -0.155, 0.066], [0.77, 0.074, -0.072, 0.036], [0.83, 0.05, -0.05, 0.02]],
  },
  catfish: {
    long: 2.1, gill: 0.31, eye: [0.13, 0.38, 0.038], rings: 5, dorsal: 'low', dorsalAt: [0.33, 0.54], tail: 'round', tailHalf: 0.125,
    st: [[0, 0.02, -0.05, 0.085], [0.05, 0.065, -0.09, 0.14], [0.14, 0.112, -0.122, 0.172], [0.27, 0.145, -0.15, 0.165], [0.42, 0.14, -0.155, 0.13], [0.58, 0.106, -0.118, 0.092], [0.72, 0.07, -0.076, 0.056], [0.87, 0.042, -0.042, 0.022]],
  },
  perch: {
    long: 2, gill: 0.29, eye: [0.145, 0.36, 0.052], rings: 9, dorsal: 'spiky', dorsalAt: [0.27, 0.68], tail: 'fork', tailHalf: 0.2,
    st: [[0, -0.01, -0.07, 0.045], [0.05, 0.045, -0.105, 0.08], [0.15, 0.125, -0.15, 0.118], [0.28, 0.19, -0.18, 0.13], [0.43, 0.2, -0.18, 0.122], [0.58, 0.152, -0.14, 0.094], [0.7, 0.092, -0.088, 0.06], [0.82, 0.05, -0.05, 0.022]],
  },
  eel: {
    long: 2.9, gill: 0.17, eye: [0.066, 0.35, 0.021], rings: 11, dorsal: 'ridge', dorsalAt: [0.26, 0.985], tail: 'veil', tailHalf: 0.05,
    st: [[0, 0.004, -0.02, 0.024], [0.03, 0.03, -0.034, 0.038], [0.08, 0.05, -0.046, 0.05], [0.17, 0.058, -0.054, 0.055], [0.38, 0.06, -0.058, 0.054], [0.6, 0.048, -0.046, 0.042], [0.8, 0.03, -0.029, 0.024], [0.97, 0.008, -0.008, 0.006]],
  },
  puffer: {
    long: 1.75, gill: 0, eye: [0.16, 0.4, 0.088], rings: 7, dorsal: 'low', dorsalAt: [0.5, 0.66], tail: 'fan', tailHalf: 0.14,
    st: [[0, -0.005, -0.075, 0.05], [0.04, 0.1, -0.15, 0.13], [0.13, 0.225, -0.25, 0.235], [0.28, 0.3, -0.315, 0.3], [0.44, 0.3, -0.31, 0.295], [0.59, 0.215, -0.225, 0.2], [0.7, 0.11, -0.115, 0.098], [0.8, 0.056, -0.056, 0.03]],
  },
};
/** The blunt nose of the pike type: trout, chars and minnows. */
const BLUNT: readonly Station[] = [[0, 0.004, -0.045, 0.034], [0.05, 0.046, -0.08, 0.062], [0.13, 0.088, -0.108, 0.082], [0.25, 0.12, -0.126, 0.092], [0.42, 0.128, -0.128, 0.09], [0.6, 0.1, -0.104, 0.072], [0.74, 0.062, -0.062, 0.046], [0.85, 0.036, -0.036, 0.02]];

type P = readonly [number, number, number];
const col = (c: string): THREE.Color => new THREE.Color(c);
const mix = (a: THREE.Color, b: THREE.Color, k: number): THREE.Color => a.clone().lerp(b, k);
/** A fixed 0..1 per pair of numbers: small tone steps between facets, the same on every build. */
const speck = (i: number, j: number): number => { const s = Math.sin(i * 12.9898 + j * 78.233) * 43758.5453; return s - Math.floor(s); };

/** Station row at x (Catmull-Rom between the measured ones, so the outline is one smooth line). */
function stationAt(st: readonly Station[], x: number): Station {
  const n = st.length;
  let i = 0;
  while (i < n - 2 && x > st[i + 1]![0]) i++;
  const p1 = st[i]!;
  const p2 = st[i + 1]!;
  const k = Math.max(0, Math.min(1, (x - p1[0]) / (p2[0] - p1[0])));
  const p0 = st[Math.max(0, i - 1)]!;
  const p3 = st[Math.min(n - 1, i + 2)]!;
  const f = (c: 1 | 2 | 3): number => {
    const m1 = i === 0 ? p2[c] - p1[c] : ((p2[c] - p0[c]) / (p2[0] - p0[0])) * (p2[0] - p1[0]);
    const m2 = i === n - 2 ? p2[c] - p1[c] : ((p3[c] - p1[c]) / (p3[0] - p1[0])) * (p2[0] - p1[0]);
    const k2 = k * k;
    const k3 = k2 * k;
    return (2 * k3 - 3 * k2 + 1) * p1[c] + (k3 - 2 * k2 + k) * m1 + (3 * k2 - 2 * k3) * p2[c] + (k3 - k2) * m2;
  };
  return [x, f(1), f(2), f(3)];
}

class Builder {
  readonly pos: number[] = [];
  readonly rgb: number[] = [];
  tri(a: P, b: P, c: P, ca: THREE.Color, cb = ca, cc = ca): void {
    this.pos.push(...a, ...b, ...c);
    for (const k of [ca, cb, cc]) this.rgb.push(k.r, k.g, k.b);
  }
  /** a b c d counter-clockwise from outside. */
  quad(a: P, b: P, c: P, d: P, ca: THREE.Color, cb = ca, cc = ca, cd = ca): void {
    this.tri(a, b, c, ca, cb, cc);
    this.tri(a, c, d, ca, cc, cd);
  }
  /** A fin: base line to tip line, thick at the base, thin at the tip, closed all round; every second ray a shade darker. `at` places it. */
  fin(base: readonly (readonly [number, number])[], tip: readonly (readonly [number, number])[], cb: THREE.Color, ct: THREE.Color, at: (p: P) => P, thick = 0.016, flip = false): void {
    const n = base.length - 1;
    const pt = (q: readonly [number, number], z: number): P => at([q[0], q[1], z]);
    const zt = thick * 0.32;
    for (let i = 0; i < n; i++) {
      const k = i % 2 ? 0.86 : 1.04;
      const c0 = cb.clone().multiplyScalar(k);
      const c1 = ct.clone().multiplyScalar(k);
      const [b0, b1, t0, t1] = [base[i]!, base[i + 1]!, tip[i]!, tip[i + 1]!];
      for (const s of [1, -1]) {
        const v: [P, P, P, P] = [pt(b0, s * thick), pt(b1, s * thick), pt(t1, s * zt), pt(t0, s * zt)];
        if (s > 0 !== flip) this.quad(v[0], v[1], v[2], v[3], c0, c0, c1, c1);
        else this.quad(v[1], v[0], v[3], v[2], c0, c0, c1, c1);
      }
      const e = mix(ct, WHITE, 0.08); // the lit rim
      if (flip) this.quad(pt(t1, zt), pt(t0, zt), pt(t0, -zt), pt(t1, -zt), e);
      else this.quad(pt(t0, zt), pt(t1, zt), pt(t1, -zt), pt(t0, -zt), e);
    }
    const end = (b: readonly [number, number], t: readonly [number, number], out: boolean): void => {
      const v: [P, P, P, P] = [pt(b, thick), pt(t, zt), pt(t, -zt), pt(b, -thick)];
      if (out !== flip) this.quad(v[0], v[1], v[2], v[3], cb, ct, ct, cb);
      else this.quad(v[3], v[2], v[1], v[0], cb, ct, ct, cb);
    };
    end(base[0]!, tip[0]!, true);
    end(base[n]!, tip[n]!, false);
  }
  /** A pointed peg from p along `dir` (spikes, scutes). */
  peg(p: P, dir: P, r: number, h: number, c0: THREE.Color, c1: THREE.Color, n = 4): void {
    const w = new THREE.Vector3(...dir).normalize();
    const u = new THREE.Vector3(0, 0, 1).cross(w);
    if (u.lengthSq() < 0.01) u.set(1, 0, 0);
    u.normalize();
    const v = w.clone().cross(u);
    const o = new THREE.Vector3(...p);
    const top = o.clone().addScaledVector(w, h).toArray() as unknown as P;
    const q = (i: number): P => o.clone().addScaledVector(u, Math.cos((i / n) * Math.PI * 2) * r).addScaledVector(v, Math.sin((i / n) * Math.PI * 2) * r).toArray() as unknown as P;
    for (let i = 0; i < n; i++) this.tri(q(i), q(i + 1), top, c0, c0, c1);
  }
  /** A bent feeler (3 sides) through the points, tapering to nothing. */
  feeler(pts: readonly P[], r: number, c0: THREE.Color, c1: THREE.Color): void {
    const v = pts.map((p) => new THREE.Vector3(...p));
    const n = v.length - 1;
    const ring = (i: number): P[] => {
      const dir = v[Math.min(n, i + 1)]!.clone().sub(v[Math.max(0, i - 1)]!).normalize();
      const a = new THREE.Vector3(0, 1, 0.01).cross(dir).normalize();
      const b = dir.clone().cross(a);
      const rr = r * (1 - 0.75 * (i / n));
      return [0, 1, 2].map((k) => v[i]!.clone().addScaledVector(a, Math.cos((k * Math.PI * 2) / 3) * rr).addScaledVector(b, Math.sin((k * Math.PI * 2) / 3) * rr).toArray() as unknown as P);
    };
    const rings = v.slice(0, n).map((_, i) => ring(i));
    for (let i = 0; i < n; i++) {
      const [ca, cb] = [mix(c0, c1, i / n), mix(c0, c1, (i + 1) / n)];
      for (let k = 0; k < 3; k++) {
        const [a, b] = [rings[i]![k]!, rings[i]![(k + 1) % 3]!];
        if (i === n - 1) this.tri(a, b, pts[n]!, ca, ca, cb);
        else this.quad(a, b, rings[i + 1]![(k + 1) % 3]!, rings[i + 1]![k]!, ca, ca, cb, cb);
      }
    }
  }
}
const WHITE = col('#ffffff');
const BLACK = col('#181425');
/** The koi's patches: x, height, radius. */
const PATCHES: readonly (readonly [number, number, number])[] = [[0.13, 0.9, 0.09], [0.37, 0.55, 0.085], [0.55, 0.9, 0.08], [0.56, -0.1, 0.055], [0.72, 0.3, 0.07]];

/** Tip lines per dorsal style: along the base (0..1), height, sweep to the back. */
const DORSALS: Readonly<Record<Exclude<Dorsal, 'plates' | 'ridge'>, readonly (readonly [number, number, number])[]>> = {
  spiky: [[0, 0.03, 0], [0, 0.15, 0.02], [0.24, 0.085, 0.01], [0.26, 0.165, 0.035], [0.5, 0.085, 0.01], [0.52, 0.135, 0.04], [0.76, 0.06, 0.01], [0.78, 0.095, 0.04], [1, 0.022, 0.015]],
  flames: [[0, 0.03, 0], [0.05, 0.17, 0.1], [0.25, 0.075, 0.03], [0.32, 0.19, 0.13], [0.55, 0.07, 0.03], [0.6, 0.15, 0.14], [0.85, 0.045, 0.03], [1, 0.07, 0.09]],
  round: [[0, 0.02, 0], [0.12, 0.13, 0.03], [0.35, 0.115, 0.04], [0.58, 0.09, 0.05], [0.8, 0.068, 0.06], [1, 0.05, 0.07]],
  back: [[0, 0.015, 0], [0.3, 0.125, 0.04], [0.65, 0.12, 0.07], [1, 0.06, 0.075]],
  low: [[0, 0.015, 0], [0.3, 0.1, 0.03], [0.65, 0.085, 0.05], [1, 0.03, 0.055]],
  sail: [[0, 0.03, 0], [0.08, 0.2, 0.06], [0.28, 0.17, 0.09], [0.48, 0.185, 0.13], [0.7, 0.13, 0.13], [0.86, 0.12, 0.14], [1, 0.05, 0.1]],
};
/** Tail tip lines: x from the root (0) to the tip (1), y share of the half height; top to bottom. */
const TAILS: Readonly<Record<Tail, readonly (readonly [number, number])[]>> = {
  fork: [[0.96, 1], [0.93, 0.74], [0.74, 0.4], [0.62, 0], [0.74, -0.4], [0.93, -0.74], [0.96, -1]],
  shark: [[1, 1.25], [0.88, 0.75], [0.66, 0.35], [0.56, 0], [0.6, -0.35], [0.66, -0.6], [0.64, -0.8]],
  fan: [[0.6, 1], [0.86, 0.75], [0.97, 0.38], [1, 0], [0.97, -0.38], [0.86, -0.75], [0.6, -1]],
  round: [[0.45, 0.95], [0.78, 0.82], [0.95, 0.42], [1, 0], [0.95, -0.42], [0.78, -0.82], [0.45, -0.95]],
  veil: [[0.7, 1], [1, 0.8], [0.86, 0.4], [1.02, 0], [0.86, -0.4], [1, -0.8], [0.7, -1]],
};

/** One fish, ready to draw with vertex colours: flat facets, head to -x, centred on its length. */
export function fishBodyGeometry(o: FishSpec, jumping = false): THREE.BufferGeometry {
  const SIDES = jumping ? 6 : 10;
  const def = BODIES[o.body];
  const deep = (o.deep ?? 1) * (!o.bold || o.body === 'puffer' ? 1 : o.body === 'bream' ? 1.04 : o.body === 'eel' ? 1.45 : 1.25);
  const fk = o.fins ?? 1;
  const long = o.long ?? def.long;
  const st = (o.body === 'pike' && o.blunt ? BLUNT : def.st).map((s): Station => [s[0], s[1] * deep, s[2] * deep, s[3] * (0.5 + 0.5 * deep)]);
  const end = st[st.length - 1]![0];
  const B = new Builder();
  const [cd, cm, cl, ca] = [col(o.d), col(o.m), mix(col(o.l), col('#fff3d6'), o.bold ? 0.25 : 0.4), col(o.a)];
  // a dark fish is lifted a little (it has to read on a dark panel and in evening light)
  for (const c of [cd, cm]) c.lerp(col(o.l), c.r + c.g + c.b < 0.4 ? 0.12 : 0).multiplyScalar(o.bold ? 1.35 : 1.12);
  const ct = col(o.fin ?? o.a);
  const finBase = mix(cd, ct, 0.45);
  const gill = def.gill;
  const at = (x: number): Station => stationAt(st, x);
  /** The skin at x, angle a (0 = the side, 90 deg = the back), pushed out by `off`. */
  const skin = (x: number, a: number, side: number, off = 0): P => {
    const [, top, bot, w] = at(x);
    const mid = (top + bot) / 2;
    return [x, mid + ((top - bot) / 2 + off) * Math.sin(a), side * (w + off) * Math.cos(a)];
  };
  const xs: number[] = [];
  const head = gill > 0 ? gill : 0;
  if (head) {
    for (const k of [0, 0.17, 0.5]) xs.push(k * head);
    xs.push(head);
  } else xs.push(0, 0.04);
  const from = xs[xs.length - 1]!;
  const strips = jumping ? 6 : def.rings;
  for (let i = 1; i <= strips; i++) xs.push(from + ((end - from) * i) / strips);
  const gi = head ? 2 : -1; // the last strip of the head: head and body share their corners, no step and no seam

  // ---- the skin ----
  // Per triangle: v = height on the body (-1..1), h = which half of the skin quad (0 front, 1 back), so marks get slanted edges.
  const paint = (i: number, x: number, v: number, f: number, h: number): THREE.Color => {
    const vb = Math.sin(Math.PI / 2 - ((f + 0.5) * Math.PI * 2) / SIDES); // the tone bands run straight along the body
    let c = vb > 0.8 ? cd.clone() : vb > 0.45 ? mix(cd, cm, 0.4) : vb > -0.2 ? cm.clone() : vb > -0.65 ? mix(cm, cl, 0.6) : cl.clone();
    const j = i - gi;
    if (o.marks === 'patches' && PATCHES.some(([px, pv, pr]) => Math.hypot(x - px, (v - pv) * 0.17) < pr)) c = ca.clone();
    if (j > 0) {
      if (o.marks === 'stripes' && j % 2 === 0 && vb > -0.5) c = mix(cd, BLACK, 0.12);
      if (o.marks === 'scales' && (j > 1 || h || !head)) c = mix(c, h ? cd : cl, h ? 0.16 : 0.3);
      const on = j > 1 || h === 1; // a stripe along the body starts as a point behind the gill
      if (o.marks === 'line' && on && Math.abs(vb) < 0.1) c = ca.clone();
      if (o.marks === 'band' && on && Math.abs(vb) < 0.1) c = mix(cd, ca, 0.2);
      if (o.marks === 'aurora') c = vb > 0.8 ? cd.clone() : vb > 0.45 ? mix(cd, ca, h ? 0.75 : 0.25) : vb > -0.2 ? mix(cm, ca, h ? 0.7 : 0) : vb > -0.65 ? mix(cm, cl, 0.5) : cl.clone();
      if (o.marks === 'hourglass' && Math.abs(x - 0.5) < 0.045 + 0.13 * Math.abs(v)) c = mix(cd, BLACK, 0.1);
      if (o.marks === 'bolts' && vb > -0.6 && j % 2 === (vb > 0.1 && vb < 0.8 ? 1 : 0) && h === (vb > 0.1 ? 1 : 0)) c = ca.clone();
      if (o.marks === 'glow' && vb < -0.65) c = mix(cl, ca, 0.6);
      if (jumping && (o.marks === 'spots' || o.marks === 'moss' || o.marks === 'glow') && Math.abs(vb) < 0.1 && j % 2 && h) c = ca.clone();
    }
    return o.bold ? c : c.multiplyScalar(0.96 + 0.08 * speck(i, f));
  };
  const ring = (i: number): P[] => Array.from({ length: SIDES }, (_, f) => {
    const a = Math.PI / 2 - (f * Math.PI * 2) / SIDES;
    return skin(xs[i]!, a, 1);
  });
  const rings = xs.map((_, i) => ring(i));
  /** The light comes from above, so the belly is lifted a little: it stays pale in every place. */
  const lit = (c: THREE.Color, p: P): THREE.Color => {
    const [, top, bot] = at(p[0]);
    return c.clone().multiplyScalar(1.1 - 0.12 * Math.max(0, Math.min(1, (p[1] - bot) / Math.max(0.001, top - bot))));
  };
  /** Drawn-on lines lie this far off the skin: enough not to flicker, too little to show past the outline. */
  const lift = o.body === 'eel' ? 0.0015 : 0.0035;
  const slanted = o.marks === 'scales' || o.marks === 'aurora' || o.marks === 'hourglass' || o.marks === 'patches' || o.marks === 'bolts';
  for (let i = 0; i < xs.length - 1; i++) {
    for (let f = 0; f < SIDES; f++) {
      const g = (f + 1) % SIDES;
      const side = f < SIDES / 2 ? f : SIDES - 1 - f; // both sides painted alike
      const [a, b, e, d] = [rings[i]![f]!, rings[i]![g]!, rings[i + 1]![g]!, rings[i + 1]![f]!];
      const one = (p: P, q: P, r: P, h: number): void => {
        const x = (p[0] + q[0] + r[0]) / 3;
        const [, top, bot] = at(x);
        const c = paint(i, x, ((p[1] + q[1] + r[1]) / 3 - (top + bot) / 2) / ((top - bot) / 2), side, h);
        B.tri(p, q, r, lit(c, p), lit(c, q), lit(c, r));
      };
      // the diagonal alternates (mirrored on the other side), so split marks read as diamonds
      if (slanted && (i + side) % 2 === (f < SIDES / 2 ? 0 : 1)) {
        one(a, b, d, 0);
        one(b, e, d, 1);
      } else {
        one(a, b, e, 0);
        one(a, e, d, 1);
      }
    }
  }
  const skinEnd = B.pos.length;
  const [ex, ev, er0] = def.eye;
  // Keep the small jumping pupil on the broad cheek below the coarse dorsal edge.
  const eye = skin(o.blunt ? 0.12 : ex, Math.asin(jumping ? ev * 0.5 : ev), 1);
  const radius = er0 * (jumping ? 0.52 : o.bold ? 1.15 : 0.9);
  const cap = (r: P[], x: number, c: THREE.Color, front: boolean): void => {
    const m: P = [x, (r[0]![1] + r[SIDES / 2]![1]) / 2, 0];
    for (let f = 0; f < SIDES; f++) (front ? B.tri(r[(f + 1) % SIDES]!, r[f]!, m, c) : B.tri(r[f]!, r[(f + 1) % SIDES]!, m, c));
  };
  const lip = mix(cm, cl, 0.65);
  cap(rings[0]!, -0.008, lip, true);
  cap(rings[xs.length - 1]!, end + 0.004, cd, false);

  // The fish in a short leap uses the same painted skin, with only the features visible at that distance.
  if (jumping) {
    for (const s of [1, -1]) {
      B.peg(skin(0.33, -0.25, s, -0.016), [1, -0.45, s], 0.035, 0.14 * fk, finBase, ct);
      if (o.whiskers) B.peg(skin(0.05, 0, s, -0.012), [0.2, 0.45, s], 0.013, 0.16, cd, ct, 3);
    }
    const [a, b] = def.dorsalAt;
    const dorsal = o.dorsal ?? def.dorsal;
    if (o.crown || dorsal === 'plates') {
      for (let i = 0; i < 3; i++) {
        const x = o.crown ? 0.14 + 0.07 * i : 0.38 + 0.14 * i;
        B.peg([x, at(x)[1] - 0.015, 0], [0.25, 1, 0], 0.042, o.crown ? 0.13 : 0.085, cm, o.crown ? cl : ct);
      }
    }
    const height = dorsal === 'ridge' ? 0.045 : dorsal === 'plates' ? 0.07 : DORSALS[dorsal][1]![1];
    const base = [a, (a + b) / 2, b].map((x): [number, number] => [x, at(x)[1] - 0.024]);
    B.fin(base, base.map(([x, y], i) => [x + 0.05, y + 0.024 + height * fk * (i === 2 ? 0.3 : 1)]), finBase, ct, p => p);
    const tail = o.tail ?? def.tail;
    const root = end - 0.012;
    const tips = [0, 3, 6].map((i): [number, number] => {
      const [x, y] = TAILS[tail][i]!;
      return [root + x * (1 - root), y * def.tailHalf * fk];
    });
    const h = at(root)[1] * 0.9;
    B.fin([[root, h], [root, 0], [root, -h]], tips, finBase, ct, p => p);
    return finishBody(B, o, long, skinEnd, eye, radius, jumping);
  }

  // ---- the gill: a rounded arc on each cheek, thick in the middle and running out to a point (never a ring round the fish) ----
  if (head) {
    const n = 6;
    const [reach, wide] = o.body === 'eel' ? [0.022, 0.011] : [0.05, 0.02];
    const gc = mix(cd, cm, 0.35).multiplyScalar(0.85);
    for (const s of [1, -1]) {
      const row = Array.from({ length: n + 1 }, (_, i): [P, P] => {
        const k = i / n;
        const a = 0.8 - 1.65 * k;
        const x = gill - 0.035 + reach * Math.sin(k * Math.PI);
        const w = wide * Math.sin(k * Math.PI);
        return [skin(x, a, s, lift), skin(x + w, a, s, lift)];
      });
      for (let i = 0; i < n; i++) {
        const [p, q] = [row[i]!, row[i + 1]!];
        const tris: [P, P, P][] = i === 0 ? [[p[0], q[0], q[1]]] : i === n - 1 ? [[p[0], q[0], p[1]]] : [[p[0], q[0], q[1]], [p[0], q[1], p[1]]];
        for (const t of tris) if (s > 0) B.tri(t[0], t[1], t[2], gc); else B.tri(t[2], t[1], t[0], gc);
      }
    }
  }

  // ---- the mouth: a dark line with a pale lip under it, corners down ----
  const puff = o.body === 'puffer';
  const mx = puff ? 0.05 : o.body === 'pike' && !o.blunt ? 0.15 : o.body === 'catfish' ? 0.095 : o.body === 'eel' ? 0.05 : 0.085;
  const mw = (puff ? 0.018 : 0.011) * (o.body === 'eel' ? 0.6 : 1);
  for (const s of [1, -1]) {
    const row = [0.0, 0.5, 1].map((k): [P, P, P] => {
      const x = 0.001 + k * mx;
      const y0 = (at(x)[1] + at(x)[2]) / 2 - (o.body === 'pike' && !o.blunt ? 0.002 : 0.012) * (1 + k * 0.6);
      const mk = (y: number, off: number): P => {
        const [, top, bot] = at(x);
        return skin(x, Math.asin(Math.max(-0.95, Math.min(0.95, (y - (top + bot) / 2) / ((top - bot) / 2)))), s, off);
      };
      return [mk(y0 + mw * (1 - k * 0.7), lift), mk(y0 - mw * 0.4, lift), mk(y0 - mw * (3 - k * 1.6), lift)];
    });
    for (let i = 0; i < 2; i++) {
      const [p, q] = [row[i]!, row[i + 1]!];
      for (const [u, w, c] of [[0, 1, mix(BLACK, cd, 0.25)], [1, 2, mix(cl, WHITE, 0.12)]] as const) {
        if (s > 0) B.quad(p[u], p[w], q[w], q[u], c);
        else B.quad(q[u], q[w], p[w], p[u], c);
      }
    }
  }

  // ---- the eyes: a dark rim, a bright ring, a black pupil and a glint; a lid over it (the sheet's grumpy look) ----
  if (o.raisedEyes) {
    const er = er0 * (o.blunt ? 1.15 : 1) * (o.bold ? (puff ? 1.2 : 1.6) : 1.12);
    const iris = col(o.eye ?? '#feae34');
    const rim = mix(cd, BLACK, 0.55);
    for (const s of [1, -1]) {
      const a = Math.asin(ev);
      const c = new THREE.Vector3(...skin(o.blunt ? 0.12 : ex, a, s, -er * 0.28));
      const n = new THREE.Vector3(-0.3, o.body === 'catfish' ? 0.75 : 0.22, s).normalize();
      const u = new THREE.Vector3(0, 1, 0).addScaledVector(n, -n.y).normalize();
      const w = u.clone().cross(n);
      const e = (k: number, r: number, h: number): P => c.clone().addScaledVector(w, Math.cos(k) * r * er).addScaledVector(u, Math.sin(k) * r * er).addScaledVector(n, h * er).toArray() as unknown as P;
      const N = 7;
      for (let k = 0; k < N; k++) {
        const [p, q] = [(k / N) * Math.PI * 2, ((k + 1) / N) * Math.PI * 2];
        B.quad(e(p, 1.12, -0.1), e(q, 1.12, -0.1), e(q, 0.9, 0.62), e(p, 0.9, 0.62), rim);
        const sh = iris.clone().multiplyScalar(Math.sin((p + q) / 2) > 0.3 ? 0.72 : 1.08);
        B.quad(e(p, 0.9, 0.62), e(q, 0.9, 0.62), e(q, 0.55, 0.82), e(p, 0.55, 0.82), sh);
        B.tri(e(p, 0.55, 0.82), e(q, 0.55, 0.82), c.clone().addScaledVector(n, er * 0.92).toArray() as unknown as P, BLACK);
      }
      // the glint sits up and to the front, on both sides
      const g = (x: number, y: number): P => c.clone().addScaledVector(w, (x * s) * er).addScaledVector(u, y * er).addScaledVector(n, 0.97 * er).toArray() as unknown as P;
      const gl: [P, P, P, P] = [g(-0.42, 0.12), g(-0.1, 0.12), g(-0.1, 0.46), g(-0.42, 0.46)];
      if (s > 0) B.quad(gl[0], gl[1], gl[2], gl[3], WHITE);
      else B.quad(gl[1], gl[0], gl[3], gl[2], WHITE);
      // the lid: a wedge over the upper rim, lower at the nose; its back runs into the skull (no slab in the air from the other side)
      const lid = (x: number, y: number, h: number): P => c.clone().addScaledVector(w, x * s * er).addScaledVector(u, y * er).addScaledVector(n, h * er).toArray() as unknown as P;
      const L0: [P, P] = [lid(-1.2, 0.55, 0.95), lid(1.15, 1.0, 0.95)];
      const L1: [P, P] = [lid(-1.25, 1.05, 0.35), lid(1.1, 1.5, 0.35)];
      const L2: [P, P] = [lid(-1.1, 0.2, -1.5), lid(1.05, 0.4, -1.5)];
      const lc = mix(cd, cm, 0.35);
      const face = (p: P, q: P, r: P, t: P, k: number): void => (s > 0 ? B.quad(p, q, r, t, lc.clone().multiplyScalar(k)) : B.quad(t, r, q, p, lc.clone().multiplyScalar(k)));
      if (o.bold) continue; // the lid would close the eye at 32 px
      face(L0[0], L0[1], L1[1], L1[0], 1.1);
      face(L1[0], L1[1], L2[1], L2[0], 1);
      face(L2[0], L2[1], L0[1], L0[0], 0.6);
      if (s > 0) { B.tri(L0[0], L1[0], L2[0], lc); B.tri(L0[1], L2[1], L1[1], lc); }
      else { B.tri(L2[0], L1[0], L0[0], lc); B.tri(L1[1], L2[1], L0[1], lc); }
    }
  }

  // ---- fins ----
  const same = (p: P): P => p;
  const dorsal = o.dorsal ?? def.dorsal;
  const [d0, d1] = def.dorsalAt;
  const sink = 0.016;
  if (dorsal === 'plates') {
    // the sturgeon's armour: a row of points on the back and one along each flank
    for (let i = 0; i < 7; i++) {
      const x = 0.3 + i * 0.075;
      B.peg([x, at(x)[1] - 0.012, 0], [0.45, 1, 0], 0.03, 0.075 - i * 0.004, cd, ct);
      if (i < 5) for (const s of [1, -1]) B.peg(skin(x + 0.03, 0.12, s, -0.006), [0.35, 0.25, s], 0.022, 0.032, cm, ct);
    }
  } else if (dorsal === 'ridge') {
    const n = 6;
    const base = Array.from({ length: n + 1 }, (_, i): [number, number] => { const x = d0 + ((Math.min(d1, end) - d0) * i) / n; return [x, at(x)[1] - 0.024]; });
    B.fin(base, base.map(([x, y], i): [number, number] => [x + 0.012, y + 0.016 + (0.012 + 0.036 * Math.min(1, i / 2)) * (i === n ? 0.6 : 1) * fk]), finBase, ct, same, 0.009);
  } else {
    const rows = DORSALS[dorsal];
    const base = rows.map((_, i): [number, number] => { const x = d0 + ((d1 - d0) * i) / (rows.length - 1); return [x, at(x)[1] - sink]; });
    B.fin(base, rows.map(([u, h, sw]): [number, number] => { const x = d0 + (d1 - d0) * u; return [x + sw * fk, at(x)[1] + h * fk]; }), finBase, ct, same);
  }
  // tail
  const tail = o.tail ?? def.tail;
  const tk = (tail === 'veil' && o.body !== 'eel' ? 1.25 : 1) * fk;
  const root = end - 0.012;
  const [, rt, rb] = at(root);
  const tips = TAILS[tail].map(([x, y]): [number, number] => [root + x * (1 - root) * (0.4 + 0.6 * tk), y * def.tailHalf * tk]);
  B.fin(tips.map((_, i): [number, number] => [root, rt * 0.9 + ((rb - rt) * 0.9 * i) / (tips.length - 1)]), tips, finBase, ct, same, 0.015, false);
  // anal fin (bream long, others short) hangs down: the same call mirrored in y
  if (o.body !== 'eel') {
    const [a0, a1, ah] = o.body === 'bream' ? [0.5, 0.74, 0.12] : o.body === 'pike' ? [0.62, 0.77, 0.095] : o.body === 'catfish' ? [0.54, 0.77, 0.08] : [0.56, 0.71, 0.11];
    const n = 3;
    const base = Array.from({ length: n + 1 }, (_, i): [number, number] => { const x = a0 + ((a1 - a0) * i) / n; return [x, at(x)[2] + sink]; });
    const hh = [0.35, 1, 0.75, 0.4];
    B.fin(base, base.map(([x, y], i): [number, number] => [x + (i ? 0.045 : 0.03) * fk, y - sink - ah * hh[i]! * fk]), finBase, ct, same, 0.013, true);
  }
  /** A paired fin at x, angle a on the skin, `spread` radians out from hanging straight down. */
  const paired = (x: number, a: number, spread: number, len: number, wide: number, rays: number): void => {
    for (const s of [1, -1]) {
      const p = skin(x, a, s, -0.014);
      const put = (q: P): P => [p[0] + q[0] * 0.8, p[1] + q[1] * Math.cos(spread) + q[2] * Math.sin(spread) * s, p[2] - q[1] * Math.sin(spread) * s + q[2] * Math.cos(spread) + q[0] * 0.6 * s];
      const base = Array.from({ length: rays + 1 }, (_, i): [number, number] => [(i / rays - 0.3) * wide * 0.5, 0]);
      const tip = Array.from({ length: rays + 1 }, (_, i): [number, number] => {
        const k = i / rays;
        const g = 0.35 + k * 1.05; // swept back
        const r = len * (0.86 + 0.2 * Math.sin(k * Math.PI)) * (k === 1 ? 0.72 : 1);
        return [Math.sin(g) * r, -Math.cos(g) * r];
      });
      B.fin(base, tip, finBase, ct, put, 0.012, true);
    }
  };
  if (puff) paired(0.42, 0.05, 1.25, 0.21 * fk, 0.2, 4);
  else if (o.body === 'eel') paired(0.2, -0.35, 1.0, 0.055 * fk, 0.05, 3);
  else {
    paired(gill + 0.045, -0.5, o.body === 'catfish' ? 1.05 : 0.8, (o.body === 'pike' ? 0.135 : 0.19) * fk, 0.15, 3);
    paired(o.body === 'pike' ? 0.5 : 0.44, -1.05, 0.5, (o.body === 'pike' ? 0.1 : 0.125) * fk, 0.11, 2);
  }

  // ---- marks that lie on the skin ----
  if (o.marks === 'spots' || o.marks === 'moss' || o.marks === 'glow') {
    const big = (o.marks === 'spots' ? 1 : 1.5) * (o.bold ? 1.6 : 1);
    const sx = head ? head + 0.06 : 0.3;
    const list = o.body === 'eel' ? [0.24, 0.34, 0.45, 0.56, 0.67, 0.78] : [0, 1, 2, 3, 4].map((i) => sx + ((end - 0.13 - sx) * i) / 4);
    list.forEach((x, i) => {
      const a = o.body === 'eel' ? 0.35 : (i % 2 ? 0.66 : 0.05) + (o.marks !== 'spots' ? 0.5 * speck(i, 3) - 0.25 : 0);
      const [, top, bot] = at(x);
      const hh = Math.max(0.03, (top - bot) / 2);
      const r = Math.min(0.02, hh * 0.24) * big * (o.marks !== 'spots' ? 0.6 + 0.7 * speck(i, 7) : 1);
      for (const s of [1, -1]) {
        const v = [skin(x - r * 1.3, a, s, 0.004), skin(x, a - r / hh, s, 0.004), skin(x + r * 1.3, a, s, 0.004), skin(x, a + r / hh, s, 0.004)] as [P, P, P, P];
        const m = skin(x, a, s, 0.013);
        for (let k = 0; k < 4; k++) (s > 0 ? B.tri(v[k]!, v[(k + 1) % 4]!, m, ca) : B.tri(v[(k + 1) % 4]!, v[k]!, m, ca));
      }
    });
  }
  if (puff) {
    // spikes all round, none on the face or where a fin sits
    const c1 = mix(ct, WHITE, 0.25);
    for (const [x, k, shift] of [[0.24, 4, 0.5], [0.38, 5, 0], [0.52, 4, 0.5]] as const) {
      for (let i = 0; i < k * 2; i++) {
        const a = Math.PI / 2 - ((i + shift) / (k * 2)) * Math.PI * 2;
        const side = Math.cos(a) >= 0 ? 1 : -1;
        const as = Math.asin(Math.sin(a));
        if (x < 0.3 && Math.sin(a) > -0.2 && Math.sin(a) < 0.7) continue;
        if (Math.abs(x - 0.38) < 0.06 && Math.abs(Math.sin(a)) < 0.4) continue;
        const p = skin(x, as, side, -0.012);
        B.peg(p, [(x - 0.36) * 1.6, Math.sin(as), Math.cos(as) * side], 0.036, 0.1 * fk, mix(cm, ct, 0.4), c1, 3);
      }
    }
  }
  // feelers at the mouth: the first pair long and swept out, the others hanging
  for (let i = 0; i < (o.whiskers ?? 0); i++) {
    for (const s of [1, -1]) {
      const p = skin(0.03 + i * 0.03, i === 0 ? 0 : -0.7, s, -0.01);
      const w = o.body === 'catfish' ? 1 : 0.55;
      const pts: P[] = i === 0
        ? [p, [p[0] - 0.05 * w, p[1] + 0.05 * w, p[2] + s * 0.075 * w], [p[0] - 0.03 * w, p[1] + 0.13 * w, p[2] + s * 0.13 * w], [p[0] + 0.06 * w, p[1] + 0.16 * w, p[2] + s * 0.15 * w]]
        : [p, [p[0] - 0.02 * w, p[1] - 0.06 * w, p[2] + s * 0.035 * w], [p[0] + 0.0 * w, p[1] - 0.125 * w, p[2] + s * 0.05 * w], [p[0] - 0.035 * w, p[1] - 0.17 * w, p[2] + s * 0.075 * w]];
      B.feeler(pts, o.bold ? 0.022 : 0.0135, mix(cd, cm, 0.3), mix(cm, ct, 0.5));
    }
  }
  if (o.crown) {
    // the Old King: a gold ring with five points and a jewel, sunk in the back of his head
    const [gold, dark, red] = [col('#fee761'), col('#feae34'), col('#e43b44')];
    const cx = 0.215;
    const y = at(cx)[1] - 0.02;
    const N = 10;
    const p = (k: number, r: number, h: number): P => [cx + Math.cos((k / N) * Math.PI * 2) * r + h * 0.12, y + h, -Math.sin((k / N) * Math.PI * 2) * r];
    for (let k = 0; k < N; k++) {
      const [h0, h1] = k % 2 ? [0.075, 0.15] : [0.15, 0.075];
      B.quad(p(k, 0.085, 0), p(k + 1, 0.085, 0), p(k + 1, 0.104, h1), p(k, 0.104, h0), dark, dark, gold, gold);
      B.quad(p(k + 1, 0.075, 0), p(k, 0.075, 0), p(k, 0.094, h0), p(k + 1, 0.094, h1), dark);
      B.quad(p(k, 0.104, h0), p(k + 1, 0.104, h1), p(k + 1, 0.094, h1), p(k, 0.094, h0), WHITE);
    }
    for (const a of [0.2, 0.8]) B.peg([cx - Math.sin(a * Math.PI) * 0.08, y + 0.042, Math.cos(a * Math.PI) * 0.08], [-Math.sin(a * Math.PI), 0, Math.cos(a * Math.PI)], 0.018, 0.018, red, mix(red, WHITE, 0.4));
  }

  return finishBody(B, o, long, skinEnd, eye, radius, jumping);
}

// To model units; the eel swims in an S.
function finishBody(B: Builder, o: FishSpec, long: number, skinEnd: number, eye: P, radius: number, jumping: boolean): THREE.BufferGeometry {
  const pos = B.pos;
  const v = new THREE.Vector3();
  const curve = o.body === 'eel' ? new THREE.CatmullRomCurve3([[-1.0, 0.16], [-0.72, 0.12], [-0.4, -0.18], [-0.05, -0.26], [0.28, 0.02], [0.55, 0.32], [0.86, 0.22], [1.0, -0.12]].map(([x, y]) => new THREE.Vector3(x, y, 0))) : null;
  const k = curve ? long / curve.getLength() : 1;
  const transform = (x: number, y: number, z: number): P => {
    v.set(x, y, z);
    if (curve) {
      const u = Math.max(0, Math.min(1, v.x));
      const c = curve.getPointAt(u).multiplyScalar(k);
      const t = curve.getTangentAt(u);
      const past = (v.x - u) * long;
      return [c.x - t.y * v.y * long + t.x * past, c.y + t.x * v.y * long + t.y * past, v.z * long];
    }
    return [(v.x - 0.5) * long, v.y * long, v.z * long];
  };
  for (let i = 0; i < pos.length; i += 3) {
    [pos[i], pos[i + 1], pos[i + 2]] = transform(pos[i]!, pos[i + 1]!, pos[i + 2]!);
  }
  if (!o.blind && !o.raisedEyes) {
    const [x, y] = transform(...eye);
    const r = radius * long;
    const lift = 0.0018 * long;
    if (jumping) paintDisc(B, skinEnd, x, y, r, lift, BLACK, 8);
    else {
      paintDisc(B, skinEnd, x, y, r, lift, col(o.eye ?? '#feae34'), 14);
      paintDisc(B, skinEnd, x, y, r * 0.68, lift * 2, BLACK, 14);
      paintDisc(B, skinEnd, x - r * 0.26, y + r * 0.29, r * 0.17, lift * 3, WHITE, 6);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(B.rgb), 3));
  g.computeVertexNormals();
  return g;
}

// Clip each cheek triangle to a round decal after bending the eel. Interpolating z
// at each cut keeps every piece on its own facet, even on the coarse jumping body.
function paintDisc(B: Builder, end: number, x: number, y: number, r: number, lift: number, color: THREE.Color, sides: number): void {
  const planes = Array.from({ length: sides }, (_, i) => {
    const angle = (i + 0.5) * Math.PI * 2 / sides;
    const nx = Math.cos(angle), ny = Math.sin(angle), d = r * Math.cos(Math.PI / sides);
    return (p: P) => d - nx * (p[0] - x) - ny * (p[1] - y);
  });
  const a = B.pos;
  for (let i = 0; i < end; i += 9) {
    if (Math.min(a[i]!, a[i + 3]!, a[i + 6]!) > x + r || Math.max(a[i]!, a[i + 3]!, a[i + 6]!) < x - r ||
        Math.min(a[i + 1]!, a[i + 4]!, a[i + 7]!) > y + r || Math.max(a[i + 1]!, a[i + 4]!, a[i + 7]!) < y - r) continue;
    const dz = Math.sign(a[i + 2]! + a[i + 5]! + a[i + 8]!) * lift;
    let poly = [i, i + 3, i + 6].map((j): P => [a[j]!, a[j + 1]!, a[j + 2]!]);
    for (const distance of planes) {
      const out: P[] = [];
      let p = poly[poly.length - 1]!;
      for (const q of poly) {
        const dp = distance(p), dq = distance(q);
        if (dp * dq < 0) {
          const t = dp / (dp - dq);
          out.push([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1]), p[2] + t * (q[2] - p[2])]);
        }
        if (dq >= 0) out.push(q);
        p = q;
      }
      poly = out;
      if (poly.length < 3) break;
    }
    // Lift the whole decal towards the upper cheek. A purely lateral offset
    // slides along the nearly horizontal facets on broad heads.
    if (poly.length < 3) continue;
    poly = poly.map(([px, py, pz]): P => [px, py + lift * 0.5, pz + dz]);
    for (let j = 2; j < poly.length; j++) B.tri(poly[0]!, poly[j - 1]!, poly[j]!, color);
  }
}
