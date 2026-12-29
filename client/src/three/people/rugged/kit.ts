// THE REUSABLE PARTS of the detailed clothes (rugged/wardrobe.ts and the batches after it): shades, torn and folded hems, patches, buckles,
// ropes and tapered tubes, straps, belts, sleeves, coats, capes, collars, and (bottom) painted surfaces, bells, dagged hems and fins.
import * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import type { BlockyBuilder } from '../blocky/builder.ts';
import type { BoneName } from '../rig3d.ts';
import { button, raised, ringAt, ringPoint, sew, shell, type Paint, type Ring } from '../blocky/clothKit.ts';
import { bodyRings, capeCz, floorY, SIDES, sideOf } from '../blocky/garments.ts';
import { hex as paletteHex } from '../../kit.ts';
import { indexed } from './fast.ts';
import type { DetailName } from './detail.ts';

type F = BlockyBuilder;
export const PI = Math.PI;
export const TAU = PI * 2;
export const M = 'metal' as const;

// ---------- shades ----------
export const HIDE = '#7a4a2b';
export const HIDE_DARK = '#4f301f';
export const HIDE_RED = '#74352a';
export const LINEN = '#d9cdb2';
/** Unbleached linen: white sleeves looked pale and cold in the candlelit tavern, and the roadworn jerkin is what everybody starts in. */
export const WHEAT = '#e6c49a';
export const ROPE = '#c9a873';
export const IRON = '#9aa3b2';
export const BRASS = '#d9a441';
export const SOOT = '#4a3a31';

/** Draws with one shade of its own. */
export const tint = (f: F, hex: string, draw: () => void): void => {
  const from = f.pieces.length;
  draw();
  for (const p of f.pieces.slice(from)) p.hex ??= hex;
};

