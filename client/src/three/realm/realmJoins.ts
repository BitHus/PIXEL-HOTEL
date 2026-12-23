// LAND JOINS (23 Dec, Bouwlijst 20): blocks on your land that join their neighbours. Drawing only: the stored kinds, the rules and the
// collision stay whole cells, so nothing here is saved and a block taken away simply opens the join again.
//   glass  any glass beside glass is ONE window: the panes run on, a wooden frame goes round the whole opening, thin bars where blocks meet
//   hedge  a row or corner is one clipped hedge with soft shoulders; free sides stand back a little, the ends close
//   path   gravel and cobble run on without seams, with a low kerb of stones only where the path meets grass or air
//   roof   a cap on the ridge, a board under the eaves and along the gable, only where the slope really ends
// Pure (no three.js, no shared barrel): it runs in the mesh worker with realmMeshCore.ts. It reads one cell round the block, never more
// (the slab's border), and never draws outside its own cell sideways: packed positions cannot be negative at a chunk's edge.
import { atlasUv, FACES, type LookTable, type MeshArrays, roofProfile, UPHILL } from './realmMeshCore.ts';

export const JOIN_GLASS = 1;
export const JOIN_HEDGE = 2;
export const JOIN_PATH = 3;
/** The land's own path and cobble: a laid path runs on into it (it draws nothing new itself). */
export const JOIN_WAY = 4;
/** Natural ground: a path gets its kerb against this. */
export const JOIN_GROUND = 5;

type V3 = readonly [number, number, number];
export type Cell = (x: number, y: number, z: number) => number;

/** What a joined block needs to know: the meshes, the table, the cells and which of them hide what is behind. */
export interface JoinCtx {
  t: LookTable;
  get: Cell;
  opaque(idx: number): boolean;
}

/** Glass sits this far behind the frame's face. */
const PANE_IN = 0.05;
const FRAME = 0.1;
/** Half a bar between two panes. */
const BAR = 0.02;
const HEDGE_IN = 0.06;
const SHOULDER = 0.14;
/** The one-texel bevel of a painted tile is skipped where a pattern runs on. */
const RIM = 0.07;

/** The painted tile without its rim on the sides where the pattern runs on (v is 0 or 1). */
export const runOn = (v: number, before: boolean, after: boolean): number => (v ? (after ? 1 - RIM : 1) : before ? RIM : 0);

/** One flat quad (or triangle), wound to look along `n`. */
function quad(m: MeshArrays, pts: readonly V3[], n: V3, uv: (i: number) => void, col: (i: number) => V3): void {
  const base = m.pos.length / 3;
  pts.forEach((p, i) => {
    m.pos.push(p[0], p[1], p[2]);
    m.nrm.push(n[0], n[1], n[2]);
    uv(i);
    m.col.push(...col(i));
  });
  const [a, b, c] = pts as [V3, V3, V3];
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as const;
  const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]] as const;
  const front = (u[1] * v[2] - u[2] * v[1]) * n[0] + (u[2] * v[0] - u[0] * v[2]) * n[1] + (u[0] * v[1] - u[1] * v[0]) * n[2] >= 0;
  for (let i = 1; i < pts.length - 1; i++) m.idx.push(base, base + (front ? i : i + 1), base + (front ? i + 1 : i));
}

/** The plain middle of the bevel tile: a flat colour. */
function flat(m: MeshArrays, t: LookTable): void {
  if (t.atlasRow) atlasUv(m, 0, false, 0.5, 0.5);
  else m.uv.push(0.25, 0.5);
}

const trimOf = (t: LookTable, id: number): V3 => (t.trim ? [t.trim[id * 3]!, t.trim[id * 3 + 1]!, t.trim[id * 3 + 2]!] : [0.3, 0.2, 0.12]);

/** A box in cell space, one flat colour, darker below. `skip` leaves out the faces nobody can see. */
function box(m: MeshArrays, t: LookTable, at: V3, lo: V3, hi: V3, rgb: V3, tone: number, skip: (n: V3) => boolean): void {
  for (const f of FACES) {
    if (skip(f.n)) continue;
    const s = tone * (f.n[1] === -1 ? 0.6 : f.n[1] === 1 ? 1.12 : 1);
    quad(m, f.c.map((c) => [at[0] + (c[0] ? hi[0] : lo[0]), at[1] + (c[1] ? hi[1] : lo[1]), at[2] + (c[2] ? hi[2] : lo[2])]), f.n, () => flat(m, t), () => [rgb[0] * s, rgb[1] * s, rgb[2] * s]);
  }
}

// ---------- glass ----------

