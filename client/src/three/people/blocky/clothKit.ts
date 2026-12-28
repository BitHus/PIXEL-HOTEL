// CLOTH KIT (artist 24 Dec, sheets clothes-daily / clothes-rare): a garment is ONE soft shell instead of stacked boxes. A shell is a
// tube through rings (a rounded square, a little boxy like the doll): shirts, sleeves that run over the elbow, skirts with folds, hat
// crowns and brims, boots. It costs 2 triangles per cell, so a whole sleeve is cheaper than the three blocks it replaces, and it
// carries three things a box cannot: a baked shade (dark in a fold and under a hem), a colour per band or per cell (stripes, checks,
// panes) and a second bone (cloth that bends with the elbow, the knee or the hip).
// Angles: 0 = the front (+z), a quarter turn = the figure's left on screen (+x), pi = the back.
import * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import type { BoneName, MatKind } from '../rig3d.ts';
import type { BlockyBuilder, PartOpts } from './builder.ts';
import { DETAIL, FIT, type DetailName } from '../rugged/detail.ts';

type F = BlockyBuilder;
const TAU = Math.PI * 2;

export interface Ring {
  y: number;
  /** Half widths (x, z) and where the ring's middle is. */
  rx: number;
  rz: number;
  x?: number;
  z?: number;
  /** 1 = an ellipse, 0.5 = nearly the doll's rounded box. Default 0.62. */
  e?: number;
  /** Baked shade 0..1 (default 1). */
  sh?: number;
  /** Share of the second bone (0 = all on the piece's own bone). */
  w?: number;
  /** How deep the folds are here (units, outward on a crest). */
  fold?: number;
  /** Moves the ring's points at an angle: up (dy) and out (k scales the half widths). */
  at?: (th: number) => { dy?: number; k?: number; sh?: number };
}
export type Paint = PaletteName | readonly [PaletteName, MatKind] | null;
export interface ShellOpts {
  cols?: number;
  /** An open shell (a waistcoat, a cape): the arc per ring, from a0 to a1 (a0 < a1). Closed without it. */
  arc?: (j: number) => readonly [number, number];
  /** Where an open shell's columns stand along its arc (0..1, cols + 1 numbers): a narrow first and last one is a sewn edge. */
  ts?: readonly number[];
  /** An open shell's two edges turn in: the edge points again, x scaled by [0] and moved back by [1] (the thickness; paint gets i = -1
   *  and i = cols for these cells). */
  lip?: readonly [number, number];
  /** Folds round the shell: the columns alternate crest and crease (cols = 2 x folds). */
  folds?: number;
  /** How dark a crease is (default 0.78). */
  crease?: number;
  bone2?: BoneName;
  /** Turns the columns by this share of a column (a flat front without a seam in its middle: 0.5). */
  turn?: number;
  kind?: MatKind;
  /** Shade of one cell (a woven check): multiplies. */
  cell?: (i: number, j: number) => number;
  /** Faceted instead of smooth. */
  flat?: boolean;
  /** Its columns make a pattern (tabs, points): never cut coarser. */
  keep?: boolean;
  o?: PartOpts;
  at?: readonly [number, number, number];
  /** The detail layer per strip (dolls with Proportions.detail only; default the builder's f.tex). */
  tex?: (j: number) => DetailName | null;
}

const signPow = (v: number, e: number): number => Math.sign(v) * Math.abs(v) ** e;

/** A point of a ring at angle th. */
export function ringPoint(r: Ring, th: number, out = new THREE.Vector3(), fold = 0): THREE.Vector3 {
  const e = r.e ?? 0.62;
  const a = r.at?.(th);
  const k = a?.k ?? 1;
  const s = signPow(Math.sin(th), e);
  const c = signPow(Math.cos(th), e);
  return out.set((r.x ?? 0) + s * (r.rx * k + fold), r.y + (a?.dy ?? 0), (r.z ?? 0) + c * (r.rz * k + fold));
}

/** Adds a shell through `rings` (top to bottom, or inside to outside with the outside facing out). `paint` = one colour, one per
 *  strip, or a colour per cell (i round, j down); null leaves the cell out. */
