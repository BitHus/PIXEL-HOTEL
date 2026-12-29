// THE QUICK BUILD of a detailed doll (Proportions.detail): the same cloth as clothKit.shell and builder.bake, made with shared (indexed)
// corners in plain number arrays. A shell point is used by up to six triangles, so this has a third of the points to work out, to bake
// and to move on the screen. The live doll does not come here: its shell and bake stay exactly as they are.
import * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import { hex } from '../../kit.ts';
import { BONE_INDEX, type BoneName, type MatKind } from '../rig3d.ts';
import type { Proportions } from '../blocky/proportions.ts';
import type { Paint, Ring, ShellOpts } from '../blocky/clothKit.ts';
import { autoDetail, clothTone, DETAIL, FIT, layUv, massesOf, NAMES, type DetailName } from './detail.ts';

const TAU = Math.PI * 2;

// ---------- a shell ----------
export interface ShellPart {
  geo: THREE.BufferGeometry;
  c: PaletteName;
  kind: MatKind;
  tex: DetailName | null;
}
interface Group extends Omit<ShellPart, 'geo'> {
  pos: number[];
  nor: number[];
  col: number[];
  w: number[];
  uv: number[];
  index: number[];
  at: Int32Array;
  n: number;
}
const signPow = (v: number, e: number): number => (v < 0 ? -((-v) ** e) : v ** e);

