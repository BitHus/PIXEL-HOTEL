// THE LEAF KIT (24 Dec, owner's choice: sheet bomen-keuze.png style B): the shapes every tree, bush and stump of the game is made of, so the
// town, the woodland and your land grow the same plants. A crown is a heap of LEAF BUNCHES: chunky rounded lumps in tiers, each with a flat
// light top, dark below and dark where it meets the next (no pointed cards on trees). Roots flare out of a bent trunk, pines are thick round
// shelves, a willow hangs in fat locks. leafDome, the older cap of pointed leaves, stays for small crops and pots only. Everything goes into
// a plain triangle list (positions, normals, linear vertex colours) in ONE static mesh; callers instance or bake it. Faces that lie inside
// another bunch are left out, so a full crown costs little. `open` leaves out undersides nobody can see.
// Colours are clean neutral greens and grey-browns, each kind its own; the light of the place adds the warmth. Looks only, no Math.random.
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

/** A mix with a touch of a third colour: how the kinds get their own green. */
const tint = (a: PaletteName, b: PaletteName, t: number, c: PaletteName, k: number): Tone => mixTone(a, b, t).clone().lerp(mixTone(c, c, 0), k);
export const LEAF: Readonly<Record<'oak' | 'elm' | 'pine' | 'birch' | 'apple' | 'pear' | 'plum' | 'rowan' | 'blossom' | 'willow' | 'bush' | 'fern', LeafTone>> = {
  oak: { lo: mixTone('pine', 'forest', 0.85), mid: mixTone('forest', 'green', 0.85), hi: mixTone('green', 'lime', 0.55) },
  elm: { lo: mixTone('pine', 'forest', 0.4), mid: tint('forest', 'green', 0.45, 'sky', 0.05), hi: tint('green', 'lime', 0.2, 'sky', 0.1) },
  pine: { lo: mixTone('pine', 'forest', 0.15), mid: tint('pine', 'forest', 0.7, 'sky', 0.03), hi: tint('forest', 'green', 0.6, 'sky', 0.08) },
  birch: { lo: mixTone('green', 'lime', 0.2), mid: tint('green', 'lime', 0.85, 'butter', 0.1), hi: tint('lime', 'lime', 0, 'butter', 0.42) },
  apple: { lo: mixTone('forest', 'green', 0.8), mid: mixTone('green', 'lime', 0.55), hi: tint('lime', 'lime', 0, 'butter', 0.16) },
  pear: { lo: mixTone('forest', 'green', 0.9), mid: tint('green', 'lime', 0.5, 'cream', 0.08), hi: tint('green', 'lime', 0.85, 'cream', 0.32) },
  plum: { lo: mixTone('pine', 'plum', 0.55), mid: tint('forest', 'plum', 0.6, 'orchid', 0.14), hi: tint('plum', 'orchid', 0.55, 'sand', 0.22) },
  rowan: { lo: mixTone('pine', 'forest', 0.9), mid: tint('forest', 'green', 0.85, 'gold', 0.03), hi: tint('green', 'lime', 0.45, 'gold', 0.05) },
  blossom: { lo: mixTone('orchid', 'rose', 0.35), mid: tint('rose', 'white', 0.35, 'orchid', 0.12), hi: mixTone('rose', 'white', 0.78) },
  willow: { lo: tint('forest', 'green', 0.75, 'steel', 0.06), mid: tint('green', 'lime', 0.4, 'silver', 0.08), hi: tint('green', 'lime', 0.8, 'cream', 0.14) },
  bush: { lo: mixTone('pine', 'forest', 0.7), mid: mixTone('forest', 'green', 0.75), hi: mixTone('green', 'lime', 0.4) },
  fern: { lo: mixTone('pine', 'forest', 0.8), mid: mixTone('forest', 'green', 0.85), hi: mixTone('green', 'lime', 0.25) },
};
/** Browns with the red taken out: living bark is grey-brown. */
const barkTone = (a: PaletteName, b: PaletteName, t: number, grey: number): Tone => mixTone(a, b, t).clone().lerp(mixTone('slate', 'tan', 0.45), grey).lerp(mixTone('forest', 'oak', 0.45), 0.2);
/** Bark, dark (foot, gaps) to light. Greyer than the wood of furniture: a living tree is not a plank. */
export interface BarkTone { lo: Tone; hi: Tone; cut: Tone; ring: Tone }
export const BARK: Readonly<Record<'oak' | 'pine' | 'birch' | 'fruit' | 'willow', BarkTone>> = {
  oak: { lo: barkTone('walnut', 'outline', 0.45, 0.25), hi: barkTone('walnut', 'tan', 0.5, 0.42), cut: mixTone('tan', 'cream', 0.6), ring: mixTone('oak', 'tan', 0.6) },
  pine: { lo: barkTone('walnut', 'outline', 0.5, 0.15), hi: barkTone('walnut', 'oak', 0.5, 0.25), cut: mixTone('tan', 'cream', 0.5), ring: mixTone('oak', 'tan', 0.5) },
  fruit: { lo: barkTone('walnut', 'outline', 0.3, 0.1), hi: barkTone('walnut', 'clay', 0.5, 0.2), cut: mixTone('tan', 'cream', 0.6), ring: mixTone('oak', 'tan', 0.6) },
  willow: { lo: barkTone('walnut', 'outline', 0.4, 0.5), hi: barkTone('walnut', 'tan', 0.5, 0.75), cut: mixTone('tan', 'cream', 0.6), ring: mixTone('oak', 'tan', 0.6) },
  birch: { lo: mixTone('steel', 'silver', 0.35), hi: mixTone('silver', 'white', 0.75), cut: mixTone('cream', 'white', 0.3), ring: mixTone('sand', 'cream', 0.4) },
};
export const BIRCH_MARK = mixTone('slate', 'dusk', 0.6);
export const PEBBLE: readonly [Tone, Tone] = [mixTone('slate', 'steel', 0.35), mixTone('steel', 'silver', 0.45)];