export function shell(f: F, bone: BoneName, rings: readonly Ring[], paint: Paint | readonly Paint[] | ((i: number, j: number) => Paint), opts: ShellOpts = {}): void {
  let cols = opts.ts ? opts.ts.length - 1 : opts.folds ? opts.folds * 2 : opts.cols ?? 12;
  const open = !!opts.arc;
  let folds = opts.folds;
  // a very full outfit is cut a little coarser (builder.lean, figure.ts): only shells without a pattern round them
  if (f.lean < 1 && !opts.ts && !opts.cell && !opts.keep && (typeof paint !== 'function' || rings.every((_, j) => Array.from({ length: cols }, (_x, i) => String(paint(i, j)) === String(paint(0, j))).every(Boolean)))) {
    if (folds) cols = 2 * (folds = Math.max(4, Math.round(folds * f.lean)));
    else cols = Math.max(open ? 4 : 5, Math.round(cols * f.lean));
  }
  // a detailed doll is cut finer: only shells that have no pattern of their own round them
  if (f.P.detail && f.lean === 1 && !folds && !opts.ts && !opts.cell && !opts.keep && cols <= 14 && (typeof paint !== 'function' || rings.every((_, j) => Array.from({ length: cols }, (_x, i) => String(paint(i, j)) === String(paint(0, j))).every(Boolean)))) cols = Math.round(cols * 1.6);
  let ni = open ? cols + 1 : cols;
  const nj = rings.length;
  const crease = opts.crease ?? 0.78;
  const P: THREE.Vector3[][] = [];
  const S: number[][] = [];
  for (let i = 0; i < ni; i++) {
    P.push([]);
    S.push([]);
    for (let j = 0; j < nj; j++) {
      const r = rings[j]!;
      const arc = opts.arc?.(j);
      const th = arc ? arc[0] + (arc[1] - arc[0]) * (opts.ts ? opts.ts[i]! : i / cols) : ((i + (opts.turn ?? 0)) / cols) * TAU;
      const down = folds ? i % 2 === 1 : false;
      const fold = r.fold ? (down ? -r.fold : r.fold) * 0.5 : 0;
      P[i]!.push(ringPoint(r, th, new THREE.Vector3(), fold));
      S[i]!.push((r.sh ?? 1) * (r.at?.(th).sh ?? 1) * (down && r.fold ? 1 - (1 - crease) * Math.min(1, r.fold / 0.03) : 1));
    }
  }
  const lip = open && opts.lip ? 1 : 0;
  if (opts.lip && open) {
    const [kx, dz] = opts.lip;
    const turned = (c: THREE.Vector3[]): THREE.Vector3[] => c.map((v) => new THREE.Vector3(v.x * kx, v.y, v.z - dz));
    P.unshift(turned(P[0]!));
    P.push(turned(P[P.length - 1]!));
    S.unshift(S[0]!.map((v) => v * 0.6));
    S.push(S[S.length - 1]!.map((v) => v * 0.6));
    ni += 2;
  }
  const at = (i: number, j: number): THREE.Vector3 => P[open ? Math.max(0, Math.min(ni - 1, i)) : (i + ni) % ni]![Math.max(0, Math.min(nj - 1, j))]!;
  const du = new THREE.Vector3();
  const dv = new THREE.Vector3();
  const normal = (i: number, j: number): THREE.Vector3 => {
    const n = new THREE.Vector3();
    // the sum of the (up to four) cells round the point, so an end ring keeps its own slope and a pinched ring still has one
    for (const [a, b] of [[0, 0], [-1, 0], [0, -1], [-1, -1]] as const) {
      if (j + b < 0 || j + b >= nj - 1 || (open && (i + a < 0 || i + a >= ni - 1))) continue;
      du.subVectors(at(i + a + 1, j + b), at(i + a, j + b)).add(dv.subVectors(at(i + a + 1, j + b + 1), at(i + a, j + b + 1)));
      dv.subVectors(at(i + a, j + b + 1), at(i + a, j + b)).add(at(i + a + 1, j + b + 1)).sub(at(i + a + 1, j + b));
      n.add(new THREE.Vector3().crossVectors(dv, du));
    }
    return n.lengthSq() < 1e-14 ? n.set(0, 1, 0) : n.normalize();
  };
  const N = P.map((col, i) => col.map((_, j) => normal(i, j)));
  const pick = typeof paint === 'function' ? paint : Array.isArray(paint) && !(paint.length === 2 && typeof paint[1] === 'string' && KINDS.has(paint[1])) ? (_i: number, j: number) => (paint as readonly Paint[])[Math.min(j, paint.length - 1)]! : () => paint as Paint;
  const groups = new Map<string, { c: PaletteName; kind: MatKind; pos: number[]; nor: number[]; col: number[]; w: number[]; uv: number[]; tex: DetailName | null }>();
  // the cloth laid flat, in units: round the shell at its widest ring, and down its middle column
  const flatU: number[] = [0];
  const flatV: number[] = [0];
  if (f.P.detail) {
    const wide = rings.reduce((b, r, j) => (r.rx + r.rz > rings[b]!.rx + rings[b]!.rz ? j : b), 0);
    for (let i = 1; i <= ni; i++) flatU.push(flatU[i - 1]! + P[i % ni]![wide]!.distanceTo(P[i - 1]![wide]!));
    for (let j = 1; j < nj; j++) flatV.push(flatV[j - 1]! + P[0]![j]!.distanceTo(P[0]![j - 1]!));
  }
  const last = open ? ni - 1 : ni;
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  for (let i = 0; i < last; i++) {
    for (let j = 0; j < nj - 1; j++) {
      const p = pick(i - lip, j);
      // the dark inside of a hem or neck is never seen from the game camera: a very full outfit leaves it out
      if (f.lean < 0.7 && nj > 3 && bone !== 'skirt' && opts.bone2 !== 'skirt' && ((j === nj - 2 && (rings[j + 1]!.sh ?? 1) <= 0.5) || (j === 0 && (rings[0]!.sh ?? 1) <= 0.5))) continue;
      if (!p) continue;
      const [c, kind] = typeof p === 'string' ? [p, opts.kind ?? ('matte' as MatKind)] : p;
      const tex = f.P.detail ? (opts.tex?.(j) ?? f.tex) : null;
      const key = `${c}|${kind}|${tex}`;
      let g = groups.get(key);
      if (!g) groups.set(key, (g = { c, kind, pos: [], nor: [], col: [], w: [], uv: [], tex }));
      const i2 = (i + 1) % ni;
      const k = opts.cell?.(i - lip, j) ?? 1;
      for (const tri of [[[i, j], [i, j + 1], [i2, j + 1]], [[i, j], [i2, j + 1], [i2, j]]] as const) {
        const [a, b, d] = tri.map(([x, y]) => P[x]![y]!) as [THREE.Vector3, THREE.Vector3, THREE.Vector3];
        e1.subVectors(b, a).cross(e2.subVectors(d, a));
        if (e1.length() < 1e-8) continue;
        e1.normalize();
        for (const [x, y] of tri) {
          const v = P[x]![y]!;
          const n = opts.flat ? e1 : N[x]![y]!;
          g.pos.push(v.x, v.y, v.z);
          g.nor.push(n.x, n.y, n.z);
          const s = S[x]![y]! * k;
          g.col.push(s, s, s);
          g.w.push(rings[y]!.w ?? 0);
          if (f.P.detail) {
            const t = tex ?? 'wool';
            const round = open ? (t === 'patch' ? 1 / flatU[ni - 1]! : 1 / DETAIL[t]) : Math.max(1, Math.round(flatU[ni]! / DETAIL[t])) / flatU[ni]!;
            g.uv.push(flatU[x === 0 && i === ni - 1 && !open ? ni : x]! * round, FIT.has(t) ? y - j : flatV[y]! / DETAIL[t]);
          }
        }
      }
    }
  }
  const [ax, ay, az] = opts.at ?? [0, 0, 0];
  for (const g of groups.values()) {
    const geo = bufferOf(g.pos, g.nor, g.col, opts.bone2 ? g.w : null);
    if (g.uv.length) geo.setAttribute('flat', new THREE.Float32BufferAttribute(g.uv, 2));
    f.add(bone, geo, g.c, ax, ay, az, { ...opts.o, kind: g.kind, bone2: opts.bone2, tex: g.tex });
  }
}
const KINDS = new Set<string>(['matte', 'metal', 'glow', 'sheen', 'spark', 'ember', 'wing']);

