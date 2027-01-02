// TOOLS 24 DEC: the few-triangle shape kit of the tools (fx/toolTiers3d.ts): sharp facets like cut wood and forged iron, no rounded
// boxes. Every geometry is non-indexed, flat shaded and carries a grey 'color' = the baked shade (1 = the part's own colour), which the
// hand model (people/held3d.ts) and the icon bake (fx/iconBake.ts) both multiply with the part's colour.
import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Part } from './charmGeo.ts';

type P3 = readonly [number, number, number];
type P2 = readonly [number, number];

/** Collects shaded triangles; anything flat (a collapsed tip) is dropped. */
class Tris {
  private readonly pos: number[] = [];
  private readonly col: number[] = [];
  private readonly draw: number[] = [];
  /** The drawn lines of the quads that follow (see `Trace`): one per corner. */
  trace: readonly Trace[] | null = null;
  tri(a: P3, b: P3, c: P3, sa = 1, sb = sa, sc = sa): void {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    if (Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) < 1e-7) return;
    this.pos.push(...a, ...b, ...c);
    for (const s of [sa, sb, sc]) this.col.push(s, s, s);
  }
  quad(a: P3, b: P3, c: P3, d: P3, sa = 1, sb = sa, sc = sa, sd = sa): void {
    for (const [i, j, k] of [[0, 1, 2], [0, 2, 3]] as const) {
      const [p, s] = [[a, b, c, d], [sa, sb, sc, sd]];
      const n = this.pos.length;
      this.tri(p[i]!, p[j]!, p[k]!, s[i], s[j], s[k]);
      if (this.trace && this.pos.length > n) for (const v of [i, j, k]) this.draw.push(...this.trace[v]!);
    }
  }
  /** `close` = a closed body: turned inside out when it was wound the wrong way. */
  done(close: boolean): THREE.BufferGeometry {
    const p = this.pos;
    if (close) {
      let vol = 0;
      // seen from its own middle: a body with an end left open far from the origin would come out inside out
      const mid = [0, 1, 2].map((k) => p.reduce((m, v, i) => (i % 3 === k ? m + v : m), 0) / (p.length / 3));
      for (let i = 0; i < p.length; i += 9) {
        const [ax, ay, az, bx, by, bz, cx, cy, cz] = p.slice(i, i + 9).map((v, k) => v - mid[k % 3]!) as [number, number, number, number, number, number, number, number, number];
        vol += ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx);
      }
      if (vol < 0) {
        for (let i = 0; i < p.length; i += 9) for (let k = 0; k < 3; k++) {
          [p[i + 3 + k], p[i + 6 + k]] = [p[i + 6 + k]!, p[i + 3 + k]!];
          [this.col[i + 3 + k], this.col[i + 6 + k]] = [this.col[i + 6 + k]!, this.col[i + 3 + k]!];
        }
        for (let i = 0; i < this.draw.length; i += 12) for (let k = 0; k < 4; k++) [this.draw[i + 4 + k], this.draw[i + 8 + k]] = [this.draw[i + 8 + k]!, this.draw[i + 4 + k]!];
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    // the end faces come last and have no lines of their own
    if (this.draw.length) g.setAttribute('trace', new THREE.Float32BufferAttribute([...this.draw, ...new Array<number>((p.length / 3) * 4 - this.draw.length).fill(0)], 4));
    g.computeVertexNormals();
    return g;
  }
}
/** DRAWN LINES (24 Dec): what the design sheet draws ON a face costs no triangles: the tool's paint (people/held3d.ts) draws it from these four
 *  numbers per corner, in px of the sheet: [x, y, half width, half height] of the face = a light rim just inside its edges (iron);
 *  half width -1 = wood grain, -2 = the slanting laps of the leather, both at (x, y). All 0 = nothing. */
export type Trace = readonly [number, number, number, number];

/** Cross-sections (counter-clockwise, half size 1). */
export const SQ: readonly P2[] = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
/** A square with cut corners. */
export const CUT: readonly P2[] = [[1, 0.5], [0.5, 1], [-0.5, 1], [-1, 0.5], [-1, -0.5], [-0.5, -1], [0.5, -1], [1, -0.5]];
export const ngon = (n: number, turn = 0): P2[] => Array.from({ length: n }, (_, i) => [Math.cos(turn + (i / n) * Math.PI * 2), Math.sin(turn + (i / n) * Math.PI * 2)] as const);