/** A steady 0..1 per number. */
export const rnd = (n: number, seed: number): number => {
  const v = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
/** A torn hem: teeth of cloth, some long, some short. `n` = teeth round (the shell needs 2n columns). */
export const torn = (n: number, amp: number, seed: number, waves = 0, wave = 0) => (th: number): { dy: number; k: number; sh: number } => {
  const i = Math.round((((th / TAU) % 1) + 1) * n * 2);
  const c = waves ? Math.cos(th * waves) : 0;
  return { dy: i % 2 ? -amp * (0.35 + 0.65 * rnd(i % (n * 2), seed)) : amp * 0.3 * rnd(i % (n * 2), seed + 1), k: 1 + wave * c, sh: 1 - Math.min(0.34, wave * 4) * (waves ? 0.5 - 0.5 * c : 0) };
};
/** Soft folds round a hem without tearing it. */
export const folds = (n: number, wave: number, turn = 0) => (th: number): { k: number; sh: number } => {
  const c = Math.cos(th * n + turn);
  return { k: 1 + wave * c, sh: 1 - Math.min(0.34, wave * 4) * (0.5 - 0.5 * c) };
};

// ---------- small things ----------
/** A stitched patch. */
export const mend = (f: F, bone: BoneName, r: readonly Ring[], hex: string, x: number, y: number, w: number, h: number, rz = 0, dir: 1 | -1 = 1): void =>
  f.as('patch', () => tint(f, hex, () => sew(f, bone, r, raised([[-w / 2, -h / 2], [w / 2, -h * 0.46], [w * 0.47, h / 2], [-w * 0.48, h * 0.47]], 0.008, 0.002, 0.9), 'tan', x, y, { rz, dir, out: 0.003 })));
/** A stitched patch that follows folded cloth: a strip of the shell itself, a hair over it. */
export const foldMend = (f: F, bone: BoneName, r: readonly Ring[], hex: string, th: number, half: number, y0: number, y1: number, at: Ring['at']): void => {
  const q = (y: number): Ring => { const a = ringAt(r, y); return { ...a, y, rx: a.rx + 0.008, rz: a.rz + 0.008, at }; };
  f.as('patch', () => tint(f, hex, () => shell(f, bone, [q(y0), q(y1)], 'tan', { cols: 10, keep: true, arc: () => [th - half, th + half] })));
};
/** An iron buckle: a square frame with a tongue over it, in one piece facing +z (no back: it lies on the strap). */
const buckles = new Map<string, THREE.BufferGeometry>();
export function buckleGeo(w: number, h: number, t: number): THREE.BufferGeometry {
  const key = `${w}:${h}:${t}`;
  let g = buckles.get(key);
  if (g) return g;
  const pos: number[] = [];
  const nor: number[] = [];
  type P3 = readonly [number, number, number];
  const quad = (a: P3, b: P3, c: P3, d: P3, n: P3): void => { for (const v of [a, b, c, a, c, d]) { pos.push(...v); nor.push(...n); } };
  const z = t * 0.9;
  const S = [[1, 0], [0, 1], [-1, 0], [0, -1]] as const;
  for (const [x, y] of S) {
    // one side of the frame: its face, its outer and its inner edge, all leaning a little into each other (the worn rim)
    const at = (k: number, e: number, zz: number): P3 => { const [a, b] = [w / 2 - e, h / 2 - e]; return [x ? x * a : -y * a * k, y ? y * b : x * b * k, zz]; };
    quad(at(-1, 0, 0), at(1, 0, 0), at(1, t * 0.3, z), at(-1, t * 0.3, z), [x * 0.8, y * 0.8, 0.6]);
    quad(at(-1, t * 0.3, z), at(1, t * 0.3, z), at(1, t, z), at(-1, t, z), [x * 0.15, y * 0.15, 0.98]);
    quad(at(-1, t, z), at(1, t, z), at(1, t, 0), at(-1, t, 0), [-x, -y, 0]);
  }
  const [x0, x1, y1, z1] = [-w * 0.17, w * 0.45, t * 0.4, t * 1.4];
  quad([x0, -y1, z1], [x1, -y1, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1]);
  quad([x0, y1, z1], [x1, y1, z1], [x1, y1, 0], [x0, y1, 0], [0, 1, 0]);
  quad([x0, -y1, 0], [x1, -y1, 0], [x1, -y1, z1], [x0, -y1, z1], [0, -1, 0]);
  g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  buckles.set(key, g);
  return g;
}
/** A buckle at a point, facing along n. */
export const buckle = (f: F, bone: BoneName, p: THREE.Vector3, n: THREE.Vector3, w: number, h: number, t = 0.016, hex = IRON): void =>
  tint(f, hex, () => f.add(bone, buckleGeo(w, h, t), 'silver', p.x, p.y, p.z, { ry: Math.atan2(n.x, n.z), kind: M }));
export type Point = readonly [number, number, number];
/** A round cord along points, its corners shared. `sides` round it; with `out` (which way is off the body, per point of its run 0..1) it is
 *  a ridge of two faces instead: it lies on the cloth and its underside is never seen. `size` = one turn of the twist. */
export function cordGeo(pts: readonly Point[], thick: number | ((t: number) => number), o: { closed?: boolean; seg: number; sides?: number; out?: (t: number) => Point; size?: number; wide?: number; shade?: (t: number, a: number) => number }): THREE.BufferGeometry {
  const R = typeof thick === 'number' ? (): number => thick : thick;
  const r = R(0.4);
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), o.closed);
  const n = o.seg;
  const at = Array.from({ length: n + 1 }, (_, i) => curve.getPoint(o.closed && i === n ? 0 : i / n));
  const len = at.reduce((l, p, i) => (i ? l + p.distanceTo(at[i - 1]!) : 0), 0);
  const turns = Math.max(1, Math.round(len / (o.size ?? 0.11 * (r / 0.016))));
  const T = at.map((_, i) => new THREE.Vector3().subVectors(at[i < n ? i + 1 : o.closed ? 1 : n]!, at[i > 0 ? i - 1 : o.closed ? n - 1 : 0]!).normalize());
  const N: THREE.Vector3[] = [];
  let run = Math.abs(T[0]!.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(0, 0, 1);
  for (let i = 0; i <= n; i++) {
    if (o.out) run = new THREE.Vector3(...o.out(i / n));
    N.push((run = run.clone().addScaledVector(T[i]!, -run.dot(T[i]!)).normalize()));
  }
  const B = new THREE.Vector3();
  // a closed cord comes back to its first corners: what it turned on the way is spread over its length
  const slip = o.closed && !o.out ? Math.atan2(B.crossVectors(T[0]!, N[0]!).dot(N[n]!), N[0]!.dot(N[n]!)) : 0;
  const sides = o.out ? 2 : o.sides ?? 4;
  const [pos, nor, col, flat, index]: number[][] = [[], [], [], [], []] as number[][];
  for (let i = 0; i <= n; i++) {
    B.crossVectors(T[i]!, N[i]!);
    for (let k = 0; k <= sides; k++) {
      const a = o.out ? (1 - k) * -1.75 : (k / sides) * TAU - (slip * i) / n;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const m = [N[i]!.x * c + B.x * s, N[i]!.y * c + B.y * s, N[i]!.z * c + B.z * s] as const;
      const q = R(i / n);
      const e = (o.wide ?? 1) - 1; // an oval cord: wider across than it is high
      pos!.push(at[i]!.x + (m[0] + B.x * s * e) * q, at[i]!.y + (m[1] + B.y * s * e) * q, at[i]!.z + (m[2] + B.z * s * e) * q);
      nor!.push(...m);
      const shade = o.shade ? o.shade(i / n, a) : o.out && k !== 1 ? 0.72 : 1;
      col!.push(shade, shade, shade);
      flat!.push((i / n) * turns, k / sides);
      if (i < n && k < sides) { const q = i * (sides + 1) + k; index!.push(q, q + 1, q + sides + 1, q + 1, q + sides + 2, q + sides + 1); }
    }
  }
  return indexed(pos!, nor!, col!, flat!, index!);
}
/** A rope along points. */
export function rope(f: F, bone: BoneName, pts: readonly Point[], r = 0.013, hex = ROPE, closed = false, seg = 0, out?: (t: number) => Point): void {
  const n = seg || pts.length * 3;
  const far = f.lean < 0.7; // a doll of the town, seen small: half the steps
  f.as('rope', () => tint(f, hex, () => f.add(bone, cordGeo(pts, r, { closed, seg: far ? Math.max(3, Math.ceil(n / 2)) : n, sides: far || r < 0.014 ? 3 : 4, out }), 'tan', 0, 0, 0)));
}
/** A strap round a tube of rings between two heights, with a sewn edge. */
export function strap(f: F, bone: BoneName, r: readonly Ring[], y: number, h: number, out: number, hex: string, bone2?: BoneName): Ring[] {
  const q = (yy: number, g: number, sh = 1): Ring => {
    const a = ringAt(r, yy);
    return { ...a, y: yy, rx: a.rx + g, rz: a.rz + g, sh };
  };
  const b = [q(y + h / 2, -0.004, 0.6), q(y + h / 2, out), q(y - h / 2, out), q(y - h / 2, -0.004, 0.5)];
  f.as('leather', () => tint(f, hex, () => shell(f, bone, b, 'walnut', { cols: 12, turn: 0.5, bone2, keep: true, tex: (j) => (j === 1 ? 'strap' : null) })));
  return b;
}
/** A wide belt with an iron buckle. */
export function girdle(f: F, y: number, h: number, grow: number, hex: string, metal = IRON): Ring[] {
  f.belted = true;
  const W = f.P.torsoW / 2 + grow;
  const D = f.P.torsoD / 2 + grow;
  const r: Ring[] = [
    { y: y + h / 2, rx: W - 0.02, rz: D - 0.02, sh: 0.6 },
    { y: y + h / 2, rx: W, rz: D },
    { y: y - h / 2, rx: W + 0.002, rz: D + 0.002, sh: 0.92 },
    { y: y - h / 2, rx: W - 0.02, rz: D - 0.02, sh: 0.45 },
  ];
  f.as('leather', () => tint(f, hex, () => shell(f, 'chest', r, 'walnut', { cols: 18, turn: 0.5, keep: true, tex: (j) => (j === 1 ? 'strap' : null) })));
  buckle(f, 'chest', new THREE.Vector3(0, y, D + 0.004), new THREE.Vector3(0, 0, 1), h * 1.45, h * 1.25, 0.018, metal);
  return r;
}
/** Sleeves from the shoulder to a cuff at `end` (share of the forearm), over bare arms. */
export function sleeves(f: F, dye: Paint | ((s: 'L' | 'R') => Paint), o: { end?: number; puff?: number; wide?: number; tex: DetailName; hem?: DetailName | null; skin: PaletteName; tear?: number; gather?: boolean }): Record<'L' | 'R', Ring[]> {
  const a = f.P.armW / 2 + (o.wide ?? 0.004);
  const u = f.P.upper;
  const y1 = -(u + f.P.fore * (o.end ?? 0.62));
  const p = o.puff ?? 0.016;
  const out = {} as Record<'L' | 'R', Ring[]>;
  for (const s of SIDES) {
    const c = typeof dye === 'function' ? dye(s) : dye;
    const sx = sideOf(s);
    const at = o.tear ? torn(6, o.tear, sx + 3) : undefined;
    // the bare wrist between cuff and mitten: the arm inside the sleeve is never seen
    const wr = -(u + f.P.fore);
    const b = f.P.armW / 2;
    f.bare(() => shell(f, `arm${s}`, [{ y: y1 + 0.03, rx: b - 0.004, rz: b, w: 1 }, { y: wr + 0.012, rx: b - 0.002, rz: b + 0.002, w: 1 }], o.skin, { cols: 8, turn: 0.5, bone2: `fore${s}` }));
    const r: Ring[] = [
      { y: 0.07, rx: a * 0.52, rz: a * 0.62, x: -sx * 0.026, sh: 0.94 },
      { y: 0.018, rx: a * 1.0, rz: a * 1.08, x: -sx * 0.004 },
      { y: -u * 0.5, rx: a + 0.008 + p * 0.5, rz: a + 0.012 + p * 0.5, w: 0.06 },
      { y: -u * 0.92, rx: a + 0.004 + p * 0.7, rz: a + 0.008 + p * 0.7, w: 0.5, sh: 0.9 },
      ...(o.gather
        ? [{ y: y1 + 0.075, rx: a + 0.01 + p * 1.25, rz: a + 0.014 + p * 1.25, w: 0.9, at: folds(6, 0.02) }, { y: y1 + 0.044, rx: a + 0.002, rz: a + 0.006, w: 1, sh: 0.78 }, { y: y1, rx: a + 0.004, rz: a + 0.008, w: 1, sh: 0.95 }]
        : [{ y: y1 + 0.052, rx: a + 0.008 + p, rz: a + 0.012 + p, w: 0.94, sh: 1 }, { y: y1, rx: a + 0.012 + p, rz: a + 0.016 + p, w: 1, sh: 0.92, at }]),
      { y: y1 + 0.004, rx: a - 0.02, rz: a - 0.02, w: 1, sh: 0.35, at },
    ];
    f.as(o.tex, () => shell(f, `arm${s}`, r, c, { cols: 12, turn: o.tear || o.gather ? 0 : 0.5, bone2: `fore${s}`, keep: true, tex: (j) => (o.hem !== null && j === r.length - 3 ? o.hem ?? 'hem' : null) }));
    out[s] = r;
  }
  return out;
}
/** An open coat or jerkin body: the front edges stand `gap(y)` apart; a hem strip runs round the bottom. */
export function openBody(f: F, c: Paint, o: { tex: DetailName; hem?: DetailName; grow: number; low: number; gaps: readonly number[]; lining: string; flare?: number }): Ring[] {
  const h = f.P.torsoH;
  const r0 = bodyRings(f, { grow: o.grow, low: o.low, flare: o.flare ?? 0.01 });
  const at = (y: number, sh = 1): Ring => ({ ...ringAt(r0, y), y, sh });
  const r = [{ ...r0[0]!, sh: 0.8 }, { ...r0[1]!, sh: 1 }, at(h * 0.72), at(h * 0.4), at(o.low + 0.04), at(o.low + 0.001, 0.94)];
  f.as(o.tex, () => shell(f, 'chest', r, c, {
    ts: f.lean < 0.7 ? [0, 0.09, 0.25, 0.4, 0.5, 0.6, 0.75, 0.91, 1] : [0, 0.03, 0.09, 0.17, 0.25, 0.33, 0.42, 0.5, 0.58, 0.67, 0.75, 0.83, 0.91, 0.97, 1],
    arc: (j) => [o.gaps[j]!, TAU - o.gaps[j]!],
    lip: [0.94, 0.03],
    tex: (j) => (j === 4 ? o.hem ?? 'hem' : null),
  }));
  return r;
}
/** The shirt that shows between the edges. */
export function front(f: F, c: Paint, tex: DetailName, low = -0.03, half = 1): Ring[] {
  const r = bodyRings(f, { grow: 0.002, low });
  f.as(tex, () => shell(f, 'chest', r.slice(0, 5), c, { cols: 8, arc: () => [-half, half], keep: true }));
  return r;
}
/** The lower half of a coat, on the skirt bone (it sways and lies over the lap): `up` = its hem over the floor, `gap` = open in front. */
export function skirts(f: F, c: Paint, o: { up: number; out: number; tex: DetailName; hem?: DetailName | null; gap?: number; grow?: number; top?: number; cols?: number; tear?: number; seed?: number; waves?: number; wave?: number; arc?: readonly [number, number]; lining?: Paint }): Ring[] {
  const W = f.P.torsoW / 2 + (o.grow ?? 0.012);
  const D = f.P.torsoD / 2 + (o.grow ?? 0.012);
  const y0 = o.top ?? 0.055;
  const y1 = floorY(f) + o.up;
  const H = y0 - y1;
  const cols = o.cols ?? 28;
  const [waves, wave] = [o.waves ?? 7, o.wave ?? 0.035];
  const edge = o.tear ? torn(cols / 2, o.tear, o.seed ?? 5, waves, wave) : folds(waves, wave);
  const mid = folds(waves, wave * 0.55);
  const q = (k: number, sh = 1, at?: Ring['at']): Ring => ({ y: y0 - H * k, rx: W + o.out * k ** 1.25, rz: D + o.out * 0.85 * k ** 1.15, sh, at });
  const strip = Math.min(0.34, 0.045 / H);
  const r = [q(0, 0.72), q(0.5, 1, mid), q(1 - strip, 1, folds(waves, wave * 0.9)), q(1, 0.92, edge)];
  const g = o.gap ?? 0;
  const arc = o.arc ? () => o.arc! : g ? (j: number): readonly [number, number] => [g * (1 + j * 0.16), TAU - g * (1 + j * 0.16)] : undefined;
  f.as(o.tex, () => shell(f, 'skirt', r, c, { cols, arc, turn: arc ? 0 : 0.5, keep: true, tex: (j) => (j === 2 && o.hem !== null ? o.hem ?? 'hem' : null) }));
  // the inside, only seen from below: half the columns, inside the deepest fold
  const inn = [r[3]!, r[0]!].map((s, i): Ring => ({ ...s, y: s.y + (i ? 0 : o.tear ?? 0), rx: s.rx * (i ? 1 : 1 - wave) - 0.014, rz: s.rz * (i ? 1 : 1 - wave) - 0.014, at: undefined, sh: i ? 0.22 : 0.42 }));
  f.as(o.tex, () => shell(f, 'skirt', inn, o.lining ?? c, { cols: Math.ceil(cols / 2), arc, turn: arc ? 0 : 0.5, keep: true }));
  f.hemFront = Math.max(f.hemFront ?? 0, D + o.out);
  return r;
}
/** Cloth wound round the neck: soft rolls, one over the other. */
export function rolls(f: F, c: Paint, tex: DetailName, o: { n?: number; out?: number; y?: number; dip?: number } = {}): void {
  const h = f.P.torsoH + (o.y ?? 0);
  const n = o.n ?? 2;
  for (let i = 0; i < n; i++) {
    const g = (o.out ?? 0.03) * (1 + i * 0.7);
    const y = h - 0.012 - i * 0.042;
    const dip = (o.dip ?? 0.03) * (1 + i * 0.5);
    const at = (th: number): { dy: number; k: number; sh: number } => ({ dy: -dip * Math.max(0, Math.cos(th)) - 0.008 * Math.sin(th * 3 + i * 2), k: 1 + 0.03 * Math.cos(th * 5 + i), sh: 0.93 + 0.07 * Math.cos(th * 6 + i * 2) });
    const R = (dy: number, out: number, sh: number): Ring => ({ y: y + dy, rx: 0.17 + g + out, rz: 0.145 + g + out, sh, at, e: 0.8 });
    f.as(tex, () => shell(f, 'chest', [...(i ? [] : [R(0.03, -0.045, 0.6)]), R(0.034, -0.014, 0.95), R(0.008, 0.025, 1), R(-0.022, 0.018, 0.9), R(-0.034, -0.03, 0.5)], c, { cols: 16, keep: true }));
  }
}
/** Iron rivets round a band. */
export const rivets = (f: F, bone: BoneName, r: Ring, angles: readonly number[], size = 0.014, hex = IRON): void =>
  tint(f, hex, () => {
    for (const th of angles) {
      const p = ringPoint(r, th);
      f.add(bone, button(size, size * 0.8, 6), 'silver', p.x, p.y, p.z, { ry: th, kind: M });
    }
  });
