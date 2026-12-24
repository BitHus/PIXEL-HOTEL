// ON THE HEAD (24 Dec, doll D): the doll's head is a deep round box, so what sits on a face has to bend with it; a flat plate in front of
// it stands in the air from every side but one. Here a piece is drawn on the head UNROLLED: s runs round the head (0 = the middle of the
// face, + = toward the figure's +x side, HEAD_BACK = the middle of the back) and y is the head bone's height. `g` = how far off the skin.
import * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import type { MatKind } from '../rig3d.ts';
import type { BlockyBuilder } from './builder.ts';
import { place } from './clothKit.ts';
import { HEAD_BOTTOM, type Proportions } from './proportions.ts';

type F = BlockyBuilder;
type Spot = { p: THREE.Vector3; n: THREE.Vector3 };
const QUARTER = Math.PI / 2;

/** Half the way round the head: from the middle of the face to the middle of the back. */
export const headBack = (P: Proportions): number => P.headW - 2 * P.headR + P.headD - 2 * P.headR + Math.PI * P.headR;

/** The spot on the head at (s, y), `g` off the skin, and the way it faces. Under `hang` cloth no longer follows the chin in: it hangs. */
export function onHead(P: Proportions, s: number, y: number, g = 0, hang = -1): Spot {
  const R = P.headR;
  const [hx, hz] = [P.headW / 2 - R, P.headD / 2 - R];
  const yy = Math.max(y, hang);
  const [top, bot] = [R * 1.05, R * 0.85];
  const up = yy - (HEAD_BOTTOM + P.headH - top);
  const dn = HEAD_BOTTOM + bot - yy;
  const sy = up > 0 ? Math.min(1, up / top) : dn > 0 ? -Math.min(1, dn / bot) : 0;
  const c = Math.sqrt(1 - sy * sy);
  const side = s < 0 ? -1 : 1;
  let a = Math.abs(s);
  let x: number;
  let z: number;
  let t: number; // the way out, 0 = forward, a quarter = sideways, a half = back
  const arc = QUARTER * R;
  if (a <= hx) [x, z, t] = [a, hz, 0];
  else if ((a -= hx) <= arc) [x, z, t] = [hx, hz, a / R];
  else if ((a -= arc) <= 2 * hz) [x, z, t] = [hx, hz - a, QUARTER];
  else if ((a -= 2 * hz) <= arc) [x, z, t] = [hx, -hz, QUARTER + a / R];
  else [x, z, t] = [hx - (a - arc), -hz, Math.PI];
  const out = R * c + g * c;
  const n = new THREE.Vector3(side * Math.sin(t) * c, y < hang ? 0 : sy, Math.cos(t) * c).normalize();
  return { p: new THREE.Vector3(side * (x + Math.sin(t) * out), y + (y < hang ? 0 : g * sy), z + Math.cos(t) * out), n };
}

/** Where a piece must bend: the start, the middle and the end of the head's two corners (then headBack). */
export const headStops = (P: Proportions): number[] => {
  const a = P.headW / 2 - P.headR;
  const q = QUARTER * P.headR;
  const b = a + q + P.headD - 2 * P.headR;
  return [a, a + q / 2, a + q, b, b + q / 2, b + q];
};
/** A corner is cut in two straight pieces: its middle stands out a little, so neither piece runs under the skin. */
const bump = (P: Proportions, s: number): number => {
  const [a, , b, c, , d] = headStops(P) as [number, number, number, number, number, number];
  const v = Math.abs(s);
  const t = v > a && v < b ? (v - a) / (b - a) : v > c && v < d ? (v - c) / (d - c) : 0;
  return 0.017 * Math.sin(t * Math.PI);
};

