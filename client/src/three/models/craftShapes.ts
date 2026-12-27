// SHAPES FOR THE CARPENTER'S BENCH (27 Dec, garden and gold pieces): small ready forms that go into a Craft (models/craft.ts), so they join its one
// material and draw call: a block with eight free corners, a stack of round-cornered slices, a leaf, a rose, a wheel, a small coin.
import * as THREE from 'three';
import { type Craft, TONE, type Tone } from './craft.ts';
import { settleFinish } from './finish.ts';
import { TAU, type V3 } from './setCraft.ts';
import { SHINE } from './shineGlsl.ts';

/** Loose triangles with their own colours; no normals given = a flat face. */
export class Soup {
  private readonly pos: number[] = [];
  private readonly nor: number[] = [];
  private readonly col: number[] = [];
  tri(a: V3, b: V3, c: V3, tone: Tone, k: number | V3 = 1, n?: readonly [V3, V3, V3]): this {
    const f = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)).cross(new THREE.Vector3(...c).sub(new THREE.Vector3(...a)));
    if (f.lengthSq() < 1e-14) return this;
    f.normalize();
    const t = new THREE.Color(TONE[tone]);
    [a, b, c].forEach((p, i) => {
      const s = typeof k === 'number' ? k : k[i]!;
      this.pos.push(...p);
      this.nor.push(...(n ? n[i]! : f.toArray()));
      this.col.push(t.r * s, t.g * s, t.b * s);
    });
    return this;
  }
  quad(a: V3, b: V3, c: V3, d: V3, tone: Tone, k = 1): this {
    return this.tri(a, b, c, tone, k).tri(a, c, d, tone, k);
  }
  geo(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    return g;
  }
}

/** Builds in a frame at p whose z looks along `out` and whose y leans to `up`. */
export function aim(c: Craft, p: V3, out: V3, up: V3, scale: number, make: () => void): void {
  const z = new THREE.Vector3(...out).normalize();
  const x = new THREE.Vector3(...up).cross(z).normalize();
  const e = new THREE.Euler().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, z.clone().cross(x), z));
  c.at(p, [e.x, e.y, e.z], scale, make);
}

/** A block between two four-corner faces that lie across each other, both going round the same way (flared boards, straps). */
export function block(c: Craft, a: readonly [V3, V3, V3, V3], b: readonly [V3, V3, V3, V3], tone: Tone, trim = false): void {
  const mid = [...a, ...b].reduce((s, p) => s.add(new THREE.Vector3(...p)), new THREE.Vector3()).divideScalar(8);
  const s = new Soup();
  const face = (q: readonly [V3, V3, V3, V3]): void => {
    const v = q.map((p) => new THREE.Vector3(...p));
    const n = v[2]!.clone().sub(v[0]!).cross(v[3]!.clone().sub(v[1]!));
    if (n.dot(v[0]!.clone().add(v[2]!).multiplyScalar(0.5).sub(mid)) >= 0) s.quad(q[0], q[1], q[2], q[3], tone);
    else s.quad(q[3], q[2], q[1], q[0], tone);
  };
  face(a);
  face(b);
  for (let i = 0; i < 4; i++) face([a[i]!, a[(i + 1) % 4]!, b[(i + 1) % 4]!, b[i]!]);
  c.shape(s.geo(), tone, 0, 0, 0, undefined, trim);
}

/** Slices [half x, half z, y] with cut corners, from the foot up, closed at both ends: a gold bar, a cushion. `soft` = shaded round (1) or a little bent, so polished metal shows a run of light (0.5). */
export function slices(c: Craft, rows: readonly V3[], cut: number, tone: Tone, x = 0, y = 0, z = 0, soft = 0): void {
  const ring = ([hx, hz, h]: V3): V3[] => {
    const k = Math.min(cut, hx * 0.5, hz * 0.5);
    return [[hx, hz - k], [hx - k, hz], [k - hx, hz], [-hx, hz - k], [-hx, k - hz], [k - hx, -hz], [hx - k, -hz], [hx, k - hz]].map(([a, b]): V3 => [a!, h, b!]);
  };
  const s = new Soup();
  const all = rows.map(ring);
  const n = (i: number, j: number): V3 => {
    const [p, q] = [rows[Math.max(0, i - 1)]!, rows[Math.min(rows.length - 1, i + 1)]!];
    const [px, , pz] = all[i]![j]!;
    const [hx, hz] = rows[i]!;
    const v = new THREE.Vector3((px / hx) ** 3, 0, (pz / hz) ** 3).normalize().multiplyScalar(q[2] - p[2]);
    v.y = p[0] - q[0];
    return v.normalize().toArray() as unknown as V3;
  };
  for (let i = 0; i + 1 < rows.length; i++) for (let j = 0; j < 8; j++) {
    const m = (j + 1) % 8;
    const [a, b, d, e] = [all[i]![j]!, all[i + 1]![j]!, all[i + 1]![m]!, all[i]![m]!];
    const flat = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)).cross(new THREE.Vector3(...e).sub(new THREE.Vector3(...a))).normalize();
    const bent = (k: number, q: number): V3 => new THREE.Vector3(...n(k, q)).lerp(flat, 1 - soft).normalize().toArray() as unknown as V3;
    const ns = soft ? ([bent(i, j), bent(i + 1, j), bent(i + 1, m), bent(i, m)] as const) : undefined;
    s.tri(a, b, d, tone, 1, ns && [ns[0], ns[1], ns[2]]).tri(a, d, e, tone, 1, ns && [ns[0], ns[2], ns[3]]);
  }
  const [low, top] = [all[0]!, all.at(-1)!];
  for (let j = 1; j < 7; j++) { s.tri(low[0]!, low[j]!, low[j + 1]!, tone); s.tri(top[0]!, top[j + 1]!, top[j]!, tone); }
  c.shape(s.geo(), tone, x, y, z);
}