/** clothKit.shell for a detailed doll: the same rings, paint and options, `cols` and `folds` already settled. `skip` = strips left out. */
export function shellParts(rings: readonly Ring[], pick: (i: number, j: number) => Paint, opts: ShellOpts, cols: number, folds: number | undefined, tex0: DetailName | null, skip: (j: number) => boolean): ShellPart[] {
  const open = !!opts.arc;
  const nj = rings.length;
  const crease = opts.crease ?? 0.78;
  const lip = open && opts.lip ? 1 : 0;
  const n0 = open ? cols + 1 : cols;
  const ni = n0 + lip * 2;
  const P = new Float64Array(ni * nj * 3);
  const S = new Float64Array(ni * nj);
  for (let j = 0; j < nj; j++) {
    const r = rings[j]!;
    const arc = opts.arc?.(j);
    const e = r.e ?? 0.62;
    for (let i = 0; i < n0; i++) {
      const th = arc ? arc[0] + (arc[1] - arc[0]) * (opts.ts ? opts.ts[i]! : i / cols) : ((i + (opts.turn ?? 0)) / cols) * TAU;
      const down = folds ? i % 2 === 1 : false;
      const fold = r.fold ? (down ? -r.fold : r.fold) * 0.5 : 0;
      const a = r.at?.(th);
      const k = a?.k ?? 1;
      const o = (i + lip) * nj + j;
      P[o * 3] = (r.x ?? 0) + signPow(Math.sin(th), e) * (r.rx * k + fold);
      P[o * 3 + 1] = r.y + (a?.dy ?? 0);
      P[o * 3 + 2] = (r.z ?? 0) + signPow(Math.cos(th), e) * (r.rz * k + fold);
      S[o] = (r.sh ?? 1) * (a?.sh ?? 1) * (down && r.fold ? 1 - (1 - crease) * Math.min(1, r.fold / 0.03) : 1);
    }
  }
  if (lip) {
    const [kx, dz] = opts.lip!;
    for (const [to, from] of [[0, 1], [ni - 1, ni - 2]] as const) for (let j = 0; j < nj; j++) {
      const a = (to * nj + j) * 3;
      const b = (from * nj + j) * 3;
      P[a] = P[b]! * kx;
      P[a + 1] = P[b + 1]!;
      P[a + 2] = P[b + 2]! - dz;
      S[to * nj + j] = S[from * nj + j]! * 0.6;
    }
  }
  // a corner's normal = the sum of the cells round it
  const last = open ? ni - 1 : ni;
  const N = new Float64Array(ni * nj * 3);
  for (let i = 0; i < last; i++) {
    const i2 = (i + 1) % ni;
    for (let j = 0; j < nj - 1; j++) {
      const a = (i * nj + j) * 3;
      const b = (i2 * nj + j) * 3;
      const ux = P[b]! - P[a]! + P[b + 3]! - P[a + 3]!, uy = P[b + 1]! - P[a + 1]! + P[b + 4]! - P[a + 4]!, uz = P[b + 2]! - P[a + 2]! + P[b + 5]! - P[a + 5]!;
      const vx = P[a + 3]! - P[a]! + P[b + 3]! - P[b]!, vy = P[a + 4]! - P[a + 1]! + P[b + 4]! - P[b + 1]!, vz = P[a + 5]! - P[a + 2]! + P[b + 5]! - P[b + 2]!;
      const x = vy * uz - vz * uy, y = vz * ux - vx * uz, z = vx * uy - vy * ux;
      for (const o of [a, a + 3, b, b + 3]) {
        N[o]! += x;
        N[o + 1]! += y;
        N[o + 2]! += z;
      }
    }
  }
  for (let o = 0; o < N.length; o += 3) {
    const l = Math.hypot(N[o]!, N[o + 1]!, N[o + 2]!);
    if (l < 1e-7) [N[o], N[o + 1], N[o + 2]] = [0, 1, 0];
    else for (let k = 0; k < 3; k++) N[o + k]! /= l;
  }
  // the cloth laid flat, in units: round the shell at its widest ring, and down its first column
  const step = (a: number, b: number): number => Math.hypot(P[a * 3]! - P[b * 3]!, P[a * 3 + 1]! - P[b * 3 + 1]!, P[a * 3 + 2]! - P[b * 3 + 2]!);
  const wide = rings.reduce((b, r, j) => (r.rx + r.rz > rings[b]!.rx + rings[b]!.rz ? j : b), 0);
  const U = [0];
  const V = [0];
  for (let i = 1; i <= ni; i++) U.push(U[i - 1]! + step((i % ni) * nj + wide, (i - 1) * nj + wide));
  for (let j = 1; j < nj; j++) V.push(V[j - 1]! + step(j, j - 1));
  const groups = new Map<string, Group>();
  // cells with a shade of their own (a check) or flat faces share no corners
  const apart = !!opts.flat || !!opts.cell;
  const put = (g: Group, i: number, j: number, low: number, k: number, face: readonly number[] | null, round: number, size: number, fit: boolean): void => {
    const slot = apart ? -1 : (i * nj + j) * 2 + (fit ? low : 0);
    if (slot >= 0 && g.at[slot]! > 0) return void g.index.push(g.at[slot]! - 1);
    const o = (i % ni) * nj + j;
    g.pos.push(P[o * 3]!, P[o * 3 + 1]!, P[o * 3 + 2]!);
    if (face) g.nor.push(face[0]!, face[1]!, face[2]!);
    else g.nor.push(N[o * 3]!, N[o * 3 + 1]!, N[o * 3 + 2]!);
    const s = S[o]! * k;
    g.col.push(s, s, s);
    if (opts.bone2) g.w.push(rings[j]!.w ?? 0);
    g.uv.push(U[i]! * round, fit ? low : V[j]! / size);
    g.index.push(g.n++);
    if (slot >= 0) g.at[slot] = g.n;
  };
  for (let j = 0; j < nj - 1; j++) {
    if (skip(j)) continue;
    const tex = opts.tex?.(j) ?? tex0;
    const t = tex ?? 'wool';
    const size = DETAIL[t];
    const fit = FIT.has(t);
    const round = open ? (t === 'patch' ? 1 / U[ni - 1]! : 1 / size) : Math.max(1, Math.round(U[ni]! / size)) / U[ni]!;
    for (let i = 0; i < last; i++) {
      const p = pick(i - lip, j);
      if (!p) continue;
      const [c, kind] = typeof p === 'string' ? [p, opts.kind ?? ('matte' as MatKind)] : p;
      const key = `${c}|${kind}|${tex}`;
      let g = groups.get(key);
      if (!g) groups.set(key, (g = { c, kind, tex, pos: [], nor: [], col: [], w: [], uv: [], index: [], at: apart ? new Int32Array(0) : new Int32Array((ni + 1) * nj * 2), n: 0 }));
      const k = opts.cell?.(i - lip, j) ?? 1;
      for (const tri of [[i, j, i, j + 1, i + 1, j + 1], [i, j, i + 1, j + 1, i + 1, j]] as const) {
        const [a, b, d] = [((tri[0] % ni) * nj + tri[1]) * 3, ((tri[2] % ni) * nj + tri[3]) * 3, ((tri[4] % ni) * nj + tri[5]) * 3];
        const ax = P[b]! - P[a]!, ay = P[b + 1]! - P[a + 1]!, az = P[b + 2]! - P[a + 2]!;
        const bx = P[d]! - P[a]!, by = P[d + 1]! - P[a + 1]!, bz = P[d + 2]! - P[a + 2]!;
        const x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx;
        const l = Math.hypot(x, y, z);
        if (l < 1e-8) continue;
        const face = opts.flat ? [x / l, y / l, z / l] : null;
        for (let q = 0; q < 6; q += 2) put(g, tri[q]!, tri[q + 1]!, tri[q + 1]! - j, k, face, round, size, fit);
      }
    }
  }
  return [...groups.values()].filter((g) => g.n > 0).map((g) => ({ c: g.c, kind: g.kind, tex: g.tex, geo: indexed(g.pos, g.nor, g.col, g.uv, g.index, opts.bone2 ? g.w : null) }));
}