const geo = (tris: readonly (readonly [Spot, Spot, Spot])[], shade?: (v: Spot) => number): THREE.BufferGeometry => {
  const pos: number[] = [];
  const nor: number[] = [];
  const col: number[] = [];
  const [e1, e2] = [new THREE.Vector3(), new THREE.Vector3()];
  for (const t of tris) {
    e1.subVectors(t[1].p, t[0].p).cross(e2.subVectors(t[2].p, t[0].p));
    if (e1.lengthSq() < 1e-14) continue;
    const mid = new THREE.Vector3().add(t[0].n).add(t[1].n).add(t[2].n);
    for (const v of e1.dot(mid) >= 0 ? t : ([t[0], t[2], t[1]] as const)) {
      pos.push(...v.p.toArray());
      nor.push(...v.n.toArray());
      const k = shade?.(v) ?? 1;
      col.push(k, k, k);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
};
/** The rim that closes a run of points down to the skin (the piece has a thickness, no paper edge). */
const wall = (a: Spot, b: Spot, la: Spot, lb: Spot, dir: THREE.Vector3): [Spot, Spot, Spot][] => {
  const [A, B, C, D] = [a, b, la, lb].map((v) => ({ p: v.p, n: dir })) as [Spot, Spot, Spot, Spot];
  return [[A, B, D], [A, D, C]];
};

export interface BandOpts {
  kind?: MatKind;
  g?: number;
  /** Heights between the two edges where the band is cut (shares from the top): a strip per colour, and a bend over the chin. */
  rows?: readonly number[];
  hang?: number;
  /** The colour of a strip (default all `c`). */
  strips?: readonly PaletteName[];
  /** Close the upper and the lower edge down to the skin. */
  rim?: boolean;
}
/** A band of cloth or leather round the head through the stations `ss`, between the heights lo(s) and hi(s). */
export function headBand(f: F, c: PaletteName, ss: readonly number[], hi: (s: number) => number, lo: (s: number) => number, o: BandOpts = {}): void {
  const g = o.g ?? 0.014;
  const rows = o.rows ?? [0, 1];
  const at = (s: number, k: number, gg = g): Spot => onHead(f.P, s, hi(s) + (lo(s) - hi(s)) * k, gg + bump(f.P, s), o.hang);
  const UP = new THREE.Vector3(0, 1, 0);
  const DOWN = new THREE.Vector3(0, -1, 0);
  const by = new Map<PaletteName, [Spot, Spot, Spot][]>();
  for (let i = 0; i < ss.length - 1; i++) {
    const [s0, s1] = [ss[i]!, ss[i + 1]!];
    for (let j = 0; j < rows.length - 1; j++) {
      const [a, b, d, e] = [at(s0, rows[j]!), at(s1, rows[j]!), at(s0, rows[j + 1]!), at(s1, rows[j + 1]!)];
      const col = o.strips?.[j] ?? c;
      const list = by.get(col) ?? [];
      by.set(col, list);
      list.push([a, d, e], [a, e, b]);
      if (o.rim !== false && j === 0) list.push(...wall(a, b, at(s0, 0, -0.004), at(s1, 0, -0.004), UP));
      if (o.rim !== false && j === rows.length - 2) list.push(...wall(d, e, at(s0, 1, -0.004), at(s1, 1, -0.004), DOWN));
    }
  }
  for (const [col, list] of by) f.add('head', geo(list, (v) => (Math.abs(v.n.y) === 1 ? 0.72 : 1)), col, 0, 0, 0, { kind: o.kind });
}

/** Puts a small part (made facing +z) on the head at (s, y), lying along it. */
export function pin(f: F, g: THREE.BufferGeometry, c: PaletteName, s: number, y: number, o: { out?: number; rz?: number; kind?: MatKind; hang?: number } = {}): void {
  const { p, n } = onHead(f.P, s, y, o.out ?? 0.016, o.hang);
  place(f, 'head', g, c, p, n, o);
}

/** Half a mask with a real EYE HOLE: the outline (s, y points going round, for the +s side) and the hole, bent over the head in two rings,
 *  with a dark rim in the hole. `side` -1 mirrors it. */
export function maskHalf(f: F, c: PaletteName, side: 1 | -1, eye: readonly [number, number], hole: readonly [number, number], outline: readonly (readonly [number, number])[], o: { g?: number; kind?: MatKind } = {}): void {
  const n = outline.length;
  const g = o.g ?? 0.018;
  const V = (s: number, y: number, gg = g): Spot => onHead(f.P, side * s, y, gg + bump(f.P, s));
  const a = outline.map(([s, y]) => Math.atan2(y - eye[1], s - eye[0]));
  const inner = a.map((t): [number, number] => [eye[0] + Math.cos(t) * hole[0], eye[1] + Math.sin(t) * hole[1]]);
  const tris: [Spot, Spot, Spot][] = [];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const mid = (k: number): [number, number] => [(inner[k]![0] + outline[k]![0]) / 2, (inner[k]![1] + outline[k]![1]) / 2];
    const [i0, i1, m0, m1, o0, o1] = [V(...inner[i]!), V(...inner[j]!), V(...mid(i), g + 0.006), V(...mid(j), g + 0.006), V(...outline[i]!), V(...outline[j]!)];
    tris.push([i0, m0, m1], [i0, m1, i1], [m0, o0, o1], [m0, o1, m1]);
  }
  f.add('head', geo(tris), c, 0, 0, 0, { kind: o.kind });
}

const solids = new Map<string, THREE.BufferGeometry>();
/** A flat outline (counter-clockwise, star shaped from its middle or `mid`) with a thickness and a raised ridge on BOTH sides. 4 triangles a corner. */
export function solid(points: readonly (readonly [number, number])[], t: number, mid?: readonly [number, number]): THREE.BufferGeometry {
  const key = `${t}:${mid}:${points.join(';')}`;
  let g = solids.get(key);
  if (g) return g;
  const n = points.length;
  const c = mid ?? [points.reduce((q, p) => q + p[0], 0) / n, points.reduce((q, p) => q + p[1], 0) / n];
  const pos: number[] = [];
  for (let i = 0; i < n; i++) {
    const [a, b] = [points[i]!, points[(i + 1) % n]!];
    pos.push(a[0], a[1], 0, b[0], b[1], 0, c[0], c[1], t, b[0], b[1], 0, a[0], a[1], 0, c[0], c[1], -t);
  }
  g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  solids.set(key, g);
  return g;
}
/** A crescent as a ridged blade on both sides: radius r, thickest `w`, opening toward +y, `reach` = half its arc. 8 triangles a step. */
export function crescent(r: number, w: number, t: number, reach = 2.1, n = 7): THREE.BufferGeometry {
  const key = `c${r}:${w}:${t}:${reach}:${n}`;
  let g = solids.get(key);
  if (g) return g;
  const row = (i: number): THREE.Vector3[] => {
    const u = (i / n) * 2 - 1;
    const a = u * reach;
    const h = (w / 2) * (1 - u * u);
    const q = (k: number, z: number): THREE.Vector3 => new THREE.Vector3(Math.sin(a) * k, -Math.cos(a) * k, z);
    return [q(r + h, 0), q(r, t * (1 - u * u)), q(r - h, 0), q(r, -t * (1 - u * u))];
  };
  const pos: number[] = [];
  for (let i = 0; i < n; i++) {
    const [A, B] = [row(i), row(i + 1)];
    for (let k = 0; k < 4; k++) {
      const [a, b, c, d] = [A[k]!, A[(k + 1) % 4]!, B[k]!, B[(k + 1) % 4]!];
      for (const v of [a, c, b, b, c, d]) pos.push(...v.toArray());
    }
  }
  g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  solids.set(key, g);
  return g;
}
/** A round rim standing off the face (spectacles, goggles): its face and its outer and inner wall, 6 triangles a side. */
export function rim(rOut: number, rIn: number, deep: number, sides: number): THREE.BufferGeometry {
  const key = `r${rOut}:${rIn}:${deep}:${sides}`;
  let g = solids.get(key);
  if (g) return g;
  const pos: number[] = [];
  const at = (i: number, r: number, z: number): number[] => {
    const a = ((i + 0.5) / sides) * Math.PI * 2;
    return [Math.cos(a) * r, Math.sin(a) * r, z];
  };
  for (let i = 0; i < sides; i++) {
    const quad = (a: number[], b: number[], c: number[], d: number[]): void => void pos.push(...a, ...b, ...c, ...a, ...c, ...d);
    quad(at(i, rIn, 0), at(i, rOut, 0), at(i + 1, rOut, 0), at(i + 1, rIn, 0));
    quad(at(i, rOut, 0), at(i, rOut * 1.04, -deep), at(i + 1, rOut * 1.04, -deep), at(i + 1, rOut, 0));
    quad(at(i + 1, rIn, 0), at(i + 1, rIn, -deep), at(i, rIn, -deep), at(i, rIn, 0));
  }
  g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  solids.set(key, g);
  return g;
}
