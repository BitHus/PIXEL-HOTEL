// THE RUGGED WARDROBE (29 Dec, owner chose 'poppetje B'): five outfits cut for doll E (Proportions.detail), each of separate pieces: top, bottoms, hat,
// outer and shoes, so they swap and dye like every other piece. Real items since SAVE 85 (clothing.json); the two faces (laugh_lines, old_scar)
// are for townsfolk only (roles3d.ts ROLE_ONLY). figure.ts calls register(). Main colours come from the Look (topColor, legsColor, outerDye,
// hatDye); leather, linen and iron have shades of their own.
import * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import type { BlockyBuilder } from '../blocky/builder.ts';
import type { BoneName } from '../rig3d.ts';
import { ramp4, type Dye, type Look } from '../look3d.ts';
import { blade, button, feather, place, raised, ringAt, ringPoint, sew, shell, type Paint, type Ring } from '../blocky/clothKit.ts';
import { bodyRings, boots, capeCz, floorY, legs, seat, shinLen, SIDES, sideOf } from '../blocky/garments.ts';
import { BOTTOMS, OUTER, TOPS } from '../blocky/clothes.ts';
import { HATS } from '../blocky/hats.ts';
import { FACE, SHOES } from '../blocky/slots.ts';
import { HEAD_BOTTOM, headFrontZ } from '../blocky/proportions.ts';
import { curve } from '../blocky/shapes.ts';
import { indexed } from './fast.ts';
import type { DetailName } from './detail.ts';

type F = BlockyBuilder;
const PI = Math.PI;
const TAU = PI * 2;
const M = 'metal' as const;

// ---------- shades ----------
const HIDE = '#7a4a2b';
const HIDE_DARK = '#4f301f';
const HIDE_RED = '#74352a';
const LINEN = '#d9cdb2';
/** Unbleached linen: white sleeves looked pale and cold in the candlelit tavern, and the roadworn jerkin is what everybody starts in. */
const WHEAT = '#e6c49a';
const ROPE = '#c9a873';
const IRON = '#9aa3b2';
const BRASS = '#d9a441';
const SOOT = '#4a3a31';

/** Draws with one shade of its own. */
const tint = (f: F, hex: string, draw: () => void): void => {
  const from = f.pieces.length;
  draw();
  for (const p of f.pieces.slice(from)) p.hex ??= hex;
};