interface Ring { readonly p: P3; readonly u: P3; readonly v: P3; readonly s: number }
interface LoftOpt {
  /** Shade per side (staves, straws); repeats. */
  readonly sides?: readonly number[];
  /** No end faces: a closed loop of rings (a ring you look through), or ends that lie inside another part ('first' / 'last' = only that one). */
  readonly hollow?: boolean | 'first' | 'last';
  /** The drawn lines on a side of a ring segment, per corner: this ring's two, then the next ring's two (back again). */
  readonly trace?: (side: number, seg: number) => readonly [Trace, Trace, Trace, Trace] | null;
  /** Moves a point: its place, side index and ring index. */
  readonly mod?: (p: [number, number, number], side: number, ring: number) => void;
  /** Shade across a side, from its first edge to its next: a bevel that runs light to its rim. Repeats; replaces `sides`. */
  readonly across?: readonly (readonly [number, number])[];
  /** Shade from ring k to k + 1 (light rim of a bevel, shut groove); replaces the rings' own shade. */
  readonly along?: readonly (readonly [number, number])[];
  /** Round shading over every edge blunter than this (radians); without it every face is flat. */
  readonly crease?: number;
}
const NO: Trace = [0, 0, 0, 0];
const NONE = [NO, NO, NO, NO] as const;
function loft(sec: readonly P2[], rings: readonly Ring[], o: LoftOpt = {}): THREE.BufferGeometry {
  const t = new Tris();
  const n = sec.length;
  const at = rings.map((r, k) => sec.map(([a, b], i) => {
    const q: [number, number, number] = [r.p[0] + r.u[0] * a + r.v[0] * b, r.p[1] + r.u[1] * a + r.v[1] * b, r.p[2] + r.u[2] * a + r.v[2] * b];
    o.mod?.(q, i, k);
    return q as P3;
  }));
  const side = (i: number): number => (o.sides ? o.sides[i % o.sides.length]! : 1);
  for (let k = 0; k + 1 < rings.length; k++) {
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const [a, b] = o.along?.[k] ?? [rings[k]!.s, rings[k + 1]!.s];
      if (o.trace) t.trace = o.trace(i, k) ?? NONE;
      const [l, r] = o.across?.[i % o.across.length] ?? [side(i), side(i)];
      t.quad(at[k]![i]!, at[k]![j]!, at[k + 1]![j]!, at[k + 1]![i]!, a * l, a * r, b * r, b * l);
    }
  }
  const last = rings.length - 1;
  for (let i = 1; o.hollow !== true && i + 1 < n; i++) {
    if (o.hollow !== 'first') t.tri(at[0]![0]!, at[0]![i + 1]!, at[0]![i]!, rings[0]!.s);
    if (o.hollow !== 'last') t.tri(at[last]![0]!, at[last]![i]!, at[last]![i + 1]!, rings[last]!.s);
  }
  return o.crease ? soft(t.done(true), o.crease) : t.done(true);
}
/** Round shading (three compares corners on a 0.01 grid, so the small thing is made big for it). */
export function soft(g: THREE.BufferGeometry, crease: number): THREE.BufferGeometry {
  return toCreasedNormals(g.scale(100, 100, 100), crease).scale(0.01, 0.01, 0.01);
}

/** A square with cut corners: `flat` = how far a side runs before the cut starts (0.5 = CUT, 0.8 = a small bevel). */
export const cutSq = (flat: number): readonly P2[] => [[1, flat], [flat, 1], [-flat, 1], [-1, flat], [-1, -flat], [-flat, -1], [flat, -1], [1, -flat]];

/** A forged point: per ring its upper edge, its lower edge and its half depth: [topX, topY, lowX, lowY, half depth, shade]. */
export function horn(rings: readonly (readonly [number, number, number, number, number, number?])[], sec: readonly P2[], o: LoftOpt = {}): THREE.BufferGeometry {
  return loft(sec, rings.map(([tx, ty, lx, ly, d, s = 1]) => ({ p: [(tx + lx) / 2, (ty + ly) / 2, 0], u: [(tx - lx) / 2, (ty - ly) / 2, 0], v: [0, 0, d], s })), o);
}

/** Rings stacked along +y: [y, half width x, half depth z, shade]. */
export function col(rings: readonly (readonly [number, number, number?, number?])[], sec: readonly P2[] = SQ, o: LoftOpt = {}): THREE.BufferGeometry {
  return loft(sec, rings.map(([y, x, z = x, s = 1]) => ({ p: [0, y, 0], u: [x, 0, 0], v: [0, 0, -z], s })), o);
}

/** A bar along a path in the picture plane: [x, y, half height, half depth, shade]; the ends are cut square to the path. `part` = only the
 *  rings from .. to (inclusive) of that path: two colours on one bar meet without a step. `hollow` = both ends lie inside other parts. */
export function bar(pts: readonly (readonly [number, number, number, number, number?])[], sec: readonly P2[] = SQ, part: readonly [number, number] = [0, pts.length - 1], hollow = false, o: LoftOpt = {}): THREE.BufferGeometry {
  return loft(sec, pts.map(([x, y, h, d, s = 1], i) => {
    const a = pts[Math.max(0, i - 1)]!;
    const b = pts[Math.min(pts.length - 1, i + 1)]!;
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return { p: [x, y, 0], u: [(-(b[1] - a[1]) / l) * h, ((b[0] - a[0]) / l) * h, 0], v: [0, 0, d], s } satisfies Ring;
  }).slice(part[0], part[1] + 1), { hollow, ...o });
}