/** Which way a bunch's side faces there: a flower lies flat on it. */
export function bunchOut(b: Bunch, a: number, up: number): V {
  const k = Math.sqrt(1 - up * up) / b.r;
  return [Math.cos(a) * k, up / b.h, Math.sin(a) * k];
}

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

const WHITE = new THREE.Color(1, 1, 1);

/** One rounded lump of a crown: its middle, half width and half height. */
export interface Bunch {
  x: number; y: number; z: number; r: number; h: number;
  /** Sides (default 6). */
  n?: number;
  /** 1 = a flat lump (22 triangles at 6 sides, open 16), 2 = a full one with a belly (34, open 28). */
  rows?: 1 | 2;
  /** Its own leaf colour (default: the crown's). */
  tone?: LeafTone;
}
export interface CrownOpts {
  seed?: number;
  /** Everything times this. */
  s?: number;
  /** Leave the undersides open (baked places whose camera never looks up). */
  open?: boolean;
  /** Snow on the tops (0..1). */
  snow?: number;
}
/** `count` bunches in a ring of radius R round (0, y, 0), each a little different: one tier of a crown. */
export function tier(count: number, R: number, y: number, r: number, h: number, turn = 0, rows: 1 | 2 = 2, n = 6): Bunch[] {
  return Array.from({ length: count }, (_v, i) => {
    const d = (k: number): number => dent(i, Math.round((R + y) * 50), k) - 0.5;
    const a = ((i + d(1) * 0.3) / count) * Math.PI * 2 + turn;
    const rr = R * (1 + d(2) * 0.24);
    const k = 1 + d(3) * 0.24;
    return { x: Math.cos(a) * rr, y: y + d(4) * h * 0.5, z: Math.sin(a) * rr, r: r * k, h: h * k, rows, n };
  });
}

/** Rings of one bunch: [radius, height (of h), share of the leaf tone: 1 light .. 0 dark, half a side turned]. */
const LUMP = {
  1: [[0.68, 0.7, 0.58], [1, -0.08, 0.26]],
  2: [[0.66, 0.74, 0.6], [1, 0.12, 0.44], [0.84, -0.5, 0.14]],
} as const;

/**
 * A crown out of leaf bunches round the trunk's line at (0, 0, 0). Side bunches lean outward so their light tops show from the side, low
 * ones are darker than high ones, and a corner that touches another bunch is darker still. A face inside another bunch is left out.
 */
