// GEOMETRY CHECK (owner 24 Dec: unjoined walls and speckles jump out): finds build mistakes in a code-built model without drawing it.
//   floating  a part (or a group of parts) that touches nothing        gap    the same, but it nearly joins (under GAP), or a post that stops short
//   hole      a face you look at from behind: open edge, missing cap    fight  two visible faces of another colour in one plane: they flicker
//   below     a part under the floor                                    lifted the whole model hangs above the floor
// Works on the finished meshes, so baked and merged models too: parts are found again as welded islands of triangles.
// Pure maths, no DOM. Run it: `npm run model-check -- <family>[:id]` (tools/model-check.mjs); tests: geometryFamilies.ts.
import * as THREE from 'three';
import { PALETTE_NAMES, paletteColor } from '@pixel-hotel/shared';

export type GeoCheck = 'floating' | 'gap' | 'hole' | 'fight' | 'below' | 'lifted';
export interface GeoFinding {
  check: GeoCheck;
  /** Where, in the model's own space (units; 1 = a cell). */
  at: [number, number, number];
  /** floating / gap / below / lifted: a distance (units). hole / fight: the visible area (units squared). */
  size: number;
  part: string;
  text: string;
}
/** A finding that is meant to be there. Without `near` or `part` it covers the whole model for that check. */
export interface GeoAllow { check: GeoCheck; near?: readonly [number, number, number]; r?: number; /** Matches the part's name. */ part?: RegExp; why: string }
export interface GeoOptions {
  /** What holds it: the floor (y = 0, seen from above), a wall behind it (seen from the front), or nothing (held, swims, flies: seen from all sides). */
  base?: 'floor' | 'wall' | 'none';
  allow?: readonly GeoAllow[];
}

/** Closer than this = joined (under a pixel on a phone; round shapes built from flat faces miss each other by this much). */
const TOUCH = 0.01;
/** A loose part this close to the rest was meant to join it. */
const GAP = 0.04;
/** Two planes closer than this fight for the same pixel. */
const FIGHT = 0.0008;
/** Smallest area worth a line: a few phone pixels. */
const HOLE_AREA = 8e-4;
const FIGHT_AREA = 1.5e-4;
const BELOW = 0.02;
const WELD = 1e-4;
const LEAF = 4;

interface Tri {
  a: THREE.Vector3; b: THREE.Vector3; c: THREE.Vector3; n: THREE.Vector3;
  area: number;
  color: THREE.Color;
  mat: THREE.Material;
  /** Seen from both sides. */
  both: boolean;
  /** Hides what is behind it. */
  solid: boolean;
  order: number;
  live: boolean;
  island: number;
}
interface Island { tris: Tri[]; box: THREE.Box3; tree: Node; closed: boolean; live: boolean }
interface Node { box: THREE.Box3; tris?: Tri[]; l?: Node; r?: Node }

// ---- reading the model ----

