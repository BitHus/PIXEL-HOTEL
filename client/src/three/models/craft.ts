// CRAFT (24 Dec, tavern furniture after the owner's reference sheet): the carpenter's bench for the common tavern pieces. Boards with a cut
// edge, turned wood, iron bands, rivets and brass tube, painted per VERTEX: every plank has its own tone and streaks of grain, worn edges are
// lighter, joints, undersides and the foot are darker (baked once per model). No textures; one material per finish, so a piece is 1 to 3 draw calls.
// The solid parts keep a Box / Cylinder type with their size, so models/leanTwin.ts can hide what lies inside them and cast cheap shadows.
import * as THREE from 'three';
import { softMat } from './softBake.ts';
import { solidOf } from './leanTwin.ts';

/** The tavern's shades: Endesga 32 wood, cloth and iron, a step calmer so candlelight does not turn them into orange plastic. */
export const TONE = {
  honey: '#d39352', oak: '#bd7b42', chestnut: '#9c5e36', walnut: '#74482f', pale: '#dcaa6c',
  petrol: '#53635d', steel: '#6b7f8c', brass: '#d3a04a', brassDark: '#a87732',
  oxblood: '#983138', oxbloodDark: '#7a2b30', forest: '#3a6a48', navy: '#3c5270', cream: '#ecd6ab', wax: '#f3e3bd', foam: '#f7ead0', dark: '#3f2a26',
} as const;
export type Tone = keyof typeof TONE;
type Axis = 'x' | 'y' | 'z';
type V3 = readonly [number, number, number];
type Finish = 'matte' | 'iron' | 'brass';
const FINISH: Record<Finish, () => THREE.MeshStandardMaterial> = { matte: () => softMat(0.9), iron: () => softMat(0.62, 0.3), brass: () => softMat(0.5, 0.45) };
const finishOf = (t: Tone): Finish => (t === 'petrol' || t === 'steel' ? 'iron' : t === 'brass' || t === 'brassDark' ? 'brass' : 'matte');

/** The shared vertex-colour material of a shade. */
export const craftFinish = (t: Tone): THREE.MeshStandardMaterial => FINISH[finishOf(t)]();