export function crown(out: Soup, list: readonly Bunch[], tone: LeafTone, o: CrownOpts = {}): void {
  const s = o.s ?? 1;
  const seed = o.seed ?? 1;
  const snow = o.snow ?? 0;
  const ys = list.map((b) => b.y);
  const [y0, y1] = [Math.min(...ys), Math.max(...ys)];
  const cx = list.reduce((k, b) => k + b.x, 0) / list.length;
  const cz = list.reduce((k, b) => k + b.z, 0) / list.length;
  const lumps = list.map((b, i) => {
    const n = b.n ?? 6;
    const [dx, dz] = [b.x - cx, b.z - cz];
    const far = Math.hypot(dx, dz);
    const lean = Math.min(0.42, (far / b.r) * 0.32) * (o.open ? 0.7 : 1);
    const [ux, uz] = far > 0.01 ? [dx / far, dz / far] : [1, 0];
    const [cl, sl] = [Math.cos(lean), Math.sin(lean)];
    const mid: V = [b.x * s, b.y * s, b.z * s];
    const at = (a: number, rr: number, h: number): V => {
      const [px, py, pz] = [Math.cos(a) * rr * b.r, h * b.h, Math.sin(a) * rr * b.r];
      // Lean the lump over toward (ux, uz).
      const along = px * ux + pz * uz;
      const [na, ny] = [along * cl + py * sl, py * cl - along * sl];
      return [mid[0] + (px + (na - along) * ux) * s, mid[1] + ny * s, mid[2] + (pz + (na - along) * uz) * s];
    };
    const yaw = dent(i, seed, 9) * Math.PI * 2;
    const count = LUMP[b.rows ?? 2].length;
    const rings = LUMP[b.rows ?? 2].map(([rr, h], j) => Array.from({ length: n }, (_v, k): V => {
      const w = dent(k, seed + i * 5, j + 1);
      // SOFT CLUMPS (24 Dec, model sheet v3-bomen): every other corner of the light cap and of the lowest rim stands out and hangs a
      // little, so both end in round lobes; the normals run round (soft below), so a clump reads as one soft lump, not as a cut stone.
      const rim = j === count - 1;
      const lobe = k % 2 ? -1 : 1;
      return at(((k + (j % 2) * 0.5) / n) * Math.PI * 2 + yaw, rr * (0.95 + 0.1 * w) * (1 + lobe * (j === 0 ? 0.12 : rim ? 0.08 : 0)), h + (j ? (w - 0.5) * 0.1 : 0) - (j === 0 ? lobe * 0.1 : rim ? lobe * 0.12 : 0));
    }));
    const faces: [V, V, V, number, number, number][] = [];
    const top = rings[0]!;
    // The light domed cap (1 = the cap colour).
    const peak = at(0, 0, 1.04);
    for (let k = 0; k < n; k++) faces.push([peak, top[k]!, top[(k + 1) % n]!, 1, 0.9, 0.9]);
    const light = LUMP[b.rows ?? 2].map((r) => r[2]);
    for (let j = 0; j + 1 < rings.length; j++) {
      const [a, c, la, lc] = [rings[j]!, rings[j + 1]!, light[j]!, light[j + 1]!];
      for (let k = 0; k < n; k++) {
        const m = (k + 1) % n;
        // Every other ring stands half a side further.
        if (j % 2 === 0) faces.push([a[k]!, a[m]!, c[k]!, la, la, lc], [a[m]!, c[k]!, c[m]!, la, lc, lc]);
        else faces.push([a[k]!, a[m]!, c[m]!, la, la, lc], [a[k]!, c[k]!, c[m]!, la, lc, lc]);
      }
    }
    const planes = (list2: typeof faces): [V, number][] => list2.map(([p, q, r]) => {
      ea.set(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
      eb.set(r[0] - p[0], r[1] - p[1], r[2] - p[2]);
      fn.crossVectors(ea, eb).normalize();
      const d = fn.x * (p[0] - mid[0]) + fn.y * (p[1] - mid[1]) + fn.z * (p[2] - mid[2]);
      return d < 0 ? [[-fn.x, -fn.y, -fn.z], -d] : [[fn.x, fn.y, fn.z], d];
    });
    const last = rings[rings.length - 1]!;
    const foot = at(0, 0, b.rows === 1 ? -0.62 : -0.86);
    const under: typeof faces = last.map((p, k) => [p, last[(k + 1) % n]!, foot, light[light.length - 1]!, light[light.length - 1]!, 0]);
    // What counts as inside: the closed lump, or for an open one everything above its rim.
    const walls = planes([...faces, ...under]);
    if (!o.open) faces.push(...under);
    return { b, i, mid, faces, walls };
  });
  const inside = (p: V, l: (typeof lumps)[number]): boolean => l.walls.every(([m, d]) => m[0] * (p[0] - l.mid[0]) + m[1] * (p[1] - l.mid[1]) + m[2] * (p[2] - l.mid[2]) < d - 1e-4);
  /** 0 = free, 1 = deep in the crease against another bunch. */
  const crease = (p: V, me: (typeof lumps)[number]): number => {
    let k = 0;
    for (const l of lumps) {
      if (l === me) continue;
      const d = Math.hypot((p[0] - l.mid[0]) / (l.b.r * s), (p[1] - l.mid[1]) / (l.b.h * s), (p[2] - l.mid[2]) / (l.b.r * s));
      // Under a bunch is darker than beside or on top of it.
      const above = l.mid[1] - p[1] > 0 ? 1 : 0.45;
      k = Math.max(k, Math.min(1, Math.max(0, (1.32 - d) / 0.55)) * above);
    }
    return k;
  };
  for (const me of lumps) {
    const t = me.b.tone ?? tone;
    const level = y1 > y0 ? (me.b.y - y0) / (y1 - y0) : 1;
    const own = (dent(me.i, seed, 4) - 0.5) * 0.22 - (1 - level) * 0.2;
    const paint = (p: V, light: number): Tone => {
      const cap = light >= 0.9;
      const k = Math.max(0, Math.min(1, light + own - crease(p, me) * (cap ? 0.25 : 0.45)));
      const c = mixed(t, k);
      return snow > 0 ? c.lerp(WHITE, snow * (cap ? 1 : light > 0.6 ? 0.7 : 0)) : c;
    };
    for (const [a, b, c, la, lb, lc] of me.faces) {
      if (lumps.some((l) => l !== me && inside(a, l) && inside(b, l) && inside(c, l))) continue;
      facet(out, a, b, c, paint(a, la), paint(b, lb), paint(c, lc), me.mid, 0.86);
    }
  }
}
/** A point on the outside of a bunch: `a` round it, `up` -1..1, `reach` 1 = its very corners. Fruit and blooms sit there. */
export function onBunch(b: Bunch, a: number, up: number, s = 1, reach = 0.93): V {
  const k = Math.sqrt(1 - up * up) * reach;
  return [(b.x + Math.cos(a) * k * b.r) * s, (b.y + up * reach * b.h) * s, (b.z + Math.sin(a) * k * b.r) * s];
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
      const f = i === 0 && o.roots ? (k % 2 ? 0.92 : 1 + o.roots * 0.6) : 1;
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
      if (b[3] <= 0.001) facet(out, lo[k]!, lo[m]!, hi[0]!, c0, c0, c1, mid, 0.7);
      else {
        facet(out, lo[k]!, lo[m]!, hi[m]!, c0, c0, c1, mid, 0.7);
        facet(out, lo[k]!, hi[m]!, hi[k]!, c0, c1, c1, mid, 0.7);
      }
    }
    lo = hi;
  }
  if (!o.cap) return;
  const e = L[L.length - 1]!;
  const c: V = [x + e[0], y + e[1], z + e[2]];
  for (let k = 0; k < n; k++) facet(out, c, lo[k]!, lo[(k + 1) % n]!, bark.ring, bark.cut, bark.cut, [c[0], c[1] - 1, c[2]], 0);
}

