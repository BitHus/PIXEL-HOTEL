// THE LEAF KIT (24 Dec, owner sheets plants-sheet, trees-bushes): the shapes every tree, bush and stump of the game is made of, so the town, the
// woodland and your land grow the same plants. A crown is a few LEAF DOMES: a round top whose rim ends in big pointed leaves with dark notches
// between them (one or two rows), so the outline reads as leaves from every side for fewer triangles than a ball. Roots flare out of the
// trunk, pines are drooping skirts, a willow hangs in long strands. Everything goes into a plain triangle list (positions, normals, linear
// vertex colours) in ONE static mesh; callers instance or bake it. Closed shapes (`open` leaves out undersides nobody can see).
// Colours are clean neutral greens and grey-browns: the light of the place adds the warmth. Looks only, no rules, no Math.random.
import * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import { hex } from '../kit.ts';

/** Non-indexed triangles: positions, normals, linear colours (the same shape as woodlandKit's TriMesh). */
export interface Soup {
  pos: number[];
  nrm: number[];
  col: number[];
}
type V = readonly [number, number, number];
export type Tone = THREE.Color;
/** Dark underside and gaps, the leaf, the sunlit top. */
export interface LeafTone { lo: Tone; mid: Tone; hi: Tone }

const cache = new Map<string, Tone>();
/** A cached mix of two palette colours (never change the result). */
export function mixTone(a: PaletteName, b: PaletteName, t: number): Tone {
  const k = `${a}${b}${t}`;
  let c = cache.get(k);
  if (!c) cache.set(k, (c = new THREE.Color(hex(a)).lerp(new THREE.Color(hex(b)), t)));
  return c;
}
/** A leaf tone from palette names, for callers that swap leaves by season. */
export const leafTone = (lo: PaletteName, mid: PaletteName, hi: PaletteName): LeafTone => ({ lo: mixTone(lo, mid, 0.25), mid: mixTone(mid, lo, 0.15), hi: mixTone(mid, hi, 0.45) });

export const LEAF: Readonly<Record<'oak' | 'elm' | 'pine' | 'birch' | 'apple' | 'willow' | 'bush' | 'fern', LeafTone>> = {
  oak: { lo: mixTone('pine', 'forest', 0.75), mid: mixTone('forest', 'green', 0.7), hi: mixTone('green', 'lime', 0.3) },
  elm: { lo: mixTone('pine', 'forest', 0.55), mid: mixTone('forest', 'green', 0.4), hi: mixTone('forest', 'green', 0.95) },
  pine: { lo: mixTone('pine', 'forest', 0.3), mid: mixTone('forest', 'pine', 0.15), hi: mixTone('forest', 'green', 0.6) },
  birch: { lo: mixTone('forest', 'green', 0.45), mid: mixTone('green', 'lime', 0.35), hi: mixTone('green', 'lime', 0.85) },
  apple: { lo: mixTone('pine', 'forest', 0.9), mid: mixTone('green', 'lime', 0.12), hi: mixTone('green', 'lime', 0.55) },
  willow: { lo: mixTone('forest', 'green', 0.3), mid: mixTone('green', 'lime', 0.25), hi: mixTone('green', 'lime', 0.65) },
  bush: { lo: mixTone('pine', 'forest', 0.7), mid: mixTone('forest', 'green', 0.75), hi: mixTone('green', 'lime', 0.4) },
  fern: { lo: mixTone('pine', 'forest', 0.8), mid: mixTone('forest', 'green', 0.85), hi: mixTone('green', 'lime', 0.25) },
};
/** Browns with the red taken out: living bark is grey-brown. */
const barkTone = (a: PaletteName, b: PaletteName, t: number, grey: number): Tone => mixTone(a, b, t).clone().lerp(mixTone('slate', 'tan', 0.45), grey);
/** Bark, dark (foot, gaps) to light. Greyer than the wood of furniture: a living tree is not a plank. */
export interface BarkTone { lo: Tone; hi: Tone; cut: Tone; ring: Tone }
export const BARK: Readonly<Record<'oak' | 'pine' | 'birch', BarkTone>> = {
  oak: { lo: barkTone('walnut', 'outline', 0.45, 0.25), hi: barkTone('walnut', 'tan', 0.5, 0.42), cut: mixTone('tan', 'cream', 0.6), ring: mixTone('oak', 'tan', 0.6) },
  pine: { lo: barkTone('walnut', 'outline', 0.5, 0.15), hi: barkTone('walnut', 'oak', 0.5, 0.25), cut: mixTone('tan', 'cream', 0.5), ring: mixTone('oak', 'tan', 0.5) },
  birch: { lo: mixTone('steel', 'silver', 0.35), hi: mixTone('silver', 'white', 0.75), cut: mixTone('cream', 'white', 0.3), ring: mixTone('sand', 'cream', 0.4) },
};
export const BIRCH_MARK = mixTone('slate', 'dusk', 0.6);
export const PEBBLE: readonly [Tone, Tone] = [mixTone('slate', 'steel', 0.35), mixTone('steel', 'silver', 0.45)];

