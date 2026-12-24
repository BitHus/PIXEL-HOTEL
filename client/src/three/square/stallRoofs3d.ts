// MARKET M2 (22 Dec, vault 'Markt opnieuw' 3): ELEVEN ROOFS, ELEVEN OUTLINES. The camera always looks down at a slant, so a stall's roof is
// its face: no two stalls share an outline from any side. A hooped barrow cover (an arch along the counter), a half finished gable (red
// boards, then bare rafters), a giant standing vat under a cloth cone, a dolmen (two stone piers and one capstone), a pointed hat with a
// wide brim, a slate hip roof, a travelling wagon with a lantern roof, a wrapped parcel, a boat keel-up on four oars, a tall open lantern
// rack under a copper cap, a cloth sagging between four high posts.
// Every roof is closed on all sides with a PALE underside, keeps its front edge high enough to see the seller under it, and says where its
// two emblem badges, its roof emblem and its snow go. Stall frame: x 0..3 along the counter, z 0 = the back edge, y up. Flat quads baked
// into the stall's mesh: no draw call. Original code-built art. Looks only.
import type * as THREE from 'three';
import { STALL_W, type PaletteName } from '@pixel-hotel/shared';
import { box as roundBox, cyl, mat } from '../kit.ts';
import { AWNING_BACK, AWNING_EDGE, AWNING_FRONT, awning, awningBackY, awningSnow, type AwningCloth, type AwningShape } from './stallAwning3d.ts';
import { boxFaces, cone, disc, leaf, plate, poly, scallop, shell, tint, tube, type Tone } from './townPieces3d.ts';

type T = THREE.Object3D;
type V3 = [number, number, number];
const W = STALL_W;
const box = (p: T, w: number, h: number, d: number, c: Tone, x: number, y: number, z: number): THREE.Mesh => roundBox(p, w, h, d, c, x, y, z, 0);

/** 'awning' = the plain cloth awning of stallAwning3d.ts (a stall setting up, the festival stall); the rest belong to one stall each. */
export type RoofKind = 'awning' | 'hoops' | 'halfgable' | 'vat' | 'dolmen' | 'hat' | 'slatehip' | 'wagon' | 'parcel' | 'hull' | 'rack' | 'sail';

export interface RoofLook {
  /** The two back corner posts of the common frame reach this high (null = the roof stands on its own supports). */
  posts: number | null;
  /** The small sign's arm needs its own iron post (no roof corner stands at the counter's left end). */
  signPost: boolean;
  /** The middle of the emblem badge on the front and on the back; `board` = it needs a little board behind it. */
  front: { y: number; z: number; board: boolean };
  back: { y: number; z: number; board: boolean };
  /** A festival's garland on the front edge, where the straight one of the common awning would hang in the air. */
  swag?: { x0: number; x1: number; y: number; z: number; sag: number };
  build(t: T, color: PaletteName): void;
  /** Midwinter: a narrow rim of snow on the ridge, never more than a third of the roof. */
  snow(t: T): void;
}

/** A quad or triangle seen from both sides, each side its own tone. */
function both(t: T, outer: Tone, inner: Tone, pts: V3[], out: V3): void {
  poly(t, outer, pts, out);
  poly(t, inner, pts.map(([x, y, z]) => [x - out[0] * 0.012, y - out[1] * 0.012, z - out[2] * 0.012] as V3), [-out[0], -out[1], -out[2]]);
}
/** A slope from (z0, y0) to (z1, y1) across x0..x1 (its underside is `inner`). */
const slope = (t: T, outer: Tone, inner: Tone, x0: number, x1: number, a: readonly [number, number], b: readonly [number, number]): void =>
  both(t, outer, inner, [[x0, a[1], a[0]], [x1, a[1], a[0]], [x1, b[1], b[0]], [x0, b[1], b[0]]], [0, 1, 0]);

/** Points on an oval round (cx, cz), angle 0 = the front (+z); the first point is half a step off, so a flat side looks front and back. */
function oval(n: number, cx: number, cz: number, rx: number, rz: number, y: number): V3[] {
  return Array.from({ length: n }, (_, k) => {
    const a = ((k + 0.5) / n) * Math.PI * 2;
    return [cx + Math.sin(a) * rx, y, cz + Math.cos(a) * rz] as V3;
  });
}
/** Side `k` of a ring of `n` points: its outward direction. */
const outOf = (n: number, k: number, up = 0): V3 => {
  const a = ((k + 1) / n) * Math.PI * 2;
  return [Math.sin(a), up, Math.cos(a)];
};
/** The skin between two rings (same count). `inner` null = seen from outside only. */
function ringSkin(t: T, lo: V3[], hi: V3[], tone: (k: number) => Tone, inner: Tone | null, up = 0, skip: (k: number) => boolean = () => false): void {
  const n = lo.length;
  for (let k = 0; k < n; k++) {
    if (skip(k)) continue;
    const j = (k + 1) % n;
    const pts: V3[] = [lo[k]!, lo[j]!, hi[j]!, hi[k]!];
    if (inner === null) poly(t, tone(k), pts, outOf(n, k, up));
    else both(t, tone(k), inner, pts, outOf(n, k, up));
  }
}