function bufferOf(pos: number[], nor: number[], col: number[], w: number[] | null): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  if (w) g.setAttribute('w2', new THREE.Float32BufferAttribute(w, 1));
  return g;
}

/** The INSIDE of a skirt: two rings that run from the hem back up to the waist. A seated doll lifts its skirt, so the camera looks into it. */
export const inside = (hem: Ring, top: number): Ring[] => [hem, { y: top, rx: Math.min(hem.rx, 0.215), rz: Math.min(hem.rz, 0.145), sh: 0.34 }];

/** Half widths of a run of rings at height y (straight between two rings; the first run that spans y). */
export function ringAt(rings: readonly Ring[], y: number): Ring {
  for (let j = 0; j < rings.length - 1; j++) {
    const a = rings[j]!;
    const b = rings[j + 1]!;
    if (a.y >= y && b.y <= y && a.y > b.y) {
      const k = (a.y - y) / (a.y - b.y);
      const m = (p: number, q: number): number => p + (q - p) * k;
      return { y, rx: m(a.rx, b.rx), rz: m(a.rz, b.rz), x: m(a.x ?? 0, b.x ?? 0), z: m(a.z ?? 0, b.z ?? 0), e: m(a.e ?? 0.62, b.e ?? 0.62) };
    }
  }
  return rings[y > rings[0]!.y ? 0 : rings.length - 1]!;
}