function readTris(root: THREE.Object3D): Tri[][] {
  root.updateMatrixWorld(true);
  const back = root.matrixWorld.clone().invert(); // where the model stands does not matter
  const out: Tri[][] = [];
  const m = new THREE.Matrix4();
  const inst = new THREE.Matrix4();
  const visit = (o: THREE.Object3D, live: boolean): void => {
    if (!o.visible) return;
    const alive = live || o.userData.live !== undefined || o.userData.dynamic === true;
    if (o instanceof THREE.Mesh && !(o as unknown as THREE.SkinnedMesh).isSkinnedMesh) {
      const geo = o.geometry as THREE.BufferGeometry;
      const pos = geo.attributes.position as THREE.BufferAttribute | undefined;
      const mats = (Array.isArray(o.material) ? o.material : [o.material]) as THREE.Material[];
      const count = o instanceof THREE.InstancedMesh ? o.count : 1;
      for (let k = 0; pos && k < count; k++) {
        m.multiplyMatrices(back, o.matrixWorld);
        if (o instanceof THREE.InstancedMesh) {
          o.getMatrixAt(k, inst);
          m.multiply(inst);
        }
        const list: Tri[] = [];
        const n = geo.index ? geo.index.count : pos.count;
        for (let i = 0; i + 2 < n; i += 3) {
          const group = mats.length > 1 ? geo.groups.find((q) => i >= q.start && i < q.start + q.count) : undefined;
          const mat = mats[group?.materialIndex ?? 0]!;
          // Glows, flames and shadow helpers write no depth: they are effects, not parts.
          if (!mat.visible || !mat.colorWrite || (!mat.depthWrite && alive)) continue;
          const v = [0, 1, 2].map((q) => (geo.index ? geo.index.getX(i + q) : i + q));
          const flip = m.determinant() < 0 !== (mat.side === THREE.BackSide);
          const [a, b, c] = (flip ? [v[0]!, v[2]!, v[1]!] : v).map((q) => new THREE.Vector3().fromBufferAttribute(pos, q).applyMatrix4(m)) as [THREE.Vector3, THREE.Vector3, THREE.Vector3];
          const nn = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a));
          const area = nn.length() / 2;
          const color = ((mat as THREE.MeshStandardMaterial).color ?? new THREE.Color(1, 1, 1)).clone();
          const vc = mat.vertexColors ? geo.attributes.color : undefined;
          if (vc) {
            const t = new THREE.Color(0, 0, 0);
            for (const q of v) t.add(new THREE.Color(vc.getX(q), vc.getY(q), vc.getZ(q)));
            color.multiply(t.multiplyScalar(1 / 3));
          }
          list.push({ a, b, c, n: area > 0 ? nn.divideScalar(area * 2) : nn, area, color, mat, both: mat.side === THREE.DoubleSide, solid: !mat.transparent, order: o.renderOrder, live: alive, island: -1 });
        }
        if (list.length) out.push(list);
      }
    }
    for (const c of o.children) visit(c, alive);
  };
  visit(root, false);
  return out;
}

class Union {
  private readonly up: number[];
  constructor(n: number) { this.up = Array.from({ length: n }, (_, i) => i); }
  find(i: number): number {
    while (this.up[i] !== i) i = this.up[i] = this.up[this.up[i]!]!;
    return i;
  }
  join(a: number, b: number): void { this.up[this.find(a)] = this.find(b); }
}

/** Point ids: points within WELD are the same point (neighbour cells are searched, so no pair is split by the grid). */
function welder(): (p: THREE.Vector3) => number {
  const cells = new Map<string, { p: THREE.Vector3; id: number }[]>();
  let next = 0;
  const s = WELD * 2;
  return (p) => {
    const lo = [p.x - WELD, p.y - WELD, p.z - WELD].map((v) => Math.floor(v / s));
    const hi = [p.x + WELD, p.y + WELD, p.z + WELD].map((v) => Math.floor(v / s));
    for (let x = lo[0]!; x <= hi[0]!; x++) for (let y = lo[1]!; y <= hi[1]!; y++) for (let z = lo[2]!; z <= hi[2]!; z++)
      for (const q of cells.get(`${x},${y},${z}`) ?? []) if (q.p.distanceToSquared(p) <= WELD * WELD) return q.id;
    const key = [p.x, p.y, p.z].map((v) => Math.floor(v / s)).join(',');
    const cell = cells.get(key);
    const e = { p, id: next++ };
    if (cell) cell.push(e);
    else cells.set(key, [e]);
    return e.id;
  };
}

/** The parts of one mesh: triangles that share welded points. */
function islandsOf(tris: Tri[]): Island[] {
  const id = welder();
  const v = tris.map((t) => [id(t.a), id(t.b), id(t.c)] as const);
  const u = new Union(tris.length * 3);
  for (const [a, b, c] of v) { u.join(a, b); u.join(b, c); }
  const by = new Map<number, number[]>();
  v.forEach(([a], i) => {
    const k = u.find(a);
    const l = by.get(k);
    if (l) l.push(i);
    else by.set(k, [i]);
  });
  return [...by.values()].map((list) => {
    // Closed = every edge is walked as often one way as the other, and the faces look outward.
    const edges = new Map<string, number>();
    let volume = 0;
    for (const i of list) {
      const t = tris[i]!;
      volume += t.a.dot(new THREE.Vector3().crossVectors(t.b, t.c));
      for (let e = 0; e < 3; e++) {
        const p = v[i]![e]!;
        const q = v[i]![(e + 1) % 3]!;
        if (p === q) continue;
        const k = p < q ? `${p},${q}` : `${q},${p}`;
        edges.set(k, (edges.get(k) ?? 0) + (p < q ? 1 : -1));
      }
    }
    const own = list.map((i) => tris[i]!).filter((t) => t.area > 1e-9);
    const box = new THREE.Box3().setFromPoints(own.flatMap((t) => [t.a, t.b, t.c]));
    return { tris: own, box, tree: tree(own), closed: volume > 0 && [...edges.values()].every((n) => n === 0), live: own.some((t) => t.live) };
  }).filter((s) => s.tris.length > 0);
}