/** A rough stone: a ring of points at y0, the same ring drawn in a little at y1, a top and an underside. */
export function rock(t: T, foot: readonly (readonly [number, number])[], y0: number, y1: number, shrink: number, side: Tone, top: Tone, under: Tone | null = null): void {
  const n = foot.length;
  const cx = foot.reduce((s, p) => s + p[0], 0) / n;
  const cz = foot.reduce((s, p) => s + p[1], 0) / n;
  const hi = foot.map(([x, z]) => [x + (cx - x) * shrink, y1, z + (cz - z) * shrink] as V3);
  for (let k = 0; k < n; k++) {
    const j = (k + 1) % n;
    const [a, b] = [foot[k]!, foot[j]!];
    poly(t, side, [[a[0], y0, a[1]], [b[0], y0, b[1]], hi[j]!, hi[k]!], [(a[0] + b[0]) / 2 - cx, 0.05, (a[1] + b[1]) / 2 - cz]);
  }
  for (let k = 1; k + 1 < n; k++) {
    poly(t, top, [hi[0]!, hi[k]!, hi[k + 1]!], [0, 1, 0]);
    if (under) poly(t, under, [0, k, k + 1].map((i) => [foot[i]![0], y0, foot[i]![1]] as V3), [0, -1, 0]);
  }
}

// --- the Seed Barrow's hooped cover: the arch runs ALONG the counter -------------------------------------------------------------------
const HOOP = { z0: -0.1, z1: AWNING_EDGE + 0.07, r: 1.62, y: 2.0, h: 0.98, n: 9 } as const;
const hoopAt = (k: number, lift = 0): [number, number] => {
  const a = (k / HOOP.n) * Math.PI;
  return [W / 2 - Math.cos(a) * (HOOP.r + lift), HOOP.y + Math.sin(a) * (HOOP.h + lift)];
};
/** The height of the hooped cover over x (what hangs under its front hoop starts here). */
export const hoopY = (x: number): number => HOOP.y + HOOP.h * Math.sqrt(Math.max(0, 1 - ((x - W / 2) / HOOP.r) ** 2));

// --- the Hoop & Stave's vat --------------------------------------------------------------------------------------------------------------
const VAT = { x: W / 2, z: 0.52, r: 0.72, h: 2.36, n: 12, roof: 1.0, tip: 3.12 } as const;
/** The three staves in front are cut away over the counter (the seller looks out), the lintel over them stays. */
const vatOpen = (k: number): boolean => k === 0 || k === VAT.n - 1 || k === VAT.n - 2;
export const VAT_TIP = VAT.tip;

// --- the Loose Thread's hat --------------------------------------------------------------------------------------------------------------
const HAT = { x: W / 2, z: 0.46, rx: 1.5, rz: 0.9, y: 2.3, n: 12, top: 3.2 } as const;
export const HAT_TOP = HAT.top;

const ridge = { z: 0.41, y: 3.12 } as const;
const EAVE = { z0: -0.12, z1: AWNING_EDGE + 0.08, y: AWNING_FRONT } as const;
const slateTone = (k: number): Tone => tint('slate', 'navy', k % 2 ? 0.55 : 0.1);
const HIP = { x0: -0.14, x1: W + 0.14, r0: 0.95, r1: W - 0.95, y: 3.05 } as const;
/** The four eave corners of the slate roof at height share u (0 = the eave, 1 = the ridge). */
const hipRing = (u: number): [V3, V3, V3, V3] => {
  const y = EAVE.y + (HIP.y - EAVE.y) * u;
  const l = HIP.x0 + (HIP.r0 - HIP.x0) * u;
  const r = HIP.x1 + (HIP.r1 - HIP.x1) * u;
  const b = EAVE.z0 + (ridge.z - EAVE.z0) * u;
  const f = EAVE.z1 + (ridge.z - EAVE.z1) * u;
  return [[l, y, f], [r, y, f], [r, y, b], [l, y, b]];
};
const HIP_OUT: V3[] = [[0, 0.5, 1], [1, 0.5, 0], [0, 0.5, -1], [-1, 0.5, 0]];

/** The wagon's curved roof: points (z, y) from the back eave to the front eave. */
const wagonArc = (lift = 0): [number, number][] => Array.from({ length: 6 }, (_, k) => {
  const a = (k / 5) * Math.PI;
  return [0.42 - Math.cos(a) * (0.58 + lift), 2.24 + Math.sin(a) * (0.42 + lift)];
});
export const WAGON_TOP = 2.98;

/** The Bolt & Bobbin's cloth: it hangs through between its high ends. */
const SAIL = { n: 6, x0: -0.06, x1: W + 0.06, y: 3.0, sag: 0.52, z0: -0.1, z1: AWNING_EDGE + 0.1, tilt: 0.12 } as const;
const sailAt = (k: number): [number, number] => [SAIL.x0 + (k / SAIL.n) * (SAIL.x1 - SAIL.x0), SAIL.y - Math.sin((k / SAIL.n) * Math.PI) * SAIL.sag];

const RACK = { x0: 0.76, x1: W - 0.76, z0: 0.06, z1: 0.92, h: 3.12 } as const;
export const RACK_TOP = 3.42;

const PARCEL = { x0: -0.14, x1: W + 0.14, y0: 2.28, y1: 2.72, z0: -0.14, z1: AWNING_EDGE + 0.1 } as const;
export const PARCEL_TOP = PARCEL.y1;