/** A stable 0..1 hash (the same dents every time). */
export function dent(a: number, b: number, c = 0): number {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 1274126177)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const ea = new THREE.Vector3();
const eb = new THREE.Vector3();
const fn = new THREE.Vector3();
const tn = new THREE.Vector3();

/** One triangle, wound so it looks away from `from`; its normals lean `soft` of the way from the flat face to round about `from`. */
export function facet(out: Soup, a: V, b: V, c: V, ca: Tone, cb: Tone, cc: Tone, from: V, soft = 0.55): void {
  ea.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  eb.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
  fn.crossVectors(ea, eb);
  if (fn.lengthSq() < 1e-12) return;
  fn.normalize();
  const flip = fn.x * ((a[0] + b[0] + c[0]) / 3 - from[0]) + fn.y * ((a[1] + b[1] + c[1]) / 3 - from[1]) + fn.z * ((a[2] + b[2] + c[2]) / 3 - from[2]) < 0;
  if (flip) fn.negate();
  const put = (p: V, k: Tone): void => {
    tn.set(p[0] - from[0], p[1] - from[1], p[2] - from[2]).normalize();
    // A corner whose round normal turns away from its own face stays flat (deep notches).
    if (tn.dot(fn) < 0.05) tn.copy(fn);
    tn.multiplyScalar(soft).addScaledVector(fn, 1 - soft).normalize();
    out.pos.push(p[0], p[1], p[2]);
    out.nrm.push(tn.x, tn.y, tn.z);
    out.col.push(k.r, k.g, k.b);
  };
  put(a, ca);
  if (flip) { put(c, cc); put(b, cb); } else { put(b, cb); put(c, cc); }
}

export interface DomeOpts {
  /** Half width along x and z; height of the round top above (x, y, z). */
  rx: number; ry: number; rz?: number;
  /** Leaves round the rim. */
  n?: number;
  /** Rows of leaves: 1 (a cap) or 2 (a full crown). */
  rows?: 1 | 2;
  yaw?: number; seed?: number;
  /** Lean of the whole dome (radians) toward its yaw. */
  lean?: number;
  /** Leave the underside open (baked places whose camera never looks up). */
  open?: boolean;
  /** Snow on the top (0..1). */
  snow?: number;
  /** How far the leaf tips hang below the dome's middle (share of ry). */
  droop?: number;
  /** How deep the notches between the leaves cut in (0 = round, 1 = spiky; default 0.45). */
  cut?: number;
}
const WHITE = new THREE.Color(1, 1, 1);

/**
 * A LEAF DOME round (x, y, z): a cap of n leaves, each pointing out and down, and with rows 2 a second row that shows under and between them.
 * Triangles: rows 1 = 6n (open 4n), rows 2 = 12n (open 10n).
 */