/** A steady 0..1 per number. */
const rnd = (n: number, seed: number): number => {
  const v = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
/** A torn hem: teeth of cloth, some long, some short. `n` = teeth round (the shell needs 2n columns). */
const torn = (n: number, amp: number, seed: number, waves = 0, wave = 0) => (th: number): { dy: number; k: number; sh: number } => {
  const i = Math.round((((th / TAU) % 1) + 1) * n * 2);
  const c = waves ? Math.cos(th * waves) : 0;
  return { dy: i % 2 ? -amp * (0.35 + 0.65 * rnd(i % (n * 2), seed)) : amp * 0.3 * rnd(i % (n * 2), seed + 1), k: 1 + wave * c, sh: 1 - Math.min(0.34, wave * 4) * (waves ? 0.5 - 0.5 * c : 0) };
};
/** Soft folds round a hem without tearing it. */
const folds = (n: number, wave: number, turn = 0) => (th: number): { k: number; sh: number } => {
  const c = Math.cos(th * n + turn);
  return { k: 1 + wave * c, sh: 1 - Math.min(0.34, wave * 4) * (0.5 - 0.5 * c) };
};

// ---------- small things ----------
/** A stitched patch. */
const mend = (f: F, bone: BoneName, r: readonly Ring[], hex: string, x: number, y: number, w: number, h: number, rz = 0, dir: 1 | -1 = 1): void =>
  f.as('patch', () => tint(f, hex, () => sew(f, bone, r, raised([[-w / 2, -h / 2], [w / 2, -h * 0.46], [w * 0.47, h / 2], [-w * 0.48, h * 0.47]], 0.008, 0.002, 0.9), 'tan', x, y, { rz, dir, out: 0.003 })));
/** A stitched patch that follows folded cloth: a strip of the shell itself, a hair over it. */
const foldMend = (f: F, bone: BoneName, r: readonly Ring[], hex: string, th: number, half: number, y0: number, y1: number, at: Ring['at']): void => {
  const q = (y: number): Ring => { const a = ringAt(r, y); return { ...a, y, rx: a.rx + 0.008, rz: a.rz + 0.008, at }; };
  f.as('patch', () => tint(f, hex, () => shell(f, bone, [q(y0), q(y1)], 'tan', { cols: 10, keep: true, arc: () => [th - half, th + half] })));
};
/** An iron buckle: a square frame with a tongue over it, in one piece facing +z (no back: it lies on the strap). */
const buckles = new Map<string, THREE.BufferGeometry>();
function buckleGeo(w: number, h: number, t: number): THREE.BufferGeometry {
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
const buckle = (f: F, bone: BoneName, p: THREE.Vector3, n: THREE.Vector3, w: number, h: number, t = 0.016, hex = IRON): void =>
  tint(f, hex, () => f.add(bone, buckleGeo(w, h, t), 'silver', p.x, p.y, p.z, { ry: Math.atan2(n.x, n.z), kind: M }));
type Point = readonly [number, number, number];
/** A round cord along points, its corners shared. `sides` round it; with `out` (which way is off the body, per point of its run 0..1) it is
 *  a ridge of two faces instead: it lies on the cloth and its underside is never seen. `size` = one turn of the twist. */
function cordGeo(pts: readonly Point[], r: number, o: { closed?: boolean; seg: number; sides?: number; out?: (t: number) => Point; size?: number }): THREE.BufferGeometry {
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
      pos!.push(at[i]!.x + m[0] * r, at[i]!.y + m[1] * r, at[i]!.z + m[2] * r);
      nor!.push(...m);
      const shade = o.out && k !== 1 ? 0.72 : 1;
      col!.push(shade, shade, shade);
      flat!.push((i / n) * turns, k / sides);
      if (i < n && k < sides) { const q = i * (sides + 1) + k; index!.push(q, q + 1, q + sides + 1, q + 1, q + sides + 2, q + sides + 1); }
    }
  }
  return indexed(pos!, nor!, col!, flat!, index!);
}
/** A rope along points. */
function rope(f: F, bone: BoneName, pts: readonly Point[], r = 0.013, hex = ROPE, closed = false, seg = 0, out?: (t: number) => Point): void {
  const n = seg || pts.length * 3;
  const far = f.lean < 0.7; // a doll of the town, seen small: half the steps
  f.as('rope', () => tint(f, hex, () => f.add(bone, cordGeo(pts, r, { closed, seg: far ? Math.max(3, Math.ceil(n / 2)) : n, sides: far || r < 0.014 ? 3 : 4, out }), 'tan', 0, 0, 0)));
}
/** A strap round a tube of rings between two heights, with a sewn edge. */
function strap(f: F, bone: BoneName, r: readonly Ring[], y: number, h: number, out: number, hex: string, bone2?: BoneName): Ring[] {
  const q = (yy: number, g: number, sh = 1): Ring => {
    const a = ringAt(r, yy);
    return { ...a, y: yy, rx: a.rx + g, rz: a.rz + g, sh };
  };
  const b = [q(y + h / 2, -0.004, 0.6), q(y + h / 2, out), q(y - h / 2, out), q(y - h / 2, -0.004, 0.5)];
  f.as('leather', () => tint(f, hex, () => shell(f, bone, b, 'walnut', { cols: 12, turn: 0.5, bone2, keep: true, tex: (j) => (j === 1 ? 'strap' : null) })));
  return b;
}
/** A wide belt with an iron buckle. */
function girdle(f: F, y: number, h: number, grow: number, hex: string, metal = IRON): Ring[] {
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
function sleeves(f: F, c: Paint, o: { end?: number; puff?: number; wide?: number; tex: DetailName; hem?: DetailName | null; skin: PaletteName; tear?: number; gather?: boolean }): Record<'L' | 'R', Ring[]> {
  const a = f.P.armW / 2 + (o.wide ?? 0.004);
  const u = f.P.upper;
  const y1 = -(u + f.P.fore * (o.end ?? 0.62));
  const p = o.puff ?? 0.016;
  const out = {} as Record<'L' | 'R', Ring[]>;
  for (const s of SIDES) {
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
function openBody(f: F, c: Paint, o: { tex: DetailName; hem?: DetailName; grow: number; low: number; gaps: readonly number[]; lining: string; flare?: number }): Ring[] {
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
function front(f: F, c: Paint, tex: DetailName, low = -0.03, half = 1): Ring[] {
  const r = bodyRings(f, { grow: 0.002, low });
  f.as(tex, () => shell(f, 'chest', r.slice(0, 5), c, { cols: 8, arc: () => [-half, half], keep: true }));
  return r;
}
/** The lower half of a coat, on the skirt bone (it sways and lies over the lap): `up` = its hem over the floor, `gap` = open in front. */
function skirts(f: F, c: Paint, o: { up: number; out: number; tex: DetailName; hem?: DetailName | null; gap?: number; grow?: number; top?: number; cols?: number; tear?: number; seed?: number; waves?: number; wave?: number; arc?: readonly [number, number]; lining?: Paint }): Ring[] {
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
function rolls(f: F, c: Paint, tex: DetailName, o: { n?: number; out?: number; y?: number; dip?: number } = {}): void {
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
const rivets = (f: F, bone: BoneName, r: Ring, angles: readonly number[], size = 0.014, hex = IRON): void =>
  tint(f, hex, () => {
    for (const th of angles) {
      const p = ringPoint(r, th);
      f.add(bone, button(size, size * 0.8, 6), 'silver', p.x, p.y, p.z, { ry: th, kind: M });
    }
  });
/** A cape down the back on the cape bone, with a lining; over the shoulders lies `mantle`. */
function backCloth(f: F, c: Paint, o: { up: number; out: number; tex: DetailName; hem?: DetailName | null; tear?: number; seed?: number; arc?: number; lining: Paint; liningTex?: DetailName; waves?: number; wave?: number }): Ring[] {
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
function shoulders(f: F, c: Paint, o: { low: number; out: number; gap: number; tex: DetailName; hem?: DetailName | null; tear?: number; seed?: number; lift?: number; dip?: number }): Ring[] {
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
function armCloth(f: F, c: Paint): void {
  const a = f.P.armW / 2;
  for (const s of SIDES) {
    const R = (y: number, g: number, sh = 1): Ring => ({ y, rx: a + g, rz: a + g + 0.008, x: -sideOf(s) * 0.006, sh, e: 0.85 });
    f.as('wool', () => shell(f, `arm${s}`, [{ ...R(0.088, -0.05), x: -sideOf(s) * 0.03 }, R(0.055, 0.034), R(-0.03, 0.046), { ...R(-0.115, 0.048, 0.92), at: torn(5, 0.016, 6) }, R(-0.1, 0.0, 0.4)], c, { cols: 10, keep: true }));
  }
}
/** Leather or iron plates over one shoulder, on the arm (they go up with it). */
function pauldron(f: F, s: 'L' | 'R', hex: string, tex: DetailName, metal: boolean, n = 3): void {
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

// ---------- tops ----------
/** Leather bands with studs round the wrists. */
const bracers = (f: F, r: Record<'L' | 'R', Ring[]>, hex: string, y0: number, y1: number, studs: boolean, buckled = false): void => {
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
const tops: Record<string, (f: F, L: Look) => void> = {
  // the adventurer: a leather jerkin (dye) laced over a linen shirt, a belt with a pouch and a coil of rope
  roadworn_jerkin: (f, L) => {
    const h = f.P.torsoH;
    const T = L.topColor;
    const r = tintRings(f, WHEAT, () => sleeves(f, 'cream', { tex: 'linen', skin: L.skin[1], end: 0.84, puff: 0.03, gather: true }));
    bracers(f, r, HIDE, -f.P.upper - f.P.fore * 0.53, -f.P.upper - f.P.fore * 0.82, false);
    const s = tintRings(f, WHEAT, () => front(f, 'cream', 'linen', 0.05, 1.05));
    const o = openBody(f, T[1], { tex: 'leather', hem: 'strap', grow: 0.016, low: -0.01, gaps: [0.95, 0.8, 0.52, 0.2, 0.03, 0.03], lining: HIDE_DARK });
    // laces over the open throat
    for (let i = 0; i < 3; i++) for (const d of [-1, 1]) {
      const y = h * (0.86 - i * 0.13);
      const w = 0.075 - i * 0.012;
      const z = (yy: number, x: number): number => ringPoint({ ...ringAt(s, yy), y: yy }, x * 3).z + 0.012;
      rope(f, 'chest', [[-w * d, y + 0.022, z(y, -w)], [0, y, z(y, 0) + 0.006], [w * d, y - 0.022, z(y, w)]], 0.007, ROPE, false, 4);
    }
    mend(f, 'chest', o, '#b98a58', -0.135, h * 0.42, 0.1, 0.095, 0.12);
    skirts(f, T[1], { up: 0.24, out: 0.035, tex: 'leather', hem: 'strap', grow: 0.014, gap: 0.05, wave: 0.02, waves: 5, tear: 0.012 });
    const g = girdle(f, 0.03, 0.062, 0.03, HIDE_DARK);
    pouch(f, g, -0.155, -0.035);
    coil(f, 0.17, -0.055, f.P.torsoD / 2 + 0.05);
  },
  // the old fisher: a long wool coat (dye) hanging open over a brown waistcoat, torn at the hem, a rope for a belt with a bone hook
  tidewatch_coat: (f, L) => {
    const T = L.topColor;
    const r = sleeves(f, T[1], { tex: 'wool', skin: L.skin[1], end: 0.72, puff: 0.022, wide: 0.012, tear: 0.012 });
    const s = tintRings(f, '#6d5443', () => front(f, 'walnut', 'wool', -0.05, 0.9));
    tint(f, BRASS, () => { for (const y of [0.3, 0.2, 0.1]) sew(f, 'chest', s, button(0.017), 'gold', 0, y, { kind: M, out: 0.004 }); });
    tint(f, '#6d5443', () => skirts(f, 'walnut', { up: 0.26, out: 0.02, tex: 'wool', grow: 0.0, arc: [-0.8, 0.8], cols: 10, tear: 0.03, seed: 9 }));
    openBody(f, T[1], { tex: 'wool', grow: 0.02, low: -0.01, gaps: [0.7, 0.62, 0.42, 0.33, 0.32, 0.32], lining: SOOT });
    skirts(f, T[1], { up: 0.17, out: 0.075, tex: 'wool', gap: 0.32, grow: 0.02, tear: 0.035, seed: 4, wave: 0.04 });
    f.belted = true;
    const W = f.P.torsoW / 2 + 0.034;
    const D = f.P.torsoD / 2 + 0.034;
    for (const dy of [0.012, -0.014]) rope(f, 'chest', Array.from({ length: 12 }, (_, i) => {
      const p = ringPoint({ y: 0.02 + dy, rx: W, rz: D }, (i / 12) * TAU);
      return [p.x, p.y + 0.006 * Math.sin(i * 2), p.z] as const;
    }), 0.015, ROPE, true, 20);
    knot(f, 0.02, 0.02, D + 0.012);
    hook(f, 0.115, -0.1, D + 0.03);
    // a patch on the outside of his left sleeve
    const p = ringPoint({ ...r.R[2]! }, PI / 2 - 0.35);
    f.as('patch', () => tint(f, '#96503f', () => place(f, 'armR', raised([[-0.052, -0.05], [0.05, -0.054], [0.054, 0.05], [-0.05, 0.052]], 0.008, 0.002, 0.9), 'tan', new THREE.Vector3(p.x + 0.004, p.y, p.z + 0.002), new THREE.Vector3(0.94, 0, 0.34))));
    rolls(f, 'steel', 'knit', { n: 3, out: 0.034, y: -0.004, dip: 0.035 });
  },
  // the sellsword: a quilted gambeson (dye) to the thigh, studded bracers
  sellsword_gambeson: (f, L) => {
    const T = L.topColor;
    const r = sleeves(f, T[1], { tex: 'quilt', hem: null, skin: L.skin[1], end: 0.84, puff: 0.026, wide: 0.012 });
    bracers(f, r, HIDE, -f.P.upper - f.P.fore * 0.08, -f.P.upper - f.P.fore * 0.8, true);
    f.as('quilt', () => shell(f, 'chest', bodyRings(f, { grow: 0.01, low: -0.02 }), T[1], { cols: 18, turn: 0.5, keep: true }));
    skirts(f, T[1], { up: 0.2, out: 0.06, tex: 'quilt', hem: 'seam', grow: 0.01, wave: 0.012, waves: 6 });
  },
  // the feast coat: rich cloth (dye) with a woven pattern and gold braid, slashed puffed shoulders, gold buttons, a lace cuff
  feast_doublet: (f, L) => {
    const h = f.P.torsoH;
    const T = L.topColor;
    const a = f.P.armW / 2;
    const r = sleeves(f, T[1], { tex: 'brocade', hem: 'seam', skin: L.skin[1], end: 0.82, puff: 0.006 });
    for (const s of SIDES) {
      const sx = sideOf(s);
      const R = (y: number, g: number, sh = 1): Ring => ({ y, rx: a + g, rz: a + g + 0.006, x: -sx * 0.004, sh, e: 0.85 });
      const puff = [{ ...R(0.095, -0.055), x: -sx * 0.03 }, R(0.075, 0.012), R(0.02, 0.048), R(-0.045, 0.042), R(-0.084, -0.004, 0.5)];
      // slashes: the gold lining shows between the bands
      shell(f, `arm${s}`, puff, (i) => (i % 3 === 0 ? 'gold' : T[1]), { cols: 15, keep: true, tex: () => 'twill' });
      f.as('linen', () => tint(f, '#f4efe2', () => shell(f, `arm${s}`, [
        { ...r[s][5]!, y: r[s][5]!.y - 0.004, rx: a + 0.026, rz: a + 0.028, at: folds(8, 0.1) }, { ...r[s][5]!, y: r[s][5]!.y - 0.03, rx: a + 0.03, rz: a + 0.032, at: folds(8, 0.14), sh: 0.95 }, { ...r[s][5]!, y: r[s][5]!.y - 0.02, rx: a - 0.01, rz: a - 0.01, sh: 0.5 },
      ], 'cream', { cols: 16, keep: true, bone2: `fore${s}` })));
    }
    const b = bodyRings(f, { grow: 0.012, low: -0.02 });
    f.as('brocade', () => shell(f, 'chest', b, T[1], { cols: 18, turn: 0.5, keep: true }));
    // the button strip and two rows of braid
    const BRAID: Ring[] = [b[1]!, b[2]!, b[3]!, { ...ringAt(b, 0.05), y: 0.05 }];
    f.as('seam', () => {
      for (const x of [-0.1, 0, 0.1]) shell(f, 'chest', BRAID.map((q) => ({ ...q, rx: q.rx + 0.008, rz: q.rz + 0.008 })), 'gold', { cols: 1, keep: true, arc: (j) => { const w = (x === 0 ? 0.024 : 0.012) / BRAID[j]!.rx; const m = Math.sign(x) * (Math.abs(x) / BRAID[j]!.rx) ** (1 / 0.62); return [m - w * (x ? 1 : 0.12) - (x ? 0 : 0.0), m + w * (x ? 1 : 0.12)]; }, tex: () => 'twill' });
    });
    tint(f, '#f0c052', () => { for (let i = 0; i < 5; i++) sew(f, 'chest', b, button(0.02, 0.018, 9), 'gold', 0, h * (0.84 - i * 0.155), { kind: M, out: 0.012 }); });
    skirts(f, T[1], { up: 0.27, out: 0.05, tex: 'brocade', hem: 'seam', grow: 0.012, wave: 0.03, waves: 8 });
    girdle(f, 0.03, 0.046, 0.026, '#3b2a24', BRASS);
    ruff(f);
  },
  // the market dress: a fine bright dress (dye), laced bodice, white puffed sleeves and collar, a full skirt to the ankle
  marketday_dress: (f, L) => {
    const h = f.P.torsoH;
    const T = L.topColor;
    tint(f, '#f1ebdc', () => sleeves(f, 'cream', { tex: 'linen', skin: L.skin[1], end: 0.66, puff: 0.05, wide: 0.004, hem: 'seam', gather: true }));
    tint(f, '#f1ebdc', () => front(f, 'cream', 'linen', -0.02, 0.9));
    const o = openBody(f, T[1], { tex: 'twill', hem: 'seam', grow: 0.012, low: 0.0, gaps: [0.9, 0.8, 0.5, 0.17, 0.06, 0.06], lining: SOOT });
    for (let i = 0; i < 4; i++) {
      const y = h * (0.72 - i * 0.14);
      const w = [0.17, 0.135, 0.11, 0.095][i]!;
      const z = ringPoint({ ...ringAt(o, y), y }, 0).z + 0.012;
      rope(f, 'chest', [[-w, y, z - 0.012], [0, y - 0.012, z + 0.006], [w, y, z - 0.012]], 0.008, '#8a3b2e', false, 4);
    }
    skirts(f, T[1], { up: 0.075, out: 0.17, tex: 'twill', hem: 'seam', grow: 0.012, wave: 0.055, waves: 9, cols: 36 });
    f.as('linen', () => tint(f, '#f1ebdc', () => {
      // a wide white collar over the shoulders
      const W = f.P.torsoW / 2;
      const D = f.P.torsoD / 2;
      const e = folds(12, 0.03);
      shell(f, 'chest', [{ y: h + 0.02, rx: 0.17, rz: 0.13, sh: 0.8 }, { y: h + 0.008, rx: W * 0.86, rz: D * 0.86 }, { y: h - 0.05, rx: W + 0.04, rz: D + 0.028, at: e }, { y: h - 0.085, rx: W + 0.055, rz: D + 0.045, at: e, sh: 0.95 }, { y: h - 0.08, rx: W + 0.03, rz: D + 0.02, sh: 0.5 }], 'cream', { cols: 24, keep: true, arc: () => [0.5, TAU - 0.5], lip: [0.94, 0.01], tex: (j) => (j === 2 ? 'seam' : null) });
    }));
  },
};
/** Draws in a shade and gives the rings back. */
function tintRings<T>(f: F, hex: string, draw: () => T): T {
  let r!: T;
  tint(f, hex, () => { r = draw(); });
  return r;
}
function ruff(f: F): void {
  const h = f.P.torsoH;
  const e = (k: number) => (th: number): { dy: number; k: number; sh: number } => ({ dy: 0.012 * k * Math.cos(th * 11), k: 1, sh: 0.85 + 0.15 * Math.cos(th * 11) });
  f.as('linen', () => tint(f, '#f4efe2', () => shell(f, 'chest', [{ y: h + 0.02, rx: 0.15, rz: 0.13, sh: 0.6 }, { y: h + 0.022, rx: 0.235, rz: 0.205, at: e(1) }, { y: h + 0.006, rx: 0.245, rz: 0.215, at: e(1), sh: 0.9 }, { y: h - 0.02, rx: 0.16, rz: 0.13, sh: 0.5 }], 'cream', { cols: 22, keep: true, tex: (j) => (j === 1 ? 'seam' : null) })));
}
/** What hangs from the belt is on the skirt bone (at rest the same place as the chest's): it swings with the cloth, never through it. */
function pouch(f: F, g: readonly Ring[], x: number, y: number): void {
  const p = ringPoint({ ...g[1]!, y }, Math.asin(Math.min(0.99, Math.abs(x) / g[1]!.rx) ** (1 / 0.62)) * Math.sign(x));
  const ry = Math.sign(x) * 0.35;
  f.as('leather', () => tint(f, HIDE_RED, () => {
    f.box('skirt', 0.135, 0.125, 0.075, 'walnut', x, y - 0.03, p.z + 0.022, { r: 0.028, s: 1, ry });
    f.box('skirt', 0.145, 0.075, 0.084, 'walnut', x, y + 0.012, p.z + 0.024, { r: 0.022, s: 1, ry, tex: 'strap', bot: 0.006 });
  }));
  tint(f, IRON, () => f.add('skirt', button(0.016, 0.014, 8), 'silver', x + Math.sin(ry) * 0.068, y - 0.012, p.z + 0.022 + 0.045, { ry, kind: M }));
}
/** A coil of rope hung from the belt: three loops and the turn that holds them. */
function coil(f: F, x: number, y: number, z: number): void {
  for (let k = 0; k < 3; k++) rope(f, 'skirt', Array.from({ length: 9 }, (_, i) => {
    const t = (i / 9) * TAU;
    return [x + Math.sin(t) * (0.05 + k * 0.004) + (k - 1) * 0.012, y - 0.045 + Math.cos(t) * (0.085 + (k % 2) * 0.008), z + (k - 1) * 0.018 + 0.006 * Math.sin(t * 2)] as const;
  }), 0.013, k === 1 ? '#b8935c' : ROPE, true, 14);
  f.as('rope', () => tint(f, ROPE, () => f.box('skirt', 0.045, 0.045, 0.07, 'tan', x, y + 0.03, z - 0.004, { r: 0.016, s: 2 })));
}
function knot(f: F, x: number, y: number, z: number): void {
  rope(f, 'chest', [[x - 0.05, y, z], [x - 0.01, y + 0.034, z + 0.014], [x + 0.036, y + 0.008, z + 0.018], [x + 0.004, y - 0.03, z + 0.022], [x - 0.036, y + 0.004, z + 0.018], [x + 0.045, y + 0.004, z + 0.004]], 0.016, ROPE, false, 12);
  for (const [dx, l] of [[-0.02, 0.1], [0.018, 0.13]] as const) rope(f, 'chest', [[x + dx * 0.4, y - 0.01, z + 0.014], [x + dx, y - l * 0.5, z + 0.02], [x + dx * 1.6, y - l, z + 0.016]], 0.012, ROPE, false, 4);
}
/** A bone fish hook on a loop. */
function hook(f: F, x: number, y: number, z: number): void {
  rope(f, 'skirt', [[x, y + 0.13, z - 0.02], [x + 0.006, y + 0.09, z], [x, y + 0.062, z + 0.002]], 0.007, ROPE, false, 4);
  const g = cordGeo([[0, 0.065, 0], [0.004, 0.02, 0], [0, -0.03, 0], [-0.025, -0.052, 0], [-0.05, -0.032, 0], [-0.05, 0, 0]], 0.011, { seg: 10, sides: 4 });
  f.as('skin', () => tint(f, '#ece3cc', () => {
    f.add('skirt', g, 'cream', x, y, z + 0.004);
    f.spike('skirt', 0.026, 0.045, 0.02, 'cream', x - 0.045, y - 0.006, z + 0.004, { rz: -0.25 });
    f.ball('skirt', 0.017, 'cream', x, y + 0.066, z + 0.004, 1, 1, 1, 2);
  }));
}

// ---------- bottoms ----------
const trousers = (f: F, c: Paint, tex: DetailName, o: { thigh: number; knee: number; hem: number }): void => {
  f.as(tex, () => {
    seat(f, c, -0.02);
    legs(f, c, { ...o, cols: 10 });
  });
};
const bottoms: Record<string, (f: F, L: Look) => void> = {
  // stout wool, full at the knee, stuffed into the boots
  roadworn_trousers: (f, L) => {
    trousers(f, L.legsColor[1], 'wool', { thigh: 0.008, knee: 0.018, hem: 0.018 });
  },
  // fine hose with a garter and a bow under the knee
  feast_hose: (f, L) => {
    trousers(f, L.legsColor[1], 'twill', { thigh: 0.0, knee: -0.01, hem: -0.01 });
  },
};

// ---------- shoes ----------
const shoes: Record<string, (f: F, a: PaletteName, b: PaletteName) => void> = {
  // heavy worn boots, mud on them, a buckled strap over the trouser leg
  roadworn_boots: (f) => {
    const k = f.P.legW / 2;
    f.as('boot', () => tint(f, '#6a4e3a', () => {
      const from = f.pieces.length;
      boots(f, 'walnut', { shaft: 0.165, wide: 0.004, toe: 0.05, high: 0.09, soleH: 0.034, rim: 0.012, round: true, sole: 'outline' });
      for (const p of f.pieces.slice(from)) if (p.color === 'outline') p.hex = '#33251d';
    }));
    for (const s of SIDES) {
      const sx = sideOf(s);
      const y = -shinLen(f) + 0.178;
      const x = sx * 0.018;
      const R = (yy: number, g: number, sh = 1): Ring => ({ y: yy, rx: k + g, rz: k + g + 0.006, x, sh });
      f.as('leather', () => tint(f, HIDE, () => shell(f, `shin${s}`, [R(y + 0.03, 0.0, 0.6), R(y + 0.03, 0.034), R(y - 0.026, 0.036), R(y - 0.026, 0.0, 0.45)], 'walnut', { cols: 12, turn: 0.5, keep: true, tex: (j) => (j === 1 ? 'strap' : null) })));
      const p = ringPoint(R(y, 0.036), sx * 0.9);
      buckle(f, `shin${s}`, p, new THREE.Vector3(Math.sin(sx * 0.9), 0, Math.cos(sx * 0.9)), 0.058, 0.058, 0.012);
      // the trouser leg bulges over the strap
    }
  },
  // polished boots with a turned-down cuff
  feast_boots: (f) => {
    f.as('leather', () => {
      const from = f.pieces.length;
      boots(f, 'walnut', { shaft: 0.205, wide: 0.002, toe: 0.035, high: 0.085, soleH: 0.024, round: true, sole: 'outline', cuff: 'tan', cuffOut: 0.024, cuffH: 0.055 });
      for (const p of f.pieces.slice(from)) p.hex = p.color === 'tan' ? '#94643a' : p.color === 'outline' ? '#2b1d18' : '#5a3322';
    });
  },
};

// ---------- outers ----------
type Outer = (f: F, a: PaletteName, b: PaletteName) => void;
const outers: Record<string, Outer> = {
  // a worn wool cloak (dye): thrown over the shoulders, torn and mended, a leather plate over the right shoulder
  roadworn_cloak: (f, a) => {
    const deep = ramp4(a)[2];
    const m = shoulders(f, a, { low: f.P.torsoH * 0.55, out: 0.145, gap: 0.62, tex: 'wool', tear: 0.022, seed: 2 });
    armCloth(f, a);
    rolls(f, a, 'wool', { n: 1, out: 0.05, y: -0.015, dip: 0.05 });
    const c = backCloth(f, a, { up: 0.17, out: 0.09, tex: 'wool', tear: 0.07, seed: 21, lining: deep });
    foldMend(f, 'cape', c, '#a8794a', PI - 0.32, 0.17, -0.36, -0.47, folds(13, 0.07));
    for (let i = 0; i < 3; i++) rope(f, 'cape', [[-0.17 + i * 0.03, -0.4, 0], [-0.165 + i * 0.03, -0.36, 0]].map(([x, y]) => {
      const q = ringAt(c, y!);
      return [x!, y!, (q.z ?? 0) - ringPoint({ ...q, z: 0 }, 0.2).z - 0.02] as const;
    }), 0.006, ROPE, false, 2);
    pauldron(f, 'R', HIDE, 'leather', false, 2);
    // two studs hold it at the collar
    for (const sx of [-1, 1]) {
      const p = ringPoint(m[1]!, sx * 0.72);
      tint(f, IRON, () => f.add('chest', button(0.022, 0.016, 9), 'silver', p.x, p.y - 0.01, p.z + 0.012, { ry: sx * 0.5, rx: -0.3, kind: M }));
    }
  },
  // a fishing net over the right shoulder
  tidewatch_net: (f) => net(f),
  // the surcoat (dye): a torn cloth front and back, belted, an iron shoulder, a dagger
  sellsword_surcoat: (f, a) => {
    const r0 = bodyRings(f, { grow: 0.026, low: 0.0 });
    for (const d of [0, PI]) {
      f.as('wool', () => shell(f, 'chest', r0.slice(0, 5), a, { cols: 10, keep: true, arc: (j) => [d - [1.2, 1.15, 0.92, 0.88, 0.88][j]!, d + [1.2, 1.15, 0.92, 0.88, 0.88][j]!] }));
      skirts(f, a, { up: 0.13, out: 0.085, tex: 'wool', grow: 0.026, arc: [d - 0.88, d + 0.88], cols: 14, tear: 0.06, seed: 7 + d, wave: 0.03 });
    }
    rolls(f, a, 'wool', { n: 3, out: 0.036, dip: 0.045 });
    // two old cuts, sewn up
    for (const [x, y, rz] of [[-0.06, 0.29, 0.75], [0.07, 0.17, 0.85]] as const) {
      f.as('skin', () => tint(f, '#3a1a1c', () => sew(f, 'chest', r0, raised([[-0.07, 0], [0, -0.012], [0.07, 0], [0.01, 0.014]], 0.003, 0.002, 1), 'outline', x, y, { rz, out: 0.003 })));
      for (const k of [-0.035, 0.03]) f.as('rope', () => tint(f, ROPE, () => sew(f, 'chest', r0, raised([[-0.004, -0.018], [0.004, -0.018], [0.004, 0.018], [-0.004, 0.018]], 0.006, 0.001, 0.9), 'tan', x + Math.cos(rz) * k, y + Math.sin(rz) * k, { rz, out: 0.005 })));
    }
    girdle(f, 0.03, 0.06, 0.046, HIDE);
    pauldron(f, 'R', '#aab2c0', 'metal', true, 3);
    dagger(f);
  },
  // the feast mantle: heavy cloth (dye) with gold braid, a fur collar with dark tips, a gold clasp
  feast_mantle: (f, a, b) => {
    backCloth(f, a, { up: 0.1, out: 0.11, tex: 'twill', hem: 'brocade', lining: b, liningTex: 'twill', wave: 0.085 });
    const h = f.P.torsoH;
    f.as('fur', () => tint(f, '#f3ead9', () => {
      const W = f.P.torsoW / 2;
      const D = f.P.torsoD / 2;
      const e = folds(9, 0.03);
      const g = 0.5;
      shell(f, 'chest', [{ y: h + 0.034, rx: W * 0.85, rz: D * 0.9, at: e }, { y: h - 0.02, rx: W + 0.113, rz: D + 0.062, at: e }, { y: h - 0.08, rx: W + 0.137, rz: D + 0.088, at: e }, { y: h - 0.13, rx: W + 0.125, rz: D + 0.085, sh: 0.9, at: e }, { y: h - 0.14, rx: W + 0.07, rz: D + 0.04, sh: 0.5 }], 'cream', { cols: 32, keep: true, arc: () => [g, TAU - g], lip: [0.9, 0.03] });
    }));
    f.as('fur', () => tint(f, '#4b3630', () => {
      for (let i = 0; i < 9; i++) {
        const th = 0.8 + (i / 8) * (TAU - 1.6);
        const p = ringPoint({ y: h - 0.07 - (i % 2) * 0.025, rx: f.P.torsoW / 2 + 0.14, rz: f.P.torsoD / 2 + 0.09 }, th);
        place(f, 'chest', raised([[0, -0.03], [0.013, 0.005], [0, 0.016], [-0.013, 0.005]], 0.008, 0.003, 0.9), 'walnut', p, new THREE.Vector3(Math.sin(th), 0.25, Math.cos(th)).normalize());
      }
    }));
    tint(f, '#f0c052', () => {
      const p = ringPoint({ y: h - 0.05, rx: f.P.torsoW / 2 + 0.12, rz: f.P.torsoD / 2 + 0.08 }, 0.52);
      for (const s of [-1, 1]) f.add('chest', button(0.032, 0.022, 12), 'gold', s * p.x, p.y, p.z + 0.006, { ry: s * 0.25, kind: M });
      f.add('chest', cordGeo([[-p.x, 0, p.z + 0.012], [0, -0.035, p.z + 0.05], [p.x, 0, p.z + 0.012]], 0.008, { seg: 8, sides: 4 }), 'gold', 0, p.y, 0, { kind: M });
    });
  },
  // a clean apron (dye) with a pocket, tied behind
  marketday_apron: (f, a) => {
    const g = 0.03;
    f.as('linen', () => {
      const s = skirts(f, a, { up: 0.13, out: 0.185, tex: 'linen', hem: 'hem', grow: g, arc: [-0.85, 0.85], cols: 20, wave: 0.045, waves: 10 });
      sew(f, 'skirt', s, raised([[-0.08, -0.055], [-0.06, -0.07], [0.06, -0.07], [0.08, -0.055], [0.08, 0.055], [-0.08, 0.055]], 0.012, 0.004, 0.8), a, 0, -0.12, { out: 0.02 });
      const W = f.P.torsoW / 2 + g + 0.008;
      const D = f.P.torsoD / 2 + g + 0.008;
      shell(f, 'chest', [{ y: 0.055, rx: W - 0.02, rz: D - 0.02, sh: 0.6 }, { y: 0.055, rx: W, rz: D }, { y: 0.01, rx: W, rz: D }, { y: 0.01, rx: W - 0.02, rz: D - 0.02, sh: 0.5 }], a, { cols: 20, keep: true, tex: (j) => (j === 1 ? 'seam' : null) });
      for (const [x, y, w, l, rz] of [[-0.05, 0.05, 0.075, 0.1, 1.25], [0.05, 0.05, 0.075, 0.1, -1.25], [-0.02, 0.03, 0.05, -0.17, -0.15], [0.03, 0.03, 0.05, -0.15, 0.2]] as const) f.add('chest', blade(w, Math.abs(l), 0.014, Math.sign(l), 0.7 * Math.sign(l)), a, x * 0.2, y, -D - 0.012, { rz });
    });
  },
};
function net(f: F): void {
  const h = f.P.torsoH;
  const D = f.P.torsoD / 2;
  // from the front of the belt over the shoulder and the arm's top to the back: a = along, b = from the neck outward
  const at = (a: number, b: number): [number, number, number] => {
    const t = a * PI;
    const side = 1 - Math.abs(2 * a - 1);
    const drop = 0.34 * Math.max(0, Math.abs(2 * a - 1) - 0.42) / 0.58;
    const x = -(0.1 + 0.245 * b + 0.035 * side * b);
    const y = h - 0.012 + 0.057 * Math.min(1, b * 2.5) - 0.05 * b * b * (1 + side) - 0.05 * (1 - side) - drop * (1.02 - 0.2 * b);
    return [x, y, Math.cos(t) * (D + 0.062 - 0.04 * b * b)];
  };
  // off the body at (a, b): it lies on it, so only the outside of every cord is drawn
  const off = (a: number, b: number): Point => {
    const p = at(a, b);
    const d = (q: Point): THREE.Vector3 => new THREE.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
    const n = d(at(a + 0.02, b)).cross(d(at(a, b + 0.04))).normalize();
    return [n.x, n.y, n.z];
  };
  const [na, nb] = [14, 5];
  for (let i = 0; i <= nb; i++) for (const d of [1, -1]) {
    // the two rows that start on an edge run there both ways
    if (d < 0 && i % nb === 0) continue;
    // diagonals that bounce between the two edges, like knotted mesh
    const across = (j: number): number => {
      const p = (((i + d * j) % (2 * nb)) + 2 * nb) % (2 * nb);
      return (p > nb ? 2 * nb - p : p) / nb;
    };
    rope(f, 'chest', Array.from({ length: na + 1 }, (_, j) => at(j / na, across(j))), 0.0095, i % 2 ? '#a98f69' : '#bda37a', false, na, (t) => off(t, across(Math.round(t * na))));
  }
  for (const b of [0, 1]) rope(f, 'chest', Array.from({ length: 9 }, (_, j) => at(j / 8, b)), 0.014, ROPE, false, 12, (t) => off(t, b));
  for (const a of [0, 1]) rope(f, 'chest', [0, 0.33, 0.66, 1].map((b) => at(a, b)), 0.014, ROPE, false, 5, (t) => off(a, t));
}
function dagger(f: F): void {
  const o = { rz: 0.22, rx: -0.06 };
  const [x, y, z] = [0.235, -0.02, f.P.torsoD / 2 - 0.02];
  const at = (d: number): [number, number, number] => [x + Math.sin(o.rz) * d, y - Math.cos(o.rz) * d, z + 0.055];
  f.as('leather', () => tint(f, HIDE_DARK, () => f.box('skirt', 0.058, 0.23, 0.036, 'walnut', ...at(0.13), { ...o, r: 0.014, s: 2, taperBot: 0.7, tex: 'strap' })));
  tint(f, IRON, () => {
    f.box('skirt', 0.068, 0.034, 0.046, 'silver', ...at(0.03), { ...o, r: 0.01, s: 1, kind: M });
    f.box('skirt', 0.05, 0.034, 0.042, 'silver', ...at(0.24), { ...o, r: 0.012, s: 1, kind: M });
    f.box('skirt', 0.125, 0.026, 0.036, 'silver', ...at(-0.004), { ...o, r: 0.01, s: 1, kind: M });
    f.ball('skirt', 0.023, 'silver', ...at(-0.105), 1, 1, 1, 2, { kind: M });
  });
  f.as('rope', () => tint(f, '#6b4a33', () => f.box('skirt', 0.03, 0.08, 0.03, 'walnut', ...at(-0.055), { ...o, r: 0.012, s: 2 })));
}

// ---------- hats ----------
const dims = (f: F): { hw: number; hd: number; t: number } => ({ hw: f.P.headW / 2, hd: f.P.headD / 2, t: HEAD_BOTTOM + f.P.headH });
type HatFn = (f: F, a: PaletteName, b: PaletteName, c?: PaletteName) => void;
const hats: Record<string, HatFn> = {
  // a sou'wester of soft old felt (dye): a dented crown, a wide wavy torn brim, a patch
  tidewatch_hat: (f, a) => {
    const { hw, hd, t } = dims(f);
    const e = 0.72;
    const wavy = (amp: number) => (th: number): { dy: number; k: number; sh: number } => ({ dy: amp * (0.55 * Math.sin(th * 3 + 0.8) + 0.4 * Math.sin(th * 5 + 2) + 0.35 * Math.cos(th)) + (amp > 0.03 ? -0.012 * rnd(Math.round(th * 7), 3) : 0), k: 1 + 0.03 * Math.sin(th * 4), sh: 0.92 + 0.08 * Math.sin(th * 3 + 0.8) });
    const R = (y: number, g: number, o: Partial<Ring> = {}): Ring => ({ y, rx: hw + g, rz: hd + g, e, z: -0.01, ...o });
    const dent = (th: number): { dy: number; k: number } => ({ dy: 0.014 * Math.sin(th * 2 + 1), k: 1 + 0.025 * Math.sin(th * 3) });
    const crown = [R(t + 0.105, -hw + 0.01, { rx: 0, rz: 0 }), R(t + 0.115, -0.15, { at: dent }), R(t + 0.085, -0.055, { at: dent }), R(t + 0.0, -0.005, { at: dent }), R(t - 0.12, 0.034, { sh: 0.72 })];
    f.as('wool', () => shell(f, 'head', crown, a, { cols: 20, keep: true }));
    const brim = [R(t - 0.112, 0.03, { sh: 0.75 }), R(t - 0.158, 0.165, { at: wavy(0.045) }), R(t - 0.178, 0.205, { at: wavy(0.055) }), R(t - 0.188, 0.2, { at: wavy(0.055), sh: 0.8 }), R(t - 0.135, 0.0, { sh: 0.4 })];
    f.as('wool', () => shell(f, 'head', brim, a, { cols: 30, keep: true, tex: (j) => (j === 1 ? 'hem' : null) }));
    mend(f, 'head', crown, '#9c7a55', -0.13, t - 0.02, 0.12, 0.115, 0.2);
  },
  // an iron skullcap with a riveted band over a leather hood that buckles under the chin
  sellsword_helm: (f) => {
    const { hw, hd, t } = dims(f);
    const e = 0.6;
    const R = (y: number, g: number, o: Partial<Ring> = {}): Ring => ({ y, rx: hw + g, rz: hd + g, e, z: -0.006, ...o });
    const gap = [0.95, 0.98, 0.92, 0.72, 0.42, 0.3];
    f.as('leather', () => tint(f, HIDE, () => shell(f, 'head', [R(t - 0.13, 0.014), R(t - 0.22, 0.026), R(t - 0.32, 0.024), R(0.075, 0.018), R(0.012, -0.03), R(-0.028, -0.09, { sh: 0.7 })], 'walnut', {
      ts: [0, 0.03, 0.09, 0.19, 0.3, 0.4, 0.5, 0.6, 0.7, 0.81, 0.91, 0.97, 1],
      arc: (j) => [gap[j]!, TAU - gap[j]!],
      lip: [0.93, 0.03],
    })));
    const dome = [R(t + 0.105, 0, { rx: 0, rz: 0 }), R(t + 0.1, -0.17), R(t + 0.065, -0.07), R(t - 0.005, 0.008), R(t - 0.09, 0.036), R(t - 0.12, 0.038)];
    tint(f, '#8d95a4', () => shell(f, 'head', dome, ['steel', M], { cols: 20, keep: true }));
    const band = [R(t - 0.096, 0.03, { sh: 0.6 }), R(t - 0.096, 0.056), R(t - 0.152, 0.058), R(t - 0.152, 0.01, { sh: 0.4 })];
    tint(f, '#a7afbd', () => shell(f, 'head', band, ['steel', M], { cols: 20, keep: true }));
    rivets(f, 'head', R(t - 0.124, 0.058), Array.from({ length: 12 }, (_, i) => ((i + 0.5) / 12) * TAU), 0.017, '#c9ced8');
  },
  // a wide velvet cap (dye) with a gold band and a white plume
  feast_beret: (f, a, b) => {
    const { hw, hd, t } = dims(f);
    const e = 0.85;
    const slouch = (k: number) => (th: number): { dy: number; k: number; sh: number } => ({ dy: 0.035 * k * Math.sin(th - 0.5), k: 1 + 0.02 * k * Math.cos(th * 8), sh: 0.9 + 0.1 * Math.cos(th * 8) });
    const R = (y: number, g: number, o: Partial<Ring> = {}): Ring => ({ y, rx: hw + g, rz: hd + g, e, z: -0.015, ...o });
    f.as('wool', () => shell(f, 'head', [R(t + 0.1, 0, { rx: 0, rz: 0, at: slouch(1) }), R(t + 0.105, -0.13, { at: slouch(1) }), R(t + 0.075, 0.02, { at: slouch(1) }), R(t + 0.02, 0.085, { at: slouch(1) }), R(t - 0.03, 0.08, { at: slouch(0.6), sh: 0.85 }), R(t - 0.06, 0.02, { sh: 0.6, e: 0.7 })], a, { cols: 24, keep: true }));
    const band = [R(t - 0.05, 0.0, { e: 0.62, sh: 0.6 }), R(t - 0.05, 0.022, { e: 0.62 }), R(t - 0.105, 0.026, { e: 0.62 }), R(t - 0.105, 0.0, { e: 0.62, sh: 0.5 })];
    shell(f, 'head', band, b, { cols: 20, keep: true, tex: (j) => (j === 1 ? 'seam' : 'twill') });
    const p = ringPoint(band[1]!, 0.95);
    f.as('fur', () => {
      for (const [len, w, lean, c] of [[0.42, 0.14, 0.85, '#f6f1e6'], [0.3, 0.12, 1.25, '#e3dccb']] as const) tint(f, c, () => f.add('head', feather(len, w, 0.03, 1.1, [0.3, 0.9, 1, 0.95, 0.7, 0]), 'white', p.x, p.y, p.z + 0.012, { ry: 0.5, rz: -lean + 0.3 }));
    });
    tint(f, '#f0c052', () => f.add('head', button(0.036, 0.024, 12), 'gold', p.x + 0.006, p.y - 0.012, p.z + 0.01, { ry: 0.95, kind: M }));
  },
  // a tied headscarf (dye) with a sewn edge
  marketday_kerchief: (f, a) => {
    const { hw, hd, t } = dims(f);
    const e = 0.62;
    // low behind, high over the brow
    const tilt = (k: number) => (th: number): { dy: number; k: number; sh: number } => ({ dy: 0.075 * k * Math.cos(th), k: 1 + 0.012 * Math.cos(th * 7), sh: 0.88 + 0.12 * Math.cos(th * 7) });
    const R = (y: number, g: number, o: Partial<Ring> = {}): Ring => ({ y, rx: hw + g, rz: hd + g, e, ...o });
    f.as('linen', () => {
      shell(f, 'head', [R(t + 0.032, 0, { rx: 0, rz: 0 }), R(t + 0.03, -0.12), R(t - 0.005, -0.028), R(t - 0.07, 0.018, { at: tilt(0.4) }), R(t - 0.16, 0.026, { at: tilt(1) }), R(t - 0.205, 0.032, { at: tilt(1) }), R(t - 0.2, 0.0, { at: tilt(1), sh: 0.5 })], a, { cols: 24, keep: true, tex: (j) => (j === 4 ? 'hem' : null) });
      // tied over the brow
      f.ball('head', 0.036, a, 0, t - 0.085, hd + 0.045, 1.2, 1, 0.8, 2);
      for (const s of [-1, 1]) f.add('head', blade(0.09, 0.15, 0.026, 1, 0.6), a, s * 0.02, t - 0.08, hd + 0.045, { rz: -s * 1.05 });
      f.ball('head', 0.045, a, 0, t - 0.27, -hd - 0.04, 1.2, 0.9, 0.8, 2);
      for (const s of [-1, 1]) f.add('head', blade(0.12, 0.2, 0.02, -1, -0.65), a, s * 0.02, t - 0.27, -hd - 0.045, { rz: s * 0.45, rx: 0.15 });
    });
  },
};

// ---------- faces ----------
const line = (f: F, x: number, y: number, w: number, bend: number, t: number, hex: string, rz: number): void =>
  f.as('skin', () => tint(f, hex, () => f.add('head', curve(w, bend, t, 5), 'rust', x, y, headFrontZ(f.P, x, y) + 0.004, { rz })));
const faces: Record<string, (f: F) => void> = {
  // two laugh lines under each eye
  laugh_lines: (f) => {
    const y = 0.37 * f.P.headH;
    for (const s of [-1, 1]) for (const [d, w] of [[0.058, 0.05], [0.075, 0.036]] as const) line(f, s * (0.215 * f.P.headW + 0.022), y - d, w, 0.012, 0.006, '#b9775a', s * 0.35);
  },
  // an old scar over the left cheek
  old_scar: (f) => {
    const y = 0.25 * f.P.headH;
    line(f, 0.315 * f.P.headW, y, 0.11, 0.006, 0.009, '#c0665c', 0.75);
    line(f, 0.315 * f.P.headW + 0.012, y + 0.004, 0.032, 0, 0.007, '#c0665c', -0.75);
  },
};

/** Belted coats and dresses that go without the keeper's waist apron: it would hide the piece you put on. */
export const NO_APRON: ReadonlySet<string> = new Set(Object.keys(tops));

let done = false;
/** Puts the pieces in the doll's part tables (blocky/figure.ts, once). */
export function register(): void {
  if (done) return;
  done = true;
  Object.assign(TOPS, tops);
  Object.assign(BOTTOMS, bottoms);
  Object.assign(OUTER, outers);
  Object.assign(SHOES, shoes);
  Object.assign(FACE, faces);
  for (const [id, build] of Object.entries(hats)) HATS[id] = { build, covers: true, hides: 'all', fallback: ['steel', 'gold'] };
}

const outfit = (skin: PaletteName, o: { top: string; topC: PaletteName; bottoms: string; legsC: PaletteName; shoes: string; outer?: string; outerDye?: Dye; hat?: string; hatDye?: Dye; face?: string }): Look => ({
  skin: ramp4(skin), hair: ramp4('walnut'), hairStyle: 'short', top: o.top, topColor: ramp4(o.topC), bottoms: o.bottoms, legsColor: ramp4(o.legsC), shoes: ramp4('walnut'),
  shoesStyle: o.shoes, outer: o.outer, outerDye: o.outerDye, hat: o.hat, hatDye: o.hatDye, face: o.face,
});
/** The five outfits as on the owner's sheet, and the first one's pieces in other dyes and mixes. */
export const OUTFITS: Readonly<Record<string, Look>> = {
  adventurer: outfit('skin', { top: 'roadworn_jerkin', topC: 'oak', bottoms: 'roadworn_trousers', legsC: 'slate', shoes: 'roadworn_boots', outer: 'roadworn_cloak', outerDye: ['crimson', 'gold'] }),
  fisher: outfit('skin', { top: 'tidewatch_coat', topC: 'gold', bottoms: 'roadworn_trousers', legsC: 'dusk', shoes: 'roadworn_boots', outer: 'tidewatch_net', hat: 'tidewatch_hat', hatDye: ['navy', 'sky'], face: 'laugh_lines' }),
  sellsword: outfit('skin', { top: 'sellsword_gambeson', topC: 'steel', bottoms: 'roadworn_trousers', legsC: 'slate', shoes: 'roadworn_boots', outer: 'sellsword_surcoat', outerDye: ['crimson', 'gold'], hat: 'sellsword_helm', face: 'old_scar' }),
  feast: outfit('skin', { top: 'feast_doublet', topC: 'crimson', bottoms: 'feast_hose', legsC: 'cream', shoes: 'feast_boots', outer: 'feast_mantle', outerDye: ['crimson', 'gold'], hat: 'feast_beret', hatDye: ['crimson', 'gold'] }),
  market: outfit('skin', { top: 'marketday_dress', topC: 'sky', bottoms: 'feast_hose', legsC: 'cream', shoes: 'feast_boots', outer: 'marketday_apron', outerDye: ['green', 'lime'], hat: 'marketday_kerchief', hatDye: ['cream', 'gold'] }),
  // the same pieces, other dyes and mixes
  mixGreen: outfit('tan', { top: 'roadworn_jerkin', topC: 'forest', bottoms: 'feast_hose', legsC: 'tan', shoes: 'feast_boots', outer: 'roadworn_cloak', outerDye: ['sky', 'gold'], hat: 'feast_beret', hatDye: ['green', 'gold'] }),
  mixPlum: outfit('oak', { top: 'tidewatch_coat', topC: 'plum', bottoms: 'roadworn_trousers', legsC: 'forest', shoes: 'roadworn_boots', outer: 'feast_mantle', outerDye: ['navy', 'gold'], hat: 'marketday_kerchief', hatDye: ['orange', 'gold'] }),
};