/** A part with shared corners: position, normal, shade, its flat lay and (cloth over a joint) the second bone's share. */
export function indexed(pos: number[], nor: number[], col: number[], flat: number[], index: number[], w: number[] | null = null): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('flat', new THREE.Float32BufferAttribute(flat, 2));
  if (w) g.setAttribute('w2', new THREE.Float32BufferAttribute(w, 1));
  g.setIndex(index);
  return g;
}

// ---------- the bake ----------
/** A part ready to be placed: its corners shared, its pattern laid. */
interface Ready {
  n: number;
  pos: ArrayLike<number>;
  nor: ArrayLike<number>;
  uv: ArrayLike<number>;
  shade: ArrayLike<number> | null;
  w2: ArrayLike<number> | null;
  index: ArrayLike<number>;
}
const readied = new WeakMap<THREE.BufferGeometry, Map<DetailName, Ready>>();
function readyOf(geo: THREE.BufferGeometry, tex: DetailName): Ready {
  let by = readied.get(geo);
  if (!by) readied.set(geo, (by = new Map()));
  let r = by.get(tex);
  if (!r) by.set(tex, (r = makeReady(geo, tex)));
  return r;
}
function makeReady(geo: THREE.BufferGeometry, tex: DetailName): Ready {
  const arr = (k: string): ArrayLike<number> | null => (geo.getAttribute(k) as THREE.BufferAttribute | undefined)?.array ?? null;
  const pos = arr('position')!;
  const nor = arr('normal')!;
  const shade = arr('color');
  const w2 = arr('w2');
  const n = pos.length / 3;
  const flat = arr('flat');
  if (geo.index && flat) {
    const uv = new Float32Array(n * 3);
    const layer = NAMES.indexOf(tex);
    for (let i = 0; i < n; i++) {
      uv[i * 3] = flat[i * 2]!;
      uv[i * 3 + 1] = flat[i * 2 + 1]!;
      uv[i * 3 + 2] = layer;
    }
    return { n, pos, nor, uv, shade, w2, index: geo.index.array };
  }
  // boxes, balls, buttons, patches (kept for good, so this is done once): lay the pattern per triangle, then share equal corners
  const uv = layUv(geo, tex).array;
  const at = new Map<string, number>();
  const from: number[] = [];
  const index: number[] = [];
  const q = (v: number): number => Math.round(v * 1e4);
  for (let i = 0; i < n; i++) {
    const a = i * 3;
    const key = `${q(pos[a]!)},${q(pos[a + 1]!)},${q(pos[a + 2]!)},${q(nor[a]!)},${q(nor[a + 1]!)},${q(nor[a + 2]!)},${q(uv[a]!)},${q(uv[a + 1]!)},${shade ? `${q(shade[a]!)},${q(shade[a + 1]!)},${q(shade[a + 2]!)}` : ''},${w2 ? q(w2[i]!) : ''}`;
    let k = at.get(key);
    if (k === undefined) {
      at.set(key, (k = from.length));
      from.push(i);
    }
    index.push(k);
  }
  const take = (src: ArrayLike<number>, size: number): Float32Array => {
    const out = new Float32Array(from.length * size);
    from.forEach((i, k) => { for (let c = 0; c < size; c++) out[k * size + c] = src[i * size + c]!; });
    return out;
  };
  return { n: from.length, pos: take(pos, 3), nor: take(nor, 3), uv: take(uv, 3), shade: shade && take(shade, 3), w2: w2 && take(w2, 1), index };
}