/** Sews a small part (made facing +z) ONTO a shell: at height y and side x of its front (dir 1) or back (-1), lying along the cloth.
 *  `out` = how proud its own middle stands, `rz` turns it in the cloth. */
export function sew(f: F, bone: BoneName, rings: readonly Ring[], geo: THREE.BufferGeometry, c: PaletteName, x: number, y: number, o: { out?: number; rz?: number; dir?: 1 | -1; kind?: MatKind; bone2?: BoneName } = {}): void {
  const dir = o.dir ?? 1;
  const z = (px: number, py: number): number => {
    const r = ringAt(rings, py);
    const e = r.e ?? 0.62;
    const t = Math.min(0.999, Math.abs(px - (r.x ?? 0)) / r.rx) ** (1 / e);
    return (r.z ?? 0) * dir + r.rz * (1 - t * t) ** (e / 2);
  };
  const d = 0.012;
  const n = new THREE.Vector3(z(x - d, y) - z(x + d, y), z(x, y - d) - z(x, y + d), 2 * d).normalize();
  const out = o.out ?? 0.004;
  place(f, bone, geo, c, new THREE.Vector3(x + n.x * out, y + n.y * out, dir * (z(x, y) + n.z * out)), new THREE.Vector3(n.x, n.y, n.z * dir), o);
}
/** Puts a part made facing +z at a point, facing along a normal (upright, `rz` in its own plane). */
export function place(f: F, bone: BoneName, geo: THREE.BufferGeometry, c: PaletteName, p: THREE.Vector3, n: THREE.Vector3, o: { rz?: number; kind?: MatKind; bone2?: BoneName } = {}): void {
  const a = Math.asin(Math.max(-1, Math.min(1, n.x)));
  const [ry, rx] = n.z >= 0 ? [a, Math.atan2(-n.y, n.z)] : [Math.PI - a, Math.atan2(n.y, -n.z)];
  f.add(bone, geo, c, p.x, p.y, p.z, { rx, ry, rz: o.rz ?? 0, kind: o.kind, bone2: o.bone2 });
}