/** A cape down the back on the cape bone, with a lining; over the shoulders lies `mantle`. */
export function backCloth(f: F, c: Paint, o: { up: number; out: number; tex: DetailName; hem?: DetailName | null; tear?: number; seed?: number; arc?: number; lining: Paint; liningTex?: DetailName; waves?: number; wave?: number }): Ring[] {
  const P = f.P;
  const top = 0.0;
  const y1 = floorY(f) + o.up - (P.torsoH - 0.03);
  const H = top - y1;
  const A = o.arc ?? 1.15;
  const cz = capeCz(f);
  const wide = f.hemFront === null ? 0 : Math.max(0, f.hemFront - P.torsoD / 2);
  const cols = 30;
  const [waves, wave] = [o.waves ?? 13, o.wave ?? 0.075];
  const n = (cols * TAU) / (2 * A) / 2;
  const edge = o.tear ? torn(Math.round(n), o.tear, o.seed ?? 11, waves, wave) : folds(waves, wave);
  const q = (k: number, sh: number, at?: Ring['at']): Ring => ({ y: top - H * k, rx: P.torsoW / 2 + 0.025 + (o.out + wide * 0.8) * k ** 0.9, rz: P.torsoD / 2 + 0.02 + (o.out * 0.8 + wide) * k ** 0.85, z: cz, e: 0.78, sh, at });
  const strip = 0.045 / H;
  const r = [q(0, 0.8), q(0.42, 0.98, folds(waves, wave * 0.58)), q(1 - strip, 1, folds(waves, wave)), q(1, 0.92, edge)];
  f.as(o.tex, () => shell(f, 'cape', r, c, { cols, keep: true, arc: () => [PI - A, PI + A], tex: (j) => (j === 2 && o.hem !== null ? o.hem ?? 'hem' : null) }));
  const inn = [r[0]!, r[3]!].map((s, i): Ring => ({ ...s, y: s.y + i * 0.02, rx: s.rx - 0.02, rz: s.rz - 0.02, sh: 0.5 }));
  f.as(o.liningTex ?? o.tex, () => shell(f, 'cape', inn, o.lining, { cols, keep: true, arc: () => [PI + A, PI - A] }));
  return r;
}
/** Cloth over the shoulders, front edges `gap` apart (0 = closed), torn or neat. */
export function shoulders(f: F, c: Paint, o: { low: number; out: number; gap: number; tex: DetailName; hem?: DetailName | null; tear?: number; seed?: number; lift?: number; dip?: number }): Ring[] {
  const h = f.P.torsoH;
  const W = f.P.torsoW / 2;
  const D = f.P.torsoD / 2;
  const cols = 24;
  const neat = (th: number): { dy: number; k: number; sh: number } => ({ dy: 0, ...folds(9, 0.02)(th) });
  const edge = o.tear ? torn(cols / 2, o.tear, o.seed ?? 2, 9, 0.025) : neat;
  const dip = o.dip ?? 0.03;
  const at = (g: typeof edge) => (th: number): { dy: number; k: number; sh: number } => {
    const a = g(th);
    return { ...a, dy: a.dy - dip * Math.abs(Math.cos(th)) };
  };
  const L = o.lift ?? 0;
  const r: Ring[] = [
    // it starts under the head: what lies further in is never seen
    { y: h + 0.012 + L, rx: W * 0.86, rz: D * 0.86, sh: 1 },
    { y: h - 0.03 + L, rx: W + o.out * 0.8, rz: D + o.out * 0.32 },
    { y: o.low + 0.045, rx: W + o.out * 1.02, rz: D + o.out * 0.7, at: at(neat) },
    { y: o.low, rx: W + o.out * 1.04, rz: D + o.out * 0.75, sh: 0.94, at: at(edge) },
    { y: o.low + 0.02, rx: W + o.out * 1.04 - 0.04, rz: D + o.out * 0.75 - 0.04, sh: 0.4, at: at(neat) },
  ];
  const g = o.gap;
  f.as(o.tex, () => shell(f, 'chest', r, c, { cols, keep: true, ...(g ? { arc: () => [g, TAU - g] as const, lip: [0.92, 0.02] as const } : { turn: 0.5 }), tex: (j) => (j === 2 && o.hem !== null ? o.hem ?? 'hem' : null) }));
  return r;
}
/** The cloak where it lies over the arm: it goes up with the arm, so a raised sleeve lifts the cloth and does not come through it. */
export function armCloth(f: F, c: Paint): void {
  const a = f.P.armW / 2;
  for (const s of SIDES) {
    const R = (y: number, g: number, sh = 1): Ring => ({ y, rx: a + g, rz: a + g + 0.008, x: -sideOf(s) * 0.006, sh, e: 0.85 });
    f.as('wool', () => shell(f, `arm${s}`, [{ ...R(0.088, -0.05), x: -sideOf(s) * 0.03 }, R(0.055, 0.034), R(-0.03, 0.046), { ...R(-0.115, 0.048, 0.92), at: torn(5, 0.016, 6) }, R(-0.1, 0.0, 0.4)], c, { cols: 10, keep: true }));
  }
}
/** Leather or iron plates over one shoulder, on the arm (they go up with it). */
export function pauldron(f: F, s: 'L' | 'R', hex: string, tex: DetailName, metal: boolean, n = 3): void {
  const sx = sideOf(s);
  const a = f.P.armW / 2;
  f.as(tex, () => tint(f, hex, () => {
    for (let i = n - 1; i >= 0; i--) {
      const y = 0.082 - i * 0.05;
      const g = 0.03 + i * 0.012;
      const R = (yy: number, k: number, sh = 1): Ring => ({ y: yy, rx: (a + g) * k, rz: (a + g + 0.022) * k, x: -sx * 0.012 * (1 - i), sh, e: 0.85 });
      const r = i === 0 ? [R(y + 0.02, 0), R(y + 0.012, 0.5), R(y - 0.02, 0.86), R(y - 0.074, 1.05), R(y - 0.074, 0.9, 0.4)] : [R(y, 0.8, 0.7), R(y - 0.03, 1), R(y - 0.07, 1.06), R(y - 0.07, 0.92, 0.4)];
      shell(f, `arm${s}`, r, metal ? ['steel', M] : 'walnut', { cols: 12, keep: true });
      const e = r[r.length - 3]!;
      rivets(f, `arm${s}`, { ...e, rx: e.rx + 0.002, rz: e.rz + 0.002 }, [0.5, PI / 2, PI - 0.5].map((t) => (sx > 0 ? t : -t)), 0.013, metal ? '#c9ced8' : IRON);
    }
  }));
}