export interface BakePiece {
  geo: THREE.BufferGeometry;
  m: THREE.Matrix4;
  bone: BoneName;
  color: PaletteName;
  kind: MatKind;
  bone2?: BoneName;
  hex?: string;
  tex: DetailName | null;
}
const LIT_SELF: ReadonlySet<MatKind> = new Set(['glow', 'spark', 'ember']);
const colours = new Map<string, readonly [number, number, number]>();
const colour = new THREE.Color();
/** Linear colour of a shade, as pigment when it is dyed cloth. */
function colourOf(c: string, cloth: boolean): readonly [number, number, number] {
  const key = cloth ? `~${c}` : c;
  let v = colours.get(key);
  if (!v) {
    colour.set(c);
    if (cloth) clothTone(colour);
    colours.set(key, (v = [colour.r, colour.g, colour.b]));
  }
  return v;
}
/** The masses that shade a bone (detail.ts closeShade), as x, y, z, r squared. */
const massCache = new Map<string, Float64Array>();
function massesFor(P: Proportions, bone: BoneName): Float64Array {
  const key = `${P.id}${bone}`;
  let m = massCache.get(key);
  if (!m) massCache.set(key, (m = Float64Array.from(massesOf(P).filter((q) => !q.not.test(bone)).flatMap((q) => [q.c.x, q.c.y, q.c.z, q.r * q.r]))));
  return m;
}