/** One pointed leaf, both sides: from (0, 0, 0) along y, facing z, `len` long. Its two halves fold up a little from the vein. */
export function pointedLeaf(c: Craft, len: number, wide: number, tone: Tone): void {
  const w = wide / 2;
  const [o, l, r, m, t]: V3[] = [[0, 0, 0], [-w, len * 0.42, w * 0.35], [w, len * 0.42, w * 0.35], [0, len * 0.45, 0], [0, len, -len * 0.12]];
  const s = new Soup();
  // Both sides take the light of the upper side: a leaf seen from below is never black.
  for (const [a, b, d, k, x] of [[o!, r!, m!, 0.86, -0.3], [m!, r!, t!, 0.94, -0.3], [o!, m!, l!, 1.08, 0.3], [m!, t!, l!, 1.16, 0.3]] as const) {
    const n = new THREE.Vector3(x, 0.3, 1).normalize().toArray() as unknown as V3;
    s.tri(a, b, d, tone, k, [n, n, n]).tri(a, d, b, tone, k * 0.85, [n, n, n]);
  }
  c.shape(s.geo(), tone, 0, 0, 0, undefined, true);
}

/** A rose looking along z, r across its half: five broad petals, five standing ones round a rolled heart. */
export function rose(c: Craft, r: number, tone: Tone, turn = 0): void {
  const s = new Soup();
  const at = (a: number, q: number, z: number): V3 => [Math.cos(a + turn) * q * r, Math.sin(a + turn) * q * r, z * r];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU;
    const p = [at(a, 0.15, 0.1), at(a - 0.66, 0.8, 0.05), at(a - 0.34, 1, 0.22), at(a + 0.34, 1, 0.16), at(a + 0.6, 0.86, 0.2)] as const;
    for (const j of [1, 2, 3] as const) s.tri(p[0], p[j]!, p[j + 1]!, tone, [0.42, 1.05, 1.05]).tri(p[0], p[j + 1]!, p[j]!, tone, 0.55);
    const b = a + 0.63;
    const q = [at(b, 0.2, 0.3), at(b - 0.68, 0.6, 0.38), at(b - 0.3, 0.72, 0.52), at(b + 0.36, 0.7, 0.47), at(b + 0.62, 0.6, 0.44)] as const;
    for (const j of [1, 2, 3] as const) s.tri(q[0], q[j]!, q[j + 1]!, tone, [0.5, 1.2, 1.2]);
    const [e, f] = [(i / 5) * TAU + 0.2, ((i + 1) / 5) * TAU + 0.2];
    s.quad(at(e, 0.36, 0.28), at(f, 0.36, 0.28), at(f, 0.3, 0.72), at(e, 0.3, 0.64), tone, 0.85);
    s.tri(at(e, 0.3, 0.64), at(f, 0.3, 0.72), at(0, 0.04, 0.56), tone, [1.3, 1.3, 0.45]);
  }
  c.shape(s.geo(), tone);
}