/** Leather bands with studs round the wrists. */
export const bracers = (f: F, r: Record<'L' | 'R', Ring[]>, hex: string, y0: number, y1: number, studs: boolean, buckled = false): void => {
  for (const s of SIDES) {
    const b = strap(f, `fore${s}`, r[s].map((q) => ({ ...q, y: q.y + f.P.upper })), (y0 + y1) / 2 + f.P.upper, y0 - y1, 0.012, hex);
    const sx = sideOf(s);
    if (studs) rivets(f, `fore${s}`, { ...b[1]!, y: (b[1]!.y + b[2]!.y) / 2 }, [0, 0.8, PI / 2, 2.3, PI].map((t) => t * sx), 0.012);
    if (buckled) {
      const p = ringPoint({ ...b[1]!, y: (b[1]!.y + b[2]!.y) / 2 }, sx * 1.1);
      buckle(f, `fore${s}`, p, new THREE.Vector3(Math.sin(sx * 1.1), 0, Math.cos(sx * 1.1)), 0.05, 0.05, 0.012);
    }
  }
};
/** Draws in a shade and gives the rings back. */
export function tintRings<T>(f: F, hex: string, draw: () => T): T {
  let r!: T;
  tint(f, hex, () => { r = draw(); });
  return r;
}
export function ruff(f: F): void {
  const h = f.P.torsoH;
  const e = (k: number) => (th: number): { dy: number; k: number; sh: number } => ({ dy: 0.012 * k * Math.cos(th * 11), k: 1, sh: 0.85 + 0.15 * Math.cos(th * 11) });
  f.as('linen', () => tint(f, '#f4efe2', () => shell(f, 'chest', [{ y: h + 0.02, rx: 0.15, rz: 0.13, sh: 0.6 }, { y: h + 0.022, rx: 0.235, rz: 0.205, at: e(1) }, { y: h + 0.006, rx: 0.245, rz: 0.215, at: e(1), sh: 0.9 }, { y: h - 0.02, rx: 0.16, rz: 0.13, sh: 0.5 }], 'cream', { cols: 22, keep: true, tex: (j) => (j === 1 ? 'seam' : null) })));
}
/** What hangs from the belt is on the skirt bone (at rest the same place as the chest's): it swings with the cloth, never through it. */
export function pouch(f: F, g: readonly Ring[], x: number, y: number): void {
  const p = ringPoint({ ...g[1]!, y }, Math.asin(Math.min(0.99, Math.abs(x) / g[1]!.rx) ** (1 / 0.62)) * Math.sign(x));
  const ry = Math.sign(x) * 0.35;
  f.as('leather', () => tint(f, HIDE_RED, () => {
    f.box('skirt', 0.135, 0.125, 0.075, 'walnut', x, y - 0.03, p.z + 0.022, { r: 0.028, s: 1, ry });
    f.box('skirt', 0.145, 0.075, 0.084, 'walnut', x, y + 0.012, p.z + 0.024, { r: 0.022, s: 1, ry, tex: 'strap', bot: 0.006 });
  }));
  tint(f, IRON, () => f.add('skirt', button(0.016, 0.014, 8), 'silver', x + Math.sin(ry) * 0.068, y - 0.012, p.z + 0.022 + 0.045, { ry, kind: M }));
}
/** A coil of rope hung from the belt: three loops and the turn that holds them. */
export function coil(f: F, x: number, y: number, z: number): void {
  for (let k = 0; k < 3; k++) rope(f, 'skirt', Array.from({ length: 9 }, (_, i) => {
    const t = (i / 9) * TAU;
    return [x + Math.sin(t) * (0.05 + k * 0.004) + (k - 1) * 0.012, y - 0.045 + Math.cos(t) * (0.085 + (k % 2) * 0.008), z + (k - 1) * 0.018 + 0.006 * Math.sin(t * 2)] as const;
  }), 0.013, k === 1 ? '#b8935c' : ROPE, true, 14);
  f.as('rope', () => tint(f, ROPE, () => f.box('skirt', 0.045, 0.045, 0.07, 'tan', x, y + 0.03, z - 0.004, { r: 0.016, s: 2 })));
}
export function knot(f: F, x: number, y: number, z: number): void {
  rope(f, 'chest', [[x - 0.05, y, z], [x - 0.01, y + 0.034, z + 0.014], [x + 0.036, y + 0.008, z + 0.018], [x + 0.004, y - 0.03, z + 0.022], [x - 0.036, y + 0.004, z + 0.018], [x + 0.045, y + 0.004, z + 0.004]], 0.016, ROPE, false, 12);
  for (const [dx, l] of [[-0.02, 0.1], [0.018, 0.13]] as const) rope(f, 'chest', [[x + dx * 0.4, y - 0.01, z + 0.014], [x + dx, y - l * 0.5, z + 0.02], [x + dx * 1.6, y - l, z + 0.016]], 0.012, ROPE, false, 4);
}