// ---- a small box tree: rays and distances ----

function tree(tris: Tri[]): Node {
  const box = new THREE.Box3();
  for (const t of tris) box.expandByPoint(t.a).expandByPoint(t.b).expandByPoint(t.c);
  if (tris.length <= LEAF) return { box, tris };
  const s = box.getSize(new THREE.Vector3());
  const ax = s.x >= s.y && s.x >= s.z ? 'x' : s.y >= s.z ? 'y' : 'z';
  const sorted = [...tris].sort((p, q) => p.a[ax] + p.b[ax] + p.c[ax] - (q.a[ax] + q.b[ax] + q.c[ax]));
  const half = sorted.length >> 1;
  return { box, l: tree(sorted.slice(0, half)), r: tree(sorted.slice(half)) };
}

function rayBox(o: THREE.Vector3, d: THREE.Vector3, b: THREE.Box3, far: number): boolean {
  let lo = 0;
  let hi = far;
  for (const ax of ['x', 'y', 'z'] as const) {
    if (Math.abs(d[ax]) < 1e-12) {
      if (o[ax] < b.min[ax] || o[ax] > b.max[ax]) return false;
      continue;
    }
    const p = (b.min[ax] - o[ax]) / d[ax];
    const q = (b.max[ax] - o[ax]) / d[ax];
    lo = Math.max(lo, Math.min(p, q));
    hi = Math.min(hi, Math.max(p, q));
  }
  return lo <= hi + 1e-9;
}

const e1 = new THREE.Vector3();
const e2 = new THREE.Vector3();
const pv = new THREE.Vector3();
const tv = new THREE.Vector3();
/** Distance along the ray to the triangle, or Infinity. */
function rayTri(o: THREE.Vector3, d: THREE.Vector3, t: Tri): number {
  e1.subVectors(t.b, t.a);
  e2.subVectors(t.c, t.a);
  pv.crossVectors(d, e2);
  const det = e1.dot(pv);
  if (Math.abs(det) < 1e-14) return Infinity;
  tv.subVectors(o, t.a);
  const u = tv.dot(pv) / det;
  if (u < 0 || u > 1) return Infinity;
  tv.cross(e1);
  const v = tv.dot(d) / det;
  if (v < 0 || u + v > 1) return Infinity;
  const k = tv.dot(e2) / det;
  return k >= 0 ? k : Infinity;
}

/** Calls `hit` for every triangle on the ray nearer than `far`; stops when it returns true. */
function cast(node: Node, o: THREE.Vector3, d: THREE.Vector3, far: number, hit: (t: Tri, k: number) => boolean): boolean {
  if (!rayBox(o, d, node.box, far)) return false;
  if (node.tris) {
    for (const t of node.tris) {
      const k = rayTri(o, d, t);
      if (k <= far && hit(t, k)) return true;
    }
    return false;
  }
  return cast(node.l!, o, d, far, hit) || cast(node.r!, o, d, far, hit);
}

/** A camera looking along -d sees this face. */
const faces = (t: Tri, d: THREE.Vector3): boolean => t.solid && (t.both || t.n.dot(d) > 0);
/** Nothing solid between the point and a camera far off in direction d. */
const seenFrom = (all: Node, p: THREE.Vector3, d: THREE.Vector3): boolean => !cast(all, p, d, 1e3, (t) => faces(t, d));

const boxGap = (a: THREE.Box3, b: THREE.Box3): number =>
  Math.hypot(...(['x', 'y', 'z'] as const).map((k) => Math.max(0, a.min[k] - b.max[k], b.min[k] - a.max[k])));

const tt = new THREE.Triangle();
const near = new THREE.Vector3();
const pointTri = (p: THREE.Vector3, t: Tri): number => tt.set(t.a, t.b, t.c).closestPointToPoint(p, near).distanceTo(p);