/** A block with a cut edge all round its top and foot (28 triangles; `sec` CUT = cut corners too, 60). */
export function block(w: number, h: number, d: number, b = Math.min(w, h, d) * 0.2, sec: readonly P2[] = SQ): THREE.BufferGeometry {
  return col([[-h / 2, w / 2 - b, d / 2 - b, 0.7], [-h / 2 + b, w / 2, d / 2, 0.85], [h / 2 - b, w / 2, d / 2, 1.05], [h / 2, w / 2 - b, d / 2 - b, 1.25]], sec);
}

/** A leather strip wound round a grip along +y: `turns` slanting laps with a dark groove between them. */
export function wrap(y0: number, y1: number, r: number, turns = 3, slant = 0.35): THREE.BufferGeometry {
  const rings: [number, number, number, number][] = [];
  const step = (y1 - y0) / (turns * 2);
  for (let i = 0; i <= turns * 2; i++) rings.push([y0 + i * step, i % 2 ? r : r * 0.86, i % 2 ? r : r * 0.86, i % 2 ? 1.12 : 0.6]);
  return col(rings, ngon(6), { hollow: true, mod: (p, _i, k) => { if (k > 0 && k < turns * 2) p[1] += p[0] * slant; } });
}

/** A grip wound round a shaft: like wrap(), but in the shaft's own cross-section and `half(y, ridge)` wide, so it can be kept proud of the
 *  shaft all the way round (2 Jan: a six-sided wrap round a square shaft let its corners through). */
export function sleeve(y0: number, y1: number, sec: readonly P2[], turns: number, half: (y: number, ridge: boolean) => number, slant = 0.35): THREE.BufferGeometry {
  const step = (y1 - y0) / (turns * 2);
  const rings = Array.from({ length: turns * 2 + 1 }, (_, i) => {
    const y = y0 + i * step;
    const r = half(y, i % 2 === 1);
    return [y, r, r, i % 2 ? 1.12 : 0.6] as const;
  });
  return col(rings, sec, { hollow: true, mod: (p, _i, k) => { if (k > 0 && k < turns * 2) p[1] += p[0] * slant; } });
}

/** A thin blade: columns of points [x, y, half thickness, shade], the same number in every column; front and back are mirrored and the
 *  outer rim is closed (a rim with thickness 0 is a sharp edge). A fifth number = its own back (a scoop). `open` = column sides that lie against a neighbour. */
export function leaf(cols: readonly (readonly (readonly [number, number, number, number?, number?])[])[], open: '' | 'l' | 'r' | 'lr' = '', o: { readonly crease?: number; readonly trace?: (col: number, row: number) => Trace } = {}): THREE.BufferGeometry {
  const t = new Tris();
  const f = (c: number, r: number): P3 => { const [x, y, z] = cols[c]![r]!; return [x, y, z]; };
  const b = (c: number, r: number): P3 => { const [x, y, z, , back] = cols[c]![r]!; return [x, y, back ?? -z]; };
  const s = (c: number, r: number): number => cols[c]![r]![3] ?? 1;
  const C = cols.length - 1;
  const R = cols[0]!.length - 1;
  for (let c = 0; c < C; c++) {
    for (let r = 0; r < R; r++) {
      if (o.trace) t.trace = [o.trace(c, r), o.trace(c + 1, r), o.trace(c + 1, r + 1), o.trace(c, r + 1)];
      t.quad(f(c, r), f(c + 1, r), f(c + 1, r + 1), f(c, r + 1), s(c, r), s(c + 1, r), s(c + 1, r + 1), s(c, r + 1));
      if (o.trace) t.trace = [o.trace(c, r), o.trace(c, r + 1), o.trace(c + 1, r + 1), o.trace(c + 1, r)];
      t.quad(b(c, r), b(c, r + 1), b(c + 1, r + 1), b(c + 1, r), s(c, r), s(c, r + 1), s(c + 1, r + 1), s(c + 1, r));
    }
    if (o.trace) t.trace = NONE;
    t.quad(f(c, 0), b(c, 0), b(c + 1, 0), f(c + 1, 0), 0.8);
    t.quad(f(c, R), f(c + 1, R), b(c + 1, R), b(c, R), 1.1);
  }
  for (let r = 0; r < R; r++) {
    if (!open.includes('l')) t.quad(f(0, r), f(0, r + 1), b(0, r + 1), b(0, r), 0.95);
    if (!open.includes('r')) t.quad(f(C, r), b(C, r), b(C, r + 1), f(C, r + 1), 0.95);
  }
  return o.crease ? soft(t.done(false), o.crease) : t.done(false);
}

/** A part's geometry in its tool's space, times k, moved up. */
export function partGeo(q: Part, k = 1, up = 0): THREE.BufferGeometry {
  const p = q.p ?? [0, 0, 0];
  const r = q.r ?? [0, 0, 0];
  const s = q.s ?? [1, 1, 1];
  return q.geo.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(p[0] * k, p[1] * k + up, p[2] * k), new THREE.Quaternion().setFromEuler(new THREE.Euler(r[0], r[1], r[2])), new THREE.Vector3(s[0] * k, s[1] * k, s[2] * k)));
}