export function glassJoin(out: { solid: MeshArrays; glass: MeshArrays }, x: number, y: number, z: number, id: number, tone: number, c: JoinCtx): void {
  const { t, get, opaque } = c;
  const m = out.glass;
  const row = t.atlasRow?.[id] ?? 0;
  const ci = id * 6;
  const near = (d: V3): number => get(x + d[0], y + d[1], z + d[2]);
  const pane = (d: V3): boolean => t.join![near(d)] === JOIN_GLASS;
  const dir = (axis: number, sign: number): V3 => [axis === 0 ? sign : 0, axis === 1 ? sign : 0, axis === 2 ? sign : 0];
  const wood = trimOf(t, id);
  /** A post, sill or bar: `span` per axis. Its ends always run into the next piece. */
  const beam = (span: readonly (readonly [number, number])[], skip: (n: V3) => boolean): void =>
    box(out.solid, t, [x, y, z], [span[0]![0], span[1]![0], span[2]![0]], [span[0]![1], span[1]![1], span[2]![1]], wood, tone, skip);
  for (const f of FACES) {
    if (pane(f.n) || opaque(near(f.n))) continue;
    const ax = f.n[0] !== 0 ? 0 : f.n[1] !== 0 ? 1 : 2;
    const t1 = ax === 0 ? 2 : 0;
    const t2 = ax === 1 ? 2 : 1;
    const side = [t1, t2].map((a) => [pane(dir(a, -1)), pane(dir(a, 1))] as const);
    const o = f.n[1] === 1 ? ci : ci + 3;
    const s = tone * (f.n[1] === -1 ? 0.6 : 1);
    const rgb: V3 = row ? [s, s, s] : [t.col[o]! * s, t.col[o + 1]! * s, t.col[o + 2]! * s];
    const pts = f.c.map((k): V3 => {
      const p: [number, number, number] = [k[0], k[1], k[2]];
      p[ax] = k[ax] ? 1 - PANE_IN : PANE_IN;
      return [x + p[0], y + p[1], z + p[2]];
    });
    quad(m, pts, f.n, (i) => {
      const k = f.c[i]!;
      const u = runOn(k[t1]!, side[0]![0], side[0]![1]);
      const v = runOn(k[t2]!, side[1]![0], side[1]![1]);
      if (t.atlasRow) atlasUv(m, row, row !== 0 && f.n[1] !== 1, u, v);
      else m.uv.push(0.01 + u * 0.48, v);
    }, () => rgb);
    // a thin bar where this pane meets the next one in the same plane (each block draws its half)
    for (const [i, a] of [t1, t2].entries())
      for (const sign of [-1, 1] as const) {
        if (!side[i]![sign < 0 ? 0 : 1]) continue;
        const past: V3 = [f.n[0] + dir(a, sign)[0], f.n[1] + dir(a, sign)[1], f.n[2] + dir(a, sign)[2]];
        if (pane(past) || opaque(near(past))) continue;
        const span: [number, number][] = [[0, 1], [0, 1], [0, 1]];
        span[a] = sign > 0 ? [1 - BAR, 1] : [0, BAR];
        span[ax] = f.n[ax]! > 0 ? [1 - PANE_IN - 0.03, 1 - PANE_IN + 0.02] : [PANE_IN - 0.02, PANE_IN + 0.03];
        beam(span, (n) => n[ax] === 0); // only seen from outside and from inside: a thin strip on both
      }
  }
  // the frame: every edge of the opening, that is where the glass ends on both sides of the edge
  for (const [a, b] of [[0, 1], [0, 2], [1, 2]] as const)
    for (const sa of [-1, 1])
      for (const sb of [-1, 1]) {
        const da = dir(a, sa);
        const db = dir(b, sb);
        if (pane(da) || pane(db) || (opaque(near(da)) && opaque(near(db)))) continue;
        const span: [number, number][] = [[0, 1], [0, 1], [0, 1]];
        span[a] = sa > 0 ? [1 - FRAME, 1] : [0, FRAME];
        span[b] = sb > 0 ? [1 - FRAME, 1] : [0, FRAME];
        const hidden = [opaque(near(da)) ? da : null, opaque(near(db)) ? db : null];
        beam(span, (n) => (n[a] === 0 && n[b] === 0) || hidden.some((d) => d !== null && n[0] === d[0] && n[1] === d[1] && n[2] === d[2]));
      }
}

// ---------- hedge ----------