const s1 = new THREE.Vector3();
const s2 = new THREE.Vector3();
const s0 = new THREE.Vector3();
const clamp = (v: number): number => Math.max(0, Math.min(1, v));
function segSeg(p1: THREE.Vector3, q1: THREE.Vector3, p2: THREE.Vector3, q2: THREE.Vector3): number {
  s1.subVectors(q1, p1);
  s2.subVectors(q2, p2);
  s0.subVectors(p1, p2);
  const a = s1.dot(s1);
  const e = s2.dot(s2);
  const f = s2.dot(s0);
  const c = s1.dot(s0);
  if (a < 1e-16 || e < 1e-16) return Infinity; // a point: the corner distances cover it
  const b = s1.dot(s2);
  const den = a * e - b * b;
  let s = den > 1e-16 ? clamp((b * f - c * e) / den) : 0;
  let t = (b * s + f) / e;
  if (t < 0 || t > 1) {
    t = clamp(t);
    s = clamp((b * t - c) / a);
  }
  return s0.addScaledVector(s1, s).addScaledVector(s2, -t).length();
}
const sd = new THREE.Vector3();
const crosses = (p: THREE.Vector3, q: THREE.Vector3, t: Tri): boolean => rayTri(p, sd.subVectors(q, p), t) <= 1;

function triTri(p: Tri, q: Tri): number {
  const A = [p.a, p.b, p.c];
  const B = [q.a, q.b, q.c];
  let best = Infinity;
  for (let i = 0; i < 3; i++) {
    if (crosses(A[i]!, A[(i + 1) % 3]!, q) || crosses(B[i]!, B[(i + 1) % 3]!, p)) return 0;
    best = Math.min(best, pointTri(A[i]!, q), pointTri(B[i]!, p));
  }
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) best = Math.min(best, segSeg(A[i]!, A[(i + 1) % 3]!, B[j]!, B[(j + 1) % 3]!));
  return best;
}

interface Near { d: number; a?: Tri; b?: Tri }
/** The smallest distance between two trees; stops as soon as it is under `enough`. */
function distance(a: Node, b: Node, enough: number, best: Near): Near {
  if (best.d <= enough || boxGap(a.box, b.box) >= best.d) return best;
  if (a.tris && b.tris) {
    for (const p of a.tris) for (const q of b.tris) {
      const d = triTri(p, q);
      if (d < best.d) { best.d = d; best.a = p; best.b = q; }
      if (best.d <= enough) return best;
    }
    return best;
  }
  const splitA = !a.tris && (b.tris || a.box.getSize(s0).lengthSq() >= b.box.getSize(s1).lengthSq());
  const pairs: [Node, Node][] = splitA ? [[a.l!, b], [a.r!, b]] : [[a, b.l!], [a, b.r!]];
  pairs.sort((x, y) => boxGap(x[0].box, x[1].box) - boxGap(y[0].box, y[1].box));
  for (const [x, y] of pairs) distance(x, y, enough, best);
  return best;
}

const ODD = new THREE.Vector3(0.31, 0.87, 0.38).normalize();
function inside(p: THREE.Vector3, s: Island): boolean {
  if (!s.closed || !s.box.containsPoint(p)) return false;
  let n = 0;
  cast(s.tree, p, ODD, 1e3, () => (n++, false));
  return n % 2 === 1;
}
const joined = (a: Island, b: Island): boolean =>
  boxGap(a.box, b.box) <= TOUCH && (distance(a.tree, b.tree, TOUCH, { d: TOUCH * 1.001 }).d <= TOUCH || inside(a.tris[0]!.a, b) || inside(b.tris[0]!.a, a));

// ---- words ----

const round = (v: number): number => Math.round(v * 1000) / 1000 + 0;
const spot = (p: THREE.Vector3): [number, number, number] => [round(p.x), round(p.y), round(p.z)];
let palette: { name: string; c: THREE.Color }[] | null = null;
function colorName(c: THREE.Color): string {
  palette ??= PALETTE_NAMES.map((name) => ({ name, c: new THREE.Color(paletteColor(name)) }));
  const off = (p: THREE.Color): number => (p.r - c.r) ** 2 + (p.g - c.g) ** 2 + (p.b - c.b) ** 2;
  return palette.reduce((x, y) => (off(y.c) < off(x.c) ? y : x)).name;
}
function mainColor(tris: readonly Tri[]): THREE.Color {
  const c = new THREE.Color(0, 0, 0);
  let sum = 0;
  for (const t of tris) { c.add(t.color.clone().multiplyScalar(t.area)); sum += t.area; }
  return c.multiplyScalar(1 / sum);
}
const center = (b: THREE.Box3): THREE.Vector3 => b.getCenter(new THREE.Vector3());
/** "gold 0.10x0.04x0.10 at (x, y, z)": colour, size and middle, enough to find its line in the builder. */
function partName(s: Pick<Island, 'tris' | 'box'>): string {
  return `${colorName(mainColor(s.tris))} ${s.box.getSize(new THREE.Vector3()).toArray().map((v) => v.toFixed(2)).join('x')} at (${spot(center(s.box)).join(', ')})`;
}

