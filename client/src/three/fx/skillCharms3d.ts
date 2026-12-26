// SKILL ICONS R2 (ROADMAP L10, 3 Dec): the 92 skill node charms + the hearth. R1 was reverted (critic 5/10: eye x3, boot x4, hourglass x3,
// bag x3, an onion flame). Rule now: EVERY node has its OWN silhouette (one shape per node, the test checks no two skill icons share one)
// in its branch ramp (k.d / k.m / k.l) plus ONE accent colour k.a (the natural colour of its key part: a red plume, a cyan gem, a skin
// tone, an orange flame). Baked like the other charms (fx/iconBake.ts, e2e/tools/icon-bake.mjs). Ids are 'sk_<object>'.
import * as THREE from 'three';
import { C, arc, ca, co, cy, ext, ic, line, rb, sp, star, to, xf, type Part, type Ramp, type Shape, type V3 } from './charmGeo.ts';

type Pt = readonly [number, number];
const A = (k: Ramp): string => k.a ?? C.red;
const PI = Math.PI;
const flatS = (r: number): V3 => [1, 1, r];
/** The top half of a sphere (dome up). */
const dome = (r: number): THREE.BufferGeometry => new THREE.SphereGeometry(r, 24, 12, 0, PI * 2, 0, PI / 2);
const mirror = (pts: readonly Pt[]): Pt[] => pts.map(([x, y]) => [-x, y] as const);
/** Turn a set of parts about z (only for parts without an x / y rotation). */
function rotZ(parts: Part[], a: number): Part[] {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return parts.map((p) => {
    const [x, y, z] = p.p ?? [0, 0, 0];
    const r = p.r ?? [0, 0, 0];
    return { ...p, p: [x * c - y * s, x * s + y * c, z], r: [r[0], r[1], r[2] + a] };
  });
}
/** Turn a set of parts about x (only for parts without a rotation). */
function rotX(parts: Part[], a: number): Part[] {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return parts.map((p) => {
    const [x, y, z] = p.p ?? [0, 0, 0];
    return { ...p, p: [x, y * c - z * s, y * s + z * c], r: [a, 0, 0] };
  });
}

/** Move a set of parts. */
const shift = (parts: Part[], dx: number, dy = 0): Part[] => parts.map((p) => ({ ...p, p: [(p.p?.[0] ?? 0) + dx, (p.p?.[1] ?? 0) + dy, p.p?.[2] ?? 0] }));
/** Mirror a set of parts left-right (x). */
const flipX = (parts: Part[]): Part[] => parts.map((p) => ({ ...p, p: [-(p.p?.[0] ?? 0), p.p?.[1] ?? 0, p.p?.[2] ?? 0], ...(p.r ? { r: [p.r[0], -p.r[1], -p.r[2]] as V3 } : {}) }));

// ---- outlines ----
/** A flame with three tongues (not an onion): wide round foot, tall middle tongue, two side licks. */
const FLAME: readonly Pt[] = [
  [0, -0.55], [0.36, -0.46], [0.55, -0.18], [0.52, 0.16], [0.36, 0.52], [0.26, 0.2], [0.14, 0.42], [0.04, 0.98], [-0.14, 0.5],
  [-0.3, 0.72], [-0.34, 0.3], [-0.5, 0.18], [-0.55, -0.16], [-0.38, -0.45],
];
const ARCH = (w: number, yb: number, ys: number): Pt[] => [[-w, yb], [w, yb], [w, ys], ...arc(0, ys, w, 0, PI, 12), [-w, ys]];
const WING: readonly Pt[] = [[0, 0], [0.18, -0.08], [0.92, 0.16], [0.98, 0.4], [0.72, 0.36], [0.84, 0.6], [0.52, 0.54], [0.6, 0.8], [0.26, 0.64], [0.04, 0.36]];
const HEART: readonly Pt[] = [...arc(-0.36, 0.28, 0.4, -0.75, PI, 12), [0, -0.85], ...arc(0.36, 0.28, 0.4, 0, PI + 0.75, 12)];
const MOON: readonly Pt[] = [...arc(0, 0, 0.85, PI * 0.3, PI * 1.7, 20), ...arc(0.42, 0, 0.7, PI * 1.42, PI * 0.58, 20)];
const FLUKE: readonly Pt[] = [
  [-0.13, -0.7], [0.13, -0.7], [0.11, 0.02], [0.28, 0.18], [0.72, 0.32], [0.9, 0.62], [0.52, 0.5], [0.16, 0.44], [0, 0.3],
  [-0.16, 0.44], [-0.52, 0.5], [-0.9, 0.62], [-0.72, 0.32], [-0.28, 0.18], [-0.11, 0.02],
];
const TORSO: readonly Pt[] = [
  [-0.6, 0.75], [-0.3, 0.8], [0, 0.62], [0.3, 0.8], [0.6, 0.75], [0.7, 0.2], [0.55, -0.45], [0.3, -0.8], [-0.3, -0.8], [-0.55, -0.45], [-0.7, 0.2],
];
const FEATHER: readonly Pt[] = [[0, -1], [0.1, -0.6], [0.38, -0.2], [0.42, 0.3], [0.25, 0.75], [0, 1.0], [-0.2, 0.7], [-0.32, 0.2], [-0.28, -0.3], [-0.08, -0.6]];
const BOLT: readonly Pt[] = [[0.15, 1.0], [-0.5, -0.05], [-0.02, -0.05], [-0.25, -1.0], [0.5, 0.15], [0.02, 0.15], [0.3, 1.0]];
const TAIL: readonly Pt[] = [[-0.15, 0], [0.15, 0], [0.15, -0.9], [0, -0.74], [-0.15, -0.9]];
const SPADE: readonly Pt[] = [[-0.3, 0], [0.3, 0], [0.32, 0.45], [0, 0.95], [-0.32, 0.45]];
const BANNER: readonly Pt[] = [[-0.5, 0.85], [0.6, 0.85], [0.6, -0.7], [0.05, -0.38], [-0.5, -0.7]];
/** The T-head of the pickaxe (same outline as iconCharms3d toolPickaxe; copied, that file imports this one). */
const PICK_HEAD: readonly Pt[] = [
  [-1.08, -0.12], [-0.7, 0.1], [-0.3, 0.24], [0, 0.28], [0.3, 0.24], [0.7, 0.1], [1.08, -0.12],
  [0.66, -0.06], [0.3, -0.12], [0, -0.16], [-0.3, -0.12], [-0.66, -0.06],
];
/** A heater shield: flat-ish top, straight sides, curving to a point at the bottom. */
const SHIELD: readonly Pt[] = [[-0.78, 0.85], [0, 0.95], [0.78, 0.85], [0.78, 0.1], ...arc(-0.62, 0.1, 1.4, 0, -1.11, 10), ...arc(0.62, 0.1, 1.4, PI + 1.11, PI, 10).slice(1)];
const PICK_TIP: readonly Pt[] = [[0.66, 0.1], [1.08, -0.12], [0.64, -0.06]];
/** A round spark (26 Dec, owner's hard rule: no stars, crosses, letters or emblems on a picture; the four-point glints are gone). */
const spark = (c: string, s: number, p: V3): Part => ({ geo: sp(0.12 * s), c, p });

/** A mug at (x, z) (body ramp m, band d, foam l, handle d). */
function mugAt(k: Ramp, x: number, z: number, y = 0, s = 1): Part[] {
  return [
    { geo: cy(0.26 * s, 0.28 * s, 0.6 * s, 20), c: k.m, p: [x, y, z] },
    { geo: cy(0.3 * s, 0.3 * s, 0.08 * s, 20), c: k.d, p: [x, y - 0.18 * s, z] },
    { geo: sp(0.25 * s), c: k.l, p: [x, y + 0.32 * s, z], s: [1, 0.55, 1] },
    { geo: to(0.15 * s, 0.05 * s, PI), c: k.d, p: [x + 0.28 * s, y + 0.02 * s, z], r: [0, 0, -PI / 2] },
  ];
}

