// CS-1 OUTER RING (ringPlan.ts): the geometry collector. Every shape of the ring is written straight into vertex-coloured triangle lists,
// one list per BIN (ringPlan.ringBin, by the middle of the PART it belongs to: a whole pine, a whole boat), so each bin becomes ONE mesh
// with the square's one baked material (squareBake.ts bakedSolid: lit, so it follows the hour grade and the night like the town) and is
// culled on its own. No Mesh objects, no materials per shape, no textures but the leaf atlas (shelf). Faces that look straight down are dropped (never seen from the
// 30-degree camera). Glowing bits (lanterns) go to one list for the square's glow material. No rules here.
import * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import { hex } from '../kit.ts';
import { firUv, WINTER_V } from '../nature/foliage.ts';
import { bake, freeTemplate } from './squareBake.ts';
import { ringBin, ringDetailBin, ringFlatBin } from './ringPlan.ts';

const colours = new Map<PaletteName, THREE.Color>();
/** A palette colour (cached; never mutate the result). */
export function pal(name: PaletteName): THREE.Color {
  let c = colours.get(name);
  if (!c) {
    c = new THREE.Color(hex(name));
    colours.set(name, c);
  }
  return c;
}
/** A mix of two palette colours (a new colour). */
export const mix = (a: PaletteName | THREE.Color, b: PaletteName | THREE.Color, t: number): THREE.Color =>
  (typeof a === 'string' ? pal(a) : a).clone().lerp(typeof b === 'string' ? pal(b) : b, t);

type Col = PaletteName | THREE.Color;
/** A bin with fewer triangles than this joins its neighbour toward the middle (finish()). */
const MIN_BIN_TRIS = 300;
/** The lowest a ring vertex goes (under the land at -0.02). */
const FLOOR_Y = -1;
const colOf = (c: Col): THREE.Color => (typeof c === 'string' ? pal(c) : c);

interface List {
  pos: number[];
  col: number[];
  nrm: number[];
  /** The place in the leaf atlas; 0, 0 = plain. */
  uv: number[];
  /** The painted pattern of each corner (nature/paint3d.ts PAT; 0 = plain). */
  pat: number[];
}
/** One part (a pine, a boat, a ribbon chunk): its triangles, its ground middle, whether it is a detail, how high it reaches. */
interface Part extends List {
  cx: number;
  cz: number;
  detail: boolean;
  top: number;
  bot: number;
}
/** A part this thin in height is FLAT (ground, sea, sand, roads, a mist band): it goes to the coarse flat bins (a thin box: the cull is
 *  exact for it). */
const FLAT_TOP = 0.3;

const v0 = new THREE.Vector3();
const v1 = new THREE.Vector3();
const v2 = new THREE.Vector3();
const e1 = new THREE.Vector3();
const e2 = new THREE.Vector3();
const M = new THREE.Matrix4();
const Q = new THREE.Quaternion();
const E = new THREE.Euler();
const S = new THREE.Vector3();
const T = new THREE.Vector3();

/** Cached unit shapes (non-indexed positions). */
const unit = {
  box: new THREE.BoxGeometry(1, 1, 1).toNonIndexed().getAttribute('position').array as Float32Array,
  oct: new THREE.OctahedronGeometry(1, 0).getAttribute('position').array as Float32Array,
  ico: new THREE.IcosahedronGeometry(1, 0).getAttribute('position').array as Float32Array,
};

export class RingBuilder {
  private readonly parts: Part[] = [];
  private readonly glowList: List = { pos: [], col: [], nrm: [], uv: [], pat: [] };
  private cur: Part;
  private glowing = false;
  /** Triangles written (for the report and the tests). */
  tris = 0;

  constructor() {
    this.cur = this.newPart(0, 0, false);
  }

  private newPart(cx: number, cz: number, detail: boolean): Part {
    const p: Part = { pos: [], col: [], nrm: [], uv: [], pat: [], cx, cz, detail, top: -Infinity, bot: Infinity };
    this.parts.push(p);
    return p;
  }

  /** The next shapes belong to a part whose middle is (x, z): they go to that part's bin. `detail` = a small thing (a shell, a flower,
   *  dune grass) that goes to the DETAIL bins, which Low quality hides (outerRing3d.ts). */
  at(x: number, z: number, detail = false): this {
    this.cur = this.newPart(x, z, detail);
    this.glowing = false;
    return this;
  }

  /** The next shapes glow (lantern glass): they go to the glow list until the next at() (they do not count for the part's bin). */
  glow(): this {
    this.glowing = true;
    return this;
  }