// ---------- painted surfaces and small shapes (batch 1, 29 Dec) ----------
/** Steps round or along a shape: fewer in a full outfit, for a doll seen small and on the older, plain doll. */
export const steps = (f: F, n: number, least = 3): number => Math.max(least, Math.round(n * (f.P.detail ? f.lean : f.lean * 0.55)));
/** The full cut, for the live doll in a normal outfit: small extras and patterned shells. A very full outfit (builder.lean) leaves them out. */
export const rich = (f: F): boolean => !!f.P.detail && f.lean >= 0.7;
export type Rgb = readonly [number, number, number];
const rgbs = new Map<string, Rgb>();
/** A palette name or a hex colour as linear light, to paint corners with. */
export function rgb(c: PaletteName | `#${string}`): Rgb {
  let v = rgbs.get(c);
  if (!v) {
    const q = new THREE.Color(c.startsWith('#') ? c : paletteHex(c as PaletteName));
    rgbs.set(c, (v = [q.r, q.g, q.b]));
  }
  return v;
}
export const mix = (a: Rgb, b: Rgb, k: number): Rgb => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
/** The colour at t of a run of [place, colour]. */
export function blend(run: readonly (readonly [number, Rgb])[], t: number): Rgb {
  for (let i = 1; i < run.length; i++) if (t <= run[i]![0]) return mix(run[i - 1]![1], run[i]![1], Math.max(0, (t - run[i - 1]![0]) / (run[i]![0] - run[i - 1]![0])));
  return run[run.length - 1]![1];
}
/** A smooth surface through grid[i][j], painted per corner; it faces along (i step) x (j step), `flip` = the other way. Draw it with `painted`. */
export function surface(grid: readonly (readonly THREE.Vector3[])[], colour: (i: number, j: number) => Rgb, lay: (i: number, j: number) => readonly [number, number], o: { closed?: boolean; flip?: boolean } = {}): THREE.BufferGeometry {
  const ni = grid.length;
  const nj = grid[0]!.length;
  const N = grid.map((c) => c.map(() => new THREE.Vector3()));
  const [u, v] = [new THREE.Vector3(), new THREE.Vector3()];
  const index: number[] = [];
  const last = o.closed ? ni : ni - 1;
  for (let i = 0; i < last; i++) for (let j = 0; j < nj - 1; j++) {
    const k = (i + 1) % ni;
    const [a, b, c, d] = [grid[i]![j]!, grid[k]![j]!, grid[k]![j + 1]!, grid[i]![j + 1]!];
    const n = u.subVectors(c, a).cross(v.subVectors(d, b)).multiplyScalar(o.flip ? -1 : 1).clone();
    for (const q of [N[i]![j]!, N[k]![j]!, N[k]![j + 1]!, N[i]![j + 1]!]) q.add(n);
    const [A, B, C, D] = [i * nj + j, (o.closed && i === ni - 1 ? ni : k) * nj + j, (o.closed && i === ni - 1 ? ni : k) * nj + j + 1, i * nj + j + 1];
    if (a.distanceToSquared(b) > 1e-10) index.push(...(o.flip ? [A, C, B] : [A, B, C]));
    if (c.distanceToSquared(d) > 1e-10) index.push(...(o.flip ? [A, D, C] : [A, C, D]));
  }
  // a point where a whole row meets has one normal
  for (const j of [0, nj - 1]) if (grid.every((c) => c[j]!.distanceToSquared(grid[0]![j]!) < 1e-10)) {
    const s = N.reduce((q, c) => q.add(c[j]!), new THREE.Vector3());
    for (const c of N) c[j]!.copy(s);
  }
  const [pos, nor, col, flat]: number[][] = [[], [], [], []] as number[][];
  for (let i = 0; i < ni + (o.closed ? 1 : 0); i++) for (let j = 0; j < nj; j++) {
    const n = N[i % ni]![j]!.clone().normalize();
    pos!.push(...grid[i % ni]![j]!.toArray());
    nor!.push(...(n.lengthSq() ? n.toArray() : [0, 1, 0]));
    col!.push(...colour(i % ni, j));
    flat!.push(...lay(i, j));
  }
  return tidy(pos!, nor!, col!, flat!, index);
}
/** Leaves out the corners no triangle uses. */
function tidy(pos: number[], nor: number[], col: number[], flat: number[], index: number[]): THREE.BufferGeometry {
  const at = new Map<number, number>();
  const [p, n, c, l]: number[][] = [[], [], [], []] as number[][];
  const ix = index.map((i) => {
    let k = at.get(i);
    if (k === undefined) {
      at.set(i, (k = at.size));
      p!.push(...pos.slice(i * 3, i * 3 + 3));
      n!.push(...nor.slice(i * 3, i * 3 + 3));
      c!.push(...col.slice(i * 3, i * 3 + 3));
      l!.push(...flat.slice(i * 2, i * 2 + 2));
    }
    return k;
  });
  return indexed(p!, n!, c!, l!, ix);
}
/** Adds a geometry that carries its own colours (surface, fin, cord with `paint`). */
export const painted = (f: F, bone: BoneName, g: THREE.BufferGeometry, x = 0, y = 0, z = 0, o: Parameters<F['add']>[6] = {}): void => f.add(bone, g, 'white', x, y, z, { ...o, hex: '#ffffff' });
/** Paints a geometry's corners along its first pattern direction (a cord: t = 0 at its foot, 1 at its tip), on top of its shade. */
export function dyed(g: THREE.BufferGeometry, run: readonly (readonly [number, Rgb])[]): THREE.BufferGeometry {
  const c = g.getAttribute('color');
  const l = g.getAttribute('flat');
  let top = 0;
  for (let i = 0; i < l.count; i++) top = Math.max(top, l.getX(i));
  for (let i = 0; i < c.count; i++) {
    const q = blend(run, l.getX(i) / top);
    c.setXYZ(i, c.getX(i) * q[0], c.getY(i) * q[1], c.getZ(i) * q[2]);
  }
  return g;
}
/** A round thing turned on a lathe: [radius, height] from the bottom up. */
export function lathe(profile: readonly (readonly [number, number])[], n: number, shade: (j: number) => number = () => 1, lump?: (th: number, j: number) => number): THREE.BufferGeometry {
  const grid = Array.from({ length: n }, (_, i) => profile.map(([r, y], j) => { const th = (i / n) * TAU; const k = r * (lump?.(th, j) ?? 1); return new THREE.Vector3(Math.sin(th) * k, y, Math.cos(th) * k); }));
  const len = [0];
  for (let j = 1; j < profile.length; j++) len.push(len[j - 1]! + Math.hypot(profile[j]![0] - profile[j - 1]![0], profile[j]![1] - profile[j - 1]![1]));
  const wide = Math.max(...profile.map((p) => p[0]));
  return surface(grid, (_i, j) => { const s = shade(j); return [s, s, s]; }, (i, j) => [(i / n) * Math.max(1, Math.round((wide * TAU) / 0.16)), len[j]! / 0.16], { closed: true });
}
const bells = new Map<string, THREE.BufferGeometry>();
/** A round little bell, dark where it opens below. `fine` = one you see up close. */
export function bell(r: number, fine = false): THREE.BufferGeometry {
  const key = `${r}:${fine}`;
  let g = bells.get(key);
  if (!g) bells.set(key, (g = fine
    ? lathe([[0, -r], [r * 0.6, -r * 0.82], [r, -r * 0.16], [r * 1.02, r * 0.04], [r * 0.72, r * 0.7], [0, r]], 8, (j) => [0.25, 0.5, 0.8, 1, 1, 1][j]!)
    : lathe([[0, -r], [r * 0.95, -r * 0.25], [r * 0.7, r * 0.7], [0, r]], 5, (j) => [0.3, 0.9, 1, 1][j]!)));
  return g;
}
/** A hem or collar cut in `n` tongues (round or pointed), a sewn strip along its edge. `paint` = a colour per tongue. Returns the tips. */
export function dagged(f: F, bone: BoneName, r: { top: Ring; mid?: Ring; low: Ring }, n: number, len: number, paint: (tongue: number) => Paint, o: { round?: boolean; tex: DetailName; edge?: DetailName | null; edgePaint?: Paint; turn?: number; strip?: number }): THREE.Vector3[] {
  const full = rich(f);
  const per = o.round && full ? 3 : 2;
  const cols = n * per;
  const turn = o.turn ?? 0;
  // column 0 of a tongue is the slit, the others are its edge
  const slit = (th: number): boolean => ((Math.round((th / TAU) * cols - turn * per) % per) + per) % per === 0;
  const at = (k: number) => (th: number): { dy: number; sh: number } => ({ dy: slit(th) ? 0 : -len * k, sh: slit(th) ? 0.78 : 1 });
  const strip = o.strip ?? Math.min(0.04, len * 0.4);
  const rings: Ring[] = !full ? [r.top, { ...r.low, at: at(1) }, { ...r.low, rx: r.low.rx - 0.03, rz: r.low.rz - 0.03, y: r.low.y + 0.01, sh: 0.4, at: at(1) }] : [r.top, ...(r.mid ? [r.mid] : []), { ...r.low, y: r.low.y + strip, at: at(1) }, { ...r.low, at: at(1) }, { ...r.low, rx: r.low.rx - 0.025, rz: r.low.rz - 0.025, y: r.low.y + 0.004, sh: 0.4, at: at(1) }, { ...r.top, y: r.top.y - 0.01, rx: r.top.rx - 0.02, rz: r.top.rz - 0.02, sh: 0.3 }];
  const e = r.mid ? 2 : 1;
  f.as(o.tex, () => shell(f, bone, rings, (i, j) => (full && j === e && o.edgePaint ? o.edgePaint : paint(Math.floor(i / per))), { cols, turn: turn * per, keep: true, tex: (j) => (full && j === e && o.edge !== null ? o.edge ?? 'hem' : null) }));
  return Array.from({ length: n }, (_, i) => ringPoint({ ...r.low, y: r.low.y - len }, ((i + turn + (o.round ? 0.5 : 0.5)) / n) * TAU));
}
/** A fin or a fan of ribs: rays from `foot` to `tip`, the web between them shorter and darker; seen from both sides. */
export function fin(foot: readonly THREE.Vector3[], tip: readonly THREE.Vector3[], root: Rgb, edge: Rgb, web = 0.72): THREE.BufferGeometry {
  const n = foot.length;
  const grid: THREE.Vector3[][] = [];
  const dark: boolean[] = [];
  for (let i = 0; i < n; i++) {
    grid.push([foot[i]!, tip[i]!]);
    dark.push(false);
    if (i < n - 1) {
      const a = foot[i]!.clone().add(foot[i + 1]!).multiplyScalar(0.5);
      grid.push([a, a.clone().lerp(tip[i]!.clone().add(tip[i + 1]!).multiplyScalar(0.5), web)]);
      dark.push(true);
    }
  }
  const col = (i: number, j: number): Rgb => mix([0, 0, 0], j ? edge : root, dark[i] ? 0.62 : 1);
  const [a, b] = [false, true].map((flip) => surface(grid, col, (i, j) => [i * 0.5, j], { flip }));
  const cat = (k: string): number[] => [...(a!.getAttribute(k).array as Float32Array), ...(b!.getAttribute(k).array as Float32Array)];
  const m = a!.getAttribute('position').count;
  return indexed(cat('position'), cat('normal'), cat('color'), cat('flat'), [...a!.index!.array, ...[...b!.index!.array].map((q) => q + m)]);
}