/**
 * One shelf of a pine: a thick round skirt with a scalloped rim that hangs a little, light on its shoulder and dark below. n is even.
 * Triangles: 4n (open 3n); `full` = a bent shoulder, 2n more.
 */
export function pineSkirt(out: Soup, x: number, y: number, z: number, r: number, h: number, n: number, turn: number, tone: LeafTone, seed: number, open = false, snow = 0, full = false): void {
  const at = (k: number, rr: number, yy: number): V => {
    const a = (k / n) * Math.PI * 2 + turn;
    return [x + Math.cos(a) * rr, y + yy, z + Math.sin(a) * rr];
  };
  const mid: V = [x, y + h * 0.15, z];
  const cold = (c: Tone, k: number): Tone => (snow ? c.clone().lerp(WHITE, snow * k) : c);
  const top = at(0, 0, h);
  // Every other corner is the end of a bough: further out and lower.
  const rim = (k: number): V => (k % 2 ? at(k, r * 0.84, h * 0.15) : at(k, r * (1 + 0.08 * dent(k % n, seed, 3)), -h * 0.04));
  const low = (k: number): V => (k % 2 ? at(k, r * 0.76, h * 0.02) : at(k, r * 0.9, -h * 0.2));
  const bend = (k: number): V => at(k, r * (k % 2 ? 0.52 : 0.58), h * 0.46);
  const under: V = [x, y + h * 2, z];
  const inner = at(0, 0, h * 0.05);
  const [cap, mids, gap, deep] = [cold(tone.hi, 1), cold(tone.mid.clone().lerp(tone.hi, 0.35), 0.5), cold(tone.mid, 0.6), tone.lo.clone().lerp(tone.mid, 0.25)];
  for (let k = 0; k < n; k++) {
    const m = k + 1;
    const [ck, cm] = k % 2 ? [gap, mids] : [mids, gap];
    if (full) {
      facet(out, top, bend(k), bend(m), cap, cap, cap, mid, 0.65);
      facet(out, bend(k), rim(k), rim(m), cap, ck, cm, mid, 0.65);
      facet(out, bend(k), rim(m), bend(m), cap, cm, cap, mid, 0.65);
    } else facet(out, top, rim(k), rim(m), cap, ck, cm, mid, 0.65);
    facet(out, rim(k), low(k), low(m), gap, deep, deep, mid, 0.6);
    facet(out, rim(k), low(m), rim(m), gap, deep, gap, mid, 0.6);
    if (!open) facet(out, inner, low(k), low(m), tone.lo, tone.lo, tone.lo, under, 0);
  }
}