// ---- the checks ----

function views(base: NonNullable<GeoOptions['base']>): { d: THREE.Vector3; name: string }[] {
  const out: { d: THREE.Vector3; name: string }[] = [];
  for (const pitch of base === 'none' ? [-50, -20, 20, 50] : [22, 32, 50])
    for (let yaw = 0; yaw < 360; yaw += 45) {
      const p = (pitch * Math.PI) / 180;
      const y = ((yaw + 3) * Math.PI) / 180; // a little off the axis: a ray along a wall says nothing
      const d = new THREE.Vector3(Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p));
      if (base !== 'wall' || d.z > 0.2) out.push({ d, name: `yaw ${yaw}, pitch ${pitch}` });
    }
  return out;
}

/** Where a loose group hangs, and how far from the rest. */
function looseParts(parts: Island[], base: string, all: THREE.Box3): GeoFinding[] {
  const u = new Union(parts.length + 1);
  const BASE = parts.length;
  parts.forEach((s, i) => {
    if (base === 'floor' && s.box.min.y <= BELOW) u.join(i, BASE);
    if (base === 'wall' && s.box.min.z <= all.min.z + BELOW) u.join(i, BASE);
    for (let j = 0; j < i; j++) if (u.find(i) !== u.find(j) && joined(s, parts[j]!)) u.join(i, j);
  });
  const groups = new Map<number, Island[]>();
  parts.forEach((s, i) => groups.set(u.find(i), [...(groups.get(u.find(i)) ?? []), s]));
  const area = (g: Island[]): number => g.reduce((n, s) => n + s.tris.reduce((m, t) => m + t.area, 0), 0);
  const list = [...groups].sort((p, q) => area(q[1]) - area(p[1]));
  // The body is what stands on the base; without a base (or when nothing stands) the biggest group.
  const bodyKey = groups.has(u.find(BASE)) ? u.find(BASE) : list[0]?.[0];
  const out: GeoFinding[] = [];
  for (const [key, g] of list) {
    if (key === bodyKey || g.some((s) => s.live)) continue;
    const mine = tree(g.flatMap((s) => s.tris));
    const others = parts.filter((s) => !g.includes(s));
    if (!others.length) continue;
    const hit = distance(mine, tree(others.flatMap((s) => s.tris)), 0, { d: Infinity });
    const to = parts[hit.b!.island]!;
    const check = hit.d <= GAP ? 'gap' : 'floating';
    const whole = { tris: g.flatMap((s) => s.tris), box: mine.box };
    const more = g.length > 1 ? ` (${g.length} parts together)` : '';
    out.push({ check, at: spot(center(mine.box)), size: round(hit.d), part: partName(whole), text: `touches nothing${more}; ${hit.d.toFixed(3)} from ${partName(to)}` });
  }
  return out;
}

/** Thin upright posts (legs) that stop just short of the floor, or stand loose just under what they should carry. */
function shortPosts(parts: Island[], everything: Node): GeoFinding[] {
  const out: GeoFinding[] = [];
  const size = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0);
  const DOWN = new THREE.Vector3(0, -1, 0);
  parts.forEach((s, i) => {
    s.box.getSize(size);
    const wide = Math.max(size.x, size.z);
    if (s.live || !s.closed || wide > 0.25 || size.y < wide * 2 || size.y < 0.1) return;
    const mid = center(s.box);
    const free = (d: THREE.Vector3): number => {
      let k = Infinity;
      cast(everything, mid, d, 1e3, (t, q) => (t.island !== i && (k = Math.min(k, q)), false));
      return k - size.y / 2;
    };
    const foot = s.box.min.y;
    if (foot > TOUCH && foot <= GAP / 2 && free(DOWN) === Infinity) out.push({ check: 'gap', at: spot(mid.clone().setY(foot)), size: round(foot), part: partName(s), text: `post stops ${foot.toFixed(3)} above the floor` });
    const head = free(UP);
    if (foot <= TOUCH && head > TOUCH && head <= GAP && !parts.some((o) => o !== s && joined(s, o))) out.push({ check: 'gap', at: spot(mid.clone().setY(s.box.max.y)), size: round(head), part: partName(s), text: `post stops ${head.toFixed(3)} under what it should carry` });
  });
  return out;
}