export function hedgeJoin(m: MeshArrays, x: number, y: number, z: number, id: number, tone: number, c: JoinCtx): void {
  const { t, get, opaque } = c;
  const row = t.atlasRow?.[id] ?? 0;
  const ci = id * 6;
  const hedge = (dx: number, dy: number, dz: number): boolean => t.join![get(x + dx, y + dy, z + dz)] === JOIN_HEDGE;
  const meets = (dx: number, dy: number, dz: number): boolean => hedge(dx, dy, dz) || opaque(get(x + dx, y + dy, z + dz));
  const xm = meets(-1, 0, 0), xp = meets(1, 0, 0), zm = meets(0, 0, -1), zp = meets(0, 0, 1);
  const open = !meets(0, 1, 0);
  const top = open ? 1 - SHOULDER : 1;
  const rim = (joined: boolean, far: boolean, d: number): number => (joined ? (far ? 1 : 0) : far ? 1 - d : d);
  const [x0, x1, z0, z1] = [rim(xm, false, HEDGE_IN), rim(xp, true, HEDGE_IN), rim(zm, false, HEDGE_IN), rim(zp, true, HEDGE_IN)];
  const d = HEDGE_IN + SHOULDER * 0.8;
  const [a0, a1, b0, b1] = open ? [rim(xm, false, d), rim(xp, true, d), rim(zm, false, d), rim(zp, true, d)] : [x0, x1, z0, z1];
  /** Leaves: side = the wall tile by height, else the top tile from above; the foot is a little darker. */
  const leaves = (pts: readonly V3[], n: V3, side: boolean): void => {
    const inner = (v: number): number => RIM + v * (1 - 2 * RIM);
    const o = side ? ci + 3 : ci;
    quad(m, pts.map((p) => [x + p[0], y + p[1], z + p[2]]), n, (i) => {
      const p = pts[i]!;
      const u = side && Math.abs(n[0]) > 0.5 ? p[2] : p[0];
      const v = side ? p[1] : p[2];
      if (t.atlasRow) atlasUv(m, row, row !== 0 && side, inner(u), inner(v));
      else m.uv.push(0.01 + inner(u) * 0.48, inner(v));
    }, (i) => {
      const s = tone * (n[1] === -1 ? 0.55 : side ? 0.78 + 0.22 * pts[i]![1] : 1.06);
      return row ? [s, s, s] : [t.col[o]! * s, t.col[o + 1]! * s, t.col[o + 2]! * s];
    });
  };
  const k = Math.SQRT1_2;
  const wall = (dx: number, dz: number, joined: boolean): void => {
    const across = dx !== 0;
    if (joined) {
      // A next hedge with another outline (a corner, a step up) shows a sliver of this end: close it.
      if (!hedge(dx, 0, dz)) return;
      const nextOpen = !meets(dx, 1, dz);
      const same = across
        ? meets(dx, 0, -1) === zm && meets(dx, 0, 1) === zp && nextOpen === open
        : meets(-1, 0, dz) === xm && meets(1, 0, dz) === xp && nextOpen === open;
      if (same) return;
    }
    const at = across ? (dx > 0 ? x1 : x0) : dz > 0 ? z1 : z0;
    const [lo, hi] = across ? [z0, z1] : [x0, x1];
    const p = (s: number, h: number): V3 => (across ? [at, h, s] : [s, h, at]);
    leaves([p(lo, 0), p(lo, top), p(hi, top), p(hi, 0)], [dx, 0, dz], true);
    if (!open) return;
    const [lo2, hi2] = across ? [b0, b1] : [a0, a1];
    const at2 = across ? (dx > 0 ? a1 : a0) : dz > 0 ? b1 : b0;
    const q = (s: number): V3 => (across ? [at2, 1, s] : [s, 1, at2]);
    leaves([p(lo, top), q(lo2), q(hi2), p(hi, top)], joined ? [dx, 0, dz] : [dx * k, k, dz * k], joined);
  };
  wall(-1, 0, xm);
  wall(1, 0, xp);
  wall(0, -1, zm);
  wall(0, 1, zp);
  if (open) leaves([[a0, 1, b0], [a0, 1, b1], [a1, 1, b1], [a1, 1, b0]], [0, 1, 0], false);
  if (!meets(0, -1, 0)) leaves([[x0, 0, z0], [x1, 0, z0], [x1, 0, z1], [x0, 0, z1]], [0, -1, 0], false);
}

// ---------- path ----------

const SIDES = [[-1, 0], [1, 0], [0, -1], [0, 1]] as const;

/** True when the path runs on over this neighbour. */
export const wayOn = (t: LookTable, idx: number): boolean => t.join![idx] === JOIN_PATH || t.join![idx] === JOIN_WAY;