export const ROOFS: Readonly<Record<Exclude<RoofKind, 'awning'>, RoofLook>> = {
  /** Two willow hoops under a thatch of big LEAVES (24 DEC, the seed stall of the stalls sheet): the tips hang over both edges and both ends. */
  hoops: {
    posts: 2.42,
    signPost: false,
    front: { y: 2.68, z: HOOP.z1 + 0.03, board: true },
    back: { y: 2.68, z: HOOP.z0 - 0.03, board: true },
    build(t, c) {
      for (let k = 0; k < HOOP.n; k++) {
        const [[x0, y0], [x1, y1]] = [hoopAt(k), hoopAt(k + 1)];
        const mx = (x0 + x1) / 2 - W / 2;
        both(t, c, 'lime', [[x0, y0, HOOP.z0], [x1, y1, HOOP.z0], [x1, y1, HOOP.z1], [x0, y0, HOOP.z1]], [mx, 1, 0]);
        // The two end hoops (a band of wood under the cloth's edge).
        const [[ax, ay], [bx, by]] = [hoopAt(k, -0.15), hoopAt(k + 1, -0.15)];
        for (const [z, s] of [[HOOP.z0, -1], [HOOP.z1, 1]] as const) both(t, 'tan', 'oak', [[x0, y0 + 0.02, z], [x1, y1 + 0.02, z], [bx, by, z], [ax, ay, z]], [0, 0, s]);
      }
      // The leaves lie over each other from the ridge line out: one row to the front, one to the back, one long leaf down each end.
      const light = [tint('lime', 'green', 0.25), tint('lime', 'green', 0.6)];
      const mz = (HOOP.z0 + HOOP.z1) / 2;
      const rows = 8;
      for (let k = 0; k <= rows; k++) {
        const u = (k / rows) * HOOP.n;
        const [cx, cy] = hoopAt(u, 0.1);
        const [lx, ly] = hoopAt(u - 0.72, 0.03);
        const [rx, ry] = hoopAt(u + 0.72, 0.03);
        const out: V3 = [(cx - W / 2) * 0.7, 1, 0];
        const j = (k % 2) * 0.05;
        for (const s of [1, -1] as const) {
          const [tx, ty] = hoopAt(u, -0.13 - j);
          leaf(t, light[k % 2]!, tint('green', c, 0.35), [cx, cy + 0.03 * s, mz - s * 0.1], [tx, ty, mz + s * (0.68 + j)], [rx - lx, ry - ly, 0], [out[0], out[1], s * 0.4], -0.02);
        }
      }
      for (const s of [-1, 1] as const) for (const z of [mz - 0.26, mz + 0.26]) {
        const x = W / 2 + s * HOOP.r;
        leaf(t, light[0]!, light[1]!, [x - s * 0.06, HOOP.y + 0.42, z], [x + s * 0.16, HOOP.y - 0.3, z], [0, 0, 0.56], [s, 0.2, 0], -0.03);
      }
    },
    snow(t) {
      for (let k = 3; k < 6; k++) {
        const [[x0, y0], [x1, y1]] = [hoopAt(k, 0.15), hoopAt(k + 1, 0.15)];
        poly(t, 'white', [[x0, y0, HOOP.z0], [x1, y1, HOOP.z0], [x1, y1, 0.3], [x0, y0, 0.3]], [0, 1, 0]);
      }
    },
  },
  /** Half a gable: red boards on the left, bare rafters on the right (the carpenter is not done yet). */
  halfgable: {
    posts: 2.62,
    signPost: false,
    front: { y: 2.15, z: EAVE.z1 + 0.07, board: true },
    back: { y: 2.15, z: EAVE.z0 - 0.07, board: true },
    build(t, c) {
      const x0 = -0.14;
      const top: [number, number] = [ridge.z, ridge.y];
      const w = 0.35;
      for (let k = 0; k < 5; k++) {
        // The boards end ragged at the eave, the last one is still short.
        const cut = [0, 0.05, -0.02, 0.06, 0.2][k]!;
        const tone = k % 2 ? tint(c, 'red', 0.5) : c;
        for (const z of [EAVE.z0, EAVE.z1]) {
          const e: [number, number] = [z + (ridge.z - z) * cut, EAVE.y + (ridge.y - EAVE.y) * cut];
          slope(t, tone, 'sand', x0 + k * w, x0 + (k + 1) * w - 0.025, top, e);
        }
      }
      // The closed gable end, pale boards with a little window hole.
      both(t, 'sand', 'sand', [[x0 + 0.03, EAVE.y, EAVE.z0], [x0 + 0.03, EAVE.y, EAVE.z1], [x0 + 0.03, ridge.y - 0.04, ridge.z]], [-1, 0, 0]);
      plate(t, 0.2, 0.2, 'walnut', x0 + 0.015, 2.48, ridge.z, 'x-');
      const len = Math.hypot(ridge.z - EAVE.z0, ridge.y - EAVE.y);
      const turn = Math.atan2(ridge.y - EAVE.y, ridge.z - EAVE.z0);
      for (const x of [1.95, 2.5, W + 0.05]) {
        for (const s of [-1, 1]) {
          const r = box(t, 0.08, len + 0.06, 0.09, 'tan', x, 0, 0);
          r.position.set(x, (ridge.y + EAVE.y) / 2 - 0.03, ridge.z + (s * (EAVE.z1 - EAVE.z0)) / 4);
          r.rotation.x = -s * (Math.PI / 2 - turn);
        }
      }
      for (const s of [-1, 1]) box(t, 1.6, 0.06, 0.05, 'sand', 2.38, 2.72, ridge.z + s * 0.29);
      box(t, W + 0.4, 0.1, 0.1, 'oak', W / 2, ridge.y - 0.05, ridge.z);
      for (const z of [EAVE.z0, EAVE.z1]) box(t, W + 0.36, 0.12, 0.09, 'oak', W / 2, EAVE.y - 0.08, z);
    },
    snow(t) {
      for (const s of [-1, 1]) slope(t, 'white', 'white', -0.12, 1.58, [ridge.z, ridge.y + 0.06], [ridge.z + s * 0.17, ridge.y - 0.2]);
    },
  },
  /** A vat bigger than a person stands behind the counter: the seller looks out of its cut-out front, a striped cloth cone keeps it dry. */
  vat: {
    posts: null,
    signPost: true,
    front: { y: 2.38, z: VAT.z + VAT.roof * 0.97 + 0.03, board: true },
    back: { y: 1.62, z: VAT.z - VAT.r * 0.966 - 0.02, board: false },
    swag: { x0: 0.95, x1: 2.05, y: 2.1, z: VAT.z + VAT.r + 0.1, sag: 0.02 },
    build(t, c) {
      const at = (y: number, r: number = VAT.r): V3[] => oval(VAT.n, VAT.x, VAT.z, r, r, y);
      const stave = (k: number): Tone => tint('oak', 'tan', k % 2 ? 0.45 : 0.1);
      ringSkin(t, at(0), at(VAT.h), stave, 'sand', 0, vatOpen);
      ringSkin(t, at(1.96), at(VAT.h), stave, 'sand', 0, (k) => !vatOpen(k));
      for (const [y, all] of [[0.3, false], [1.05, false], [2.0, true]] as const) ringSkin(t, at(y, VAT.r + 0.02), at(y + 0.1, VAT.r + 0.02), () => 'dusk', null, 0, (k) => !all && vatOpen(k));
      const eave = at(VAT.h, VAT.roof);
      const low = at(VAT.h - 0.17, VAT.roof + 0.01);
      const tone = (k: number): Tone => (k % 2 ? 'cream' : c);
      for (let k = 0; k < VAT.n; k++) both(t, tone(k), 'cream', [eave[k]!, eave[(k + 1) % VAT.n]!, [VAT.x, VAT.tip, VAT.z]], outOf(VAT.n, k, 0.8));
      // 24 DEC: round scallops in place of a straight band (a fold outward per stripe).
      for (let k = 0; k < VAT.n; k++) {
        const j = (k + 1) % VAT.n;
        both(t, tone(k + 1), 'cream', [low[k]!, low[j]!, eave[j]!, eave[k]!], outOf(VAT.n, k));
        const m = [0, 1, 2].map((i) => (low[k]![i]! + low[j]![i]!) / 2) as V3;
        both(t, tone(k + 1), 'cream', [low[k]!, low[j]!, [m[0], m[1] - 0.12, m[2]]], outOf(VAT.n, k));
      }
    },
    snow(t) {
      const r = oval(VAT.n, VAT.x, VAT.z, 0.36, 0.36, 2.89);
      for (let k = 0; k < VAT.n; k++) poly(t, 'white', [r[k]!, r[(k + 1) % VAT.n]!, [VAT.x, VAT.tip + 0.05, VAT.z]], outOf(VAT.n, k, 0.8));
    },
  },
  /** Two piers of stacked stone and one thick capstone. */
  dolmen: {
    posts: null,
    signPost: false,
    front: { y: 2.47, z: 1.02, board: false },
    back: { y: 2.47, z: -0.21, board: false },
    swag: { x0: 0.1, x1: W - 0.1, y: 2.24, z: 1.04, sag: 0.1 },
    build(t, c) {
      for (const [x, s] of [[0.2, 1], [W - 0.2, -1]] as const) {
        rock(t, [[x - 0.32, 0.02], [x + 0.3, 0.0], [x + 0.32, 0.72], [x - 0.3, 0.76]], 0, 0.86, 0.1, 'steel', 'silver');
        rock(t, [[x - 0.26 + s * 0.03, 0.06], [x + 0.26, 0.09], [x + 0.24, 0.68], [x - 0.27, 0.66]], 0.86, 1.6, 0.08, tint('steel', 'silver', 0.45), 'silver');
        rock(t, [[x - 0.3, 0.05], [x + 0.29, 0.02], [x + 0.31, 0.7], [x - 0.28, 0.73]], 1.6, 2.28, 0.06, 'steel', 'silver');
      }
      rock(t, [[-0.3, 0.08], [0.24, -0.19], [2.5, -0.19], [W + 0.26, 0.02], [W + 0.34, 0.72], [2.74, 1.0], [0.36, 1.0], [-0.26, 0.8]], 2.26, 2.7, 0.06, c, 'steel', 'silver');
      // Moss on the capstone and at the feet.
      poly(t, 'forest', [[2.2, 2.712, 0.0], [2.94, 2.712, 0.1], [2.9, 2.712, 0.6], [2.42, 2.712, 0.42]], [0, 1, 0]);
      poly(t, 'green', [[0.0, 2.712, 0.5], [0.5, 2.712, 0.66], [0.42, 2.712, 0.92], [-0.02, 2.712, 0.74]], [0, 1, 0]);
    },
    snow(t) {
      poly(t, 'white', [[0.3, 2.73, -0.12], [2.3, 2.73, -0.12], [2.1, 2.73, 0.2], [0.5, 2.73, 0.26]], [0, 1, 0]);
    },
  },
  /** The roof is a hat: a wide oval brim, a cream band with a gold buckle, the crown; its bent tip and feather are the roof emblem. */
  hat: {
    posts: null,
    signPost: true,
    front: { y: 2.34, z: HAT.z + HAT.rz * 0.97 + 0.03, board: true },
    back: { y: 2.34, z: HAT.z - HAT.rz * 0.97 - 0.015, board: true },
    swag: { x0: 0.95, x1: 2.05, y: HAT.y - 0.02, z: HAT.z + HAT.rz * 0.93, sag: 0.02 },
    build(t, c) {
      const ring = (rx: number, rz: number, y: number): V3[] => oval(HAT.n, HAT.x, HAT.z, rx, rz, y);
      const edge = ring(HAT.rx, HAT.rz, HAT.y);
      const foot = ring(0.74, 0.56, HAT.y + 0.2);
      const band = ring(0.69, 0.53, HAT.y + 0.38);
      ringSkin(t, edge, foot, () => c, 'cream', 2);
      ringSkin(t, ring(HAT.rx, HAT.rz, HAT.y - 0.09), edge, () => tint(c, 'night', 0.35), 'cream');
      ringSkin(t, foot, band, () => 'cream', null);
      ringSkin(t, band, ring(0.35, 0.33, HAT.top), (k) => tint(c, 'orchid', k % 2 ? 0.12 : 0), null, 0.4);
      for (const s of [1, -1]) {
        const b = plate(t, 0.26, 0.2, 'gold', HAT.x + 0.36, HAT.y + 0.19, HAT.z + s * 0.56);
        if (s < 0) b.rotation.y = Math.PI;
      }
      // Four plain posts inside the brim (two stand in front, beside the seller).
      for (const [x, z, s] of [[0.4, 0.2, 0.15], [W - 0.4, 0.2, 0.15], [0.62, 1.06, 0.12], [W - 0.62, 1.06, 0.12]] as const) {
        boxFaces(t, s, HAT.y + 0.1, s, tint('walnut', 'oak', 0.6), x, 0, z, [0, 1, 4, 5]);
        shell(t, s + 0.1, 0.18, s + 0.1, tint('steel', 'silver', 0.45), x, 0, z);
      }
    },
    snow(t) {
      const a = oval(HAT.n, HAT.x, HAT.z, 1.32, 0.8, HAT.y + 0.09);
      const b = oval(HAT.n, HAT.x, HAT.z, 0.92, 0.65, HAT.y + 0.19);
      for (let k = 4; k < 9; k++) poly(t, 'white', [a[k]!, a[k + 1]!, b[k + 1]!, b[k]!], [0, 1, 0]);
    },
  },
  /** The forge: four slopes of slate in three courses round a short ridge (the brick chimney comes up through it). */
  slatehip: {
    posts: 2.4,
    signPost: false,
    // The furnace's stack stands before the right end.
    swag: { x0: 0.1, x1: 2.2, y: 2.2, z: EAVE.z1 + 0.06, sag: 0.12 },
    front: { y: 2.15, z: EAVE.z1 + 0.05, board: true },
    back: { y: 2.15, z: EAVE.z0 - 0.05, board: true },
    build(t, c) {
      for (let k = 0; k < 3; k++) {
        const lo = hipRing(k / 3);
        const hi = hipRing((k + 1) / 3);
        // Each course ends where the next begins (a step here left a bright slit between the slates).
        const lift = 0.05 - k * 0.012;
        for (let s = 0; s < 4; s++) {
          const j = (s + 1) % 4;
          const up = (p: V3, d: number): V3 => [p[0], p[1] + d, p[2]];
          poly(t, slateTone(k + s), [up(lo[s]!, lift), up(lo[j]!, lift), up(hi[j]!, lift - 0.012), up(hi[s]!, lift - 0.012)], HIP_OUT[s]!);
        }
      }
      const e = hipRing(0);
      const r = hipRing(1);
      for (let s = 0; s < 4; s++) {
        const j = (s + 1) % 4;
        poly(t, 'sand', [e[s]!, e[j]!, r[j]!, r[s]!], [-HIP_OUT[s]![0], -1, -HIP_OUT[s]![2]]);
        const d = (p: V3, y: number): V3 => [p[0], y, p[2]];
        both(t, c, c, [d(e[s]!, EAVE.y + 0.06), d(e[j]!, EAVE.y + 0.06), d(e[j]!, EAVE.y - 0.16), d(e[s]!, EAVE.y - 0.16)], [HIP_OUT[s]![0], 0, HIP_OUT[s]![2]]);
      }
      box(t, HIP.r1 - HIP.r0 + 0.2, 0.1, 0.14, 'dusk', W / 2, HIP.y - 0.03, ridge.z);
      // Two iron bands over the ridge.
      for (const x of [0.98, 1.88]) for (const z of [EAVE.z0, EAVE.z1]) poly(t, 'steel', [[x, HIP.y + 0.05, ridge.z], [x + 0.14, HIP.y + 0.05, ridge.z], [x + 0.14, EAVE.y + 0.075, z], [x, EAVE.y + 0.075, z]], [0, 1, 0]);
    },
    snow(t) {
      for (const s of [-1, 1]) slope(t, 'white', 'white', HIP.r0, HIP.r1, [ridge.z, HIP.y + 0.09], [ridge.z + s * 0.2, HIP.y - 0.2]);
    },
  },
  /** A whole travelling wagon: painted end walls with a round window, a curved roof with a lantern roof on top, a back flap propped open. */
  wagon: {
    posts: null,
    signPost: false,
    front: { y: 2.15, z: 1.05, board: true },
    back: { y: 0.66, z: -0.13, board: false },
    swag: { x0: 0.1, x1: W - 0.1, y: 2.26, z: 1.06, sag: 0.05 },
    build(t, c) {
      const arc = wagonArc();
      const wall = tint(c, 'navy', 0.38);
      for (let k = 0; k < 5; k++) both(t, k === 2 ? tint(c, 'white', 0.25) : c, 'cream', [[-0.16, arc[k]![1], arc[k]![0]], [W + 0.16, arc[k]![1], arc[k]![0]], [W + 0.16, arc[k + 1]![1], arc[k + 1]![0]], [-0.16, arc[k + 1]![1], arc[k + 1]![0]]], [0, 1, (k - 2) * 0.8]);
      for (const [x, s] of [[0.02, -1], [W - 0.02, 1]] as const) {
        both(t, wall, 'sand', [[x, 0.3, -0.08], [x, 0.3, 0.92], [x, 2.26, 0.98], [x, 2.26, -0.14]], [s, 0, 0]);
        for (const z of [-0.08, 0.92]) boxFaces(t, 0.09, 1.95, 0.09, 'gold', x, 0.32, z, [0, 1, 4, 5]);
        // The rounded gable over it, a gold-rimmed round window under it.
        for (let k = 1; k < 4; k++) both(t, 'cream', 'cream', [[x + s * 0.1, arc[0]![1], arc[0]![0]], [x + s * 0.1, arc[k]![1], arc[k]![0]], [x + s * 0.1, arc[k + 1]![1], arc[k + 1]![0]]], [s, 0, 0]);
        poly(t, 'cream', [[x + s * 0.1, arc[0]![1], arc[0]![0]], [x + s * 0.1, arc[4]![1], arc[4]![0]], [x + s * 0.1, arc[5]![1], arc[5]![0]]], [s, 0, 0]);
        disc(t, 0.27, 'gold', x + s * 0.012, 1.45, 0.42, 8).rotation.y = (s * Math.PI) / 2;
        disc(t, 0.2, mat('butter', 0.9), x + s * 0.024, 1.45, 0.42, 8).rotation.y = (s * Math.PI) / 2;
      }
      // The low back side, two gold lines, two wheels; the flap that closed it is propped up as a little canopy.
      both(t, wall, 'sand', [[0.02, 0.3, -0.1], [W - 0.02, 0.3, -0.1], [W - 0.02, 0.94, -0.1], [0.02, 0.94, -0.1]], [0, 0, -1]);
      for (const y of [0.36, 0.84]) plate(t, W - 0.1, 0.06, 'gold', W / 2, y, -0.105).rotation.y = Math.PI;
      slope(t, wall, 'cream', 0.1, W - 0.1, [-0.12, 2.24], [-0.46, 2.08]);
      for (const x of [0.5, W - 0.5]) {
        const wheel = cyl(t, 0.38, 0.38, 0.08, 'walnut', 0, 0, 0, 10);
        wheel.rotation.x = Math.PI / 2;
        wheel.position.set(x, 0.38, -0.16);
        disc(t, 0.27, 'tan', x, 0.38, -0.205, 8).rotation.y = Math.PI;
        disc(t, 0.1, 'gold', x, 0.38, -0.21, 6).rotation.y = Math.PI;
      }
      // The lantern roof: a low box with lit panes, its own cap.
      shell(t, 1.7, 0.3, 0.42, 'cream', W / 2, 2.58, 0.42);
      for (const x of [0.95, 1.5, 2.05]) for (const s of [1, -1]) {
        const p = plate(t, 0.34, 0.15, mat('gold', 1.2), x, 2.69, 0.42 + s * 0.214);
        if (s < 0) p.rotation.y = Math.PI;
      }
      box(t, 1.9, 0.1, 0.62, c, W / 2, WAGON_TOP - 0.1, 0.42);
      boxFaces(t, W + 0.32, 0.07, 0.05, 'gold', W / 2, 2.2, 1.0, [0, 1, 2, 3, 4]);
    },
    snow(t) {
      plate(t, 1.8, 0.24, 'white', W / 2, WAGON_TOP + 0.02, 0.24, 'y');
      const a = wagonArc(0.03);
      for (const [x0, x1] of [[-0.14, 0.52], [W - 0.52, W + 0.14]] as const) slope(t, 'white', 'white', x0, x1, a[1]!, a[2]!);
    },
  },
  /** The stall is a parcel: a flat square roof in a gold and cream check, a red ribbon over it both ways and down all four sides. */
  parcel: {
    posts: PARCEL.y0,
    signPost: false,
    front: { y: 2.49, z: PARCEL.z1 + 0.035, board: false },
    back: { y: 2.49, z: PARCEL.z0 - 0.035, board: false },
    swag: { x0: 0.1, x1: W - 0.1, y: PARCEL.y0 + 0.02, z: PARCEL.z1 + 0.05, sag: 0.08 },
    build(t, c) {
      const { x0, x1, y0, y1, z0, z1 } = PARCEL;
      const cz = (z0 + z1) / 2;
      boxFaces(t, x1 - x0, y1 - y0, z1 - z0, tint(c, 'orange', 0.18), W / 2, y0, cz, [0, 1, 4, 5]);
      poly(t, 'cream', [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], [0, -1, 0]);
      const cw = (x1 - x0) / 6;
      for (let i = 0; i < 6; i++) for (let k = 0; k < 2; k++) plate(t, cw, (z1 - z0) / 2, (i + k) % 2 ? 'cream' : c, x0 + (i + 0.5) * cw, y1, z0 + (k + 0.5) * ((z1 - z0) / 2), 'y');
      // The ribbon.
      const l = 0.016;
      plate(t, x1 - x0 + 2 * l, 0.2, 'crimson', W / 2, y1 + l, cz, 'y');
      plate(t, 0.42, z1 - z0 + 2 * l, 'crimson', W / 2, y1 + l + 0.002, cz, 'y');
      const h = y1 - y0 + l;
      plate(t, 0.42, h, 'crimson', W / 2, y0, z1 + l);
      plate(t, 0.42, h, 'crimson', W / 2, y0, z0 - l).rotation.y = Math.PI;
      plate(t, 0.2, h, 'crimson', x0 - l, y0, cz, 'x-');
      plate(t, 0.2, h, 'crimson', x1 + l, y0, cz, 'x+');
      // Address labels on the front and the back, with a stamp.
      for (const s of [1, -1]) for (const [w, hh, tone, dx, y, d] of [[0.62, 0.26, 'white', 0.9, 2.37, 0.01], [0.12, 0.14, 'sky', 1.12, 2.44, 0.014], [0.3, 0.03, 'dusk', 0.8, 2.52, 0.014], [0.24, 0.03, 'dusk', 0.77, 2.45, 0.014]] as const) {
        const p = plate(t, w, hh, tone, W / 2 + s * dx, y, s > 0 ? z1 + d : z0 - d);
        if (s < 0) p.rotation.y = Math.PI;
      }
    },
    snow(t) {
      plate(t, W + 0.2, 0.24, 'white', W / 2, PARCEL.y1 + 0.03, PARCEL.z0 + 0.13, 'y');
    },
  },
  /** An old boat turned keel-up on four oars, painted strakes, its blades standing over the gunwale. */
  hull: {
    posts: null,
    signPost: false,
    front: { y: 2.15, z: 1.03, board: true },
    back: { y: 2.15, z: -0.2, board: true },
    build(t, c) {
      // The boat's ribs: from the bow (left, narrow and swept up) to the square stern (right).
      const ribs: [number, number, number][] = [[-0.42, 0.06, 0.16], [0.1, 0.32, 0.4], [1.0, 0.52, 0.56], [2.1, 0.55, 0.6], [W + 0.3, 0.5, 0.54]];
      const cz = 0.42;
      const lay = (r: [number, number, number], k: number): V3 => {
        const a = (k / 6) * Math.PI;
        const bow = r[0] < 0 ? 0.16 : r[0] < 0.5 ? 0.04 : 0;
        return [r[0], AWNING_FRONT + bow + Math.sin(a) * r[2], cz - Math.cos(a) * r[1]];
      };
      for (let i = 0; i + 1 < ribs.length; i++)
        for (let k = 0; k < 6; k++) both(t, k === 0 || k === 5 ? 'cream' : k === 1 || k === 4 ? tint(c, 'navy', 0.3) : c, 'sand', [lay(ribs[i]!, k), lay(ribs[i + 1]!, k), lay(ribs[i + 1]!, k + 1), lay(ribs[i]!, k + 1)], [0, 0.6, k - 2.5]);
      // The stern board with a ship's name plate, and the keel.
      const last = ribs[4]!;
      for (let k = 1; k < 6; k++) both(t, tint(c, 'navy', 0.3), 'sand', [lay(last, 0), lay(last, k), lay(last, k + 1)], [1, 0, 0]);
      plate(t, 0.5, 0.12, 'gold', last[0] + 0.014, AWNING_FRONT + 0.1, cz, 'x+');
      box(t, 2.4, 0.12, 0.08, 'walnut', 2.1, AWNING_FRONT + 0.54, cz);
      const fore = box(t, 1.45, 0.12, 0.08, 'walnut', 0, 0, 0);
      fore.position.set(0.28, AWNING_FRONT + 0.44, cz);
      fore.rotation.z = 0.16;
      for (const x of [0.12, W - 0.12]) for (const z of [-0.15, 0.98]) {
        box(t, 0.09, 2.5, 0.09, 'tan', x, 0, z);
        box(t, 0.24, 0.5, 0.05, 'sand', x, 2.46, z);
        plate(t, 0.24, 0.12, 'crimson', x, 2.74, z + 0.027);
        plate(t, 0.24, 0.12, 'crimson', x, 2.74, z - 0.027).rotation.y = Math.PI;
      }
      for (const z of [-0.15, 0.98]) box(t, W - 0.2, 0.07, 0.07, 'walnut', W / 2, AWNING_FRONT - 0.09, z);
    },
    snow(t) {
      slope(t, 'white', 'white', 1.0, W + 0.2, [0.42, AWNING_FRONT + 0.62], [0.12, AWNING_FRONT + 0.54]);
    },
  },
  /** No cloth: a tall open iron rack hung with lanterns on all four sides, a small copper cap. */
  rack: {
    posts: null,
    signPost: true,
    front: { y: 2.3, z: RACK.z1 + 0.07, board: true },
    back: { y: 2.3, z: RACK.z0 - 0.07, board: true },
    swag: { x0: RACK.x0, x1: RACK.x1, y: 2.4, z: RACK.z1 + 0.06, sag: 0.02 },
    build(t, c) {
      const { x0, x1, z0, z1, h } = RACK;
      const cx = (x0 + x1) / 2;
      const cz = (z0 + z1) / 2;
      for (const x of [x0, x1]) for (const z of [z0, z1]) boxFaces(t, 0.09, h, 0.09, 'dusk', x, 0, z, [0, 1, 4, 5]);
      for (const y of [2.32, 2.98]) {
        for (const z of [z0, z1]) box(t, x1 - x0 + 0.5, 0.07, 0.07, 'dusk', cx, y, z);
        for (const x of [x0, x1]) box(t, 0.07, 0.07, z1 - z0 + 0.3, 'dusk', x, y, cz);
      }
      // Lanterns in three warm colours, hung under both beams at the corners and between them.
      const lamp = (x: number, y: number, z: number, glass: PaletteName, s = 1): void => {
        boxFaces(t, 0.03, 0.12, 0.03, 'dusk', x, y - 0.12, z, [0, 4, 1, 5]);
        shell(t, 0.24 * s, 0.05, 0.24 * s, 'rust', x, y - 0.17, z);
        boxFaces(t, 0.17 * s, 0.22 * s, 0.17 * s, mat(glass, 1.5), x, y - 0.17 - 0.22 * s, z, [0, 1, 4, 5]);
      };
      for (const z of [z0, z1]) {
        lamp(x0 - 0.2, 2.32, z, 'gold');
        lamp(x1 + 0.2, 2.32, z, 'orange');
        lamp(cx - 0.36, 2.98, z, 'orange', 1.15);
        lamp(cx + 0.36, 2.98, z, 'butter', 1.15);
      }
      // The cap: a copper pyramid with a drip edge.
      const e: V3[] = [[x0 - 0.24, h, z1 + 0.18], [x1 + 0.24, h, z1 + 0.18], [x1 + 0.24, h, z0 - 0.18], [x0 - 0.24, h, z0 - 0.18]];
      const r: V3[] = [[cx - 0.24, RACK_TOP, cz + 0.12], [cx + 0.24, RACK_TOP, cz + 0.12], [cx + 0.24, RACK_TOP, cz - 0.12], [cx - 0.24, RACK_TOP, cz - 0.12]];
      for (let s = 0; s < 4; s++) {
        const j = (s + 1) % 4;
        both(t, s % 2 ? tint(c, 'clay', 0.5) : c, 'sand', [e[s]!, e[j]!, r[j]!, r[s]!], HIP_OUT[s]!);
        const d = (p: V3): V3 => [p[0], h - 0.1, p[2]];
        both(t, 'clay', 'sand', [e[s]!, e[j]!, d(e[j]!), d(e[s]!)], [HIP_OUT[s]![0], 0, HIP_OUT[s]![2]]);
      }
      plate(t, 0.48, 0.24, 'clay', cx, RACK_TOP, cz, 'y');
    },
    snow(t) {
      poly(t, 'white', [[RACK.x0, RACK.h + 0.09, RACK.z0 - 0.04], [RACK.x1, RACK.h + 0.09, RACK.z0 - 0.04], [1.8, RACK_TOP + 0.02, 0.36], [1.2, RACK_TOP + 0.02, 0.36]], [0, 0.5, -1]);
    },
  },
  /** A long striped cloth hanging through between four high posts, a fringe on both long edges. */
  sail: {
    posts: null,
    signPost: true,
    front: { y: SAIL.y - SAIL.sag - SAIL.tilt - 0.16, z: SAIL.z1 + 0.04, board: true },
    back: { y: SAIL.y - SAIL.sag - 0.16, z: SAIL.z0 - 0.05, board: true },
    swag: { x0: 0.1, x1: W - 0.1, y: SAIL.y - SAIL.tilt - 0.2, z: SAIL.z1 + 0.05, sag: SAIL.sag - 0.08 },
    build(t, c) {
      const f = SAIL.tilt;
      for (let k = 0; k < SAIL.n; k++) {
        const [[x0, y0], [x1, y1]] = [sailAt(k), sailAt(k + 1)];
        const tone = k % 2 ? 'cream' : c;
        both(t, tone, 'cream', [[x0, y0, SAIL.z0], [x1, y1, SAIL.z0], [x1, y1 - f, SAIL.z1], [x0, y0 - f, SAIL.z1]], [0, 1, 0]);
        // 24 DEC (the cloth stall of the sheet): scallops in the stall's colour with a gold hem.
        for (const [z, d, s] of [[SAIL.z0, 0, -1], [SAIL.z1, f, 1]] as const) {
          scallop(t, 'gold', x0, y0 - d + 0.01, x1, y1 - d + 0.01, z, 0.15, 0.32, s);
          scallop(t, c, x0, y0 - d + 0.01, x1, y1 - d + 0.01, z + s * 0.006, 0.1, 0.26, s);
          scallop(t, 'cream', x0, y0 - d + 0.01, x1, y1 - d + 0.01, z - s * 0.006, 0.15, 0.32, s === 1 ? -1 : 1);
        }
      }
      for (const x of [SAIL.x0, SAIL.x1]) for (const z of [SAIL.z0 + 0.04, SAIL.z1 - 0.04]) {
        shell(t, 0.24, 0.2, 0.24, tint('steel', 'silver', 0.45), x, 0, z);
        shell(t, 0.13, 2.96, 0.13, 'oak', x, 0.2, z);
        // A gold tassel on a cord from each post's head.
        if (z > 0.4) {
          const o = x < 1 ? -0.12 : 0.12;
          tube(t, 0.035, 0.085, 0.24, 'gold', x + o, 2.62, z + 0.06, 4);
          boxFaces(t, 0.03, 0.24, 0.03, 'gold', x + o, 2.84, z + 0.06, [0, 1, 4, 5]);
          boxFaces(t, 0.12, 0.04, 0.03, 'oak', x + o / 2, 3.06, z + 0.06, [2, 4, 5]);
        }
      }
      for (const x of [SAIL.x0, SAIL.x1]) box(t, 0.07, 0.07, SAIL.z1 - SAIL.z0, 'oak', x, 2.72, (SAIL.z0 + SAIL.z1) / 2);
    },
    snow(t) {
      for (const k of [2, 3]) {
        const [[x0, y0], [x1, y1]] = [sailAt(k), sailAt(k + 1)];
        poly(t, 'white', [[x0, y0 + 0.02, SAIL.z0], [x1, y1 + 0.02, SAIL.z0], [x1, y1 - 0.02, 0.26], [x0, y0 - 0.02, 0.26]], [0, 1, 0]);
      }
    },
  },
};

/** The look of a roof kind; a plain awning's badges hang on its aprons. */
export function roofLook(kind: RoofKind, shape: AwningShape, cloth: AwningCloth = 'stripe'): RoofLook {
  if (kind !== 'awning') return ROOFS[kind];
  return {
    posts: AWNING_BACK,
    signPost: false,
    front: { y: AWNING_FRONT - 0.2, z: AWNING_EDGE + 0.14, board: false },
    back: { y: awningBackY(shape) - 0.16, z: -0.17, board: false },
    build: (t, c) => awning(t, W, shape, cloth, c),
    snow: (t) => awningSnow(t, W, shape),
  };
}