const linear = new Map<Tone, THREE.Color>();
const toneOf = (t: Tone): THREE.Color => {
  let c = linear.get(t);
  if (!c) linear.set(t, (c = new THREE.Color(TONE[t])));
  return c;
};
/** A steady 0..1 value for a number pair (no Math.random: the same piece always looks the same). */
const hash = (a: number, b: number): number => {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

export interface BoardOpts {
  /** The way of the grain (default: the longest side). */
  grain?: Axis;
  /** Streaks of grain across the widest side (default 1: one tone). */
  streaks?: number;
  /** Pieces along the grain: more = softer shadow in the joints (default 1). */
  cuts?: number;
  /** The cut edge (0 = a sharp box). */
  edge?: number;
  /** No cut edge at the two ends on this axis: pieces that meet the next cell. */
  flush?: Axis;
  /** The top's size as a share of the foot's (x, z). */
  taper?: readonly [number, number];
  /** The top stands this much aside of the foot (x, z): splayed legs with flat feet. */
  lean?: readonly [number, number];
  rot?: V3;
  /** Casts no shadow of its own (thin trim). */
  trim?: boolean;
}
export interface TurnOpts {
  rot?: V3;
  /** Every stave its own tone. */
  staves?: boolean;
  /** The top disc is laid in this many boards (an even number of sides); so is a flat foot. */
  boards?: number;
  trim?: boolean;
  tones?: readonly (Tone | undefined)[];
}

interface Part { geo: THREE.BufferGeometry; matrix: THREE.Matrix4; finish: Finish; trim: boolean; solid: boolean }

const AX: Record<Axis, 0 | 1 | 2> = { x: 0, y: 1, z: 2 };

export class Craft {
  private readonly parts: Part[] = [];
  private frame = new THREE.Matrix4();
  private seed = 1;

  /** `foot` = how high the dark of the floor climbs (0 = none, for a wall piece). */
  constructor(private readonly foot = 0.14) {}

  /** Builds what `make` adds in a moved and turned frame. */
  at(p: V3, rot: V3, scale: number, make: () => void): this {
    const old = this.frame;
    this.frame = old.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(scale, scale, scale)));
    make();
    this.frame = old;
    return this;
  }

  private add(geo: THREE.BufferGeometry, tone: Tone, p: V3, rot: V3 | undefined, trim: boolean, solid: boolean): void {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(rot ?? [0, 0, 0]))), new THREE.Vector3(1, 1, 1));
    geo.userData.noShadow = trim;
    this.parts.push({ geo, matrix: this.frame.clone().multiply(m), finish: finishOf(tone), trim, solid });
  }

  /** A board of w x h x d with cut edges; (x, z) = its middle, y = its bottom. */
  board(w: number, h: number, d: number, tone: Tone, x = 0, y = 0, z = 0, o: BoardOpts = {}): this {
    const seed = this.seed++;
    const size = [w, h, d] as const;
    const half = [w / 2, h / 2, d / 2] as const;
    const grain = AX[o.grain ?? (w >= h && w >= d ? 'x' : h >= d ? 'y' : 'z')];
    const c = Math.min(o.edge ?? 0.022, w / 2.6, h / 2.6, d / 2.6);
    const inner = half.map((v, i) => (o.flush && AX[o.flush] === i ? v : v - c));
    const cross = [0, 1, 2].filter((a) => a !== grain);
    const wide = size[cross[0]!]! >= size[cross[1]!]! ? cross[0]! : cross[1]!;
    const streaks = o.streaks ?? 1;
    const lines = [0, 1, 2].map((a) => {
      const n = a === grain ? (o.cuts ?? 1) : a === wide ? streaks : 1;
      return Array.from({ length: n + 1 }, (_, i) => {
        const k = i / n;
        const jog = a === wide && i > 0 && i < n ? (hash(seed, i) - 0.5) * (0.5 / n) : 0;
        return -inner[a]! + 2 * inner[a]! * (k + jog);
      });
    });
    const own = 0.93 + hash(seed, 9) * 0.14;
    const streak = Array.from({ length: streaks }, (_, i) => (streaks === 1 ? 1 : 0.9 + hash(seed, i + 20) * 0.2));
    const base = toneOf(tone);
    const pos: number[] = [];
    const nor: number[] = [];
    const col: number[] = [];
    const warp = (p: number[]): THREE.Vector3 => {
      const k = (p[1]! + half[1]) / h;
      const [tx, tz] = o.taper ?? [1, 1];
      const [lx, lz] = o.lean ?? [0, 0];
      return new THREE.Vector3(p[0]! * (1 + (tx - 1) * k) + lx * k, p[1]!, p[2]! * (1 + (tz - 1) * k) + lz * k);
    };
    const ab = new THREE.Vector3();
    const n = new THREE.Vector3();
    const face = (pts: number[][], out: number[], shade: number): void => {
      const v = pts.map(warp);
      n.crossVectors(ab.subVectors(v[1]!, v[0]!), v[v.length - 1]!.clone().sub(v[0]!));
      if (n.lengthSq() < 1e-14) return;
      n.normalize();
      const flip = n.x * out[0]! + n.y * out[1]! + n.z * out[2]! < 0;
      if (flip) n.negate();
      const mid = (pts.reduce((s, p) => s + p[wide]!, 0)) / pts.length;
      const li = lines[wide]!;
      let s = 0;
      while (s < streaks - 1 && mid > li[s + 1]!) s++;
      const k = shade * own * streak[s]!;
      for (const t of v.length === 4 ? [[0, 1, 2], [0, 2, 3]] : [[0, 1, 2]]) {
        for (const i of flip ? [t[0]!, t[2]!, t[1]!] : t) {
          pos.push(v[i]!.x, v[i]!.y, v[i]!.z);
          nor.push(n.x, n.y, n.z);
          col.push(base.r * k, base.g * k, base.b * k);
        }
      }
    };
    const point = (a: number, va: number, b: number, vb: number, c2: number, vc: number): number[] => {
      const p = [0, 0, 0];
      p[a] = va; p[b] = vb; p[c2] = vc;
      return p;
    };
    const worn = finishOf(tone) === 'matte' ? 1.2 : 1.3;
    for (let a = 0; a < 3; a++) {
      const [b, e] = [(a + 1) % 3, (a + 2) % 3];
      const lb = lines[b]!;
      const le = lines[e]!;
      for (const s of [-1, 1]) {
        const out = [0, 0, 0];
        out[a] = s;
        // The cut end of a board is a shade darker than its face.
        for (let i = 0; i + 1 < lb.length; i++) for (let j = 0; j + 1 < le.length; j++)
          face([point(a, s * half[a]!, b, lb[i]!, e, le[j]!), point(a, s * half[a]!, b, lb[i + 1]!, e, le[j]!), point(a, s * half[a]!, b, lb[i + 1]!, e, le[j + 1]!), point(a, s * half[a]!, b, lb[i]!, e, le[j + 1]!)], out, a === grain ? 0.86 : 1);
        if (c <= 0) continue;
        // The worn edges along axis e, between the faces of a and b.
        for (const t of [-1, 1]) {
          const o2 = [0, 0, 0];
          o2[a] = s;
          o2[b] = t;
          for (let j = 0; j + 1 < le.length; j++)
            face([point(a, s * half[a]!, b, t * inner[b]!, e, le[j]!), point(a, s * inner[a]!, b, t * half[b]!, e, le[j]!), point(a, s * inner[a]!, b, t * half[b]!, e, le[j + 1]!), point(a, s * half[a]!, b, t * inner[b]!, e, le[j + 1]!)], o2, worn);
        }
      }
    }
    if (c > 0) for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1])
      face([[sx * half[0], sy * inner[1]!, sz * inner[2]!], [sx * inner[0]!, sy * half[1], sz * inner[2]!], [sx * inner[0]!, sy * inner[1]!, sz * half[2]]], [sx, sy, sz], worn);
    const geo = geometry(pos, nor, col);
    Object.assign(geo, { type: 'BoxGeometry', parameters: { width: w, height: h, depth: d } });
    this.add(geo, tone, [x, y + h / 2, z], o.rot, o.trim === true, o.trim !== true);
    return this;
  }

  /** A board from a to b (their middles), w wide and t thick. */
  beam(a: V3, b: V3, w: number, t: number, tone: Tone, o: BoardOpts = {}): this {
    const va = new THREE.Vector3(...a);
    const vb = new THREE.Vector3(...b);
    const len = va.distanceTo(vb);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.clone().sub(va).normalize());
    const e = new THREE.Euler().setFromQuaternion(q);
    const m = va.add(vb).multiplyScalar(0.5);
    return this.at([m.x, m.y, m.z], [e.x, e.y, e.z], 1, () => this.board(w, len, t, tone, 0, -len / 2, 0, { grain: 'y', ...o }));
  }

  /**
   * Turned wood or metal: `profile` = [radius, height] from the foot up (radius 0 at an end closes it). A band profile (no zero ends) is open.
   * y = where height 0 stands. Soft bends are shaded round, sharp ones stay an edge.
   */
  turn(profile: readonly (readonly [number, number])[], sides: number, tone: Tone, x = 0, y = 0, z = 0, o: TurnOpts = {}): this {
    const seed = this.seed++;
    const low = Math.min(...profile.map((p) => p[1]));
    const high = Math.max(...profile.map((p) => p[1]));
    const mid = (low + high) / 2;
    const cs = Array.from({ length: sides }, (_, i) => {
      const a = ((i + 0.5) / sides) * Math.PI * 2;
      return [Math.cos(a), Math.sin(a)] as const;
    });
    const segs = profile.slice(1).map((p, i) => {
      const q = profile[i]!;
      const [dr, dy] = [p[0] - q[0], p[1] - q[1]];
      const l = Math.hypot(dr, dy) || 1;
      return [dy / l, -dr / l] as const; // outward (radius, height)
    });
    const bend = (i: number, j: number): readonly [number, number] => {
      const a = segs[i]!;
      const b = segs[j];
      if (!b || a[0] * b[0] + a[1] * b[1] < 0.8) return a;
      const l = Math.hypot(a[0] + b[0], a[1] + b[1]);
      return [(a[0] + b[0]) / l, (a[1] + b[1]) / l];
    };
    const pos: number[] = [];
    const nor: number[] = [];
    const col: number[] = [];
    const own = Array.from({ length: sides }, (_, i) => (o.staves ? 0.86 + hash(seed, i) * 0.26 : 1));
    const push = (r: number, h: number, i: number, nr: readonly [number, number], c: THREE.Color, k: number): void => {
      const [cx, cz] = cs[i % sides]!;
      pos.push(r * cx, h - mid, r * cz);
      nor.push(nr[0] * cx, nr[1], nr[0] * cz);
      col.push(c.r * k, c.g * k, c.b * k);
    };
    for (let s = 0; s + 1 < profile.length; s++) {
      const [r0, h0] = profile[s]!;
      const [r1, h1] = profile[s + 1]!;
      if (r0 === 0 && r1 === 0) continue;
      const c = toneOf(o.tones?.[s] ?? tone);
      const [n0, n1] = [bend(s, s - 1), bend(s, s + 1)];
      const flat = Math.abs(h1 - h0) < 1e-6;
      if (o.boards && flat && (r0 === 0 || r1 === 0)) {
        // Rows between mirrored corners: every cut runs from corner to corner, so no gap can open.
        const order = cs.map((v, i) => i).filter((i) => cs[i]![0] > -1e-6).sort((a, b) => cs[a]![1] - cs[b]![1]);
        const twin = (i: number): number => cs.findIndex((v) => Math.abs(v[0] + cs[i]![0]) < 1e-6 && Math.abs(v[1] - cs[i]![1]) < 1e-6);
        const rows = order.length - 1;
        for (let i = 0; i < rows; i++) {
          const b = Math.min(o.boards - 1, Math.floor(((i + 0.5) / rows) * o.boards));
          const k = 0.88 + hash(seed, b + 40) * 0.24;
          const [p, q] = [order[i]!, order[i + 1]!];
          const quad = [p, twin(p), twin(q), p, twin(q), q];
          if (r1 === 0) for (const j of quad) push(r0, h0, j, [0, 1], c, k);
          else for (const j of quad.reverse()) push(r1, h1, j, [0, -1], c, k);
        }
        continue;
      }
      for (let i = 0; i < sides; i++) {
        const k = own[i]!;
        // The outside faces out when height rises with the angle turning from x to z.
        if (r0 > 0) { push(r0, h0, i, n0, c, k); push(r1, h1, i + 1, n1, c, k); push(r0, h0, i + 1, n0, c, k); }
        if (r1 > 0) { push(r0, h0, i, n0, c, k); push(r1, h1, i, n1, c, k); push(r1, h1, i + 1, n1, c, k); }
      }
    }
    const geo = geometry(pos, nor, col);
    const closed = profile[0]![0] === 0 && profile.at(-1)![0] === 0;
    let convex = closed;
    for (let i = 0; i + 1 < segs.length; i++) if (segs[i]![0] * segs[i + 1]![1] - segs[i]![1] * segs[i + 1]![0] < -1e-6) convex = false;
    if (convex) {
      const r = Math.max(...profile.map((p) => p[0]));
      const near = (h: number): number => Math.max(...profile.filter((p) => Math.abs(p[1] - h) < 0.12 * (high - low) + 1e-6).map((p) => p[0]));
      Object.assign(geo, { type: 'CylinderGeometry', parameters: { radiusTop: (near(high) + r) / 2, radiusBottom: (near(low) + r) / 2, height: high - low, radialSegments: sides, openEnded: false, thetaStart: 0, thetaLength: Math.PI * 2 } });
    }
    const up = new THREE.Vector3(0, mid, 0);
    if (o.rot) up.applyEuler(new THREE.Euler(...o.rot));
    this.add(geo, tone, [x + up.x, y + up.y, z + up.z], o.rot, o.trim === true, convex && o.trim !== true);
    return this;
  }

  /** A square-edged band round a turned part: radius r (inside) at y0..y1, t thick. r2 = the inside radius at its top. */
  band(r: number, y0: number, y1: number, t: number, sides: number, tone: Tone, x = 0, y = 0, z = 0, r2 = r): this {
    return this.turn([[r - 0.004, y0], [r + t, y0], [r2 + t, y1], [r2 - 0.004, y1]], sides, tone, x, y, z, { trim: true });
  }

  /** A rivet head: a little cone, its middle at p, looking along `dir`. */
  stud(p: V3, dir: V3, r = 0.022, tone: Tone = 'brass'): this {
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...dir).normalize());
    const e = new THREE.Euler().setFromQuaternion(q);
    return this.at(p, [e.x, e.y, e.z], 1, () => this.turn([[r, -0.003], [0, r * 0.6]], 6, tone, 0, 0, 0, { trim: true }));
  }

  /** A flat painted strip lying `lift` above a top (a seam between boards, a stripe on cloth): w along x, d along z. */
  strip(w: number, d: number, tone: Tone, x: number, y: number, z: number, turn = 0): this {
    const c = toneOf(tone);
    const [a, b] = [w / 2, d / 2];
    const pos = [-a, 0, -b, -a, 0, b, a, 0, b, -a, 0, -b, a, 0, b, a, 0, -b];
    const nor = Array.from({ length: 18 }, (_, i) => (i % 3 === 1 ? 1 : 0));
    this.add(geometry(pos, nor, Array.from({ length: 6 }, () => [c.r, c.g, c.b]).flat()), tone, [x, y, z], [0, turn, 0], true, false);
    return this;
  }

  /**
   * A half-round arch standing on (x, y), its front at z: rIn to rOut, `depth` deep. With `fill` = [half width, height] its outside is a
   * rectangle: the board an arch is sawn from.
   */
  arch(rIn: number, rOut: number, depth: number, tone: Tone, x: number, y: number, z: number, segs = 8, fill?: readonly [number, number]): this {
    const c = toneOf(tone);
    const pos: number[] = [];
    const nor: number[] = [];
    const col: number[] = [];
    const quad = (v: readonly V3[], n: V3, k: number): void => {
      for (const i of [0, 1, 2, 0, 2, 3]) { pos.push(...v[i]!); nor.push(...n); col.push(c.r * k, c.g * k, c.b * k); }
    };
    const at = (i: number): [number, number] => [Math.cos((i / segs) * Math.PI), Math.sin((i / segs) * Math.PI)];
    for (let i = 0; i < segs; i++) {
      const [[c0, s0], [c1, s1]] = [at(i), at(i + 1)];
      const [mx, my] = at(i + 0.5);
      const out = (cx: number, sy: number): [number, number] => (fill ? [cx * fill[0], fill[1]] : [cx * rOut, sy * rOut]);
      const [a, b] = [out(c0, s0), out(c1, s1)];
      quad([[c0 * rIn, s0 * rIn, 0], [...a, 0], [...b, 0], [c1 * rIn, s1 * rIn, 0]], [0, 0, 1], 1);
      quad([[c0 * rIn, s0 * rIn, 0], [c1 * rIn, s1 * rIn, 0], [c1 * rIn, s1 * rIn, -depth], [c0 * rIn, s0 * rIn, -depth]], [-mx, -my, 0], 0.8);
      if (!fill) quad([[...a, 0], [...a, -depth], [...b, -depth], [...b, 0]], [mx, my, 0], 1.25);
    }
    this.add(geometry(pos, nor, col), tone, [x, y, z], undefined, true, false);
    return this;
  }

  /** A bent round bar through `pts`. */
  tube(pts: readonly V3[], r: number, tone: Tone, sides = 6, closed = false): this {
    const v = pts.map((p) => new THREE.Vector3(...p));
    const last = v.length - 1;
    const c = toneOf(tone);
    const dirs = v.map((p, i) => {
      const a = v[i - 1] ?? (closed ? v[last]! : null);
      const b = v[i + 1] ?? (closed ? v[0]! : null);
      return (b ?? p).clone().sub(a ?? p).normalize();
    });
    // One steady side vector: the bars here bend in a plane.
    const span = new THREE.Vector3();
    for (let i = 1; i < last; i++) span.add(v[i]!.clone().sub(v[0]!).cross(v[i + 1]!.clone().sub(v[0]!)));
    if (span.lengthSq() < 1e-10) span.copy(Math.abs(dirs[0]!.y) > 0.9 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0)).cross(dirs[0]!);
    span.normalize();
    const rings = v.map((p, i) => {
      const side = span.clone().cross(dirs[i]!).normalize();
      return Array.from({ length: sides }, (_, k) => {
        const a = ((k + 0.5) / sides) * Math.PI * 2;
        const n = span.clone().multiplyScalar(Math.cos(a)).addScaledVector(side, Math.sin(a));
        return { p: p.clone().addScaledVector(n, r), n };
      });
    });
    const pos: number[] = [];
    const nor: number[] = [];
    const col: number[] = [];
    const push = (q: { p: THREE.Vector3; n: THREE.Vector3 }, n = q.n): void => { pos.push(...q.p.toArray()); nor.push(...n.toArray()); col.push(c.r, c.g, c.b); };
    for (let i = 0; i < (closed ? v.length : last); i++) {
      const [a, b] = [rings[i]!, rings[(i + 1) % v.length]!];
      for (let k = 0; k < sides; k++) {
        const l = (k + 1) % sides;
        for (const q of [a[k]!, b[l]!, b[k]!, a[k]!, a[l]!, b[l]!]) push(q);
      }
    }
    if (!closed) for (const [ring, n, back] of [[rings[0]!, dirs[0]!.clone().negate(), true], [rings[last]!, dirs[last]!, false]] as const)
      for (let k = 1; k + 1 < sides; k++) for (const q of back ? [ring[0]!, ring[k + 1]!, ring[k]!] : [ring[0]!, ring[k]!, ring[k + 1]!]) push(q, n);
    this.add(geometry(pos, nor, col), tone, [0, 0, 0], undefined, r < 0.03, false);
    return this;
  }

  /** Paints the shadow of the joints and puts the parts into g. */
  finish(g: THREE.Object3D): void {
    const solids = this.parts.map((p) => (p.solid ? solidOf(p.geo, p.matrix, FINISH.matte()) : null));
    const balls = this.parts.map((p) => {
      p.geo.computeBoundingSphere();
      return p.geo.boundingSphere!.clone().applyMatrix4(p.matrix);
    });
    const [p, n, q, l] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    const turn = new THREE.Matrix3();
    this.parts.forEach((part, own) => {
      const pos = part.geo.attributes.position as THREE.BufferAttribute;
      const nor = part.geo.attributes.normal as THREE.BufferAttribute;
      const col = part.geo.attributes.color as THREE.BufferAttribute;
      turn.getNormalMatrix(part.matrix);
      const mine = balls[own]!;
      const near = solids.map((s, i) => ({ s, ball: balls[i]! })).filter((o, i) => o.s && i !== own && o.ball.center.distanceTo(mine.center) < o.ball.radius + mine.radius + 0.4);
      const blocked = (): boolean => near.some((o) => q.distanceToSquared(o.ball.center) < o.ball.radius ** 2 && o.s!.inside(l.copy(q).applyMatrix4(o.s!.inv)));
      const seen = new Map<string, number>();
      for (let i = 0; i < pos.count; i++) {
        p.fromBufferAttribute(pos, i).applyMatrix4(part.matrix);
        n.fromBufferAttribute(nor, i).applyMatrix3(turn).normalize();
        const key = `${p.x.toFixed(3)},${p.y.toFixed(3)},${p.z.toFixed(3)},${n.x.toFixed(1)},${n.y.toFixed(1)},${n.z.toFixed(1)}`;
        let k = seen.get(key);
        if (k === undefined) {
          let dark = 0;
          for (const [far, w] of [[0.02, 0.2], [0.07, 0.14], [0.16, 0.1]] as const) { q.copy(p).addScaledVector(n, far); if (blocked()) dark += w; }
          for (const up of [0.1, 0.28]) { q.copy(p).addScaledVector(n, 0.05); q.y += up; if (blocked()) dark += 0.08; }
          k = 1 - dark;
          if (n.y < -0.3) k *= 0.8;
          if (this.foot > 0) k *= 0.78 + 0.22 * Math.min(1, Math.max(0, p.y / this.foot));
          seen.set(key, k);
        }
        col.setXYZ(i, Math.min(1, col.getX(i) * k), Math.min(1, col.getY(i) * k), Math.min(1, col.getZ(i) * k));
      }
      const mesh = new THREE.Mesh(part.geo, FINISH[part.finish]());
      mesh.applyMatrix4(part.matrix);
      g.add(mesh);
    });
    this.parts.length = 0;
  }
}