  /** One triangle (world points), one colour. Drops it when it faces straight down. */
  tri(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, col: Col, keepDown = false): void {
    e1.subVectors(b, a);
    e2.subVectors(c, a);
    const ny = e1.z * e2.x - e1.x * e2.z; // y of the cross product e1 x e2 (unnormalised)
    const len = e1.clone().cross(e2).length();
    if (len < 1e-9) return;
    if (a.y < -0.05 && b.y < -0.05 && c.y < -0.05) return; // wholly under the ground: never seen
    if (!keepDown && ny / len < -0.87) return;
    const l = this.glowing ? this.glowList : this.cur;
    if (!this.glowing) {
      this.cur.top = Math.max(this.cur.top, a.y, b.y, c.y);
      this.cur.bot = Math.min(this.cur.bot, a.y, b.y, c.y);
    }
    const k = colOf(col);
    // A corner deep under the ground is pulled up to FLOOR_Y (unseen; keeps the square's 'nothing far under the ground' check).
    l.pos.push(a.x, Math.max(FLOOR_Y, a.y), a.z, b.x, Math.max(FLOOR_Y, b.y), b.z, c.x, Math.max(FLOOR_Y, c.y), c.z);
    l.col.push(k.r, k.g, k.b, k.r, k.g, k.b, k.r, k.g, k.b);
    // One flat normal a face, no picture.
    const n = e1.cross(e2).divideScalar(len);
    for (let i = 0; i < 3; i++) l.nrm.push(n.x, n.y, n.z);
    l.uv.push(0, 0, 0, 0, 0, 0);
    l.pat.push(0, 0, 0);
    this.tris++;
  }

  /** A unit shape (positions in -1..1 or -0.5..0.5) placed by a matrix. */
  private shape(arr: Float32Array, m: THREE.Matrix4, col: Col | ((i: number) => Col)): void {
    for (let i = 0; i + 8 < arr.length; i += 9) {
      v0.set(arr[i]!, arr[i + 1]!, arr[i + 2]!).applyMatrix4(m);
      v1.set(arr[i + 3]!, arr[i + 4]!, arr[i + 5]!).applyMatrix4(m);
      v2.set(arr[i + 6]!, arr[i + 7]!, arr[i + 8]!).applyMatrix4(m);
      this.tri(v0, v1, v2, typeof col === 'function' ? col(i / 9) : col);
    }
  }

  private matrix(x: number, y: number, z: number, sx: number, sy: number, sz: number, ry = 0, rx = 0, rz = 0, parent?: THREE.Matrix4): THREE.Matrix4 {
    E.set(rx, ry, rz, 'YXZ');
    Q.setFromEuler(E);
    M.compose(T.set(x, y, z), Q, S.set(sx, sy, sz));
    if (parent) M.premultiply(parent);
    return M;
  }

  /** A box w x h x d standing on y (its bottom), turned ry; `rz` tilts it (a crate half sunk). `parent` = a group's matrix. */
  box(w: number, h: number, d: number, col: Col, x: number, y: number, z: number, ry = 0, rz = 0, parent?: THREE.Matrix4): void {
    this.shape(unit.box, this.matrix(x, y + h / 2, z, w, h, d, ry, 0, rz, parent), col);
  }

  /** Only the upper face of a board, w x d at height y (2 triangles). */
  top(w: number, d: number, col: Col, x: number, y: number, z: number): void {
    this.flat([[x - w / 2, z - d / 2], [x - w / 2, z + d / 2], [x + w / 2, z + d / 2], [x + w / 2, z - d / 2]], y, col);
  }

  /** A blade of grass from (x, y, z) leaning to (dx, h, dz): three narrow sides. */
  blade(x: number, y: number, z: number, dx: number, h: number, dz: number, turn: number, col: Col): void {
    const tip = new THREE.Vector3(x + dx, y + h, z + dz);
    const foot = [0, 1, 2].map((i) => new THREE.Vector3(x + dx * 0.25 + Math.cos(turn + i * 2.094) * 0.07, y, z + dz * 0.25 + Math.sin(turn + i * 2.094) * 0.07));
    for (let i = 0; i < 3; i++) this.tri(foot[i]!, tip, foot[(i + 1) % 3]!, col);
  }

  /** A low rock or bush: an 8-face gem (detail 0 octahedron) or a 20-face one, scaled. */
  gem(r: number, col: Col, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1, ry = 0, twenty = false, parent?: THREE.Matrix4): void {
    this.shape(twenty ? unit.ico : unit.oct, this.matrix(x, y, z, r * sx, r * sy, r * sz, ry, 0, 0, parent), col);
  }