/** The kerb of a laid path: a few low stones along each side that meets grass or air. A stacked wall of the same block gets none. */
export function pathKerb(m: MeshArrays, x: number, y: number, z: number, id: number, tone: number, c: JoinCtx): void {
  const { t, get } = c;
  if (t.solid[get(x, y + 1, z)] === 1 || t.join![get(x, y - 1, z)] === JOIN_PATH) return;
  const rgb = trimOf(t, id);
  for (const [dx, dz] of SIDES) {
    const nb = get(x + dx, y, z + dz);
    if (t.solid[nb] === 1 && (t.join![nb] !== JOIN_GROUND || t.solid[get(x + dx, y + 1, z + dz)] === 1)) continue;
    // Two stones a side, cut at a place of its own (a small hash of the cell: the same after every rebuild).
    const h = ((((x * 73) ^ (z * 151) ^ ((dx + 2) * 37 + (dz + 2) * 11)) >>> 0) % 16) / 15;
    const cut = 0.36 + 0.28 * h;
    for (const [from, to, tall, wide, shade] of [[0.02, cut - 0.02, 0.05 + 0.03 * h, 0.15, 1], [cut + 0.02, 0.98, 0.08 - 0.03 * h, 0.12, 0.9]] as const) {
      const lo: V3 = dx ? [dx > 0 ? 1 - wide : 0, 1, from] : [from, 1, dz > 0 ? 1 - wide : 0];
      const hi: V3 = dx ? [dx > 0 ? 1 : wide, 1 + tall, to] : [to, 1 + tall, dz > 0 ? 1 : wide];
      box(m, t, [x, y, z], lo, hi, rgb, tone * shade, (n) => n[1] === -1);
    }
  }
}

// ---------- roof ----------

/** The edge boards of one slope: ridge cap, eaves board, gable board. */
export function roofTrim(m: MeshArrays, x: number, y: number, z: number, id: number, facing: number, tone: number, c: JoinCtx): void {
  const { t, get, opaque } = c;
  const isRoof = (idx: number): boolean => !!t.roof?.[idx];
  const { height } = roofProfile(facing, (a, b) => {
    const n = get(x + a, y, z + b);
    return isRoof(n) ? t.stair[n]! : -1;
  });
  const rgb = trimOf(t, id);
  for (const [dx, dz] of UPHILL) {
    const p: readonly [number, number] = dx ? [dx > 0 ? 1 : 0, 0] : [0, dz > 0 ? 1 : 0];
    const q: readonly [number, number] = dx ? [p[0], 1] : [1, p[1]];
    const h0 = height(p[0], p[1]);
    const h1 = height(q[0], q[1]);
    const nb = get(x + dx, y, z + dz);
    if (opaque(nb)) continue;
    const ridge = h0 > 0.99 && h1 > 0.99;
    if (isRoof(nb)) {
      const [ux, uz] = UPHILL[t.stair[nb]!]!;
      if (!ridge || ux !== -dx || uz !== -dz) continue; // the slope runs on, or a hip turns: only a real ridge gets its cap
    } else if (ridge && isRoof(get(x + dx, y + 1, z + dz))) continue;
    else if (h0 < 0.05 && h1 < 0.05 && isRoof(get(x + dx, y - 1, z + dz))) continue;
    const eaves = h0 < 0.05 && h1 < 0.05;
    const wide = ridge ? 0.13 : 0.1;
    const up = ridge ? 0.07 : 0.05;
    const down = eaves ? h0 : 0.14; // never below the cell's floor
    /** The four corners of the board's section at one end. */
    const ring = (e: readonly [number, number], h: number): V3[] => {
      const inX = x + e[0] - dx * wide;
      const inZ = z + e[1] - dz * wide;
      const lo = y + Math.max(0, h - down);
      return [[x + e[0], lo, z + e[1]], [x + e[0], y + h + up, z + e[1]], [inX, y + h + up, inZ], [inX, lo, inZ]];
    };
    const a = ring(p, h0);
    const b = ring(q, h1);
    const mid = [0, 1, 2].map((i) => [...a, ...b].reduce((s, v) => s + v[i]!, 0) / 8);
    const face = (pts: readonly V3[]): void => {
      const [k, l, , o] = pts as [V3, V3, V3, V3];
      const u = [l[0] - k[0], l[1] - k[1], l[2] - k[2]] as const;
      const v = [o[0] - k[0], o[1] - k[1], o[2] - k[2]] as const;
      let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const len = Math.hypot(n[0]!, n[1]!, n[2]!);
      if (len < 1e-6) return;
      const out = pts.reduce((s, w) => s + (w[0] - mid[0]!) * n[0]! + (w[1] - mid[1]!) * n[1]! + (w[2] - mid[2]!) * n[2]!, 0) < 0 ? -len : len;
      n = n.map((w) => w / out);
      const s = tone * (n[1]! < -0.3 ? 0.6 : n[1]! > 0.3 ? 1.12 : 1);
      quad(m, pts, n as unknown as V3, () => flat(m, t), () => [rgb[0] * s, rgb[1] * s, rgb[2] * s]);
    };
    for (let i = 0; i < 4; i++) face([a[i]!, a[(i + 1) % 4]!, b[(i + 1) % 4]!, b[i]!]);
    face(a);
    face(b);
  }
}