const parts = new Map<string, THREE.BufferGeometry>();
const memo = (key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry => {
  let g = parts.get(key);
  if (!g) parts.set(key, (g = make()));
  return g;
};
/** A flat outline raised off the cloth: its face `t` high (inset by `b`) and a slanted edge down to the cloth: 3n - 2 triangles for n
 *  corners. Points go round counter-clockwise. The edge is darker, so it reads as sewn on. */
export function raised(points: readonly (readonly [number, number])[], t = 0.014, b = 0.01, edge = 0.72): THREE.BufferGeometry {
  return memo(`r${t}:${b}:${edge}:${points.map((p) => `${p[0].toFixed(4)},${p[1].toFixed(4)}`).join(';')}`, () => {
    const n = points.length;
    const cx = points.reduce((s, p) => s + p[0], 0) / n;
    const cy = points.reduce((s, p) => s + p[1], 0) / n;
    const top = points.map(([x, y]) => {
      const l = Math.hypot(x - cx, y - cy) || 1;
      const k = Math.max(0.3, 1 - b / l);
      return new THREE.Vector3(cx + (x - cx) * k, cy + (y - cy) * k, t);
    });
    const low = points.map(([x, y]) => new THREE.Vector3(x, y, -0.004));
    const pos: number[] = [];
    const nor: number[] = [];
    const col: number[] = [];
    const put = (v: THREE.Vector3, m: THREE.Vector3, s: number): void => {
      pos.push(v.x, v.y, v.z);
      nor.push(m.x, m.y, m.z);
      col.push(s, s, s);
    };
    const up = new THREE.Vector3(0, 0, 1);
    for (let i = 1; i < n - 1; i++) for (const v of [top[0]!, top[i]!, top[i + 1]!]) put(v, up, 1);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const m = new THREE.Vector3(low[j]!.y - low[i]!.y, low[i]!.x - low[j]!.x, 0).normalize().add(up).normalize();
      for (const [v, s] of [[low[i]!, edge], [low[j]!, edge], [top[j]!, 0.94], [low[i]!, edge], [top[j]!, 0.94], [top[i]!, 0.94]] as const) put(v, m, s);
    }
    const g = bufferOf(pos, nor, col, null);
    // the face alone, for a very full outfit (builder.add): it lies flat on the cloth, the edge falls away
    const m = (n - 2) * 9;
    const top0 = bufferOf(pos.slice(0, m).map((v, i) => (i % 3 === 2 ? v * 0.6 : v)), nor.slice(0, m), col.slice(0, m), null);
    g.userData.top = top0;
    return g;
  });
}
/** A sewn-on patch or pocket: w x h with cut corners when `cut` > 0 (10 triangles square, 22 with cut corners). */
export function patch(w: number, h: number, t = 0.014, cut = 0): THREE.BufferGeometry {
  const [x, y] = [w / 2, h / 2];
  return raised(cut ? [[-x + cut, -y], [x - cut, -y], [x, -y + cut], [x, y], [-x, y], [-x, -y + cut]] : [[-x, -y], [x, -y], [x, y], [-x, y]], t, Math.min(w, h) * 0.12);
}
/** A round domed button (n triangles). */
export function button(r: number, t = r * 0.6, n = 7): THREE.BufferGeometry {
  return memo(`b${r}:${t}:${n}`, () => {
    const pos: number[] = [];
    const nor: number[] = [];
    const col: number[] = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      const b = ((i + 1) / n) * TAU;
      pos.push(0, 0, t, Math.cos(a) * r, Math.sin(a) * r, 0, Math.cos(b) * r, Math.sin(b) * r, 0);
      nor.push(0, 0, 1);
      for (const q of [a, b]) nor.push(Math.cos(q) * 0.8, Math.sin(q) * 0.8, 0.6);
      col.push(1, 1, 1, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8);
    }
    return bufferOf(pos, nor, col, null);
  });
}
/** A bow facing +z: two loops, a knot and two tails (38 triangles). */
export function bow(f: F, bone: BoneName, c: PaletteName, p: readonly [number, number, number], size: number, back = false, kind?: MatKind): void {
  const n = new THREE.Vector3(0, 0, back ? -1 : 1);
  const s = size;
  const dz = back ? -1 : 1;
  const loop: [number, number][] = [[0, -0.1 * s], [0.62 * s, -0.36 * s], [0.72 * s, 0.3 * s], [0, 0.1 * s]];
  const tail: [number, number][] = [[-0.12 * s, 0], [0.02 * s, -0.95 * s], [0.34 * s, -0.86 * s], [0.12 * s, 0]];
  const flip = (q: [number, number][]): [number, number][] => q.map(([x, y]): [number, number] => [-x, y]).reverse();
  const v = new THREE.Vector3(p[0], p[1], p[2]);
  for (const t of [tail, flip(tail)]) place(f, bone, raised(t, 0.012, 0.012), c, v, n, { kind });
  const v2 = v.clone().setZ(p[2] + dz * 0.012);
  for (const l of [loop, flip(loop)]) place(f, bone, raised(l, 0.03, 0.03), c, v2, n, { kind });
  place(f, bone, patch(0.3 * s, 0.32 * s, 0.03), c, v.clone().setZ(p[2] + dz * 0.026), n, { kind });
}
/** A solid leaf, petal, feather or tongue of cloth along +y, thicker in its middle: two faces of a ridge (8 triangles). */
export function blade(w: number, h: number, t = 0.02, tip = 1, wide = 0.42): THREE.BufferGeometry {
  return memo(`v${w}:${h}:${t}:${tip}:${wide}`, () => {
    const pos: number[] = [];
    const nor: number[] = [];
    const col: number[] = [];
    const B = new THREE.Vector3(0, 0, 0);
    const T = new THREE.Vector3(0, h * tip, 0);
    const L = new THREE.Vector3(-w / 2, h * wide, 0);
    const R = new THREE.Vector3(w / 2, h * wide, 0);
    for (const d of [1, -1]) {
      const M = new THREE.Vector3(0, h * wide, d * t);
      for (const [a, b, c] of [[B, R, M], [R, T, M], [T, L, M], [L, B, M]] as const) {
        const tri = d > 0 ? [a, b, c] : [b, a, c];
        const n = new THREE.Vector3().subVectors(tri[1]!, tri[0]!).cross(new THREE.Vector3().subVectors(tri[2]!, tri[0]!)).normalize();
        for (const v of tri) {
          pos.push(v.x, v.y, v.z);
          nor.push(n.x, n.y, n.z);
          const s = v === B ? 0.72 : 1;
          col.push(s, s, s);
        }
      }
    }
    return bufferOf(pos, nor, col, null);
  });
}
/** A feather, a curling toe, a tongue of flame: a ridged blade `len` long whose width follows `prof` (shares of w, foot to tip) and that
 *  bends by `curl` radians over its length, sideways in its own plane or (`up`) toward +z. */