export function leafDome(out: Soup, x: number, y: number, z: number, o: DomeOpts, tone: LeafTone): void {
  const n = o.n ?? 6;
  const rows = o.rows ?? 1;
  const seed = o.seed ?? 1;
  const yaw = o.yaw ?? 0;
  const [rx, ry, rz] = [o.rx, o.ry, o.rz ?? o.rx];
  const droop = o.droop ?? 0.12;
  const cut = o.cut ?? 0.45;
  const [cl, sl] = [Math.cos(o.lean ?? 0), Math.sin(o.lean ?? 0)];
  const [cy, sy] = [Math.cos(yaw), Math.sin(yaw)];
  const at = (a: number, r: number, h: number): V => {
    const [px, py, pz] = [Math.cos(a) * r * rx, h * ry, Math.sin(a) * r * rz];
    const [lx, ly] = [px * cl + py * sl, py * cl - px * sl]; // lean toward local +x
    return [x + lx * cy + pz * sy, y + ly, z + pz * cy - lx * sy];
  };
  const snow = o.snow ?? 0;
  const cold = (c: Tone, k: number): Tone => (snow > 0 ? c.clone().lerp(WHITE, snow * k) : c);
  const mid: V = [x, y, z];
  const step = (Math.PI * 2) / n;
  const top = at(0, 0, 1);
  const hi = cold(tone.hi, 1);
  const face = cold(tone.mid, 0.75);
  const gap = tone.mid.clone().lerp(tone.lo, 0.65);
  const tipC = cold(tone.mid.clone().lerp(tone.hi, 0.35), 0.35);
  const wob = (k: number, s: number): number => dent(((k % n) + n) % n, s, seed);
  const notchA = (k: number): number => (k - 0.5) * step;
  // The upper row.
  const shoulder = (k: number): V => at(notchA(k), 0.62 + 0.06 * wob(k, 1), 0.74);
  const notch = (k: number): V => at(notchA(k), 1 - 0.2 * cut, 0.1 + 0.3 * cut + 0.08 * wob(k, 2));
  const tip = (k: number): V => at(k * step, 1.02 + 0.1 * wob(k, 3), -droop - 0.12 * wob(k, 4));
  // The lower row stands half a leaf further.
  const waist = (k: number): V => at(k * step, 0.78, -0.08);
  const notch2 = (k: number): V => at(k * step, 0.86 - 0.2 * cut, -0.52 + 0.16 * cut);
  const tip2 = (k: number): V => at((k + 0.5) * step, 0.86 + 0.12 * wob(k, 5), -0.62 - 0.14 * wob(k, 6));
  const under: V = [mid[0], mid[1] + ry, mid[2]];
  for (let k = 0; k < n; k++) {
    // Each leaf its own shade, so the crown reads as leaves and not as one smooth ball.
    const v = wob(k, 7);
    const leaf = face.clone().lerp(v > 0.5 ? hi : gap, Math.abs(v - 0.5) * 0.7);
    const [s0, s1, n0, n1, t] = [shoulder(k), shoulder(k + 1), notch(k), notch(k + 1), tip(k)];
    facet(out, top, s0, s1, hi, hi, hi, mid);
    facet(out, s0, s1, t, hi, hi, tipC, mid, 0.35);
    facet(out, s0, n0, t, leaf, gap, leaf, mid, 0.35);
    facet(out, s1, t, n1, leaf, leaf, gap, mid, 0.35);
    if (rows === 2) {
      // Under the first row, back to the waist (dark), then the second row of leaves.
      const [w0, w1] = [waist(k), waist(k + 1)];
      facet(out, n0, t, w0, tone.lo, tone.lo, tone.lo, under, 0);
      facet(out, t, n1, w0, tone.lo, tone.lo, tone.lo, under, 0);
      facet(out, n1, w1, w0, tone.lo, tone.lo, tone.lo, under, 0);
      const low = tone.mid.clone().lerp(tone.lo, 0.3 + 0.3 * wob(k, 8));
      const [m0, m1, q] = [notch2(k), notch2(k + 1), tip2(k)];
      facet(out, w0, w1, q, low, low, low, mid, 0.35);
      facet(out, w0, m0, q, low, tone.lo, low, mid, 0.35);
      facet(out, w1, q, m1, low, low, tone.lo, mid, 0.35);
      if (!o.open) {
        const b = at(0, 0, -0.3);
        facet(out, b, m0, q, tone.lo, tone.lo, tone.lo, under, 0);
        facet(out, b, q, m1, tone.lo, tone.lo, tone.lo, under, 0);
      }
    } else if (!o.open) {
      const b = at(0, 0, 0.1);
      facet(out, b, n0, t, tone.lo, tone.lo, tone.lo, under, 0);
      facet(out, b, t, n1, tone.lo, tone.lo, tone.lo, under, 0);
    }
  }
}

