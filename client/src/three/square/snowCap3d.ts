// SOFT SNOW (27 Dec, sheet Desktop/Bladen/sneeuwdak.png; owner: "no flat models"): snow that lies ON a thing like a thick pillow. It is as thick as a
// third of a doll's head, runs round over the ridge, and its lower edge hangs in big round lobes over the tiles, white on top and cool
// blue-grey at the lip. One mesh with soft normals, so few triangles read as a bulge. gableSnow = any roof with a ridge (houses, dormers, hoods),
// also a hedge or a bale; ringSnow = hipped roofs, spires, towers; pillow = a chimney, a post, a crate. The caller bakes it. Looks only.
import * as THREE from 'three';
import { hash2 } from '../outdoors/outdoorKit.ts';
import { painted } from '../nature/paint3d.ts';

type P = THREE.Object3D;
/** A point of a row: how far along the row (0..1), its place, how shaded (0 = lit white, 1 = the cool lip). */
interface Dot { t: number; x: number; y: number; z: number; shade: number }

const LIT = new THREE.Color('#f3f7ff');
const COOL = new THREE.Color('#a9b9d6');
const snowMat = new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.95 });

/** Joins rows of points (each may have its own number) into one soft skin. The rows run side by side; the skin looks up. */
function skin(p: P, rows: readonly (readonly Dot[])[]): THREE.Mesh {
  const all = rows.flat();
  const from: number[] = [];
  rows.reduce((n, r) => (from.push(n), n + r.length), 0);
  const tri: number[] = [];
  for (let r = 0; r + 1 < rows.length; r++) {
    const [a, b] = [rows[r]!, rows[r + 1]!];
    let [i, j] = [0, 0];
    while (i + 1 < a.length || j + 1 < b.length) {
      const stepA = j + 1 >= b.length || (i + 1 < a.length && a[i + 1]!.t + a[i]!.t <= b[j + 1]!.t + b[j]!.t);
      if (stepA) tri.push(from[r]! + i, from[r]! + i + 1, from[r + 1]! + j), i++;
      else tri.push(from[r]! + i, from[r + 1]! + j + 1, from[r + 1]! + j), j++;
    }
  }
  const at = all.map((d) => new THREE.Vector3(d.x, d.y, d.z));
  // Points on the same place (a closed ring's seam) share one normal.
  const key = at.map((v) => `${v.x.toFixed(3)},${v.y.toFixed(3)},${v.z.toFixed(3)}`);
  const sum = new Map<string, THREE.Vector3>();
  const [u, w] = [new THREE.Vector3(), new THREE.Vector3()];
  const face: THREE.Vector3[] = [];
  let up = 0;
  for (let i = 0; i < tri.length; i += 3) {
    const n = u.subVectors(at[tri[i + 1]!]!, at[tri[i]!]!).cross(w.subVectors(at[tri[i + 2]!]!, at[tri[i]!]!)).clone();
    face.push(n);
    up += n.y;
  }
  const flip = up < 0;
  const [pos, nor, col]: [number[], number[], number[]] = [[], [], []];
  face.forEach((n, f) => {
    if (flip) n.negate();
    for (let k = 0; k < 3; k++) {
      const q = key[tri[f * 3 + k]!]!;
      sum.set(q, (sum.get(q) ?? new THREE.Vector3()).add(n));
    }
  });
  for (const n of sum.values()) n.normalize();
  const c = new THREE.Color();
  face.forEach((n, f) => {
    if (n.lengthSq() < 1e-10) return;
    for (const k of flip ? [0, 2, 1] : [0, 1, 2]) {
      const i = tri[f * 3 + k]!;
      const m = sum.get(key[i]!)!;
      pos.push(at[i]!.x, at[i]!.y, at[i]!.z);
      nor.push(m.x, m.y, m.z);
      c.copy(LIT).lerp(COOL, all[i]!.shade);
      col.push(c.r, c.g, c.b);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const m = painted(new THREE.Mesh(g, snowMat), 'snow');
  m.castShadow = true;
  m.receiveShadow = true;
  p.add(m);
  return m;
}

export interface GableSnow {
  /** The roof's length along its ridge (x) and from the ridge to the eave (z), both to the outer edge. */
  len: number;
  run: number;
  /** The roof's height u from the ridge. */
  yAt: (u: number) => number;
  seed: number;
  /** How far down the slope the lobes hang and the notches between them stop (share of the run). */
  tip?: number;
  notch?: number;
  /** How thick it lies (cells). */
  thick?: number;
  /** Length of a lobe (cells). */
  lobe?: number;
  /** A small or far roof: no row between the ridge and the edge, blunt single lobes. */
  small?: boolean;
  /** Where the middle row lies (share of the run), for a roof with a kink. */
  mid?: number;
}
/** How far the lowest notch lies down the slope (share of the run): tiles above it are never seen. */
export const SNOW_NOTCH = 0.74;

/** Snow over a ridge (along x, z 0) and both slopes. */
export function gableSnow(p: P, o: GableSnow): THREE.Mesh {
  const { len, run, yAt, seed, small } = o;
  const [tip, notch, th] = [o.tip ?? 0.93, o.notch ?? SNOW_NOTCH + 0.05, o.thick ?? 0.2];
  const n = Math.max(1, Math.round(len / (o.lobe ?? 1.35)));
  const [half, out] = [len / 2, 0.05];
  const rnd = (k: number, s: number): number => hash2(k + 3, seed % 97, s) - 0.5;
  /** A row from end to end; at both ends it turns down over the roof's edge. */
  const row = (ts: readonly number[], at: (t: number, i: number) => { u: number; h: number; shade: number }, s: 1 | -1, ends = true): Dot[] => {
    const dots = ts.map((t, i) => {
      const q = at(t, i);
      return { t, x: (t - 0.5) * (len - 0.1), y: yAt(q.u) + q.h, z: s * q.u, shade: q.shade };
    });
    if (!ends) return dots;
    const end = (d: Dot, e: 1 | -1): Dot => ({ t: e < 0 ? -0.05 : 1.05, x: e * (half + out), y: yAt(Math.abs(d.z)) - 0.02, z: d.z, shade: 0.75 });
    return [end(dots[0]!, -1), ...dots, end(dots[dots.length - 1]!, 1)];
  };
  const wide = Math.max(1, Math.ceil(n / 2));
  const plain = Array.from({ length: wide + 1 }, (_v, i) => i / wide);
  // The edge: notch, then the lobe's two shoulders (one blunt end when small).
  const edge = Array.from({ length: n }, (_v, i) => (small ? [i, i + 0.5] : [i, i + 0.24, i + 0.76]).map((k) => k / n)).flat().concat(1);
  const per = small ? 2 : 3;
  const side = (s: 1 | -1): Dot[][] => {
    const reach = (i: number): number => {
      const l = Math.floor(i / per);
      if (i % per === 0) return run * (i === 0 || i === edge.length - 1 ? (tip + notch) / 2 : notch + rnd(l, 40 + s) * 0.08);
      return run * Math.min(0.99, tip + rnd(l, 20 + s) * 0.1 + rnd(i, 30 + s) * 0.03);
    };
    const lip = row(edge, (_t, i) => ({ u: reach(i), h: 0.02, shade: 1 }), s, false);
    const top = row(edge, (_t, i) => ({ u: Math.max(0.02, reach(i) - th * 0.6), h: th * (i % per === 0 ? 0.8 : 1), shade: i % per === 0 ? 0.22 : 0.04 }), s);
    const mid = row(plain, (_t, i) => ({ u: run * (o.mid ?? 0.56), h: th * (1.15 + rnd(i, 50 + s) * 0.4), shade: 0 }), s);
    return small ? [lip, top] : [lip, top, mid];
  };
  const crest = row(small ? [0, 1] : plain, (_t, i) => ({ u: 0, h: th * (0.85 + rnd(i, 60) * 0.3) + 0.03, shade: 0 }), 1);
  return skin(p, [...side(1), crest, ...side(-1).reverse()]);
}

export interface RingSnow {
  /** The roof's surface at `t` round it (0..1) and `k` from its top (0) to its eave (1). */
  at: (t: number, k: number) => readonly [number, number, number];
  /** Corners round the roof and lobes between two of them. */
  sides: number;
  lobes?: number;
  seed: number;
  tip?: number;
  notch?: number;
  thick?: number;
  /** Where a middle row lies (0..1); none = straight from the top to the edge. */
  mid?: number;
}
/** Snow round a hipped roof, a spire or a tower's cap; every corner carries a lobe. */
export function ringSnow(p: P, o: RingSnow): THREE.Mesh {
  const th = o.thick ?? 0.18;
  const [tip, notch] = [o.tip ?? 0.94, o.notch ?? 0.86];
  const n = o.sides * (o.lobes ?? 1);
  const rnd = (k: number, s: number): number => hash2((k % n) + 5, o.seed % 89, s) - 0.5;
  const ring = (count: number, f: (i: number) => { t: number; k: number; h: number; shade: number }): Dot[] =>
    Array.from({ length: count + 1 }, (_v, i) => {
      const q = f(i % count);
      const [x, y, z] = o.at(q.t, q.k);
      return { t: i / count, x, y: y + q.h, z, shade: q.shade };
    });
  const reach = (i: number): number => (i % 2 ? notch + rnd(i, 3) * 0.05 : Math.min(1, tip + rnd(i, 4) * 0.08));
  const lip = ring(n * 2, (i) => ({ t: i / (n * 2), k: reach(i), h: 0.02, shade: 1 }));
  const top = ring(n * 2, (i) => ({ t: i / (n * 2), k: reach(i) - 0.07, h: th * (i % 2 ? 0.85 : 1), shade: i % 2 ? 0.2 : 0.04 }));
  const rows = [lip, top];
  if (o.mid) rows.push(ring(o.sides, (i) => ({ t: i / o.sides, k: o.mid!, h: th * 1.1, shade: 0 })));
  rows.push(ring(o.mid ? o.sides : Math.min(o.sides, 4), (i) => ({ t: i / (o.mid ? o.sides : Math.min(o.sides, 4)), k: 0, h: th * 0.8, shade: 0 })));
  return skin(p, rows);
}
/** Straight-sided corners as a surface for ringSnow: a pyramid from (0, top) to a polygon of radius r at y `low`. */
export const spire = (x: number, z: number, r: number, low: number, top: number, sides: number, turn = 0): RingSnow['at'] => (t, k) => {
  const c = (i: number): [number, number] => [Math.sin((i / sides) * Math.PI * 2 + turn), Math.cos((i / sides) * Math.PI * 2 + turn)];
  const i = Math.floor(t * sides + 1e-6);
  const f = t * sides - i;
  const [a, b] = [c(i), c(i + 1)];
  return [x + (a[0] + (b[0] - a[0]) * f) * r * k, top + (low - top) * k, z + (a[1] + (b[1] - a[1]) * f) * r * k];
};

/** A round pillow of snow on a flat top of w x d at height y (24 triangles): it hangs a little over the edge. */
export function pillow(p: P, w: number, d: number, h: number, x: number, y: number, z: number, seed = 1, n = 8): THREE.Mesh {
  const ring = (k: number, up: (i: number) => number, shade: number): Dot[] =>
    Array.from({ length: n + 1 }, (_v, j) => {
      const i = j % n;
      const a = (i / n) * Math.PI * 2 + Math.PI / n;
      // Between a circle and the box: soft corners.
      const q = 1 / Math.pow(Math.abs(Math.cos(a)) ** 4 + Math.abs(Math.sin(a)) ** 4, 0.25);
      return { t: j / n, x: x + Math.cos(a) * q * (w / 2) * k, y: y + up(i), z: z + Math.sin(a) * q * (d / 2) * k, shade };
    });
  const lip = ring(1.03, (i) => -h * (0.12 + 0.5 * hash2(i, seed, 5)), 0.8);
  const top = ring(0.94, () => h * 0.62, 0.05);
  return skin(p, [lip, top, [{ t: 0.5, x, y: y + h, z, shade: 0 }]]);
}