// ---------- leaves, crystals, webs, plumes (batch 2, 30 Dec) ----------
/** Which way a ring faces at an angle (a rounded box is not a circle). */
export function ringOut(r: Ring, th: number, up = 0): THREE.Vector3 {
  const t = ringPoint({ ...r, at: undefined }, th + 0.05).sub(ringPoint({ ...r, at: undefined }, th - 0.05));
  return new THREE.Vector3(-t.z, 0, t.x).normalize().setY(up).normalize();
}
/** Joins geometries that carry their own colours and lay. */
export function joined(gs: readonly THREE.BufferGeometry[]): THREE.BufferGeometry {
  const cat = (k: string): number[] => gs.flatMap((g) => [...(g.getAttribute(k).array as Float32Array)]);
  let from = 0;
  const index: number[] = [];
  for (const g of gs) {
    for (const i of g.index!.array) index.push(i + from);
    from += g.getAttribute('position').count;
  }
  return indexed(cat('position'), cat('normal'), cat('color'), cat('flat'), index);
}
/** Moves and turns a geometry into place before it is joined. */
export const moved = (g: THREE.BufferGeometry, x: number, y: number, z: number, r: readonly [number, number, number] = [0, 0, 0], s = 1): THREE.BufferGeometry =>
  g.clone().applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(s, s, s)));