export interface TrunkOpts {
  /** Points of the middle line with their radius, from the foot up. */
  line: readonly (readonly [number, number, number, number])[];
  /** Sides (an even number when it has roots). */
  n?: number;
  /** How far every other corner of the foot runs out as a root (share of the foot's radius). */
  roots?: number;
  /** Closes the top flat (a sawn or broken end). */
  cap?: boolean;
  seed?: number;
}
/** A trunk or thick bough along a bent line; its foot flares into roots. n x 2 triangles a piece (n for a closed top, or a tip of radius 0). */
export function trunk(out: Soup, x: number, y: number, z: number, o: TrunkOpts, bark: BarkTone): void {
  const n = o.n ?? 6;
  const L = o.line;
  const ring = (i: number): V[] => {
    const [px, py, pz, r] = L[i]!;
    const a = L[Math.max(0, i - 1)]!;
    const b = L[Math.min(L.length - 1, i + 1)]!;
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
    // Rings lie across the line; a foot (and a mostly upright trunk) lies flat.
    const up = i === 0 && py <= 0.001 ? new THREE.Vector3(0, 1, 0) : d;
    const u = Math.abs(up.y) > 0.95 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(up.z, 0, -up.x).normalize();
    const w = u.clone().cross(up).normalize();
    const u2 = up.clone().cross(w).normalize();
    return Array.from({ length: n }, (_v, k) => {
      const t = (k / n) * Math.PI * 2 + (o.seed ?? 0);
      const f = i === 0 && o.roots ? (k % 2 ? 0.8 : 1 + o.roots) : 1;
      const [c, s] = [Math.cos(t) * r * f, Math.sin(t) * r * f];
      return [x + px + u2.x * c + w.x * s, y + py + u2.y * c + w.y * s, z + pz + u2.z * c + w.z * s] as const;
    });
  };
  let lo = ring(0);
  for (let i = 0; i + 1 < L.length; i++) {
    const hi = ring(i + 1);
    const [a, b] = [L[i]!, L[i + 1]!];
    const mid: V = [x + (a[0] + b[0]) / 2, y + (a[1] + b[1]) / 2, z + (a[2] + b[2]) / 2];
    for (let k = 0; k < n; k++) {
      const m = (k + 1) % n;
      // Ridges: every other side a shade darker, like split bark.
      const c0 = (k % 2 ? bark.lo : bark.lo.clone().lerp(bark.hi, 0.35)).clone().lerp(bark.hi, (i / L.length) * 0.6);
      const c1 = k % 2 ? bark.hi.clone().lerp(bark.lo, 0.3) : bark.hi;
      if (b[3] <= 0.001) facet(out, lo[k]!, lo[m]!, hi[0]!, c0, c0, c1, mid, 0.4);
      else {
        facet(out, lo[k]!, lo[m]!, hi[m]!, c0, c0, c1, mid, 0.4);
        facet(out, lo[k]!, hi[m]!, hi[k]!, c0, c1, c1, mid, 0.4);
      }
    }
    lo = hi;
  }
  if (!o.cap) return;
  const e = L[L.length - 1]!;
  const c: V = [x + e[0], y + e[1], z + e[2]];
  for (let k = 0; k < n; k++) facet(out, c, lo[k]!, lo[(k + 1) % n]!, bark.ring, bark.cut, bark.cut, [c[0], c[1] - 1, c[2]], 0);
}