export function feather(len: number, w: number, t: number, curl: number, prof: readonly number[] = [0.35, 0.95, 1, 0.75, 0], up = false): THREE.BufferGeometry {
  return memo(`f${len}:${w}:${t}:${curl}:${prof.join()}:${up}`, () => {
    const pos: number[] = [];
    const nor: number[] = [];
    const col: number[] = [];
    const n = prof.length - 1;
    const c = new THREE.Vector3();
    const rows = prof.map((k, i) => {
      const a = curl * (up ? (i / n) ** 2 : i / n); // a toe runs out first and curls at its end
      const dir = up ? new THREE.Vector3(0, Math.cos(a), Math.sin(a)) : new THREE.Vector3(Math.sin(a), Math.cos(a), 0);
      const side = up ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(Math.cos(a), -Math.sin(a), 0);
      const face = new THREE.Vector3().crossVectors(side, dir);
      if (i) c.addScaledVector(dir, len / n);
      const q = (v: THREE.Vector3, m: number): THREE.Vector3 => c.clone().addScaledVector(v, m);
      // right, front ridge, left, back ridge
      return [q(side, (w / 2) * k), q(face, t * Math.sqrt(k)), q(side, (-w / 2) * k), q(face, -t * Math.sqrt(k))];
    });
    const put = (a: THREE.Vector3, b: THREE.Vector3, d: THREE.Vector3, s: readonly number[]): void => {
      const m = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(d, a));
      if (m.lengthSq() < 1e-14) return;
      m.normalize();
      for (const [v, h] of [[a, s[0]!], [b, s[1]!], [d, s[2]!]] as const) {
        pos.push(v.x, v.y, v.z);
        nor.push(m.x, m.y, m.z);
        col.push(h, h, h);
      }
    };
    for (let i = 0; i < n; i++) {
      const [s0, s1] = [0.74 + (0.26 * i) / n, 0.74 + (0.26 * (i + 1)) / n];
      for (let k = 0; k < 4; k++) {
        const [a, b, d, e] = [rows[i]![k]!, rows[i]![(k + 1) % 4]!, rows[i + 1]![k]!, rows[i + 1]![(k + 1) % 4]!];
        put(a, d, b, [s0, s1, s0]);
        put(b, d, e, [s0, s1, s1]);
      }
    }
    return bufferOf(pos, nor, col, null);
  });
}