const BARY = [[1 / 3, 1 / 3, 1 / 3], [0.7, 0.15, 0.15], [0.15, 0.7, 0.15], [0.15, 0.15, 0.7]] as const;
function holes(parts: Island[], all: Node, cams: ReturnType<typeof views>): GeoFinding[] {
  const out: GeoFinding[] = [];
  for (const s of parts) {
    if (s.closed) continue;
    // Per view the area you look into; the worst view counts.
    const seen = cams.map(() => ({ area: 0, most: 0, at: new THREE.Vector3() }));
    for (const t of s.tris) {
      if (t.both || !t.solid) continue;
      const pts = t.area > HOLE_AREA ? BARY : BARY.slice(0, 1);
      for (const w of pts) {
        const p = new THREE.Vector3().addScaledVector(t.a, w[0]).addScaledVector(t.b, w[1]).addScaledVector(t.c, w[2]);
        cams.forEach(({ d }, i) => {
          const tilt = -t.n.dot(d);
          if (tilt < 0.12 || !seenFrom(all, p.clone().addScaledVector(d, 1e-4), d)) return;
          // Something solid right behind it: you see that, not a hole.
          const away = d.clone().negate();
          if (cast(all, p, away, 0.012, (q) => q !== t && faces(q, d))) return;
          const a = (t.area * tilt) / pts.length;
          seen[i]!.area += a;
          if (a > seen[i]!.most) { seen[i]!.most = a; seen[i]!.at.copy(p); }
        });
      }
    }
    const worst = seen.reduce((x, y, i) => (y.area > seen[x]!.area ? i : x), 0);
    const w = seen[worst]!;
    if (w.area < HOLE_AREA) continue;
    out.push({ check: 'hole', at: spot(w.at), size: Number(w.area.toFixed(5)), part: partName(s), text: `you look at the back of its faces, ${cm2(w.area)} open (worst at ${cams[worst]!.name}; seen from ${seen.filter((q) => q.area >= HOLE_AREA).length} of ${cams.length} views)` });
  }
  return out;
}
const cm2 = (a: number): string => `${(a * 1e4).toFixed(1)} cm2`;

/** The part of triangle p that lies over triangle q, seen along p's normal. */
function overlap(p: Tri, q: Tri): THREE.Vector3[] {
  let poly = [p.a, p.b, p.c];
  const c = [q.a, q.b, q.c];
  const mid = new THREE.Vector3().add(q.a).add(q.b).add(q.c).divideScalar(3);
  for (let i = 0; i < 3 && poly.length; i++) {
    const side = new THREE.Vector3().subVectors(c[(i + 1) % 3]!, c[i]!).cross(p.n);
    if (side.dot(e1.subVectors(mid, c[i]!)) < 0) side.negate();
    const off = (v: THREE.Vector3): number => side.dot(v) - side.dot(c[i]!);
    const next: THREE.Vector3[] = [];
    poly.forEach((v, k) => {
      const w = poly[(k + 1) % poly.length]!;
      const a = off(v);
      const b = off(w);
      if (a >= 0) next.push(v);
      if (a >= 0 !== b >= 0) next.push(v.clone().lerp(w, a / (a - b)));
    });
    poly = next;
  }
  return poly;
}
function polyArea(p: readonly THREE.Vector3[]): number {
  const s = new THREE.Vector3();
  for (let i = 1; i + 1 < p.length; i++) s.add(new THREE.Vector3().subVectors(p[i]!, p[0]!).cross(new THREE.Vector3().subVectors(p[i + 1]!, p[0]!)));
  return s.length() / 2;
}