/** One drooping skirt of a pine: n pointed boughs under a cone. 5n triangles (open 3n). */
export function pineSkirt(out: Soup, x: number, y: number, z: number, r: number, h: number, n: number, turn: number, tone: LeafTone, seed: number, open = false, snow = 0): void {
  const step = (Math.PI * 2) / n;
  const at = (a: number, rr: number, yy: number): V => [x + Math.cos(a + turn) * rr, y + yy, z + Math.sin(a + turn) * rr];
  const mid: V = [x, y + h * 0.2, z];
  const top = at(0, 0, h);
  const hi = snow ? tone.hi.clone().lerp(WHITE, snow) : tone.hi;
  const gap = tone.mid.clone().lerp(tone.lo, 0.7);
  for (let k = 0; k < n; k++) {
    const v = dent(k, 3, seed);
    const t = at(k * step, r * (0.94 + 0.16 * v), -h * (0.05 + 0.08 * v));
    const a = at((k - 0.5) * step, r * 0.68, h * 0.2);
    const b = at((k + 0.5) * step, r * 0.68, h * 0.2);
    const ridge = at(k * step, r * 0.6, h * 0.42);
    const c = tone.mid.clone().lerp(v > 0.5 ? hi : gap, Math.abs(v - 0.5) * 0.45);
    // Each bough is folded along its middle: one side catches the light, the other does not.
    facet(out, top, a, ridge, hi, gap, c, mid, 0.3);
    facet(out, top, ridge, b, hi, c, gap, mid, 0.3);
    facet(out, a, ridge, t, gap, c, tone.mid, mid, 0.3);
    facet(out, b, ridge, t, gap, hi, tone.mid, mid, 0.3);
    if (open) continue;
    const under: V = [x, y + h * 2, z];
    const inner = at(0, 0, h * 0.24);
    facet(out, inner, a, t, tone.lo, tone.lo, tone.lo, under, 0);
    facet(out, inner, t, b, tone.lo, tone.lo, tone.lo, under, 0);
  }
}

/** A hanging strand of a willow: a long soft leaf shape, thick in the upper half and pointed at the end. 14 triangles. */
export function strand(out: Soup, x: number, y: number, z: number, a: number, len: number, w: number, out0: number, tone: LeafTone): void {
  const [c, s] = [Math.cos(a), Math.sin(a)];
  const at = (side: number, o: number, yy: number): V => [x + c * o - s * side, y + yy, z + s * o + c * side];
  const root = at(0, 0, 0.06 * len);
  const rows = [[-0.18, w, out0 * 0.6], [-0.62, w * 0.82, out0]] as const;
  const quad = rows.map(([h, ww, o]) => [at(-ww / 2, o, h * len), at(0, o + ww * 0.32, h * len), at(ww / 2, o, h * len), at(0, o - ww * 0.3, h * len)] as const);
  const tip = at(0, out0 * 0.9, -len);
  const mid: V = at(0, out0 * 0.7, -0.4 * len);
  const cols = [tone.mid, tone.hi, tone.mid, tone.lo];
  for (let k = 0; k < 4; k++) {
    const m = (k + 1) % 4;
    const [p, q] = [quad[0]!, quad[1]!];
    facet(out, root, p[k]!, p[m]!, tone.hi, cols[k]!, cols[m]!, mid, 0.3);
    facet(out, p[k]!, p[m]!, q[m]!, cols[k]!, cols[m]!, cols[m]!, mid, 0.3);
    facet(out, p[k]!, q[m]!, q[k]!, cols[k]!, cols[m]!, cols[k]!, mid, 0.3);
    facet(out, q[k]!, q[m]!, tip, cols[k]!, cols[m]!, tone.mid, mid, 0.3);
  }
}

/** Lays triangles you see from both sides: the front, and the back a hair behind it (two skins in ONE plane would flicker in their own shadow). */
function twoSided(out: Soup, dir: V, nrm: V, one = false): (p: V, q: V, r: V, cp: Tone, cq: Tone, cr: Tone) => void {
  const skin = (list: readonly (readonly [V, Tone])[], off: number): void => {
    for (const [v, k] of list) {
      out.pos.push(v[0] - dir[0] * off, v[1] - dir[1] * off, v[2] - dir[2] * off);
      out.nrm.push(...nrm);
      out.col.push(k.r, k.g, k.b);
    }
  };
  return (p, q, r, cp, cq, cr) => {
    skin([[p, cp], [q, cq], [r, cr]], 0);
    if (!one) skin([[p, cp], [r, cr], [q, cq]], 0.014);
  };
}

/** A blade of grass or reed leaf: broad, bent outward, seen from both sides. 6 triangles (`one` side only: 3). */
export function blade(out: Soup, x: number, y: number, z: number, a: number, len: number, w: number, bend: number, lo: Tone, hi: Tone, one = false): void {
  const [c, s] = [Math.cos(a), Math.sin(a)];
  const at = (side: number, o: number, yy: number): V => [x + c * o - s * side, y + yy, z + s * o + c * side];
  const [b0, b1] = [at(-w * 0.35, 0, 0), at(w * 0.35, 0, 0)];
  const [m0, m1] = [at(-w / 2, bend * 0.32, len * 0.58), at(w / 2, bend * 0.32, len * 0.58)];
  const tip = at(0, bend, len);
  const mid = lo.clone().lerp(hi, 0.6);
  // Lit from above on both faces: thin leaves let the light through (no black backs).
  const put = twoSided(out, [c, 0, s], [c * 0.3, 0.954, s * 0.3], one);
  put(b0, m1, b1, lo, mid, lo);
  put(b0, m0, m1, lo, mid, mid);
  put(m0, tip, m1, mid, hi, mid);
}