/** A spoked wooden wheel in an iron tyre, facing z, its middle at the frame's zero. */
export function spokedWheel(c: Craft, r: number, wide: number, spokes: number, sides = 18): void {
  const h = wide / 2;
  const lie = { rot: [Math.PI / 2, 0, 0] as V3 };
  c.turn([[r - 0.045, -h], [r - 0.01, -h], [r, -h + 0.012], [r, h - 0.012], [r - 0.01, h], [r - 0.045, h]], sides, 'setIron', 0, 0, 0, lie);
  const f = h * 0.78;
  c.turn([[r - 0.04, f], [r - 0.095, f], [r - 0.095, -f], [r - 0.04, -f]].reverse() as [number, number][], sides, 'castleOakDark', 0, 0, 0, { ...lie, trim: true });
  for (let i = 0; i < spokes; i++) c.at([0, 0, 0], [0, 0, (i / spokes) * TAU], 1, () => c.board(0.052, r - 0.11, h * 1.1, i % 2 ? 'castleOak' : 'setOakLit', 0, 0.035, 0, { edge: 0, grain: 'y', taper: [0.8, 1], trim: true }));
  const n = r * 0.22;
  c.turn([[0, -h - 0.035], [n * 0.6, -h - 0.035], [n, -h - 0.005], [n, h + 0.005], [n * 0.6, h + 0.035], [0, h + 0.035]], 9, 'setOakLit', 0, 0, 0, lie);
}

/** A square bar of half width h along a line in a plane of equal z, flat on its four sides (a painted hoop). */
export function squareBar(c: Craft, pts: readonly V3[], h: number, tone: Tone): void {
  const s = new Soup();
  const rings = pts.map((p, i) => {
    const [a, b] = [pts[Math.max(0, i - 1)]!, pts[Math.min(pts.length - 1, i + 1)]!];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const [nx, ny] = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
    return [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([u, v]): V3 => [p[0] + nx * h * u!, p[1] + ny * h * u!, p[2] + h * v!]);
  });
  for (let i = 0; i + 1 < rings.length; i++) for (let k = 0; k < 4; k++) s.quad(rings[i]![k]!, rings[i + 1]![k]!, rings[i + 1]![(k + 1) % 4]!, rings[i]![(k + 1) % 4]!, tone);
  const [a, b] = [rings[0]!, rings.at(-1)!];
  s.quad(a[0]!, a[1]!, a[2]!, a[3]!, tone).quad(b[3]!, b[2]!, b[1]!, b[0]!, tone);
  c.shape(s.geo(), tone);
}

/** A plain polished coin lying at y = 0, h thick: a round raised rim, and a flat middle that catches the light like a very shallow dish. */
export function coin(c: Craft, r: number, h: number, tone: Tone, sides = 12, ring = false): void {
  const [t, e] = [h / 2, Math.min(h * 0.26, r * 0.09)];
  const face: readonly (readonly [number, number])[] = [[r * 0.72, t - e * 1.4], [r * 0.79, t - e * 0.5], [r * 0.86, t], [r * 0.95, t - e * 0.15], [r, t - e]];
  c.turn([...face.map(([a, b]) => [a, -b] as const), ...[...face].reverse()], sides, tone, 0, t, 0);
  const s = new Soup();
  const rows = ring ? [0, 0.4, 0.58, 0.73] : [0, 0.73];
  for (const f of [-1, 1]) for (let i = 0; i < sides; i++) for (let j = 0; j + 1 < rows.length; j++) {
    const at = (k: number, q: number): V3 => { const a = ((k + 0.5) / sides) * TAU; return [Math.cos(a) * r * q, t + f * (t - e * 1.3), Math.sin(a) * r * q]; };
    const n = (k: number, q: number): V3 => { const a = ((k + 0.5) / sides) * TAU; const v = new THREE.Vector3(Math.cos(a) * q * 0.62, f, Math.sin(a) * q * 0.62).normalize(); return [v.x, v.y, v.z]; };
    const [u, v] = [rows[j]!, rows[j + 1]!];
    const add = (p: readonly (readonly [number, number])[]): void => { const o = f > 0 ? p : [...p].reverse(); s.tri(at(...o[0]!), at(...o[1]!), at(...o[2]!), tone, 1, [n(...o[0]!), n(...o[1]!), n(...o[2]!)]); };
    add([[i + 1, v], [i, v], [i, u]]);
    if (u > 0) add([[i + 1, v], [i, u], [i + 1, u]]);
  }
  c.shape(s.geo(), tone, 0, 0, 0, undefined, true);
}

/** Takes the ragged wear off the edges of polished gold and silver in a finished group: treasure is new and clean. */
export function polish(g: THREE.Object3D): void {
  settleFinish();
  g.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const [fin, edge] = [o.geometry.getAttribute('aFin'), o.geometry.getAttribute('aEdge')];
    if (!fin || !edge) return;
    const layer = Math.floor(fin.getZ(0) * 16 + 0.03);
    if (layer === SHINE.gold || layer === SHINE.silver) for (let i = 0; i < edge.count; i++) edge.setXYZW(i, 1, 1, 1, 1);
  });
}