function geometry(pos: number[], nor: number[], col: number[]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

/** Stave mug: two iron bands, a square brass handle, foam over the rim. 0.2 high at s = 1. */
export function staveMug(c: Craft, x: number, y: number, z: number, foam = true, s = 1, turn = 0, tone: Tone = 'oak'): void {
  c.at([x, y, z], [0, turn, 0], s, () => {
    const n = 8;
    c.turn([[0, 0], [0.108, 0], [0.096, 0.19], [0, 0.19]], n, tone, 0, 0, 0, { staves: true, tones: [tone, tone, foam ? 'foam' : 'dark'] });
    c.band(0.107, 0.02, 0.056, 0.014, n, 'petrol', 0, 0, 0, 0.105);
    c.band(0.101, 0.13, 0.162, 0.014, n, 'petrol', 0, 0, 0, 0.099);
    for (const hy of [0.035, 0.135]) c.board(0.075, 0.03, 0.036, 'brass', 0.13, hy, 0, { edge: 0, trim: true });
    c.board(0.03, 0.13, 0.036, 'brass', 0.17, 0.035, 0, { edge: 0.008 });
    if (foam) {
      c.turn([[0, 0], [0.112, 0.006], [0.108, 0.034], [0.062, 0.056], [0, 0.056]], n, 'foam', 0, 0.184, 0, {});
      c.board(0.04, 0.075, 0.022, 'foam', -0.02, 0.118, 0.105, { edge: 0.008, trim: true, rot: [-0.06, 0, 0] });
    }
  });
}