/** A fern frond: a feathered leaf that arches up, out and down, seen from both sides. 14 triangles. */
export function frond(out: Soup, x: number, y: number, z: number, a: number, len: number, w: number, rise: number, tone: LeafTone): void {
  const [c, s] = [Math.cos(a), Math.sin(a)];
  const at = (side: number, o: number, yy: number): V => [x + c * o * len - s * side * w, y + yy * len, z + s * o * len + c * side * w];
  const spine: readonly (readonly [number, number])[] = [[0.04, 0], [0.32, rise * 0.8], [0.7, rise], [1.05, rise * 0.62]];
  const p = (i: number, side: number, lift = 0): V => at(side, spine[i]![0], spine[i]![1] + lift);
  const both = twoSided(out, [0, 1, 0], [c * 0.35, 0.93, s * 0.35]);
  for (const side of [-1, 1]) {
    const [k0, k1] = side < 0 ? [tone.mid, tone.lo] : [tone.hi, tone.mid];
    // Teeth that point forward: the leaf's outline steps, it is not a plain blade.
    both(p(0, 0), at(side * 0.8, 0.44, rise * 0.72), p(1, 0), tone.lo, k1, k0);
    both(p(1, 0), at(side * 0.95, 0.76, rise * 0.86), p(2, 0), k0, k1, k0);
    both(p(2, 0), at(side * 0.55, 1.0, rise * 0.62), p(3, 0), k0, k1, k0);
  }
  both(p(0, -0.12), p(0, 0.12), p(1, 0), tone.lo, tone.lo, tone.mid);
}

/** A round fruit or berry with a lit top. `n` 3 = 9 triangles, 4 = 12, 5 = 20 with a dimple. */
export function fruit(out: Soup, x: number, y: number, z: number, r: number, n: 3 | 4 | 5, skin: Tone, light: Tone, dark: Tone): void {
  const mid: V = [x, y, z];
  const at = (k: number, rr: number, yy: number, o = 0): V => [x + Math.cos(((k + o) / n) * Math.PI * 2) * rr * r, y + yy * r, z + Math.sin(((k + o) / n) * Math.PI * 2) * rr * r];
  const [top, bot]: [V, V] = [[x, y + r * (n === 5 ? 0.72 : 1), z], [x, y - r * 0.95, z]];
  for (let k = 0; k < n; k++) {
    const [a0, a1, b0, b1] = n === 5 ? [at(k, 0.72, 0.78), at(k + 1, 0.72, 0.78), at(k, 0.92, -0.25), at(k + 1, 0.92, -0.25)] : [at(k, 0.95, 0.2), at(k + 1, 0.95, 0.2), at(k, 0.95, 0.2), at(k + 1, 0.95, 0.2)];
    if (n === 5) facet(out, top, a0, a1, dark, light, light, [x, y - r, z], 0);
    else facet(out, top, a0, a1, light, skin, skin, mid, 0.7);
    if (n === 5) {
      facet(out, a0, a1, b1, light, skin, skin, mid, 0.8);
      facet(out, a0, b1, b0, light, skin, skin, mid, 0.8);
      facet(out, bot, b0, b1, dark, skin, skin, mid, 0.8);
    } else if (n === 4) {
      facet(out, bot, a0, a1, dark, skin, skin, mid, 0.7);
    } else facet(out, bot, a0, a1, dark, skin, skin, mid, 0.7);
  }
}