export const SKILL_SHAPES: Record<string, Shape> = {
  // ---- hub ----
  sk_hearth: { pose: 'stand', turn: 0.55, parts: (k) => [
    { geo: rb(1.55, 0.26, 0.26, 0.12), c: k.d, p: [0, -0.8, 0.05], r: [0, 0.55, 0] },
    { geo: rb(1.55, 0.26, 0.26, 0.12), c: k.d, p: [0, -0.74, -0.05], r: [0, -0.55, 0] },
    { geo: ext(FLAME, 0.34, 0.08), c: k.m, p: [0, 0.02, 0] },
    { geo: ext(xf(FLAME, 0.66, 0, -0.17), 0.34, 0.06), c: k.l, p: [0, 0.02, 0.12] },
    { geo: ext(xf(FLAME, 0.34, 0, -0.32), 0.3, 0.05), c: A(k), p: [0, 0.02, 0.24] },
    { geo: sp(0.09), c: A(k), p: [0.55, -0.66, 0.3] }, { geo: sp(0.07), c: A(k), p: [-0.5, -0.62, 0.32] },
  ] },

  // ---- tavern ----
  sk_wingshoe: { pose: 'stand', turn: 0.6, parts: (k) => [
    { geo: rb(0.55, 0.55, 0.55, 0.18), c: k.m, p: [-0.32, -0.05, 0] },
    { geo: rb(1.25, 0.4, 0.58, 0.18), c: k.m, p: [0.05, -0.38, 0] },
    { geo: sp(0.29), c: k.m, p: [0.58, -0.38, 0], s: [1, 0.85, 1] },
    { geo: rb(1.45, 0.13, 0.62, 0.06), c: k.d, p: [0.08, -0.62, 0] },
    { geo: rb(0.62, 0.16, 0.62, 0.07), c: k.l, p: [-0.32, 0.24, 0] },
    { geo: ext(xf(mirror(WING), 1.45), 0.12, 0.04), c: A(k), p: [-0.42, 0.08, 0.34] },
    { geo: ext(xf(mirror(WING), 1.2), 0.1, 0.04), c: k.l, p: [-0.42, 0.12, -0.34] },
  ] },
  sk_tray: { pose: 'stand', turn: 0.3, parts: (k) => [
    { geo: cy(1.0, 0.92, 0.1, 32), c: A(k), p: [0, -0.5, 0] },
    { geo: to(0.97, 0.05), c: A(k), p: [0, -0.44, 0], r: [PI / 2, 0, 0] },
    ...mugAt(k, -0.42, 0.2, -0.12), ...mugAt(k, 0.4, 0.25, -0.12), ...mugAt(k, 0, -0.38, -0.12),
  ] },
  sk_stopwatch: { pose: 'face', parts: (k) => [
    { geo: cy(0.8, 0.8, 0.24, 40), c: k.m, r: [PI / 2, 0, 0] },
    { geo: cy(0.64, 0.64, 0.26, 40), c: k.l, r: [PI / 2, 0, 0] },
    { geo: ext([[0, 0], ...arc(0, 0, 0.6, 0.35, 1.25, 8)], 0.04, 0.01), c: A(k), p: [0, 0, 0.14] },
    ...line(0, 0, 0.4, 0.34, 0.05, k.d, 0.19),
    { geo: sp(0.09), c: k.d, p: [0, 0, 0.2] },
    ...[0, 1, 2, 3].map((i): Part => ({ geo: rb(0.06, 0.16, 0.04, 0.02), c: k.d, p: [Math.sin((i * PI) / 2) * 0.5, Math.cos((i * PI) / 2) * 0.5, 0.15], r: [0, 0, (-i * PI) / 2] })),
    { geo: rb(0.26, 0.2, 0.2, 0.06), c: k.d, p: [0, 0.9, 0] },
    { geo: cy(0.13, 0.13, 0.12, 16), c: k.m, p: [0, 1.05, 0] },
    { geo: rb(0.16, 0.2, 0.16, 0.05), c: k.d, p: [0.6, 0.62, 0], r: [0, 0, -0.785] },
  ] },
  sk_settle: { pose: 'stand', turn: 0.25, parts: (k) => [
    { geo: rb(2.2, 0.2, 0.62, 0.07), c: k.m, p: [0, -0.2, 0] },
    { geo: rb(2.2, 0.35, 0.12, 0.05), c: k.m, p: [0, 0.1, -0.27] },
    ...[-0.95, 0.95].flatMap((x) => [-0.2, 0.2].map((z): Part => ({ geo: rb(0.15, 0.45, 0.15, 0.04), c: k.d, p: [x, -0.52, z] }))),
    { geo: rb(1.9, 0.1, 0.1, 0.04), c: k.d, p: [0, -0.55, 0] },
    ...[-0.72, 0, 0.72].map((x): Part => ({ geo: rb(0.64, 0.14, 0.52, 0.07), c: A(k), p: [x, -0.05, 0.02] })),
  ] },
  sk_hourglass: { pose: 'stand', turn: 0.3, parts: (k) => [
    { geo: rb(1.0, 0.16, 0.8, 0.06), c: k.d, p: [0, 0.72, 0] },
    { geo: rb(1.0, 0.16, 0.8, 0.06), c: k.d, p: [0, -0.72, 0] },
    { geo: sp(0.38), c: k.l, p: [0, 0.3, 0], s: [1, 1.05, 1] },
    { geo: sp(0.38), c: k.l, p: [0, -0.3, 0], s: [1, 1.05, 1] },
    { geo: sp(0.33), c: A(k), p: [0, -0.4, 0], s: [1, 0.65, 1] },
    { geo: co(0.18, 0.22, 16), c: A(k), p: [0, 0.18, 0], r: [PI, 0, 0] },
    { geo: cy(0.1, 0.1, 0.3, 10), c: k.l },
    { geo: cy(0.06, 0.06, 1.3, 8), c: k.m, p: [0.44, 0, 0] }, { geo: cy(0.06, 0.06, 1.3, 8), c: k.m, p: [-0.44, 0, 0] },
  ] },
  sk_keg: { pose: 'stand', turn: 0.5, parts: (k) => [
    { geo: cy(0.55, 0.55, 1.3, 28), c: k.m, r: [0, 0, PI / 2] },
    { geo: cy(0.63, 0.63, 0.7, 28), c: k.m, r: [0, 0, PI / 2] },
    { geo: to(0.6, 0.055), c: A(k), p: [0.42, 0, 0], r: [0, PI / 2, 0] },
    { geo: to(0.6, 0.055), c: A(k), p: [-0.42, 0, 0], r: [0, PI / 2, 0] },
    { geo: cy(0.48, 0.48, 0.03, 28), c: k.l, p: [0.66, 0, 0], r: [0, 0, PI / 2] },
    { geo: cy(0.08, 0.08, 0.3, 10), c: k.d, p: [0.8, -0.15, 0], r: [0, 0, PI / 2] },
    { geo: sp(0.1), c: k.d, p: [0.95, -0.15, 0] },
    { geo: rb(0.25, 0.35, 1.05, 0.06), c: k.d, p: [0.38, -0.58, 0] },
    { geo: rb(0.25, 0.35, 1.05, 0.06), c: k.d, p: [-0.38, -0.58, 0] },
  ] },
  sk_pitcher: { pose: 'stand', turn: 0.15, parts: (k) => [
    ...rotZ([
      { geo: sp(0.5), c: A(k), p: [0, -0.1, 0], s: [1, 1.1, 1] },
      { geo: cy(0.3, 0.42, 0.4, 20), c: A(k), p: [0, 0.45, 0] },
      { geo: cy(0.34, 0.34, 0.08, 20), c: k.d, p: [0, 0.66, 0] },
      { geo: co(0.14, 0.35, 12), c: A(k), p: [0.36, 0.62, 0], r: [0, 0, -1.0] },
      { geo: to(0.28, 0.07, PI), c: k.d, p: [-0.42, 0.2, 0], r: [0, 0, PI / 2] },
    ], -0.6),
    { geo: ca(0.09, 0.55), c: k.m, p: [0.85, -0.05, 0] },
    ...mugAt(k, 0.85, 0, -0.72, 1.15),
  ] },
  sk_door: { pose: 'stand', turn: 0.55, parts: (k) => {
    const th = 0.7;
    const hx = -0.55;
    const leaf = (y: number, h: number, c: string, dz = 0): Part => ({ geo: rb(0.92, h, 0.1 + dz, 0.04), c, p: [hx + 0.46 * Math.cos(th), y, 0.12 + 0.46 * Math.sin(th)], r: [0, -th, 0] });
    return [
      { geo: ext(ARCH(0.75, -0.95, 0.2), 0.25), c: k.d, p: [0, 0, -0.05] },
      { geo: ext(ARCH(0.55, -0.95, 0.2), 0.06), c: A(k), p: [0, 0, 0.1] },
      leaf(-0.2, 1.45, k.m), leaf(0.2, 0.09, k.d, 0.04), leaf(-0.55, 0.09, k.d, 0.04),
      { geo: rb(1.7, 0.14, 0.5, 0.05), c: k.l, p: [0, -1.02, 0.15] },
    ];
  } },
  sk_tipjar: { pose: 'stand', turn: 0.4, parts: (k) => [
    { geo: cy(0.5, 0.48, 0.9, 28), c: k.l, p: [0, -0.25, 0] },
    { geo: cy(0.505, 0.495, 0.3, 28), c: k.m, p: [0, -0.28, 0] },
    { geo: sp(0.5), c: k.l, p: [0, 0.2, 0], s: [1, 0.4, 1] },
    { geo: to(0.32, 0.07), c: k.d, p: [0, 0.33, 0], r: [PI / 2, 0, 0] },
    { geo: cy(0.25, 0.25, 0.06, 20), c: k.m, p: [-0.12, 0.45, 0.05], r: [0.5, 0, 0.3] },
    { geo: cy(0.25, 0.25, 0.06, 20), c: k.m, p: [0.15, 0.48, -0.05], r: [-0.3, 0, -0.4] },
    { geo: cy(0.17, 0.3, 0.14, 8), c: A(k), p: [0.02, 0.86, 0.08], flat: true },
    { geo: co(0.3, 0.32, 8), c: A(k), p: [0.02, 0.63, 0.08], r: [PI, 0, 0], flat: true },
  ] },
  sk_crowd: { pose: 'stand', turn: 0.2, parts: (k) => [
    ...([[-0.62, 0.1, -0.3, k.d], [0.62, 0.0, -0.25, k.d], [0, -0.15, 0.15, k.m]] as const).flatMap(([x, y, z, c]): Part[] => [
      { geo: dome(0.55), c, p: [x, y - 0.45, z], s: [1.15, 0.9, 0.8] },
      { geo: sp(0.37), c: k.l, p: [x, y + 0.27, z] },
      { geo: to(0.24, 0.08), c: A(k), p: [x, y - 0.06, z], r: [PI / 2, 0, 0] },
      { geo: sp(0.06), c: k.d, p: [x - 0.12, y + 0.3, z + 0.33] }, { geo: sp(0.06), c: k.d, p: [x + 0.12, y + 0.3, z + 0.33] },
    ]),
    { geo: rb(2.3, 0.22, 0.55, 0.07), c: k.d, p: [0, -0.5, 0.55] },
  ] },
  sk_candle: { pose: 'stand', turn: 0.4, parts: (k) => [
    { geo: cy(0.62, 0.52, 0.12, 28), c: k.d, p: [0, -0.78, 0] },
    { geo: to(0.18, 0.06), c: k.d, p: [0.66, -0.7, 0] },
    { geo: cy(0.27, 0.27, 1.0, 20), c: k.l, p: [0, -0.22, 0] },
    { geo: ca(0.07, 0.2), c: k.l, p: [0.2, 0.1, 0.12] },
    { geo: cy(0.025, 0.025, 0.14, 6), c: k.d, p: [0, 0.34, 0] },
    { geo: ext(xf(FLAME, 0.45), 0.16, 0.04), c: A(k), p: [0, 0.68, 0] },
    { geo: ext(xf(FLAME, 0.22, 0, -0.07), 0.16, 0.03), c: k.m, p: [0, 0.66, 0.07] },
  ] },
  sk_crown: { pose: 'stand', parts: (k) => [
    { geo: cy(0.62, 0.62, 0.45, 28), c: k.m, p: [0, -0.2, 0] },
    ...[0, 1, 2, 3, 4].flatMap((i): Part[] => {
      const a = (i / 5) * PI * 2 + 0.3;
      return [
        { geo: co(0.18, 0.45, 12), c: k.m, p: [Math.cos(a) * 0.55, 0.22, Math.sin(a) * 0.55] },
        { geo: sp(0.09), c: k.l, p: [Math.cos(a) * 0.55, 0.47, Math.sin(a) * 0.55] },
      ];
    }),
    { geo: to(0.63, 0.06), c: k.d, p: [0, -0.38, 0], r: [PI / 2, 0, 0] },
    { geo: sp(0.13), c: A(k), p: [0.44, -0.18, 0.44], s: [1, 1, 0.6] },
    { geo: sp(0.11), c: A(k), p: [-0.12, -0.18, 0.61], s: [1, 1, 0.6] },
    { geo: sp(0.11), c: A(k), p: [0.61, -0.18, -0.12], s: [0.6, 1, 1] },
  ] },

  // ---- kitchen ----
  sk_saucepan: { pose: 'stand', turn: 0.15, parts: (k) => [
    { geo: cy(0.6, 0.55, 0.32, 28), c: k.m, p: [0.3, -0.2, 0] },
    { geo: to(0.6, 0.05), c: k.d, p: [0.3, -0.04, 0], r: [PI / 2, 0, 0] },
    { geo: cy(0.55, 0.55, 0.02, 28), c: k.l, p: [0.3, -0.06, 0] },
    { geo: rb(1.25, 0.14, 0.2, 0.07), c: k.d, p: [-0.92, -0.06, 0] },
    { geo: to(0.08, 0.035), c: k.d, p: [-1.5, -0.06, 0] },
    { geo: sp(0.12), c: k.l, p: [0.45, 0.0, 0.12] }, { geo: sp(0.08), c: k.l, p: [0.12, -0.02, -0.1] },
    { geo: ca(0.07, 0.25), c: k.l, p: [0.35, 0.35, 0], r: [0, 0, 0.25] },
    ...[0, 0.3, 0.6].map((x): Part => ({ geo: co(0.15, 0.38, 12), c: A(k), p: [x, -0.55, 0.12] })),
  ] },
  // ICONS R12 (red round berries read as a raspberry): a TEARDROP cone of flat green SHINGLES tipped outward-down like a real hop (the
  // accent is the bract colour), cream bract tips, a kitchen-red stem tag and a wide green leaf.
  sk_hopcone: { pose: 'stand', turn: 0.3, parts: (k) => [
    { geo: sp(0.34), c: A(k), p: [0, 0.05, 0], s: [1, 1.5, 1] },
    ...[0, 1, 2, 3].flatMap((row): Part[] => {
      const n = [6, 6, 5, 4][row]!;
      const r = [0.36, 0.4, 0.32, 0.2][row]!;
      const y = 0.5 - row * 0.3;
      return Array.from({ length: n }, (_, i): Part => {
        const a = (i / n) * PI * 2 + row * 0.5;
        return { geo: sp(0.25 - row * 0.03), c: (i + row) % 3 === 0 ? k.l : A(k), p: [Math.cos(a) * r, y, Math.sin(a) * r], s: [1, 0.32, 0.85], r: [0, -a, -0.75] };
      });
    }),
    { geo: co(0.12, 0.22, 10), c: A(k), p: [0, -0.68, 0], r: [PI, 0, 0] },
    { geo: cy(0.05, 0.06, 0.32, 8), c: k.d, p: [0, 0.82, 0] },
    { geo: rb(0.22, 0.12, 0.08, 0.03), c: k.m, p: [0.1, 0.86, 0.08] },
    { geo: sp(0.3), c: A(k), p: [0.36, 0.86, 0.05], s: [1.3, 0.25, 0.75], r: [0, 0, -0.35] },
  ] },
  sk_heapbowl: { pose: 'stand', parts: (k) => [
    { geo: cy(0.85, 0.48, 0.55, 28), c: k.m, p: [0, -0.4, 0] },
    { geo: to(0.84, 0.08), c: k.d, p: [0, -0.13, 0], r: [PI / 2, 0, 0] },
    { geo: rb(0.6, 0.12, 0.6, 0.05), c: k.d, p: [0, -0.72, 0] },
    { geo: sp(0.7), c: A(k), p: [0, -0.1, 0], s: [1.05, 0.75, 1.05] },
    { geo: sp(0.2), c: k.l, p: [-0.22, 0.32, 0.15] }, { geo: sp(0.18), c: k.l, p: [0.25, 0.28, 0.1] }, { geo: sp(0.16), c: k.l, p: [0.02, 0.42, -0.1] },
    { geo: ca(0.07, 0.25), c: k.l, p: [-0.1, 0.8, 0], r: [0, 0, 0.3] }, { geo: ca(0.06, 0.2), c: k.l, p: [0.2, 0.78, 0], r: [0, 0, -0.3] },
  ] },
  sk_ham: { pose: 'face', parts: (k) => [
    { geo: sp(0.6), c: A(k), p: [0.28, 0.28, 0], s: [1.15, 1, 0.75], r: [0, 0, 0.785] },
    { geo: sp(0.36), c: A(k), p: [-0.06, -0.06, 0], s: [1, 1, 0.7] },
    ...[-0.12, 0.12].map((d): Part => ({ geo: rb(0.55, 0.06, 0.05, 0.02), c: k.d, p: [0.3 + d, 0.3 - d, 0.42], r: [0, 0, -0.785] })),
    { geo: sp(0.16), c: k.l, p: [0.1, 0.55, 0.34], s: [1, 0.6, 0.3] },
    { geo: rb(0.24, 0.7, 0.24, 0.11), c: k.l, p: [-0.45, -0.45, 0], r: [0, 0, 0.785] },
    { geo: cy(0.2, 0.22, 0.18, 16), c: k.m, p: [-0.28, -0.28, 0], r: [0, 0, 0.785] },
    { geo: sp(0.2), c: k.l, p: [-0.84, -0.64, 0] }, { geo: sp(0.2), c: k.l, p: [-0.64, -0.84, 0] },
  ] },
  sk_mugs2: { pose: 'stand', turn: 0.2, parts: (k) => [
    ...shift(rotZ(flipX(mugAt(k, 0, 0, 0, 1.25)), -0.35), -0.5),
    ...shift(rotZ(mugAt(k, 0, 0, 0, 1.25), 0.35), 0.5),
    { geo: sp(0.09), c: A(k), p: [0, 0.72, 0.1] }, { geo: sp(0.07), c: A(k), p: [0.16, 0.88, 0] }, { geo: sp(0.07), c: A(k), p: [-0.15, 0.9, 0.05] },
  ] },
  sk_jar: { pose: 'stand', turn: 0.4, parts: (k) => [
    { geo: cy(0.5, 0.5, 0.85, 28), c: A(k), p: [0, -0.3, 0] },
    { geo: sp(0.5), c: A(k), p: [0, 0.12, 0], s: [1, 0.3, 1] },
    { geo: cy(0.36, 0.36, 0.14, 24), c: k.l, p: [0, 0.22, 0] },
    { geo: sp(0.5), c: k.m, p: [0, 0.34, 0], s: [1, 0.32, 1] },
    { geo: to(0.39, 0.04), c: k.d, p: [0, 0.27, 0], r: [PI / 2, 0, 0] },
    { geo: rb(0.55, 0.32, 0.05, 0.02), c: k.l, p: [0, -0.32, 0.49] },
  ] },
  sk_ladle: { pose: 'stand', turn: 0.3, parts: (k) => [
    { geo: new THREE.SphereGeometry(0.55, 24, 12, 0, PI * 2, PI / 2, PI / 2), c: k.m, p: [0.1, -0.25, 0] },
    { geo: to(0.55, 0.05), c: k.d, p: [0.1, -0.25, 0], r: [PI / 2, 0, 0] },
    { geo: cy(0.52, 0.52, 0.02, 24), c: A(k), p: [0.1, -0.27, 0] },
    { geo: cy(0.07, 0.07, 1.25, 10), c: k.d, p: [-0.62, 0.3, 0], r: [0, 0, 0.6] },
    { geo: to(0.12, 0.045, PI), c: k.d, p: [-1.05, 0.85, 0], r: [0, 0, 0.6] },
    { geo: ca(0.07, 0.25), c: k.l, p: [0.05, 0.22, 0], r: [0, 0, 0.3] }, { geo: ca(0.06, 0.2), c: k.l, p: [0.35, 0.18, 0], r: [0, 0, -0.3] },
  ] },
  sk_winerack: { pose: 'stand', turn: 0.45, parts: (k) => [
    { geo: rb(0.12, 1.25, 0.7, 0.04), c: k.d, p: [-0.76, 0, 0] },
    { geo: rb(0.12, 1.25, 0.7, 0.04), c: k.d, p: [0.76, 0, 0] },
    ...[-0.6, -0.04, 0.52].map((y): Part => ({ geo: rb(1.5, 0.1, 0.7, 0.03), c: k.m, p: [0, y, 0] })),
    ...[-0.32, 0.24].flatMap((y) => [-0.4, 0, 0.4].flatMap((x): Part[] => [
      { geo: cy(0.17, 0.17, 0.6, 16), c: A(k), p: [x, y, 0], r: [PI / 2, 0, 0] },
      { geo: cy(0.07, 0.07, 0.2, 10), c: A(k), p: [x, y, 0.38], r: [PI / 2, 0, 0] },
      { geo: cy(0.075, 0.075, 0.06, 10), c: k.l, p: [x, y, 0.5], r: [PI / 2, 0, 0] },
    ])),
  ] },
  sk_cheese: { pose: 'stand', turn: 0.4, parts: (k) => [
    { geo: cy(0.72, 0.72, 0.45, 32), c: k.m, p: [-0.2, -0.32, -0.1] },
    { geo: cy(0.4, 0.4, 0.02, 24), c: k.l, p: [-0.2, -0.09, -0.1] },
    { geo: ext([[0, 0], [0.8, -0.28], [0.8, 0.28]], 0.42, 0.04), c: A(k), p: [0.32, -0.32, 0.55], r: [-PI / 2, 0, -0.5] },
    { geo: sp(0.07), c: k.d, p: [0.62, -0.1, 0.38], s: [1, 0.4, 1] }, { geo: sp(0.05), c: k.d, p: [0.78, -0.1, 0.62], s: [1, 0.4, 1] },
    { geo: sp(0.06), c: k.d, p: [0.8, -0.32, 0.86], s: [1, 1, 0.5] },
  ] },
  sk_twinbarrel: { pose: 'stand', parts: (k) => [
    ...[-0.55, 0.55].flatMap((x): Part[] => [
      { geo: cy(0.42, 0.42, 1.0, 22), c: k.m, p: [x, 0, x * -0.3] },
      { geo: to(0.43, 0.05), c: A(k), p: [x, 0.25, x * -0.3], r: [PI / 2, 0, 0] },
      { geo: to(0.43, 0.05), c: A(k), p: [x, -0.25, x * -0.3], r: [PI / 2, 0, 0] },
      { geo: cy(0.36, 0.36, 0.02, 22), c: k.l, p: [x, 0.51, x * -0.3] },
    ]),
    { geo: rb(1.9, 0.14, 0.6, 0.05), c: k.d, p: [0, -0.56, 0] },
  ] },
  sk_stove: { pose: 'stand', turn: 0.45, parts: (k) => [
    { geo: rb(1.1, 0.85, 0.8, 0.1), c: k.m, p: [0, -0.2, 0] },
    { geo: rb(1.22, 0.12, 0.9, 0.05), c: k.d, p: [0, 0.27, 0] },
    { geo: rb(0.6, 0.42, 0.06, 0.05), c: k.d, p: [0, -0.22, 0.41] },
    { geo: rb(0.44, 0.24, 0.06, 0.04), c: A(k), p: [0, -0.24, 0.44] },
    ...[[-0.45, -0.3], [0.45, -0.3], [-0.45, 0.3], [0.45, 0.3]].map(([x, z]): Part => ({ geo: rb(0.14, 0.24, 0.14, 0.04), c: k.d, p: [x!, -0.72, z!] })),
    { geo: cy(0.14, 0.14, 0.85, 14), c: k.d, p: [-0.35, 0.72, -0.2] },
    { geo: cy(0.2, 0.2, 0.08, 14), c: k.d, p: [-0.35, 1.15, -0.2] },
    { geo: cy(0.3, 0.26, 0.3, 20), c: k.l, p: [0.22, 0.48, 0.08] },
  ] },
  sk_chefhat: { pose: 'stand', parts: (k) => [
    { geo: cy(0.5, 0.5, 0.45, 24), c: k.m, p: [0, -0.35, 0] },
    { geo: sp(0.4), c: k.l, p: [-0.3, 0.2, 0] }, { geo: sp(0.45), c: k.l, p: [0.15, 0.32, 0] }, { geo: sp(0.38), c: k.l, p: [0, 0.2, 0.3] },
    { geo: to(0.5, 0.06), c: k.d, p: [0, -0.55, 0], r: [PI / 2, 0, 0] },
    { geo: to(0.5, 0.05), c: A(k), p: [0, -0.2, 0], r: [PI / 2, 0, 0] },
  ] },

  // ---- farm ----
  sk_wateringcan: { pose: 'stand', turn: 0.2, parts: (k) => [
    { geo: cy(0.5, 0.55, 0.75, 24), c: k.m, p: [-0.1, -0.25, 0] },
    { geo: cy(0.56, 0.56, 0.08, 24), c: k.d, p: [-0.1, -0.6, 0] },
    { geo: sp(0.5), c: k.m, p: [-0.1, 0.12, 0], s: [1, 0.35, 1] },
    { geo: cy(0.06, 0.1, 1.0, 10), c: k.m, p: [0.55, 0.05, 0], r: [0, 0, -0.9] },
    { geo: cy(0.18, 0.08, 0.15, 14), c: k.d, p: [0.97, 0.38, 0], r: [0, 0, -0.9] },
    { geo: to(0.36, 0.07, PI), c: k.d, p: [-0.15, 0.2, 0] },
    ...([[1.18, 0.14], [1.06, -0.12], [1.3, -0.08], [1.2, -0.36]] as const).map(([x, y]): Part => ({ geo: sp(0.075), c: A(k), p: [x, y, 0], s: [1, 1.4, 1] })),
  ] },
  sk_seedpacket: { pose: 'face', parts: (k) => [
    { geo: rb(1.0, 1.3, 0.12, 0.04), c: k.l },
    { geo: rb(1.04, 0.28, 0.15, 0.04), c: k.m, p: [0, 0.55, 0] },
    { geo: sp(0.28), c: A(k), p: [0, -0.08, 0.07], s: flatS(0.3) },
    { geo: sp(0.13), c: k.m, p: [0.14, 0.22, 0.08], s: [1.4, 0.6, 0.3], r: [0, 0, 0.5] },
    { geo: rb(0.6, 0.06, 0.03, 0.01), c: k.d, p: [0, -0.48, 0.07] },
    ...([[0.62, -0.62], [0.78, -0.4], [0.5, -0.82]] as const).map(([x, y], i): Part => ({ geo: sp(0.09), c: k.d, p: [x, y, 0.1], s: [0.8, 1.2, 0.6], r: [0, 0, i] })),
  ] },
  // SKILL ICONS R3 (owner 4 Dec): the old fist (a sand block with a green stick across) read as a hot dog in a bun. Now a FRONT-ON
  // fist: four knuckles in a row, the thumb folded across them, a green sleeve cuff, and three short cream knock lines above it (a punch).
  sk_fist: { pose: 'face', parts: (k) => [
    ...[-0.62, 0, 0.62].map((a): Part => ({ geo: rb(0.13, 0.34, 0.12, 0.05), c: k.l, p: [-Math.sin(a) * 1.05, 0.02 + Math.cos(a) * 1.05, 0], r: [0, 0, a] })),
    { geo: rb(1.04, 0.78, 0.6, 0.26), c: A(k), p: [0, -0.02, 0] },
    ...[-0.39, -0.13, 0.13, 0.39].map((x, i): Part => ({ geo: rb(0.25, 0.42, 0.62, 0.12), c: A(k), p: [x, 0.34 - (i === 0 || i === 3 ? 0.04 : 0), 0.06] })),
    ...[-0.26, 0, 0.26].map((x): Part => ({ geo: rb(0.025, 0.3, 0.05, 0.01), c: k.d, p: [x, 0.36, 0.38] })),
    { geo: rb(0.66, 0.24, 0.3, 0.11), c: A(k), p: [-0.1, -0.12, 0.34], r: [0, 0, 0.12] },
    { geo: rb(0.84, 0.34, 0.66, 0.14), c: k.m, p: [0, -0.6, 0] },
    { geo: rb(0.9, 0.1, 0.7, 0.04), c: k.d, p: [0, -0.44, 0] },
  ] },
  sk_sheaf: { pose: 'stand', turn: 0.3, parts: (k) => [
    ...[-0.42, -0.24, -0.08, 0.08, 0.24, 0.42, 0].flatMap((a, i): Part[] => {
      const z = i === 6 ? 0.12 : (i % 2 ? -0.08 : 0.06);
      const tx = -Math.sin(a) * 0.72;
      const ty = -0.15 + Math.cos(a) * 0.72;
      return [
        { geo: cy(0.06, 0.06, 1.45, 6), c: k.m, p: [0, -0.15, z], r: [0, 0, a] },
        { geo: sp(0.16), c: A(k), p: [tx * 1.05, ty + 0.1, z], s: [0.85, 1.9, 0.85], r: [0, 0, a] },
      ];
    }),
    { geo: cy(0.17, 0.17, 0.14, 16), c: k.l, p: [0, -0.15, 0] },
  ] },
  sk_splice: { pose: 'face', parts: (k) => [
    { geo: sp(0.44), c: k.m, p: [-0.4, -0.2, 0], s: [0.72, 1.05, 0.5], r: [0, 0, 0.45] },
    { geo: sp(0.44), c: k.m, p: [0.4, -0.2, 0], s: [0.72, 1.05, 0.5], r: [0, 0, -0.45] },
    { geo: rb(0.05, 0.6, 0.05, 0.02), c: k.d, p: [-0.4, -0.2, 0.2], r: [0, 0, 0.45] },
    { geo: rb(0.05, 0.6, 0.05, 0.02), c: k.d, p: [0.4, -0.2, 0.2], r: [0, 0, -0.45] },
    { geo: sp(0.15), c: k.l, p: [-0.5, 0.02, 0.15], s: [0.7, 1, 0.4] },
    // the new shoot the two seeds make together
    { geo: rb(0.09, 0.7, 0.09, 0.03), c: k.d, p: [0, 0.3, 0] },
    { geo: sp(0.24), c: A(k), p: [-0.2, 0.72, 0.05], s: [1.1, 0.6, 0.4], r: [0, 0, -0.6] },
    { geo: sp(0.24), c: A(k), p: [0.2, 0.72, 0.05], s: [1.1, 0.6, 0.4], r: [0, 0, 0.6] },
  ] },
  sk_rake: { pose: 'face', parts: (k) => [
    ...line(-0.85, -0.85, 0.45, 0.45, 0.15, k.d),
    { geo: rb(1.15, 0.3, 0.26, 0.1), c: k.m, p: [0.55, 0.55, 0], r: [0, 0, -0.785] },
    ...[-0.42, -0.21, 0, 0.21, 0.42].map((t): Part => ({ geo: rb(0.14, 0.36, 0.14, 0.05), c: A(k), p: [0.55 + 0.707 * t + 0.2, 0.55 - 0.707 * t + 0.2, 0], r: [0, 0, -0.785] })),
  ] },
  sk_clover: { pose: 'face', parts: (k) => [
    ...[0, 1, 2, 3].map((i): Part => {
      const a = (i / 4) * PI * 2 + PI / 4;
      return { geo: ext(xf(HEART, 0.42), 0.12, 0.06), c: i === 1 ? k.l : k.m, p: [Math.cos(a) * 0.36, Math.sin(a) * 0.36 + 0.12, 0], r: [0, 0, a - PI / 2] };
    }),
    { geo: rb(0.1, 0.7, 0.1, 0.04), c: k.d, p: [0.12, -0.6, 0], r: [0, 0, 0.3] },
  ] },
  sk_leafbook: { pose: 'stand', turn: 0.5, parts: (k) => [
    { geo: rb(1.0, 1.3, 0.36, 0.07), c: k.m },
    { geo: rb(0.9, 1.18, 0.3, 0.03), c: k.l, p: [0.08, 0, 0] },
    { geo: rb(0.18, 1.34, 0.4, 0.07), c: k.d, p: [-0.46, 0, 0] },
    // 26 Dec: a brass clasp instead of the leaf mark on the cover
    { geo: rb(0.4, 0.16, 0.42, 0.04), c: A(k), p: [0.36, 0.08, 0.01] },
    { geo: rb(0.12, 0.4, 0.04, 0.02), c: k.d, p: [0.25, -0.75, 0.1] },
  ] },
  sk_picketfence: { pose: 'stand', parts: (k) => [
    { geo: sp(0.9), c: k.m, p: [0, -0.7, 0], s: [1.15, 0.22, 0.7] },
    ...[-0.6, -0.2, 0.2, 0.6].flatMap((x): Part[] => [
      { geo: rb(0.22, 1.0, 0.14, 0.05), c: k.l, p: [x, 0, 0] },
      { geo: co(0.16, 0.24, 4), c: k.l, p: [x, 0.6, 0], r: [0, PI / 4, 0], flat: true },
    ]),
    { geo: rb(1.6, 0.14, 0.1, 0.04), c: k.d, p: [0, 0.22, -0.1] },
    { geo: rb(1.6, 0.14, 0.1, 0.04), c: k.d, p: [0, -0.25, -0.1] },
    ...([[-0.4, 0.3], [0.05, 0.38], [0.45, 0.3]] as const).flatMap(([x, z]): Part[] => [
      { geo: sp(0.14), c: A(k), p: [x, -0.42, z] },
      { geo: sp(0.12), c: k.m, p: [x + 0.12, -0.55, z], s: [1.3, 0.6, 0.8] },
    ]),
  ] },
  sk_appletree: { pose: 'stand', parts: (k) => [
    { geo: rb(0.26, 0.7, 0.26, 0.08), c: k.d, p: [0, -0.62, 0] },
    { geo: sp(0.55), c: k.m, p: [-0.25, 0.1, 0] }, { geo: sp(0.55), c: k.m, p: [0.28, 0.05, 0.1] }, { geo: sp(0.55), c: k.m, p: [0, 0.45, 0.05] },
    { geo: sp(0.42), c: k.d, p: [0.05, 0.2, -0.35] },
    ...([[0.25, 0.25, 0.55], [-0.3, 0.1, 0.5], [0.05, 0.55, 0.5], [0.55, 0.0, 0.3]] as const).map(([x, y, z]): Part => ({ geo: sp(0.12), c: A(k), p: [x, y, z] })),
  ] },
  sk_flower: { pose: 'face', parts: (k) => [
    ...[0, 1, 2, 3, 4].map((i): Part => {
      const a = (i / 5) * PI * 2 + PI / 2;
      return { geo: sp(0.3), c: A(k), p: [Math.cos(a) * 0.38, Math.sin(a) * 0.38 + 0.25, 0], s: flatS(0.4) };
    }),
    { geo: sp(0.22), c: k.l, p: [0, 0.25, 0.1], s: flatS(0.6) },
    { geo: rb(0.1, 0.8, 0.1, 0.04), c: k.d, p: [0, -0.55, 0] },
    { geo: sp(0.22), c: k.m, p: [0.24, -0.58, 0], s: [1.5, 0.6, 0.5], r: [0, 0, 0.4] },
    { geo: sp(0.2), c: k.m, p: [-0.22, -0.42, 0], s: [1.5, 0.6, 0.5], r: [0, 0, -0.4] },
  ] },
  sk_moonfield: { pose: 'face', parts: (k) => [
    { geo: ext([...arc(0, -1.6, 1.6, 0.35, PI - 0.35, 20)], 0.3, 0.06), c: k.m, p: [0, 0, 0] },
    { geo: ext([...arc(0, -1.7, 1.2, 0.5, PI - 0.5, 14)], 0.3, 0.05), c: k.d, p: [-0.7, -0.05, -0.1] },
    { geo: ext(xf(MOON, 0.78), 0.16, 0.06), c: A(k), p: [0.25, 0.4, 0.05] },
    
  ] },
  sk_bobber: { pose: 'stand', parts: (k) => [
    { geo: cy(1.0, 1.0, 0.04, 32), c: k.m, p: [0, -0.3, 0] },
    { geo: to(0.68, 0.035), c: k.l, p: [0, -0.27, 0], r: [PI / 2, 0, 0] },
    { geo: to(0.9, 0.03), c: k.l, p: [0, -0.27, 0], r: [PI / 2, 0, 0] },
    { geo: sp(0.42), c: k.l, p: [0, -0.05, 0] },
    { geo: dome(0.43), c: A(k), p: [0, -0.03, 0] },
    { geo: cy(0.045, 0.045, 0.5, 8), c: k.d, p: [0, 0.6, 0] },
    { geo: sp(0.08), c: A(k), p: [0, 0.86, 0] },
  ] },
  sk_tacklebox: { pose: 'stand', turn: 0.45, parts: (k) => [
    { geo: rb(1.3, 0.55, 0.75, 0.08), c: k.m, p: [0, -0.4, 0] },
    { geo: rb(1.3, 0.75, 0.08, 0.04), c: k.d, p: [0, 0.22, -0.42], r: [-0.25, 0, 0] },
    { geo: to(0.2, 0.045, PI), c: k.d, p: [0, 0.62, -0.5] },
    { geo: rb(1.2, 0.12, 0.62, 0.04), c: k.l, p: [0, -0.06, 0.06] },
    ...[-0.4, 0, 0.4].map((x, i): Part => ({ geo: sp(0.12), c: A(k), p: [x, 0.06, 0.08 + (i % 2) * 0.12], s: [1.7, 0.8, 0.8], r: [0, i * 0.6, 0] })),
    { geo: rb(0.3, 0.1, 0.06, 0.03), c: k.d, p: [0, -0.35, 0.39] },
  ] },
  sk_reel: { pose: 'face', parts: (k) => [
    { geo: cy(0.7, 0.7, 0.3, 32), c: k.m, r: [PI / 2, 0, 0] },
    { geo: cy(0.42, 0.42, 0.34, 24), c: k.l, r: [PI / 2, 0, 0] },
    { geo: cy(0.14, 0.14, 0.4, 12), c: k.d, r: [PI / 2, 0, 0] },
    { geo: rb(0.18, 0.6, 0.14, 0.06), c: k.d, p: [0.35, -0.35, 0.25], r: [0, 0, 0.8] },
    { geo: sp(0.16), c: A(k), p: [0.57, -0.57, 0.3] },
    { geo: rb(0.9, 0.2, 0.2, 0.08), c: k.d, p: [0, 0.78, -0.05] },
  ] },
  sk_longline: { pose: 'face', parts: (k) => [
    ...line(-0.85, -0.85, 0.5, 0.88, 0.09, k.m),
    ...line(-0.85, -0.85, -0.55, -0.47, 0.14, k.d),
    { geo: cy(0.2, 0.2, 0.16, 16), c: k.d, p: [-0.45, -0.55, 0.12], r: [PI / 2, 0, 0] },
    ...line(0.5, 0.88, 0.92, 0.66, 0.045, k.l), ...line(0.92, 0.66, 1.1, 0.2, 0.045, k.l), ...line(1.1, 0.2, 1.12, -0.28, 0.045, k.l),
    { geo: dome(0.19), c: A(k), p: [1.12, -0.42, 0] }, { geo: sp(0.18), c: k.l, p: [1.12, -0.44, 0], s: [1, 0.8, 1] },
  ] },
  sk_baitcan: { pose: 'stand', turn: 0.4, parts: (k) => [
    { geo: cy(0.5, 0.5, 0.75, 28), c: k.m, p: [0, -0.4, 0] },
    { geo: cy(0.505, 0.505, 0.32, 28), c: k.l, p: [0, -0.42, 0] },
    { geo: to(0.5, 0.04), c: k.d, p: [0, -0.03, 0], r: [PI / 2, 0, 0] },
    { geo: cy(0.46, 0.46, 0.02, 24), c: k.d, p: [0, -0.04, 0] },
    { geo: to(0.18, 0.075, PI * 1.2), c: A(k), p: [0.12, 0.08, 0.1], r: [0, 0.3, 0.2] },
    { geo: to(0.15, 0.07, PI), c: A(k), p: [-0.2, 0.06, -0.05], r: [0, -0.4, 0.1] },
    { geo: ca(0.07, 0.35), c: A(k), p: [0.1, 0.32, -0.12], r: [0, 0, -0.5] },
    { geo: sp(0.08), c: A(k), p: [0.2, 0.5, -0.12] },
  ] },
  sk_hand: { pose: 'face', parts: (k) => [
    { geo: rb(0.8, 0.75, 0.26, 0.22), c: A(k), p: [0, -0.15, 0] },
    ...([[-0.28, 0.42, 0.36], [-0.09, 0.5, 0.46], [0.1, 0.48, 0.44], [0.28, 0.4, 0.34]] as const).map(([x, y, l]): Part => ({ geo: ca(0.1, l), c: A(k), p: [x, y, 0] })),
    { geo: ca(0.11, 0.34), c: A(k), p: [-0.52, -0.05, 0], r: [0, 0, 0.7] },
    { geo: rb(0.86, 0.3, 0.32, 0.1), c: k.m, p: [0, -0.68, 0] },
    { geo: rb(0.88, 0.07, 0.34, 0.03), c: k.d, p: [0, -0.55, 0] },
    { geo: sp(0.3), c: k.m, p: [0.05, -0.12, 0.22], s: [1.25, 0.6, 0.45] },
    { geo: co(0.18, 0.24, 3), c: k.d, p: [0.48, -0.12, 0.22], r: [0, 0, PI / 2], s: [1, 1, 0.4] },
    { geo: sp(0.05), c: k.d, p: [-0.2, -0.06, 0.36] },
  ] },
  sk_eye: { pose: 'face', parts: (k) => [
    { geo: sp(0.85), c: k.l, s: [1, 0.55, 0.3] },
    { geo: sp(0.4), c: k.m, p: [0, 0, 0.12], s: [1, 1, 0.4] },
    { geo: sp(0.2), c: k.d, p: [0, 0, 0.26], s: [1, 1, 0.4] },
    { geo: to(0.86, 0.07, PI), c: k.d, p: [0, -0.08, 0.05], s: [1, 0.62, 1] },
    ...[-0.45, 0, 0.45].map((x): Part => ({ geo: rb(0.07, 0.22, 0.06, 0.03), c: k.d, p: [x, 0.58 - Math.abs(x) * 0.18, 0.05], r: [0, 0, -x * 0.8] })),
  ] },
  sk_trophy: { pose: 'stand', turn: 0.1, parts: (k) => [
    { geo: cy(0.6, 0.45, 0.5, 28), c: A(k), p: [0, 0.48, 0] },
    { geo: sp(0.45), c: A(k), p: [0, 0.25, 0], s: [1, 0.6, 1] },
    { geo: to(0.28, 0.08, PI * 1.2), c: A(k), p: [0.6, 0.42, 0], r: [0, 0, -PI * 0.6] },
    { geo: to(0.28, 0.08, PI * 1.2), c: A(k), p: [-0.6, 0.42, 0], r: [0, 0, PI * 0.4] },
    { geo: cy(0.55, 0.55, 0.03, 28), c: k.l, p: [0, 0.73, 0] },
    { geo: cy(0.08, 0.12, 0.4, 12), c: k.d, p: [0, -0.15, 0] },
    { geo: rb(0.85, 0.32, 0.65, 0.08), c: k.m, p: [0, -0.5, 0] },
    { geo: rb(0.42, 0.13, 0.04, 0.02), c: k.l, p: [0, -0.5, 0.33] },
  ] },
  sk_reeds: { pose: 'stand', turn: 0.3, parts: (k) => [
    { geo: cy(0.95, 0.95, 0.08, 32), c: k.m, p: [0, -0.75, 0] },
    { geo: to(0.7, 0.03), c: k.l, p: [0, -0.7, 0], r: [PI / 2, 0, 0] },
    ...([[-0.28, 0, 1.3, 0.12], [0.1, 0.18, 1.55, -0.05], [0.34, -0.1, 1.15, -0.18]] as const).flatMap(([x, z, h, t]): Part[] => [
      { geo: cy(0.035, 0.045, h, 6), c: A(k), p: [x, -0.75 + h / 2, z], r: [0, 0, t] },
      { geo: ca(0.1, 0.26), c: k.d, p: [x - Math.sin(t) * h * 0.82, -0.75 + h * 0.82, z], r: [0, 0, t] },
    ]),
    { geo: co(0.06, 1.0, 6), c: A(k), p: [-0.48, -0.3, 0.2], r: [0, 0, 0.45] },
    { geo: co(0.06, 0.9, 6), c: A(k), p: [0.52, -0.35, 0.15], r: [0, 0, -0.5] },
  ] },
  sk_waves: { pose: 'face', parts: (k) => [
    ...[0, 1, 2].flatMap((row) => [0, 1, 2].map((i): Part => ({ geo: to(0.28, 0.1, PI), c: row === 0 ? A(k) : row === 1 ? k.m : k.d, p: [-0.56 + i * 0.56 + (row % 2) * 0.12, 0.45 - row * 0.45, 0] }))),
  ] },
  sk_whaletail: { pose: 'face', parts: (k) => [
    { geo: sp(1.0), c: k.d, p: [0, -0.7, 0], s: [1.1, 0.2, 0.3] },
    { geo: ext(FLUKE, 0.22, 0.06), c: k.m, p: [0, 0.12, 0.05] },
    { geo: sp(0.12), c: k.l, p: [-0.4, 0.5, 0.14], s: [1.4, 0.5, 0.4], r: [0, 0, -0.3] },
    ...([[-0.48, -0.42, 0.1], [0.5, -0.45, 0.09], [-0.3, -0.25, 0.07], [0.32, -0.28, 0.07]] as const).map(([x, y, r]): Part => ({ geo: sp(r), c: A(k), p: [x, y, 0.15] })),
  ] },
  sk_twinhooks: { pose: 'face', parts: (k) => {
    const hook = (x: number, y: number): Part[] => [
      ...line(x + 0.18, y + 1.0, x + 0.18, y + 0.62, 0.04, k.l),
      { geo: sp(0.11), c: A(k), p: [x + 0.18, y + 0.72, 0.03] },
      { geo: to(0.11, 0.05), c: k.d, p: [x + 0.18, y + 0.52, 0] },
      { geo: rb(0.17, 0.62, 0.17, 0.08), c: k.m, p: [x + 0.18, y + 0.14, 0] },
      { geo: to(0.25, 0.1, PI), c: k.m, p: [x - 0.07, y - 0.17, 0], r: [0, 0, PI] },
      { geo: co(0.13, 0.32, 4), c: k.l, p: [x - 0.32, y - 0.02, 0] },
    ];
    return [...hook(-0.4, 0.12), ...hook(0.42, -0.12)];
  } },
  // SKILL ICONS R3 (owner 4 Dec: the bent tan arm in a grey cuff read as a HOT DOG): Strong arm = digging speed = a T-head pickaxe
  // striking a rock, two amber sparks where the point lands. Its own shape (the tab emblem is the plain pickaxe, no rock, no sparks).
  sk_pickstrike: { pose: 'face', parts: (k) => [
    ...rotZ([
      { geo: rb(0.24, 1.7, 0.24, 0.1), c: C.oak, p: [0, -0.2, 0] },
      { geo: rb(0.3, 0.4, 0.3, 0.12), c: C.walnut, p: [0, -0.86, 0] },
      { geo: ext(PICK_HEAD, 0.2, 0.05), c: k.m, p: [0, 0.72, 0] },
      { geo: ext(PICK_TIP, 0.2, 0.03), c: k.l, p: [0, 0.72, 0.05] },
      { geo: ext(mirror(PICK_TIP), 0.2, 0.03), c: k.l, p: [0, 0.72, 0.05] },
      { geo: rb(0.42, 0.5, 0.36, 0.12), c: k.d, p: [0, 0.66, 0] },
    ], -0.62),
    { geo: ic(0.5), c: k.d, p: [1.2, -0.62, -0.1], s: [1.35, 0.8, 1], flat: true },
    { geo: ic(0.26), c: k.m, p: [0.85, -0.78, 0.25], r: [1, 2, 0], flat: true },
    spark(A(k), 1.25, [1.62, 0.12, 0.3]), spark(A(k), 0.85, [0.72, -0.12, 0.3]),
  ] },
  sk_lantern: { pose: 'stand', parts: (k) => [
    { geo: rb(0.7, 0.8, 0.7, 0.1), c: A(k), p: [0, -0.15, 0] },
    { geo: rb(0.82, 0.16, 0.82, 0.06), c: k.d, p: [0, -0.6, 0] },
    { geo: co(0.55, 0.4, 4), c: k.d, p: [0, 0.42, 0], r: [0, PI / 4, 0], flat: true },
    ...[[-0.33, -0.33], [0.33, -0.33], [-0.33, 0.33], [0.33, 0.33]].map(([x, z]): Part => ({ geo: rb(0.1, 0.84, 0.1, 0.03), c: k.m, p: [x!, -0.15, z!] })),
    { geo: to(0.15, 0.05), c: k.d, p: [0, 0.75, 0] },
    { geo: cy(0.1, 0.1, 0.3, 10), c: k.l, p: [0, -0.2, 0] },
  ] },
  sk_oresense: { pose: 'stand', parts: (k) => [
    { geo: ic(0.75), c: k.m, s: [1.2, 0.8, 1], flat: true },
    { geo: ic(0.42), c: k.d, p: [-0.45, -0.25, -0.2], flat: true },
    ...([[0.3, 0.38, 0.3], [-0.25, 0.35, 0.35], [0.5, 0.0, 0.5], [-0.05, 0.05, 0.75]] as const).map(([x, y, z], i): Part => ({ geo: ic(i % 2 ? 0.17 : 0.22), c: A(k), p: [x, y, z], r: [i, i * 2, 0], flat: true })),
  ] },
  // ICONS R12 (critic: the long dark sole with a row of white dots read as a rail): a sole no longer than the foot, a heel, laces on the
  // shaft and hobnails as short silver SPIKES pointing down under sole and heel (a cleated boot, not a track).
  sk_hobboot: { pose: 'stand', turn: 0.95, parts: (k) => [
    { geo: rb(0.62, 1.0, 0.58, 0.2), c: A(k), p: [-0.38, 0.22, 0] },
    { geo: rb(1.3, 0.48, 0.6, 0.2), c: A(k), p: [0.0, -0.26, 0] },
    { geo: sp(0.32), c: k.m, p: [0.56, -0.28, 0], s: [1, 0.9, 1] },
    { geo: rb(1.36, 0.14, 0.64, 0.06), c: k.d, p: [0.04, -0.55, 0] },
    { geo: rb(0.44, 0.16, 0.62, 0.06), c: k.d, p: [-0.42, -0.68, 0] },
    ...[0.0, 0.32, 0.6].flatMap((x): Part[] => [-0.18, 0.18].map((z): Part => ({ geo: co(0.075, 0.17, 8), c: k.l, p: [x, -0.68, z], r: [PI, 0, 0] }))),
    ...[-0.18, 0.18].map((z): Part => ({ geo: co(0.075, 0.17, 8), c: k.l, p: [-0.42, -0.82, z], r: [PI, 0, 0] })),
    ...[0.02, 0.24, 0.46].map((y): Part => ({ geo: rb(0.06, 0.07, 0.4, 0.03), c: k.l, p: [-0.06, y, 0] })),
    { geo: rb(0.7, 0.18, 0.64, 0.08), c: k.m, p: [-0.38, 0.7, 0] },
  ] },
  sk_bell: { pose: 'stand', parts: (k) => [
    { geo: cy(0.3, 0.62, 0.8, 28), c: k.m, p: [0, -0.1, 0] },
    { geo: dome(0.31), c: k.m, p: [0, 0.3, 0] },
    { geo: to(0.62, 0.08), c: A(k), p: [0, -0.5, 0], r: [PI / 2, 0, 0] },
    { geo: to(0.46, 0.05), c: A(k), p: [0, 0.05, 0], r: [PI / 2, 0, 0] },
    { geo: sp(0.14), c: k.d, p: [0, -0.62, 0] },
    { geo: rb(1.5, 0.16, 0.2, 0.06), c: k.d, p: [0, 0.72, 0] },
    { geo: rb(0.14, 1.65, 0.16, 0.05), c: k.d, p: [-0.75, -0.08, 0] },
    { geo: rb(0.14, 1.65, 0.16, 0.05), c: k.d, p: [0.75, -0.08, 0] },
    { geo: rb(0.12, 0.2, 0.12, 0.04), c: k.d, p: [0, 0.6, 0] },
  ] },
  sk_sledge: { pose: 'face', parts: (k) => [
    ...rotZ([
      { geo: rb(0.26, 1.6, 0.26, 0.1), c: k.d, p: [0, -0.25, 0] },
      { geo: rb(0.92, 0.48, 0.48, 0.12), c: k.m, p: [0, 0.68, 0] },
      { geo: rb(0.14, 0.54, 0.54, 0.05), c: k.l, p: [-0.44, 0.68, 0] },
      { geo: rb(0.14, 0.54, 0.54, 0.05), c: k.l, p: [0.44, 0.68, 0] },
    ], -0.785),
    spark(A(k), 1.1, [0.95, 0.95, 0.1]), spark(A(k), 0.8, [-0.05, 1.05, 0.1]),
  ] },
  sk_goldpan: { pose: 'stand', turn: 0.2, parts: (k) => [
    { geo: cy(0.98, 0.62, 0.3, 32), c: k.m, p: [0, -0.2, 0] },
    { geo: to(0.98, 0.06), c: k.d, p: [0, -0.05, 0], r: [PI / 2, 0, 0] },
    { geo: cy(0.88, 0.88, 0.02, 32), c: k.l, p: [0, -0.08, 0] },
    ...([[-0.3, 0.1, 0.2, 0.2], [0.2, 0.05, 0.3, 0.16], [0.05, 0.1, -0.3, 0.18], [0.45, 0.02, -0.1, 0.12], [-0.45, 0.02, -0.25, 0.12]] as const).map(([x, y, z, r], i): Part => ({ geo: ic(r), c: A(k), p: [x, y - 0.05, z], r: [i, i * 1.3, 0], flat: true })),
  ] },
  sk_minecart: { pose: 'stand', turn: 0.55, parts: (k) => [
    { geo: cy(0.75, 0.55, 0.7, 4), c: k.m, p: [0, -0.1, 0], s: [1.45, 1, 1], r: [0, PI / 4, 0], flat: true },
    { geo: rb(1.62, 0.1, 1.1, 0.04), c: k.d, p: [0, 0.27, 0] },
    ...[-0.45, 0.45].flatMap((x) => [-0.42, 0.42].map((z): Part => ({ geo: cy(0.22, 0.22, 0.12, 18), c: k.d, p: [x, -0.5, z], r: [PI / 2, 0, 0] }))),
    ...([[-0.32, 0.42, 0], [0.12, 0.48, 0.12], [0.38, 0.42, -0.12], [-0.02, 0.62, -0.05], [-0.4, 0.38, 0.3]] as const).map(([x, y, z], i): Part => ({ geo: ic(i === 3 ? 0.22 : 0.26), c: A(k), p: [x, y, z], r: [i, i * 2, 0], flat: true })),
    { geo: rb(1.9, 0.06, 0.08, 0.02), c: k.l, p: [0, -0.72, 0.42] },
    { geo: rb(1.9, 0.06, 0.08, 0.02), c: k.l, p: [0, -0.72, -0.42] },
  ] },
  sk_loupe: { pose: 'face', parts: (k) => [
    { geo: to(0.48, 0.12), c: k.m, p: [0.18, 0.22, 0] },
    { geo: cy(0.46, 0.46, 0.05, 28), c: k.l, p: [0.18, 0.22, -0.03], r: [PI / 2, 0, 0] },
    { geo: ic(0.25), c: A(k), p: [0.18, 0.2, 0.08], s: [1, 1, 0.6], flat: true },
    { geo: rb(0.22, 0.78, 0.22, 0.09), c: k.d, p: [-0.45, -0.45, 0], r: [0, 0, 0.785] },
    { geo: cy(0.15, 0.15, 0.14, 14), c: k.m, p: [-0.2, -0.2, 0], r: [0, 0, 0.785] },
  ] },
  sk_bomb: { pose: 'stand', parts: (k) => [
    { geo: sp(0.68), c: k.d, p: [0, -0.15, 0] },
    { geo: cy(0.22, 0.24, 0.2, 16), c: k.m, p: [0, 0.55, 0] },
    { geo: cy(0.04, 0.04, 0.38, 6), c: k.l, p: [0.12, 0.78, 0], r: [0, 0, -0.5] },
    { geo: ext(xf(FLAME, 0.4), 0.12, 0.04), c: A(k), p: [0.24, 1.05, 0.05], r: [0, 0.6, 0] },
    { geo: sp(0.18), c: k.l, p: [-0.25, 0.1, 0.45], s: [1, 1, 0.5] },
  ] },
  sk_gemcut: { pose: 'stand', turn: 0.3, parts: (k) => [
    { geo: cy(0.5, 0.85, 0.32, 8), c: A(k), p: [0, 0.0, 0], flat: true },
    { geo: co(0.85, 0.75, 8), c: A(k), p: [0, -0.53, 0], r: [PI, 0, 0], flat: true },
    { geo: cy(0.5, 0.5, 0.02, 8), c: k.l, p: [0, 0.17, 0], flat: true },
    { geo: rb(0.14, 0.85, 0.14, 0.05), c: k.m, p: [0.72, 0.45, 0.25], r: [0, 0, 0.5] },
    { geo: co(0.1, 0.22, 4), c: k.l, p: [0.5, 0.05, 0.25], r: [PI, 0, 0.5] },
    { geo: rb(0.22, 0.22, 0.22, 0.06), c: k.d, p: [0.92, 0.82, 0.25], r: [0, 0, 0.5] },
  ] },
  sk_ladderhole: { pose: 'stand', turn: 0.3, parts: (k) => [
    { geo: cy(0.85, 0.85, 0.06, 32), c: k.d, p: [0, -0.75, 0] },
    { geo: to(0.86, 0.09), c: k.m, p: [0, -0.72, 0], r: [PI / 2, 0, 0] },
    ...rotX([
      { geo: rb(0.12, 1.7, 0.12, 0.04), c: A(k), p: [-0.3, -0.05, 0] },
      { geo: rb(0.12, 1.7, 0.12, 0.04), c: A(k), p: [0.3, -0.05, 0] },
      ...[-0.5, -0.15, 0.2, 0.55].map((y): Part => ({ geo: rb(0.62, 0.09, 0.09, 0.03), c: A(k), p: [0, y, 0.02] })),
    ], -0.3),
  ] },

  // ---- dungeon ----
  sk_breastplate: { pose: 'face', parts: (k) => [
    { geo: ext(TORSO, 0.3, 0.12), c: k.m },
    { geo: rb(0.1, 1.3, 0.1, 0.04), c: k.l, p: [0, -0.05, 0.22] },
    { geo: rb(1.1, 0.14, 0.1, 0.04), c: k.d, p: [0, -0.5, 0.2] },
    { geo: sp(0.32), c: k.d, p: [-0.72, 0.6, 0], s: [1, 0.7, 0.7] },
    { geo: sp(0.32), c: k.d, p: [0.72, 0.6, 0], s: [1, 0.7, 0.7] },
    ...([[-0.4, -0.5], [0.4, -0.5], [-0.45, 0.55], [0.45, 0.55]] as const).map(([x, y]): Part => ({ geo: sp(0.07), c: A(k), p: [x, y, 0.26] })),
  ] },
  sk_satchel: { pose: 'stand', turn: 0.55, parts: (k) => [
    { geo: rb(1.1, 0.85, 0.45, 0.16), c: k.m, p: [0, -0.3, 0] },
    { geo: rb(1.12, 0.5, 0.08, 0.06), c: k.d, p: [0, -0.08, 0.24] },
    { geo: rb(0.22, 0.2, 0.06, 0.03), c: A(k), p: [0, -0.28, 0.3] },
    { geo: to(0.55, 0.06, PI), c: k.l, p: [0, 0.1, 0] },
  ] },
  sk_dagger: { pose: 'face', parts: (k) => rotZ([
    { geo: ext([[-0.24, 0.1], [0.24, 0.1], [0.18, -0.45], [0, -0.78], [-0.18, -0.45]], 0.1, 0.03), c: A(k) },
    { geo: rb(0.07, 0.6, 0.06, 0.02), c: k.l, p: [0, -0.2, 0.08] },
    { geo: to(0.38, 0.08, PI), c: k.m, p: [0, 0.32, 0], r: [0, 0, PI] },
    { geo: sp(0.11), c: k.m, p: [-0.38, 0.32, 0] }, { geo: sp(0.11), c: k.m, p: [0.38, 0.32, 0] },
    { geo: rb(0.18, 0.42, 0.18, 0.07), c: k.d, p: [0, 0.52, 0] },
    { geo: sp(0.16), c: k.m, p: [0, 0.8, 0] },
  ], 0.15) },
  sk_bolt: { pose: 'face', parts: (k) => [
    { geo: ext(BOLT, 0.2, 0.06), c: k.d, p: [0.1, -0.08, -0.12] },
    { geo: ext(BOLT, 0.26, 0.07), c: A(k) },
    { geo: ext(xf(BOLT, 0.5, 0, 0.1), 0.06, 0.02), c: k.l, p: [-0.04, 0, 0.16] },
  ] },
  sk_feather: { pose: 'face', parts: (k) => rotZ([
    { geo: ext(FEATHER, 0.1, 0.04), c: k.m },
    { geo: ext(xf(FEATHER, 0.45, 0, 0.5), 0.1, 0.03), c: A(k), p: [0, 0.02, 0.04] },
    ...line(0, -1.15, 0.02, 0.92, 0.035, k.l, 0.08),
    { geo: rb(0.32, 0.05, 0.04, 0.02), c: k.d, p: [-0.15, -0.3, 0.07], r: [0, 0, 0.4] },
    { geo: rb(0.32, 0.05, 0.04, 0.02), c: k.d, p: [0.17, 0.0, 0.07], r: [0, 0, -0.4] },
  ], -0.55) },
  sk_flask: { pose: 'stand', turn: 0.5, parts: (k) => [
    { geo: sp(0.62), c: A(k), p: [0, -0.3, 0] },
    { geo: cy(0.18, 0.22, 0.4, 16), c: k.l, p: [0, 0.45, 0] },
    { geo: cy(0.2, 0.17, 0.22, 16), c: k.d, p: [0, 0.72, 0] },
    { geo: to(0.21, 0.05), c: k.m, p: [0, 0.3, 0], r: [PI / 2, 0, 0] },
    { geo: sp(0.16), c: k.l, p: [-0.28, -0.08, 0.42], s: [0.8, 1.1, 0.5] },
  ] },
  sk_skull: { pose: 'stand', turn: 0.55, parts: (k) => [
    { geo: sp(0.62), c: k.l, p: [0, 0.15, 0] },
    { geo: rb(0.7, 0.4, 0.6, 0.15), c: k.l, p: [0, -0.35, 0.08] },
    { geo: sp(0.17), c: A(k), p: [-0.22, 0.08, 0.5], s: [1, 1.1, 0.5] },
    { geo: sp(0.17), c: A(k), p: [0.22, 0.08, 0.5], s: [1, 1.1, 0.5] },
    { geo: co(0.07, 0.14, 3), c: k.d, p: [0, -0.15, 0.6], r: [PI, 0, 0] },
    ...[-0.18, 0, 0.18].map((x): Part => ({ geo: rb(0.05, 0.16, 0.05, 0.02), c: k.d, p: [x, -0.42, 0.38] })),
    { geo: rb(0.05, 0.3, 0.04, 0.02), c: k.m, p: [0.25, 0.5, 0.45], r: [0.5, 0, 0.4] },
  ] },
  sk_swords2: { pose: 'face', parts: (k) => [
    ...[1, -1].flatMap((sgn): Part[] => {
      const rz = sgn * -0.785;
      const at = (x: number, y: number): V3 => [x * Math.cos(rz) - y * Math.sin(rz), x * Math.sin(rz) + y * Math.cos(rz), sgn * 0.08];
      return [
        { geo: rb(0.2, 1.3, 0.08, 0.04), c: sgn > 0 ? k.l : k.m, p: at(0, 0.25), r: [0, 0, rz] },
        { geo: rb(0.62, 0.14, 0.16, 0.06), c: A(k), p: at(0, -0.45), r: [0, 0, rz] },
        { geo: rb(0.13, 0.36, 0.13, 0.05), c: k.d, p: at(0, -0.7), r: [0, 0, rz] },
        { geo: sp(0.1), c: A(k), p: at(0, -0.93) },
      ];
    }),
  ] },
  sk_chest: { pose: 'stand', parts: (k) => [
    { geo: rb(1.25, 0.6, 0.8, 0.06), c: k.m, p: [0, -0.3, 0] },
    { geo: cy(0.4, 0.4, 1.25, 20), c: k.m, p: [0, 0.03, 0], r: [0, 0, PI / 2] },
    { geo: rb(0.14, 1.06, 0.86, 0.04), c: k.d, p: [-0.38, -0.12, 0] },
    { geo: rb(0.14, 1.06, 0.86, 0.04), c: k.d, p: [0.38, -0.12, 0] },
    { geo: rb(1.3, 0.08, 0.86, 0.03), c: k.d, p: [0, 0.0, 0] },
    { geo: rb(0.22, 0.26, 0.1, 0.04), c: A(k), p: [0, -0.05, 0.42] },
    ...([[0.78, -0.56, 0.42], [0.62, -0.58, 0.62], [0.95, -0.55, 0.18]] as const).map(([x, y, z], i): Part => ({ geo: cy(0.15, 0.15, 0.05, 16), c: A(k), p: [x, y + i * 0.04, z], r: [i * 0.2, 0, 0] })),
  ] },
  sk_mace: { pose: 'face', parts: (k) => [
    ...line(-0.8, -0.8, 0.12, 0.12, 0.07, k.d),
    { geo: rb(0.2, 0.2, 0.2, 0.06), c: k.l, p: [-0.75, -0.75, 0], r: [0, 0, 0.785] },
    { geo: sp(0.42), c: k.m, p: [0.35, 0.35, 0] },
    ...[0, 1, 2, 3, 4, 5, 6, 7].map((i): Part => {
      const a = (i / 8) * PI * 2;
      const dx = Math.cos(a);
      const dy = Math.sin(a);
      return { geo: co(0.1, 0.3, 8), c: A(k), p: [0.35 + dx * 0.48, 0.35 + dy * 0.48, 0], r: [0, 0, Math.atan2(-dx, dy)] };
    }),
    { geo: co(0.1, 0.3, 8), c: A(k), p: [0.35, 0.35, 0.48], r: [PI / 2, 0, 0] },
  ] },
  // SKILL ICONS R3 (4 Dec audit): the purple helm read as a bin at 36 px. Guardian (more max hp, a keystone) = a heater SHIELD: dark rim,
  // orchid face, a big round boss and four rivets (26 Dec: the cross is gone). Nothing else in the set is a shield.
  sk_helm: { pose: 'face', parts: (k) => [
    { geo: ext(SHIELD, 0.2, 0.06), c: k.d, p: [0, 0, -0.06] },
    { geo: ext(xf(SHIELD, 0.84, 0, 0.06), 0.2, 0.05), c: k.m, p: [0, 0, 0.04] },
    { geo: sp(0.36), c: k.l, p: [0, 0.14, 0.14], s: [1, 1, 0.5] },
    { geo: sp(0.24), c: A(k), p: [0, 0.14, 0.28], s: [1, 1, 0.5] },
    ...([[-0.48, 0.58], [0.48, 0.58], [-0.42, -0.24], [0.42, -0.24]] as const).map(([x, y]): Part => ({ geo: sp(0.09), c: k.l, p: [x, y, 0.17] })),
  ] },
  sk_brokenbone: { pose: 'face', parts: (k) => [
    { geo: rb(0.7, 0.26, 0.26, 0.12), c: k.l, p: [-0.45, -0.25, 0], r: [0, 0, 0.5] },
    { geo: sp(0.21), c: k.l, p: [-0.82, -0.32, 0] }, { geo: sp(0.21), c: k.l, p: [-0.68, -0.56, 0] },
    { geo: co(0.13, 0.2, 5), c: k.l, p: [-0.12, -0.04, 0], r: [0, 0, -1.07] },
    { geo: rb(0.7, 0.26, 0.26, 0.12), c: k.l, p: [0.45, 0.3, 0], r: [0, 0, 0.5] },
    { geo: sp(0.21), c: k.l, p: [0.82, 0.37, 0] }, { geo: sp(0.21), c: k.l, p: [0.68, 0.6, 0] },
    { geo: co(0.13, 0.2, 5), c: k.l, p: [0.12, 0.1, 0], r: [0, 0, 2.07] },
    { geo: ic(0.1), c: A(k), p: [-0.22, 0.3, 0.1], flat: true }, { geo: ic(0.1), c: A(k), p: [0.24, -0.2, 0.1], flat: true },
    { geo: ic(0.07), c: k.m, p: [-0.05, 0.4, 0.1], flat: true }, { geo: ic(0.06), c: k.m, p: [0.15, -0.38, 0.1], flat: true },
  ] },

  // ---- home ----
  sk_rosette: { pose: 'face', parts: (k) => [
    { geo: ext(TAIL, 0.06, 0.02), c: A(k), p: [-0.22, -0.35, -0.1], r: [0, 0, -0.35] },
    { geo: ext(TAIL, 0.06, 0.02), c: A(k), p: [0.22, -0.35, -0.1], r: [0, 0, 0.35] },
    { geo: ext(star(16, 0.75, 0.6), 0.12, 0.03), c: k.m, p: [0, 0.2, 0] },
    { geo: to(0.5, 0.05), c: k.d, p: [0, 0.2, 0.1] },
    { geo: cy(0.46, 0.46, 0.14, 32), c: k.l, p: [0, 0.2, 0.06], r: [PI / 2, 0, 0] },
    { geo: sp(0.26), c: A(k), p: [0, 0.2, 0.12], s: [1, 1, 0.5] },
  ] },
  sk_basket: { pose: 'stand', turn: 0.3, parts: (k) => [
    { geo: rb(1.3, 0.6, 0.85, 0.14), c: k.m, p: [0, -0.42, 0] },
    ...[-0.5, -0.36, -0.22].map((y): Part => ({ geo: rb(1.34, 0.04, 0.89, 0.02), c: k.d, p: [0, y, 0] })),
    { geo: to(0.55, 0.08, PI), c: k.d, p: [0, -0.1, 0] },
    { geo: rb(1.0, 0.08, 0.7, 0.03), c: A(k), p: [-0.05, -0.08, 0.05], r: [0, 0, -0.12] },
    ...[[-0.3, -0.15], [0.1, 0.15], [0.3, -0.15], [-0.1, 0.15]].map(([x, z]): Part => ({ geo: rb(0.18, 0.09, 0.18, 0.02), c: k.l, p: [x!, -0.06 + x! * 0.12, z!], r: [0, 0, -0.12] })),
    { geo: ca(0.15, 0.35), c: k.l, p: [0.32, 0.05, -0.12], r: [0, 0.4, PI / 2] },
  ] },
  sk_cat: { pose: 'stand', turn: 0.55, parts: (k) => [
    { geo: rb(1.05, 0.85, 0.85, 0.32), c: k.m, p: [0, -0.1, 0] },
    { geo: co(0.22, 0.42, 4), c: k.m, p: [-0.3, 0.45, 0], r: [0, PI / 4, 0.1], flat: true },
    { geo: co(0.22, 0.42, 4), c: k.m, p: [0.3, 0.45, 0], r: [0, PI / 4, -0.1], flat: true },
    { geo: co(0.11, 0.22, 4), c: A(k), p: [-0.3, 0.42, 0.08], r: [0, PI / 4, 0.1], flat: true },
    { geo: co(0.11, 0.22, 4), c: A(k), p: [0.3, 0.42, 0.08], r: [0, PI / 4, -0.1], flat: true },
    { geo: sp(0.09), c: k.d, p: [-0.22, -0.02, 0.43] }, { geo: sp(0.09), c: k.d, p: [0.22, -0.02, 0.43] },
    { geo: sp(0.07), c: A(k), p: [0, -0.16, 0.44] },
    ...[-0.18, 0, 0.18].map((x): Part => ({ geo: rb(0.06, 0.04, 0.3, 0.02), c: k.d, p: [x, 0.33, 0.05] })),
    { geo: ca(0.1, 0.7), c: k.m, p: [0.62, 0.05, -0.3], r: [0, 0, -0.45] },
    { geo: sp(0.11), c: k.l, p: [0.78, 0.42, -0.3] },
  ] },
  sk_frame: { pose: 'face', parts: (k) => [
    { geo: rb(1.45, 1.2, 0.18, 0.06), c: k.m },
    { geo: rb(1.12, 0.88, 0.2, 0.03), c: A(k), p: [0, 0, 0.02] },
    { geo: sp(0.14), c: k.l, p: [0.28, 0.2, 0.12], s: flatS(0.4) },
    { geo: ext([...arc(-0.15, -0.44, 0.55, 0, PI, 12)], 0.06, 0.01), c: k.d, p: [0, 0, 0.11] },
    { geo: rb(0.3, 0.1, 0.1, 0.04), c: k.d, p: [0, 0.65, 0] },
  ] },
  sk_backpack: { pose: 'stand', turn: 0.5, parts: (k) => [
    { geo: rb(0.9, 1.1, 0.55, 0.25), c: k.m, p: [0, -0.15, 0] },
    { geo: rb(0.92, 0.38, 0.6, 0.15), c: k.d, p: [0, 0.3, 0.02] },
    { geo: rb(0.6, 0.45, 0.16, 0.1), c: A(k), p: [0, -0.35, 0.3] },
    { geo: rb(0.12, 0.1, 0.06, 0.03), c: k.l, p: [0, -0.18, 0.4] },
    { geo: cy(0.17, 0.17, 1.0, 16), c: k.l, p: [0, 0.58, -0.05], r: [0, 0, PI / 2] },
    { geo: rb(0.1, 0.9, 0.1, 0.03), c: k.d, p: [0.49, -0.1, -0.1] },
  ] },
  sk_bindle: { pose: 'face', parts: (k) => [
    ...line(-1.0, 0.45, 0.95, 0.7, 0.1, k.d),
    { geo: rb(0.95, 0.85, 0.6, 0.3), c: A(k), p: [0.5, -0.12, 0.05] },
    { geo: sp(0.17), c: k.m, p: [0.5, 0.42, 0.12] },
    { geo: co(0.16, 0.38, 8), c: k.m, p: [0.3, 0.62, 0.12], r: [0, 0, 0.6] },
    { geo: co(0.16, 0.38, 8), c: k.m, p: [0.72, 0.64, 0.12], r: [0, 0, -0.6] },
    { geo: rb(0.7, 0.06, 0.04, 0.02), c: k.m, p: [0.5, -0.15, 0.37] },
  ] },
  sk_scroll: { pose: 'face', parts: (k) => [
    { geo: rb(1.0, 1.1, 0.06, 0.03), c: k.l },
    { geo: cy(0.15, 0.15, 1.25, 16), c: k.m, p: [0, 0.6, 0.03], r: [0, 0, PI / 2] },
    { geo: cy(0.15, 0.15, 1.25, 16), c: k.m, p: [0, -0.6, 0.03], r: [0, 0, PI / 2] },
    { geo: rb(0.6, 0.07, 0.03, 0.01), c: k.d, p: [0, 0.25, 0.05] }, { geo: rb(0.6, 0.07, 0.03, 0.01), c: k.d, p: [0, 0.05, 0.05] },
    { geo: cy(0.17, 0.17, 0.08, 16), c: A(k), p: [0.2, -0.25, 0.06], r: [PI / 2, 0, 0] },
    { geo: ext(TAIL, 0.04, 0.01), c: A(k), p: [0.15, -0.3, 0.04], s: [0.5, 0.45, 1], r: [0, 0, 0.3] },
  ] },
  sk_nightcap: { pose: 'stand', turn: 0.4, parts: (k) => [
    { geo: to(0.5, 0.13), c: k.l, p: [0, -0.55, 0], r: [PI / 2, 0, 0] },
    { geo: cy(0.25, 0.52, 0.8, 24), c: k.m, p: [0, -0.12, 0] },
    { geo: cy(0.08, 0.25, 0.7, 20), c: k.m, p: [0.28, 0.42, 0], r: [0, 0, -1.15] },
    { geo: to(0.42, 0.05), c: k.d, p: [0, -0.2, 0], r: [PI / 2, 0, 0] },
    { geo: sp(0.19), c: k.l, p: [0.66, 0.4, 0] },
    { geo: to(0.36, 0.05), c: A(k), p: [0.02, 0.1, 0], r: [PI / 2, 0, 0] },
  ] },
  sk_glasses: { pose: 'face', parts: (k) => [
    ...[-0.46, 0.46].flatMap((x): Part[] => [
      { geo: to(0.36, 0.13), c: k.m, p: [x, 0, 0] },
      { geo: cy(0.34, 0.34, 0.06, 24), c: A(k), p: [x, 0, 0.02], r: [PI / 2, 0, 0] },
      { geo: sp(0.1), c: k.l, p: [x - 0.12, 0.12, 0.08], s: flatS(0.4) },
    ]),
    { geo: to(0.14, 0.08, PI), c: k.m, p: [0, 0.05, 0] },
  ] },
  sk_armchair: { pose: 'stand', turn: 0.5, parts: (k) => [
    { geo: rb(1.25, 0.45, 0.95, 0.12), c: k.d, p: [0, -0.45, 0] },
    { geo: rb(0.85, 0.22, 0.75, 0.1), c: A(k), p: [0, -0.12, 0.08] },
    { geo: rb(1.15, 0.95, 0.3, 0.15), c: k.m, p: [0, 0.25, -0.35] },
    { geo: rb(0.26, 0.55, 0.95, 0.12), c: k.m, p: [-0.56, -0.08, 0] },
    { geo: rb(0.26, 0.55, 0.95, 0.12), c: k.m, p: [0.56, -0.08, 0] },
    { geo: rb(0.5, 0.4, 0.18, 0.1), c: A(k), p: [0, 0.2, -0.15] },
    ...[[-0.5, -0.38], [0.5, -0.38], [-0.5, 0.38], [0.5, 0.38]].map(([x, z]): Part => ({ geo: sp(0.1), c: k.d, p: [x!, -0.72, z!] })),
  ] },
  sk_compassrose: { pose: 'face', parts: (k) => [
    // 26 Dec: a pocket compass (case, cream dial, one needle); the pointed rose read as a star
    { geo: cy(0.8, 0.8, 0.2, 32), c: k.d, p: [0, -0.08, -0.06], r: [PI / 2, 0, 0] },
    { geo: to(0.72, 0.13), c: k.m, p: [0, -0.08, 0.04] },
    { geo: cy(0.64, 0.64, 0.1, 32), c: k.l, p: [0, -0.08, 0.02], r: [PI / 2, 0, 0] },
    { geo: to(0.16, 0.06), c: k.m, p: [0, 0.94, 0] },
    { geo: ext([[-0.17, 0], [0.17, 0], [0, 0.56]], 0.06, 0.02), c: A(k), p: [0, -0.08, 0.12], r: [0, 0, -0.6] },
    { geo: ext([[-0.17, 0], [0, -0.56], [0.17, 0]], 0.06, 0.02), c: C.slate, p: [0, -0.08, 0.12], r: [0, 0, -0.6] },
  ] },
  sk_parcel: { pose: 'stand', turn: 0.4, parts: (k) => [
    { geo: rb(1.0, 0.8, 1.0, 0.08), c: k.m, p: [0, -0.3, 0] },
    { geo: rb(1.1, 0.2, 1.1, 0.07), c: k.d, p: [0, 0.12, 0] },
    { geo: rb(0.2, 1.06, 1.12, 0.04), c: A(k), p: [0, -0.16, 0] },
    { geo: rb(1.12, 1.06, 0.2, 0.04), c: A(k), p: [0, -0.16, 0] },
    { geo: sp(0.24), c: A(k), p: [-0.22, 0.32, 0], s: [1.2, 0.7, 0.6], r: [0, 0, 0.4] },
    { geo: sp(0.24), c: A(k), p: [0.22, 0.32, 0], s: [1.2, 0.7, 0.6], r: [0, 0, -0.4] },
    { geo: sp(0.1), c: A(k), p: [0, 0.3, 0] },
    { geo: rb(0.26, 0.18, 0.04, 0.03), c: k.l, p: [0.38, -0.4, 0.52], r: [0, 0, 0.3] },
  ] },
  sk_tap: { pose: 'stand', turn: 0.6, parts: (k) => [
    { geo: rb(0.3, 1.1, 0.8, 0.1), c: k.d, p: [-0.75, 0.15, 0] },
    { geo: cy(0.2, 0.2, 0.9, 18), c: k.m, p: [-0.2, 0.3, 0], r: [0, 0, PI / 2] },
    { geo: cy(0.18, 0.13, 0.5, 18), c: k.m, p: [0.25, 0.05, 0] },
    { geo: rb(0.16, 0.75, 0.16, 0.07), c: k.l, p: [-0.1, 0.77, 0], r: [0, 0, -0.25] },
    { geo: sp(0.14), c: k.l, p: [0.02, 1.15, 0] },
    { geo: sp(0.12), c: A(k), p: [0.25, -0.34, 0], s: [1, 1.35, 1] },
    ...mugAt(k, 0.25, 0, -0.78, 0.85),
  ] },
  sk_herbpot: { pose: 'stand', parts: (k) => [
    { geo: cy(0.5, 0.38, 0.6, 24), c: k.m, p: [0, -0.5, 0] },
    { geo: to(0.5, 0.07), c: k.d, p: [0, -0.2, 0], r: [PI / 2, 0, 0] },
    { geo: cy(0.44, 0.44, 0.02, 24), c: k.d, p: [0, -0.22, 0] },
    ...[-0.9, -0.45, 0, 0.45, 0.9].flatMap((a, i): Part[] => [
      { geo: cy(0.025, 0.03, 0.55 + (i % 2) * 0.15, 6), c: A(k), p: [-Math.sin(a) * 0.2, 0.05 + (i % 2) * 0.07, (i - 2) * 0.05], r: [0, 0, a * 0.6] },
      { geo: sp(0.2), c: A(k), p: [-Math.sin(a) * 0.48, 0.32 + Math.cos(a) * 0.18 + (i % 2) * 0.12, (i - 2) * 0.05], s: [0.6, 1.1, 0.35], r: [0, 0, a * 0.9] },
    ]),
  ] },
  sk_trowel: { pose: 'face', parts: (k) => rotZ([
    { geo: ext(SPADE, 0.07, 0.03), c: k.l, p: [0, 0.05, 0] },
    { geo: rb(0.09, 0.35, 0.09, 0.03), c: k.d, p: [0, -0.15, 0] },
    { geo: rb(0.2, 0.62, 0.2, 0.09), c: k.m, p: [0, -0.62, 0] },
    { geo: to(0.14, 0.06, PI * 1.3), c: A(k), p: [0.02, 0.48, 0.1], r: [0, 0, 0.6] },
    { geo: ca(0.06, 0.18), c: A(k), p: [-0.12, 0.3, 0.1], r: [0, 0, 0.5] },
  ], -0.785) },
  sk_ropecoil: { pose: 'stand', turn: 0.3, parts: (k) => [
    ...[-0.5, -0.27, -0.04].map((y, i): Part => ({ geo: to(0.55 - i * 0.04, 0.13), c: i % 2 ? k.l : k.m, p: [0, y, 0], r: [PI / 2, 0, 0] })),
    { geo: to(0.3, 0.12, PI * 1.3), c: k.m, p: [0, 0.28, 0], r: [0, 0, -0.2] },
    { geo: ca(0.12, 0.35), c: k.m, p: [0.55, 0.15, 0.25], r: [0, 0, -0.6] },
    { geo: rb(0.32, 0.22, 0.32, 0.08), c: A(k), p: [0.3, 0.05, 0.1], r: [0, 0, -0.6] },
  ] },
  sk_torch: { pose: 'stand', turn: 0.4, parts: (k) => [
    { geo: cy(0.11, 0.07, 1.2, 12), c: k.d, p: [0, -0.4, 0], r: [0, 0, 0.12] },
    { geo: cy(0.22, 0.17, 0.35, 16), c: k.m, p: [-0.06, 0.25, 0], r: [0, 0, 0.12] },
    { geo: to(0.2, 0.04), c: k.d, p: [-0.06, 0.15, 0], r: [PI / 2, 0, 0] },
    { geo: ext(xf(FLAME, 0.62), 0.22, 0.05), c: A(k), p: [-0.08, 0.82, 0] },
    { geo: ext(xf(FLAME, 0.32, 0, -0.1), 0.2, 0.04), c: k.l, p: [-0.08, 0.8, 0.1] },
  ] },
  sk_banner: { pose: 'face', parts: (k) => [
    ...line(-0.55, -1.0, -0.55, 1.0, 0.05, k.d),
    { geo: sp(0.1), c: k.m, p: [-0.55, 1.05, 0] },
    { geo: rb(1.3, 0.08, 0.08, 0.03), c: k.d, p: [0.05, 0.88, 0] },
    { geo: ext(BANNER, 0.06, 0.02), c: A(k), p: [0, 0, 0.04] },
    { geo: rb(1.12, 0.1, 0.1, 0.03), c: k.m, p: [0.05, 0.8, 0.08] },
    // 26 Dec: a plain cloth with a woven band, no star
    { geo: rb(1.1, 0.16, 0.08, 0.02), c: k.l, p: [0.05, 0.42, 0.06] },
    { geo: rb(1.1, 0.08, 0.08, 0.02), c: k.l, p: [0.05, 0.18, 0.06] },
  ] },
  sk_fireplace: { pose: 'stand', turn: 0.5, parts: (k) => [
    { geo: rb(1.5, 1.2, 0.5, 0.08), c: k.m, p: [0, -0.2, -0.1] },
    { geo: rb(0.8, 0.55, 0.45, 0.06), c: k.m, p: [0, 0.65, -0.15] },
    { geo: rb(1.75, 0.18, 0.65, 0.05), c: k.d, p: [0, 0.42, 0] },
    { geo: ext(ARCH(0.45, -0.8, -0.2), 0.05, 0.02), c: k.d, p: [0, 0, 0.17] },
    { geo: ext(xf(FLAME, 0.42), 0.1, 0.03), c: A(k), p: [0, -0.5, 0.2] },
    { geo: rb(0.6, 0.1, 0.1, 0.04), c: k.d, p: [0, -0.75, 0.24] },
    ...[-0.6, 0.6].map((x): Part => ({ geo: rb(0.1, 0.1, 0.06, 0.02), c: k.l, p: [x, 0.0, 0.17] })),
  ] },
};