function fights(parts: Island[], all: Node, cams: ReturnType<typeof views>): GeoFinding[] {
  const found = new Map<string, { area: number; most: number; at: THREE.Vector3; a: Island; b: Island; view: string }>();
  const sees = (t: Tri, d: THREE.Vector3): boolean => t.both || t.n.dot(d) > 0.1;
  const check = (p: Tri, q: Tri): void => {
    const dot = p.n.dot(q.n);
    if (Math.abs(dot) < 0.9999 || (dot < 0 && !p.both && !q.both)) return;
    if (Math.abs(p.color.r - q.color.r) + Math.abs(p.color.g - q.color.g) + Math.abs(p.color.b - q.color.b) < 0.04) return; // the same colour: nobody sees it
    if (p.order !== q.order || !p.mat.depthWrite || !q.mat.depthWrite || p.mat.polygonOffset !== q.mat.polygonOffset) return;
    const poly = overlap(p, q);
    if (poly.length < 3) return;
    const area = polyArea(poly);
    if (area < 1e-7) return;
    const mid = poly.reduce((s, v) => s.add(v), new THREE.Vector3()).divideScalar(poly.length);
    if (Math.abs(q.n.dot(mid) - q.n.dot(q.a)) > FIGHT) return;
    const cam = cams.find(({ d }) => sees(p, d) && sees(q, d) && seenFrom(all, mid.clone().addScaledVector(d, 0.004), d));
    if (!cam) return;
    const key = p.island < q.island ? `${p.island},${q.island}` : `${q.island},${p.island}`;
    const f = found.get(key) ?? { area: 0, most: 0, at: mid, a: parts[p.island]!, b: parts[q.island]!, view: cam.name };
    f.area += area;
    if (area > f.most) { f.most = area; f.at = mid; f.view = cam.name; }
    found.set(key, f);
  };
  const walk = (a: Node, b: Node): void => {
    if (boxGap(a.box, b.box) > FIGHT) return;
    if (a.tris && b.tris) {
      for (const p of a.tris) for (const q of b.tris) if (a !== b || a.tris.indexOf(p) < b.tris.indexOf(q)) check(p, q);
    } else if (a === b) {
      walk(a.l!, a.l!);
      walk(a.r!, a.r!);
      walk(a.l!, a.r!);
    } else if (a.tris) { walk(a, b.l!); walk(a, b.r!); } else { walk(a.l!, b); walk(a.r!, b); }
  };
  walk(all, all);
  return [...found.values()].filter((f) => f.area >= FIGHT_AREA).map((f) => ({
    check: 'fight', at: spot(f.at), size: Number(f.area.toFixed(5)), part: partName(f.a), text: `in one plane with ${partName(f.b)}, ${cm2(f.area)} (seen at ${f.view})`,
  }));
}

const ORDER: readonly GeoCheck[] = ['lifted', 'floating', 'gap', 'hole', 'fight', 'below'];

/** Every build mistake in a model, worst first. Build a fresh model (or a clone) at rest; nothing is changed. */
export function checkGeometry(root: THREE.Object3D, o: GeoOptions = {}): GeoFinding[] {
  const base = o.base ?? 'floor';
  const parts = readTris(root).flatMap(islandsOf);
  if (!parts.length) return [];
  parts.forEach((s, i) => { for (const t of s.tris) t.island = i; });
  const all = tree(parts.flatMap((s) => s.tris));
  const cams = views(base);
  const out = [...looseParts(parts, base, all.box), ...holes(parts, all, cams), ...fights(parts, all, cams)];
  if (base === 'floor') {
    out.push(...shortPosts(parts, all));
    const low = all.box.min.y;
    if (low > BELOW) out.push({ check: 'lifted', at: spot(center(all.box).setY(low)), size: round(low), part: 'the whole model', text: `its lowest point is ${low.toFixed(3)} above the floor` });
    for (const s of parts) if (s.box.min.y < -BELOW) out.push({ check: 'below', at: spot(center(s.box).setY(s.box.min.y)), size: round(-s.box.min.y), part: partName(s), text: `${s.box.max.y <= 0 ? 'lies wholly' : 'reaches'} ${(-s.box.min.y).toFixed(3)} under the floor` });
  }
  const meant = (f: GeoFinding): boolean => (o.allow ?? []).some((a) => a.check === f.check && (!a.part || a.part.test(f.part)) && (!a.near || Math.hypot(...a.near.map((v, i) => v - f.at[i]!)) <= (a.r ?? 0.05)));
  return out.filter((f) => !meant(f)).sort((a, b) => ORDER.indexOf(a.check) - ORDER.indexOf(b.check) || b.size - a.size);
}

/** One line per finding. */
export const findingLine = (f: GeoFinding): string => `${f.check.padEnd(8)} (${f.at.join(', ')})  ${f.part}: ${f.text}`;