/** builder.bake for a detailed doll: every part in model space in one indexed geometry, a group per material kind (in the order of `kinds`). */
export function bakeDetail(pieces: readonly BakePiece[], P: Proportions, at: readonly THREE.Vector3[], tones: Partial<Record<PaletteName, string>>, body: (p: BakePiece) => boolean, skin: ReadonlySet<PaletteName>, kinds: readonly MatKind[]): { geo: THREE.BufferGeometry; kinds: MatKind[] } {
  const parts = pieces.map((p) => ({ p, own: body(p), r: readyOf(p.geo, p.tex ?? autoDetail(p.color, p.kind, p.bone, body(p) || skin.has(p.color))) }));
  const total = parts.reduce((n, q) => n + q.r.n, 0);
  const count = parts.reduce((n, q) => n + q.r.index.length, 0);
  const pos = new Float32Array(total * 3);
  const nor = new Float32Array(total * 3);
  const col = new Float32Array(total * 3);
  const uv = new Float32Array(total * 3);
  const si = new Uint16Array(total * 4);
  const sw = new Float32Array(total * 4);
  const index = total > 65535 ? new Uint32Array(count) : new Uint16Array(count);
  const geo = new THREE.BufferGeometry();
  const used: MatKind[] = [];
  let v0 = 0;
  let i0 = 0;
  for (const kind of kinds) {
    const start = i0;
    for (const { p, own, r } of parts) {
      if (p.kind !== kind) continue;
      const E = p.m.elements;
      const { x: bx, y: by, z: bz } = at[BONE_INDEX[p.bone]]!;
      const cloth = !own && !skin.has(p.color);
      const [cr, cg, cb] = colourOf(p.hex ?? (own ? undefined : tones[p.color]) ?? hex(p.color), !p.hex && cloth);
      const soft = !r.shade && cloth && !LIT_SELF.has(kind) && kind !== 'wing' && p.color !== 'ink';
      const masses = LIT_SELF.has(kind) ? null : massesFor(P, p.bone);
      const b1 = BONE_INDEX[p.bone];
      const b2 = p.bone2 && r.w2 ? BONE_INDEX[p.bone2] : 0;
      let lo = Infinity;
      let hi = -Infinity;
      for (let i = 0; i < r.n; i++) {
        const a = i * 3;
        const o = (v0 + i) * 3;
        const x = r.pos[a]!, y = r.pos[a + 1]!, z = r.pos[a + 2]!;
        const Y = E[1]! * x + E[5]! * y + E[9]! * z + E[13]! + by;
        pos[o] = E[0]! * x + E[4]! * y + E[8]! * z + E[12]! + bx;
        pos[o + 1] = Y;
        pos[o + 2] = E[2]! * x + E[6]! * y + E[10]! * z + E[14]! + bz;
        const nx = r.nor[a]!, ny = r.nor[a + 1]!, nz = r.nor[a + 2]!;
        nor[o] = E[0]! * nx + E[4]! * ny + E[8]! * nz;
        nor[o + 1] = E[1]! * nx + E[5]! * ny + E[9]! * nz;
        nor[o + 2] = E[2]! * nx + E[6]! * ny + E[10]! * nz;
        if (Y < lo) lo = Y;
        if (Y > hi) hi = Y;
      }
      const h = Math.max(1e-4, hi - lo);
      const foot = 0.14 * Math.min(1, h / 0.08);
      for (let i = 0; i < r.n; i++) {
        const a = i * 3;
        const o = (v0 + i) * 3;
        // tucked in close under or between the big masses = darker; a plain part's underside and lower edge too
        let k = 1;
        const nx = nor[o]!, ny = nor[o + 1]!, nz = nor[o + 2]!;
        if (masses) for (let m = 0; m < masses.length; m += 4) {
          const dx = masses[m]! - pos[o]!, dy = masses[m + 1]! - pos[o + 1]!, dz = masses[m + 2]! - pos[o + 2]!;
          const r2 = masses[m + 3]!;
          const d2 = Math.max(dx * dx + dy * dy + dz * dz, r2);
          const f = ((dx * nx + dy * ny + dz * nz) / Math.sqrt(d2)) * 0.75 + 0.25;
          if (f > 0) k *= 1 - f * (r2 / d2) * 0.62;
        }
        if (k < 0.45) k = 0.45;
        if (soft) k *= 1 - foot * (1 - Math.min(1, (pos[o + 1]! - lo) / h)) - 0.14 * Math.max(0, -ny);
        col[o] = cr * k * (r.shade ? r.shade[a]! : 1);
        col[o + 1] = cg * k * (r.shade ? r.shade[a + 1]! : 1);
        col[o + 2] = cb * k * (r.shade ? r.shade[a + 2]! : 1);
        const s = (v0 + i) * 4;
        const w = p.bone2 && r.w2 ? r.w2[i]! : 0;
        si[s] = b1;
        sw[s] = 1 - w;
        si[s + 1] = b2;
        sw[s + 1] = w;
      }
      uv.set(r.uv as Float32Array, v0 * 3);
      for (let i = 0; i < r.index.length; i++) index[i0 + i] = r.index[i]! + v0;
      v0 += r.n;
      i0 += r.index.length;
    }
    if (i0 === start) continue;
    geo.addGroup(start, i0 - start, used.length);
    used.push(kind);
  }
  for (const [name, a, size] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['detail', uv, 3], ['skinIndex', si, 4], ['skinWeight', sw, 4]] as const) geo.setAttribute(name, new THREE.BufferAttribute(a, size));
  geo.setIndex(new THREE.BufferAttribute(index, 1));
  return { geo, kinds: used };
}