/** An open flower lying on a crown, facing (dx, dy, dz): five round petals and a gold heart. 13 triangles (`petals` 4: 8 + 3). */
export function bloom(out: Soup, x: number, y: number, z: number, r: number, dir: V, petal: Tone, edge: Tone, heart: Tone, petals = 5): void {
  const d = new THREE.Vector3(...dir).normalize();
  const u = new THREE.Vector3(Math.abs(d.y) > 0.9 ? 1 : 0, Math.abs(d.y) > 0.9 ? 0 : 1, 0).cross(d).normalize();
  const w = d.clone().cross(u);
  const at = (a: number, rr: number, up: number): V => [
    x + (u.x * Math.cos(a) + w.x * Math.sin(a)) * rr * r + d.x * up * r,
    y + (u.y * Math.cos(a) + w.y * Math.sin(a)) * rr * r + d.y * up * r,
    z + (u.z * Math.cos(a) + w.z * Math.sin(a)) * rr * r + d.z * up * r,
  ];
  const back: V = [x - d.x * 9, y - d.y * 9, z - d.z * 9];
  const c = at(0, 0, 0.02);
  const step = (Math.PI * 2) / petals;
  for (let k = 0; k < petals; k++) {
    const a = k * step;
    const [p, q, t] = [at(a - step * 0.44, 0.78, 0.2), at(a + step * 0.44, 0.78, 0.2), at(a, 1.12, 0.12)];
    facet(out, c, p, q, edge, petal, petal, back, 0);
    facet(out, p, t, q, petal, petal, petal, back, 0);
  }
  for (let k = 0; k < 3; k++) facet(out, at((k / 3) * 6.283, 0.3, 0.12), at(((k + 1) / 3) * 6.283, 0.3, 0.12), at(0, 0, 0.36), heart, heart, heart, back, 0);
}

/** A pebble half in the ground (n + n triangles). */
export function pebble(out: Soup, x: number, y: number, z: number, r: number, seed: number, n = 5): void {
  const ring = (k: number, rr: number, yy: number): V => {
    const a = ((k % n) / n) * Math.PI * 2 + seed;
    const q = rr * r * (0.85 + 0.3 * dent(k % n, seed * 7, 2));
    return [x + Math.cos(a) * q, y + yy * r, z + Math.sin(a) * q];
  };
  const mid: V = [x, y - r * 0.2, z];
  const top: V = [x, y + r * 0.72, z];
  for (let k = 0; k < n; k++) {
    facet(out, ring(k, 1, -0.05), ring(k + 1, 1, -0.05), ring(k + 1, 0.72, 0.5), PEBBLE[0], PEBBLE[0], PEBBLE[1], mid, 0.2);
    facet(out, ring(k, 1, -0.05), ring(k + 1, 0.72, 0.5), ring(k, 0.72, 0.5), PEBBLE[0], PEBBLE[1], PEBBLE[1], mid, 0.2);
    facet(out, ring(k, 0.72, 0.5), ring(k + 1, 0.72, 0.5), top, PEBBLE[1], PEBBLE[1], PEBBLE[1], mid, 0.2);
  }
}