  /** A ready vertex-coloured model (non-indexed), placed by a matrix: each triangle takes the middle of its corners' colours. */
  model(geo: THREE.BufferGeometry, m: THREE.Matrix4): void {
    const pos = geo.getAttribute('position');
    const c = geo.getAttribute('color');
    for (let i = 0; i + 2 < pos.count; i += 3) {
      const [a, b, d] = [i, i + 1, i + 2].map((k) => new THREE.Vector3().fromBufferAttribute(pos, k).applyMatrix4(m)) as [THREE.Vector3, THREE.Vector3, THREE.Vector3];
      const mean = (f: (k: number) => number): number => (f(i) + f(i + 1) + f(i + 2)) / 3;
      this.tri(a, b, d, new THREE.Color(mean((k) => c.getX(k)), mean((k) => c.getY(k)), mean((k) => c.getZ(k))));
    }
  }

  /** A thing built with the town's own kit (soft normals, painted wood and stone), baked into this part: `build` hangs its pieces in a group
   *  at (x, y, z) turned `ry`. One at() a thing. The template is freed. */
  prop(build: (g: THREE.Group) => void, x = 0, y = 0, z = 0, ry = 0): void {
    const root = new THREE.Group();
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = ry;
    root.add(g);
    build(g);
    const baked = bake(root);
    freeTemplate(root);
    for (const [geo, l] of [[baked.solid, this.cur], [baked.glow, this.glowList]] as const) {
      if (!geo) continue;
      const pos = geo.getAttribute('position');
      const [nrm, col, uv, pat] = ['normal', 'color', 'uv', 'pat'].map((k) => geo.getAttribute(k) as THREE.BufferAttribute | undefined);
      for (let i = 0; i < pos.count; i++) {
        l.pos.push(pos.getX(i), Math.max(FLOOR_Y, pos.getY(i)), pos.getZ(i));
        l.nrm.push(nrm!.getX(i), nrm!.getY(i), nrm!.getZ(i));
        l.col.push(col!.getX(i), col!.getY(i), col!.getZ(i));
        l.uv.push(uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0);
        l.pat.push(pat ? pat.getX(i) : 0);
        if (l === this.cur) {
          this.cur.top = Math.max(this.cur.top, pos.getY(i));
          this.cur.bot = Math.min(this.cur.bot, pos.getY(i));
        }
      }
      this.tris += pos.count / 3;
      geo.dispose();
    }
  }