/** A cupped leaf, petal or plume hanging down from its foot at the origin, facing +z: `prof` = its half width (shares of w / 2) from foot to tip,
 *  `curl` bends its tip out (+z), `jag` cuts its edges. Painted from foot to tip, its middle rib lighter. */
export function leaf(len: number, w: number, o: { curl?: number; rows?: number; prof?: readonly number[]; jag?: number; run: readonly (readonly [number, Rgb])[]; rib?: Rgb; both?: boolean; cup?: number }): THREE.BufferGeometry {
  const prof = o.prof ?? [0.2, 0.82, 1, 0.72, 0];
  const n = o.rows ?? 4;
  const wide = (q: number): number => { const t = q * (prof.length - 1); const i = Math.min(prof.length - 2, Math.floor(t)); return prof[i]! + (prof[i + 1]! - prof[i]!) * (t - i); };
  const curl = o.curl ?? 0.5;
  let [y, z] = [0, 0];
  const row = Array.from({ length: n + 1 }, (_, j) => {
    const q = j / n;
    if (j) { const a = curl * (q - 0.5 / n); y -= (Math.cos(a) * len) / n; z += (Math.sin(a) * len) / n; }
    const cut = o.jag && j > 0 && j < n ? (j % 2 ? 1 + o.jag : 1 - o.jag) : 1;
    return { y, z, q, h: (w / 2) * wide(q) * cut };
  });
  const cup = o.cup ?? 0.22;
  const grid = [-1, 0, 1].map((s) => row.map((r) => new THREE.Vector3(s * r.h, r.y, r.z - Math.abs(s) * r.h * cup)));
  const rib = o.rib;
  const col = (i: number, j: number): Rgb => { const c = blend(o.run, row[j]!.q); return i === 1 ? (rib ? mix(c, rib, 0.7) : mix(c, [1, 1, 1], 0.12)) : mix(c, [0, 0, 0], 0.18); };
  const lay = (i: number, j: number): readonly [number, number] => [(i - 1) * 0.16, row[j]!.q * 0.8];
  const face = surface(grid, col, lay, { flip: true });
  return o.both ? joined([face, surface(grid.map((c) => c.map((p) => p.clone().setZ(p.z - 0.006))), (i, j) => mix(col(i, j), [0, 0, 0], 0.3), lay)]) : face;
}
/** A crystal with flat faces: a prism of `n` sides and a point, dark at its foot. */
export function crystal(r: number, len: number, n: number, foot: Rgb, tip: Rgb, slant = 0.25): THREE.BufferGeometry {
  const [pos, nor, col, flat, index]: number[][] = [[], [], [], [], []] as number[][];
  const P = (i: number, k: number): THREE.Vector3 => { const a = (i / n) * TAU; const w = r * (k ? 1 : 0.72); return new THREE.Vector3(Math.sin(a) * w, k ? len * (0.68 + slant * 0.3 * Math.sin(a + 0.7)) : 0, Math.cos(a) * w); };
  const top = new THREE.Vector3(r * slant, len, 0);
  const add = (q: THREE.Vector3[], c: Rgb[]): void => {
    const m = new THREE.Vector3().subVectors(q[1]!, q[0]!).cross(new THREE.Vector3().subVectors(q[2]!, q[0]!)).normalize();
    const b = pos!.length / 3;
    q.forEach((p, i) => { pos!.push(...p.toArray()); nor!.push(...m.toArray()); col!.push(...c[i]!); flat!.push(i % 2, p.y / 0.4); });
    index!.push(b, b + 1, b + 2, ...(q.length === 4 ? [b, b + 2, b + 3] : []));
  };
  for (let i = 0; i < n; i++) {
    const lit = i % 2 ? 0.8 : 1; // one face catches the light, the next does not
    const s = (c: Rgb): Rgb => [c[0] * lit, c[1] * lit, c[2] * lit];
    const mid = mix(foot, tip, 0.62);
    add([P(i, 0), P(i + 1, 0), P(i + 1, 1), P(i, 1)], [s(foot), s(foot), s(mid), s(mid)]);
    add([P(i, 1), P(i + 1, 1), top], [s(mid), s(mid), tip]);
  }
  return indexed(pos!, nor!, col!, flat!, index!);
}
/** The skin between fingers: from a root to the tips, its edge sagging between them, blown a little; both faces. `mirror` = the other side. */
export function web(root: Point, tips: readonly Point[], o: { per: number; rows: readonly number[]; sag: number; blow: number; run: readonly (readonly [number, Rgb])[]; mirror?: boolean }): THREE.BufferGeometry {
  const R = new THREE.Vector3(...root);
  const grid: THREE.Vector3[][] = [];
  const at: number[] = [];
  for (let i = 0; i < tips.length - 1; i++) for (let k = i ? 1 : 0; k <= o.per; k++) {
    const t = k / o.per;
    const hang = 4 * t * (1 - t);
    const e = new THREE.Vector3(...tips[i]!).lerp(new THREE.Vector3(...tips[i + 1]!), t).sub(R).multiplyScalar(1 - o.sag * hang);
    grid.push(o.rows.map((q) => R.clone().addScaledVector(e, q).add(new THREE.Vector3(0, 0, -o.blow * hang * Math.sin(q * 2.4)))));
    at.push(hang);
  }
  const col = (i: number, j: number): Rgb => mix(blend(o.run, o.rows[j]!), [0, 0, 0], 0.3 * (1 - at[i]!));
  const lay = (i: number, j: number): readonly [number, number] => [grid[i]![j]!.x / 0.35, grid[i]![j]!.y / 0.35];
  return joined([true, false].map((front) => surface(grid.map((c) => c.map((p) => p.clone().setZ(p.z + (front ? 0.005 : -0.005)))), col, lay, { flip: front !== !!o.mirror })));
}
/** A garden rose, face up: an outer cup of five petals, two rolled ones inside. */
export function rose(r: number, out: Rgb, heart: Rgb, fine: boolean): THREE.BufferGeometry {
  const cup = (k: number, y: number, turn: number, dark: number): THREE.BufferGeometry => {
    const g = lathe([[0.2 * r * k, y - 0.55 * r], [0.82 * r * k, y - 0.25 * r], [1.05 * r * k, y + 0.2 * r], [0.96 * r * k, y + 0.36 * r], [0.6 * r * k, y + 0.12 * r]], fine ? (k === 1 ? 10 : 6) : 5, () => 1, (th, j) => 1 + (j > 0 ? 0.1 : 0) * Math.cos(th * 5 + turn));
    const c = g.getAttribute('color');
    const p = g.getAttribute('position');
    for (let i = 0; i < c.count; i++) { const q = mix(heart, out, Math.max(0, Math.min(1, dark + (p.getY(i) - y + 0.5 * r) / r))); c.setXYZ(i, ...(q as [number, number, number])); }
    return g;
  };
  return joined(fine ? [cup(1, 0, 0, 0), cup(0.66, 0.16 * r, 2, -0.15), cup(0.34, 0.32 * r, 1, 0)] : [cup(1, 0, 0, 0), cup(0.5, 0.25 * r, 2, 0)]);
}
/** A tied bow with two tails, made facing +z. */
export function bowKnot(f: F, bone: BoneName, c: Paint, p: THREE.Vector3, size: number, o: { back?: boolean; tail?: number; tex?: DetailName; hex?: string } = {}): void {
  const d = o.back ? -1 : 1;
  const s = size;
  const [x, y, z] = [p.x, p.y, p.z];
  const seg = steps(f, 6, 3);
  const kind = Array.isArray(c) ? c[1] : undefined;
  const col = (Array.isArray(c) ? c[0] : c) as PaletteName;
  const strip = (pts: readonly Point[], r: (t: number) => number, wide: number): void => f.add(bone, cordGeo(pts, r, { seg, sides: 4, wide, size: 0.2 }), col, 0, 0, 0, { kind, hex: o.hex });
  f.as(o.tex ?? 'silk', () => {
    for (const q of [-1, 1]) {
      strip([[x, y, z], [x + q * s * 0.55, y + s * 0.34, z + d * s * 0.22], [x + q * s * 1.05, y + s * 0.12, z + d * s * 0.12], [x + q * s * 0.6, y - s * 0.16, z + d * s * 0.2], [x, y - s * 0.02, z + d * 0.004]], (t) => s * (0.05 + 0.09 * Math.sin(t * PI)), 1.9);
      const l = o.tail ?? 1;
      strip([[x, y - s * 0.04, z + d * 0.004], [x + q * s * 0.22, y - s * 0.5 * l, z + d * s * 0.12], [x + q * s * 0.42, y - s * l, z + d * s * 0.06]], (t) => s * (0.05 + 0.06 * t), 2);
    }
    f.ball(bone, s * 0.17, col, x, y, z + d * s * 0.1, 1.1, 1, 0.8, 1, { kind, hex: o.hex });
  });
}