export interface StumpOpts { r: number; h: number; n?: number; seed?: number; moss?: boolean; caps?: boolean; snow?: boolean }
/** A sawn stump: roots that grip the ground, a pale cut with rings, one torn edge; `moss` and shelf mushrooms (`caps`) on an old one. */
export function stump(out: Soup, x: number, y: number, z: number, o: StumpOpts, bark: BarkTone): void {
  const n = o.n ?? 8;
  const seed = o.seed ?? 1;
  const { r, h } = o;
  const at = (k: number, rr: number, yy: number): V => {
    const a = ((k % n) / n) * Math.PI * 2 + seed;
    return [x + Math.cos(a) * rr, y + yy, z + Math.sin(a) * rr];
  };
  const mid: V = [x, y + h * 0.4, z];
  const foot = (k: number): V => at(k, r * (k % 2 ? 1.18 : 1.75 + 0.35 * dent(k % n, seed, 1)), 0);
  const knee = (k: number): V => at(k, r * (k % 2 ? 1.02 : 1.16), h * 0.42);
  const lip = (k: number): V => at(k, r, h * (0.94 + 0.12 * dent(k % n, seed, 2)));
  const rim = (k: number): V => at(k, r * 0.82, h * 0.93);
  const heart = (k: number): V => at(k, r * 0.4, h * 0.93);
  const cut = o.snow ? mixTone('silver', 'white', 0.8) : bark.cut;
  const ringC = o.snow ? cut : bark.ring;
  for (let k = 0; k < n; k++) {
    const dark = k % 2 ? bark.lo : bark.lo.clone().lerp(bark.hi, 0.4);
    const side = k % 2 ? bark.hi.clone().lerp(bark.lo, 0.35) : bark.hi;
    facet(out, foot(k), foot(k + 1), knee(k + 1), bark.lo, bark.lo, side, mid, 0.25);
    facet(out, foot(k), knee(k + 1), knee(k), bark.lo, side, side, mid, 0.25);
    facet(out, knee(k), knee(k + 1), lip(k + 1), dark, dark, side, mid, 0.25);
    facet(out, knee(k), lip(k + 1), lip(k), dark, side, side, mid, 0.25);
    const below: V = [x, y - 1, z];
    facet(out, lip(k), lip(k + 1), rim(k + 1), side, side, side, below, 0);
    facet(out, lip(k), rim(k + 1), rim(k), side, side, side, below, 0);
    facet(out, rim(k), rim(k + 1), heart(k + 1), cut, cut, ringC, below, 0);
    facet(out, rim(k), heart(k + 1), heart(k), cut, ringC, ringC, below, 0);
    facet(out, heart(k), heart(k + 1), [x, y + h * 0.93, z], cut, cut, ringC, below, 0);
  }
  if (o.moss && !o.snow) for (const [k, s] of [[1, 0.42], [4.4, 0.34]] as const) {
    const a = (k / n) * Math.PI * 2 + seed;
    leafDome(out, x + Math.cos(a) * r * 1.2, y + r * 0.1, z + Math.sin(a) * r * 1.2, { rx: r * s, ry: r * s * 0.9, n: 5, seed, open: true }, LEAF.bush);
  }
  if (o.caps) for (const [k, yy, s] of [[2.6, 0.62, 0.34], [3.1, 0.38, 0.27]] as const) {
    const a = (k / n) * Math.PI * 2 + seed;
    const c: V = [x + Math.cos(a) * r * 1.02, y + h * yy, z + Math.sin(a) * r * 1.02];
    const e = (i: number, rr: number, up: number): V => [c[0] + Math.cos((i / 6) * 6.283) * rr * r * s * 1.5, c[1] + up * r, c[2] + Math.sin((i / 6) * 6.283) * rr * r * s * 1.5];
    const [t, u] = [mixTone('tan', 'cream', 0.45), mixTone('cream', 'white', 0.3)];
    for (let i = 0; i < 6; i++) {
      facet(out, [c[0], c[1] + 0.14 * r, c[2]], e(i, 1, 0), e(i + 1, 1, 0), t, u, u, [c[0], c[1] - 1, c[2]], 0.2);
      facet(out, [c[0], c[1] - 0.1 * r, c[2]], e(i, 1, 0), e(i + 1, 1, 0), t, t, t, [c[0], c[1] + 1, c[2]], 0);
    }
  }
}

/** Dark bark marks round a birch trunk, a hair proud of it: 2 triangles each. */
export function birchMarks(out: Soup, x: number, y: number, z: number, h: number, r0: number, r1: number, count: number, seed: number, dx = 0): void {
  for (let i = 0; i < count; i++) {
    const f = (i + 0.55) / (count + 0.4);
    const a = i * 2.4 + seed;
    const r = (r0 + (r1 - r0) * f) * 1.03;
    const w = 0.55 + 0.25 * dent(i, seed, 3);
    const ph = 0.05 * h * (0.7 + 0.6 * dent(i, seed, 4));
    const at = (da: number, yy: number, rr = r): V => [x + dx * f + Math.cos(a + da) * rr, y + h * f + yy, z + Math.sin(a + da) * rr];
    const c: V = [x + dx * f, y + h * f, z];
    // Two slivers that meet in front, so the mark wraps the trunk instead of cutting into it.
    const [l, m0, m1, q] = [at(-w, 0), at(0, -ph, r * 1.05), at(0, ph, r * 1.05), at(w, ph * 0.4)];
    facet(out, l, m0, m1, BIRCH_MARK, BIRCH_MARK, BIRCH_MARK, c, 0.3);
    facet(out, m0, q, m1, BIRCH_MARK, BIRCH_MARK, BIRCH_MARK, c, 0.3);
  }
}