  /** An open pyramid / cone: n sides from the rim at y up to the tip (n triangles, no floor). */
  cone(r: number, h: number, n: number, col: Col, x: number, y: number, z: number, turn = 0, parent?: THREE.Matrix4): void {
    const m = this.matrix(x, y, z, 1, 1, 1, turn, 0, 0, parent).clone();
    const tip = new THREE.Vector3(0, h, 0).applyMatrix4(m);
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2;
      const a1 = ((i + 1) / n) * Math.PI * 2;
      v0.set(Math.cos(a0) * r, 0, Math.sin(a0) * r).applyMatrix4(m);
      v1.set(Math.cos(a1) * r, 0, Math.sin(a1) * r).applyMatrix4(m);
      this.tri(v0, tip, v1, col);
    }
  }

  /** A shelf of a fir (7 triangles): the leaf kit's painted boughs (nature/foliage.ts) on a round cone with soft normals. `snow` = the winter picture (its own colours). */
  shelf(r: number, h: number, col: THREE.Color, x: number, y: number, z: number, turn = 0, snow = false): void {
    const n = 7;
    const uv = (a: number, rr: number): number[] => { const [u, v] = firUv(a, rr); return [u, snow ? v + WINTER_V : v]; };
    const l = this.cur;
    // A corner sits in the middle of a bough: the painted notch between two boughs lies on the edge.
    const rim = (i: number): number[] => {
      const a = ((i + 0.5) / n) * Math.PI * 2;
      const [c, s] = [Math.cos(a + turn), Math.sin(a + turn)];
      return [x + c * r, y, z + s * r, c * 0.6, 0.6, s * 0.6, ...uv(a, 0.98)];
    };
    for (let i = 0; i < n; i++) {
      const [p, q] = [rim(i), rim(i + 1)];
      const top = [x, y + h, z, p[3]! + q[3]!, 1, p[5]! + q[5]!, ...uv(((i + 1) / n) * Math.PI * 2, 0.3)];
      for (const v of [p, top, q]) {
        l.pos.push(v[0]!, v[1]!, v[2]!);
        l.nrm.push(v[3]!, v[4]!, v[5]!);
        l.uv.push(v[6]!, v[7]!);
        l.pat.push(0);
        l.col.push(col.r, col.g, col.b);
      }
      this.tris++;
    }
    l.top = Math.max(l.top, y + h);
    l.bot = Math.min(l.bot, y);
  }

  /** An open n-sided tube (a trunk, a post, a tower body): 2n triangles. `rx` / `rz` lay it down. */
  tube(rTop: number, rBot: number, h: number, n: number, col: Col, x: number, y: number, z: number, ry = 0, rz = 0, cap = false, parent?: THREE.Matrix4): void {
    const m = this.matrix(x, y, z, 1, 1, 1, ry, 0, rz, parent).clone();
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const c = new THREE.Vector3();
    const d = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2;
      const a1 = ((i + 1) / n) * Math.PI * 2;
      a.set(Math.cos(a0) * rBot, 0, Math.sin(a0) * rBot).applyMatrix4(m);
      b.set(Math.cos(a1) * rBot, 0, Math.sin(a1) * rBot).applyMatrix4(m);
      c.set(Math.cos(a1) * rTop, h, Math.sin(a1) * rTop).applyMatrix4(m);
      d.set(Math.cos(a0) * rTop, h, Math.sin(a0) * rTop).applyMatrix4(m);
      this.tri(a, d, c, col);
      this.tri(a, c, b, col);
      if (cap) {
        const top = new THREE.Vector3(0, h, 0).applyMatrix4(m);
        this.tri(d, top, c, col);
        const bot = new THREE.Vector3(0, 0, 0).applyMatrix4(m);
        this.tri(a, b, bot, col);
      }
    }
  }

  /** A flat polygon lying at height y (any simple outline, x / z points). */
  flat(pts: readonly (readonly [number, number])[], y: number, col: Col): void {
    const contour = pts.map(([x, z]) => new THREE.Vector2(x, z));
    const faces = THREE.ShapeUtils.triangulateShape(contour, []);
    for (const [i, j, k] of faces) {
      const a = pts[i!]!, b = pts[j!]!, c = pts[k!]!;
      v0.set(a[0], y, a[1]);
      v1.set(b[0], y, b[1]);
      v2.set(c[0], y, c[1]);
      // Wind every ground triangle to face up.
      const up = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) < 0;
      if (up) this.tri(v0, v1, v2, col, true);
      else this.tri(v0, v2, v1, col, true);
    }
  }

  /** A flat ellipse at height y (n sides). */
  disc(rx: number, rz: number, col: Col, x: number, y: number, z: number, n = 12): void {
    const pts: [number, number][] = [];
    for (let i = 0; i < n; i++) pts.push([x + Math.cos((i / n) * Math.PI * 2) * rx, z + Math.sin((i / n) * Math.PI * 2) * rz]);
    this.flat(pts, y, col);
  }

  /** A flat band along points (width w, at height y), cut every `chunk` points into a part of its own (each goes to its own bin). */
  ribbon(pts: readonly (readonly [number, number])[], w: number | ((t: number) => number), y: number, col: Col | ((i: number) => Col), chunk = 12): void {
    const n = pts.length;
    const side = (i: number): [number, number, number, number] => {
      const a = pts[Math.max(0, i - 1)]!, c = pts[Math.min(n - 1, i + 1)]!;
      let dx = c[0] - a[0], dz = c[1] - a[1];
      const l = Math.hypot(dx, dz) || 1;
      dx /= l;
      dz /= l;
      const ww = (typeof w === 'function' ? w(i / Math.max(1, n - 1)) : w) / 2;
      const p = pts[i]!;
      return [p[0] - dz * ww, p[1] + dx * ww, p[0] + dz * ww, p[1] - dx * ww];
    };
    for (let i = 0; i + 1 < n; i++) {
      if (i % chunk === 0) {
        const m = pts[Math.min(n - 1, i + Math.floor(chunk / 2))]!;
        this.at(m[0], m[1]);
      }
      const [ax, az, bx, bz] = side(i);
      const [cx, cz, dx, dz] = side(i + 1);
      const k = typeof col === 'function' ? col(i) : col;
      this.flat([[ax, az], [bx, bz], [dx, dz], [cx, cz]], y, k);
    }
  }

  /** Writes a jittered mountain: an open cone with `rings` bands, faces coloured by `paint(heightShare, rnd)`. */
  peak(x: number, z: number, r: number, h: number, segs: number, rings: number, rnd: () => number, paint: (y: number) => Col, sx = 1, sz = 1): void {
    const ring: THREE.Vector3[][] = [];
    const turn = rnd() * 6;
    const cs = Math.cos(turn), sn = Math.sin(turn);
    for (let k = 0; k <= rings; k++) {
      const row: THREE.Vector3[] = [];
      const t = k / rings; // 0 = foot, 1 = tip
      for (let i = 0; i < segs; i++) {
        if (k === rings) {
          row.push(new THREE.Vector3(x, h - 0.2, z));
          continue;
        }
        const jr = k === 0 ? 1 : 0.72 + rnd() * 0.58;
        const jy = k === 0 ? 0 : (rnd() - 0.5) * 0.14 * h;
        const a = (i / segs) * Math.PI * 2;
        const lx = Math.cos(a) * r * (1 - t) * jr;
        const lz = Math.sin(a) * r * (1 - t) * jr;
        row.push(new THREE.Vector3(x + (lx * cs - lz * sn) * sx, Math.max(0, t * h + jy) - 0.2, z + (lx * sn + lz * cs) * sz));
      }
      ring.push(row);
    }
    for (let k = 0; k < rings; k++)
      for (let i = 0; i < segs; i++) {
        const a = ring[k]![i]!, b = ring[k]![(i + 1) % segs]!, c = ring[k + 1]![(i + 1) % segs]!, d = ring[k + 1]![i]!;
        const share = (y: number): number => (y + 0.2) / h;
        this.tri(a, d, b, paint(share((a.y + d.y + b.y) / 3) + (rnd() - 0.5) * 0.14));
        if (k < rings - 1) this.tri(b, d, c, paint(share((b.y + d.y + c.y) / 3) + (rnd() - 0.5) * 0.14));
      }
  }

  /** The bins as geometries (flat normals, soft ones on the firs), and the glow list. */
  finish(): { bins: Map<string, THREE.BufferGeometry>; glow: THREE.BufferGeometry | null } {
    const toGeo = (l: List): THREE.BufferGeometry | null => {
      if (l.pos.length === 0) return null;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(l.pos, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(l.col, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(l.nrm, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(l.uv, 2));
      if (l.pat.some((v) => v > 0)) g.setAttribute('pat', new THREE.Float32BufferAttribute(l.pat, 1));
      g.normalizeNormals();
      g.computeBoundingSphere();
      g.computeBoundingBox();
      return g;
    };
    const lists = new Map<string, List>();
    for (const p of this.parts) {
      if (p.pos.length === 0) continue;
      const key = p.detail ? ringDetailBin(p.cx, p.cz) : p.top - p.bot < FLAT_TOP ? ringFlatBin(p.cx, p.cz) : ringBin(p.cx, p.cz);
      let l = lists.get(key);
      if (!l) {
        l = { pos: [], col: [], nrm: [], uv: [], pat: [] };
        lists.set(key, l);
      }
      for (let i = 0; i < p.pos.length; i++) l.pos.push(p.pos[i]!);
      for (let i = 0; i < p.col.length; i++) l.col.push(p.col[i]!);
      for (let i = 0; i < p.nrm.length; i++) l.nrm.push(p.nrm[i]!);
      for (let i = 0; i < p.uv.length; i++) l.uv.push(p.uv[i]!);
      for (let i = 0; i < p.pat.length; i++) l.pat.push(p.pat[i]!);
    }
    // Small bins (a lone rock far out) join the next bin of their band toward the town's middle column: fewer draw calls for a few
    // triangles. Only into a bin that is not small itself (no chains of merges: a bin's box stays near its things).
    const colOf2 = (k: string): number => Number(k.split(':')[1]);
    const mid = ringBin(24, 0).split(':')[1];
    for (const [k, l] of [...lists]) {
      if (l.pos.length / 9 >= MIN_BIN_TRIS) continue;
      const [band, c] = [k.split(':')[0]!, colOf2(k)];
      const step = c < Number(mid) ? 1 : -1;
      const into = lists.get(`${band}:${c + step}`) ?? lists.get(`${band}:${c - step}`);
      if (!into || into.pos.length / 9 < MIN_BIN_TRIS) continue;
      into.pos.push(...l.pos);
      into.col.push(...l.col);
      into.nrm.push(...l.nrm);
      into.uv.push(...l.uv);
      into.pat.push(...l.pat);
      lists.delete(k);
    }
    const bins = new Map<string, THREE.BufferGeometry>();
    for (const [k, l] of lists) {
      const g = toGeo(l);
      if (g) bins.set(k, g);
    }
    return { bins, glow: toGeo(this.glowList) };
  }
}