/** A hanging lock of a willow: a fat rounded band that comes over the shoulder at height y and falls `len`, blunt at the end. 28 triangles. */
export function strand(out: Soup, x: number, y: number, z: number, a: number, len: number, w: number, out0: number, tone: LeafTone): void {
  const [c, s] = [Math.cos(a), Math.sin(a)];
  const at = (side: number, o: number, yy: number): V => [x + c * o - s * side, y + yy, z + s * o + c * side];
  // Rows from the shoulder to the blunt end: height, half width, how far out, thickness.
  const t = w * 0.42;
  const outs = [0, 0.75, 1, 0.96].map((k) => k * out0);
  const rows = ([[0.12, w * 0.3, 0, t * 0.7], [-0.16, w * 0.5, out0 * 0.75, t], [-0.86, w * 0.46, out0, t], [-1, w * 0.24, out0 * 0.96, t * 0.5]] as const).map(([h, hw, o, d]) =>
    [at(-hw, o - d * 0.5, h * len), at(-hw * 0.5, o + d * 0.5, h * len), at(hw * 0.5, o + d * 0.5, h * len), at(hw, o - d * 0.5, h * len)] as const);
  const col = [mixed(tone, 0.8), mixed(tone, 0.62), mixed(tone, 0.8), mixed(tone, 1)];
  const side = [0.62, 1, 0.8, 0.5];
  for (let i = 0; i + 1 < rows.length; i++) {
    const [p, q] = [rows[i]!, rows[i + 1]!];
    const mid: V = at(0, (outs[i]! + outs[i + 1]!) / 2, ((rows[i]![0][1] + q[0][1]) / 2 - y));
    for (let k = 0; k < 4; k++) {
      const m = (k + 1) % 4;
      const [ca, cb] = k === 3 ? [tone.lo, tone.lo] : [col[i]!.clone().lerp(tone.lo, 0.45 * (1 - side[k]!)), col[i + 1]!.clone().lerp(tone.lo, 0.45 * (1 - side[k]!))];
      facet(out, p[k]!, p[m]!, q[m]!, ca, ca, cb, mid, 0.7);
      facet(out, p[k]!, q[m]!, q[k]!, ca, cb, cb, mid, 0.7);
    }
  }
  const [first, e] = [rows[0]!, rows[3]!];
  const below: V = [first[0][0], y - 1, first[0][2]];
  facet(out, first[0], first[1], first[2], tone.mid, tone.mid, tone.mid, below, 0);
  facet(out, first[0], first[2], first[3], tone.mid, tone.mid, tone.mid, below, 0);
  const above: V = [e[0][0], y + 1, e[0][2]];
  facet(out, e[0], e[1], e[2], tone.lo, tone.lo, tone.lo, above, 0);
  facet(out, e[0], e[2], e[3], tone.lo, tone.lo, tone.lo, above, 0);
}
/** A leaf tone from dark (0) to light (1). */
function mixed(t: LeafTone, k: number): Tone {
  return k > 0.5 ? t.mid.clone().lerp(t.hi, (k - 0.5) * 2) : t.lo.clone().lerp(t.mid, k * 2);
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
    if (!one) skin([[p, cp], [r, cr], [q, cq]], 0.002);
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
    crown(out, [{ x: x + Math.cos(a) * r * 1.2, y: y + r * 0.1, z: z + Math.sin(a) * r * 1.2, r: r * s, h: r * s * 0.7, n: 5, rows: 1 }], LEAF.bush, { seed, open: true });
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
