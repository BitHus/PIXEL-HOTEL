// ICON CHARMS R1 (owner 3 Dec: skill tabs ugly, the pickaxe "very strange"; docs/ART-ONE-WORLD-LOOK.md D2 + D11): small chunky,
// rounded 3D models that are BAKED to smooth matte PNG icons (dev page client/three-icons.html, fx/iconBake.ts, e2e/tools/icon-bake.mjs).
// No outline, no podium, no shadow; one studio light from the screen's top-left; the game camera (yaw 45, pitch 30).
// Two poses: 'stand' things (mug, chair, ore, ingot) stand upright in the world and show their top and front like furniture;
// 'face' things (tools, sword, heart, fish) lie in the picture plane, turned a little so their thickness shows. ALL tools share one
// pose (handle bottom-left, head top-right) and one size class. Colours: Endesga 32 only (the test checks every part).
// A skill charm is the shape in its BRANCH ramp (dark / mid / light), one hue per branch; tab and item charms use natural colours.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export type V3 = readonly [number, number, number];
export interface Ramp {
  readonly d: string;
  readonly m: string;
  readonly l: string;
}
export interface Part {
  readonly geo: THREE.BufferGeometry;
  readonly c: string;
  readonly p?: V3;
  readonly r?: V3;
  readonly s?: V3;
  /** Faceted (rocks, gems). */
  readonly flat?: boolean;
}
export type Pose = 'face' | 'stand';
export interface Shape {
  readonly pose: Pose;
  /** 'stand' only: extra turn about y (radians; 0.5 shows the front nearly square on, for faces and covers). */
  readonly turn?: number;
  readonly parts: (k: Ramp) => Part[];
}

// Endesga 32 by name (shared/palette.ts order).
export const C = {
  rust: '#be4a2f', clay: '#d77643', cream: '#ead4aa', sand: '#e4a672', oak: '#b86f50', walnut: '#733e39', ink: '#3e2731',
  wine: '#a22633', red: '#e43b44', orange: '#f77622', amber: '#feae34', butter: '#fee761', lime: '#63c74d', green: '#3e8948',
  forest: '#265c42', pine: '#193c3e', navy: '#124e89', sky: '#0099db', cyan: '#2ce8f5', white: '#ffffff', silver: '#c0cbdc',
  steel: '#8b9bb4', slate: '#5a6988', dusk: '#3a4466', night: '#262b44', black: '#181425', plum: '#68386c', orchid: '#b55088',
  rose: '#f6757a', peach: '#e8b796', tan: '#c28569',
} as const;

/** One hue per skill branch (dark, mid = THE hue, light = a cream accent for foam, pages, tips). hub = the hearth fire, bridge = cream. */
export const BRANCH_RAMPS: Record<string, Ramp> = {
  tavern: { d: C.walnut, m: C.amber, l: C.cream },
  kitchen: { d: C.wine, m: C.red, l: C.cream },
  farm: { d: C.forest, m: C.green, l: C.cream },
  fishing: { d: C.navy, m: C.sky, l: C.silver },
  mining: { d: C.dusk, m: C.steel, l: C.white },
  dungeon: { d: C.plum, m: C.orchid, l: C.cream },
  home: { d: C.walnut, m: C.oak, l: C.cream },
  hub: { d: C.rust, m: C.orange, l: C.amber },
  bridge: { d: C.tan, m: C.cream, l: C.white },
};

/** Metal tiers of tools, ores and ingots: head / edge (light). */
export const METALS: Record<string, Ramp> = {
  copper: { d: C.rust, m: C.clay, l: C.sand },
  iron: { d: C.slate, m: C.steel, l: C.silver },
  steel: { d: C.steel, m: C.silver, l: C.white },
  mithril: { d: C.navy, m: C.sky, l: C.cyan },
  gold: { d: C.clay, m: C.amber, l: C.butter },
};

// ---- geometry helpers (fresh geometry per call; the bake page disposes them) ----
const rb = (w: number, h: number, d: number, r = Math.min(w, h, d) * 0.3): THREE.BufferGeometry => new RoundedBoxGeometry(w, h, d, 3, r);
const cy = (rt: number, rbot: number, h: number, seg = 24): THREE.BufferGeometry => new THREE.CylinderGeometry(rt, rbot, h, seg);
const sp = (r: number): THREE.BufferGeometry => new THREE.SphereGeometry(r, 24, 16);
const to = (R: number, t: number, arc = Math.PI * 2): THREE.BufferGeometry => new THREE.TorusGeometry(R, t, 12, 32, arc);
const co = (r: number, h: number, seg = 20): THREE.BufferGeometry => new THREE.ConeGeometry(r, h, seg);
const ic = (r: number): THREE.BufferGeometry => new THREE.IcosahedronGeometry(r, 0);
const ca = (r: number, len: number): THREE.BufferGeometry => new THREE.CapsuleGeometry(r, len, 6, 16);
/** A flat outline (x, y points, counter-clockwise) extruded to `t` thick with a soft round bevel; centred on z. */
function ext(pts: readonly (readonly [number, number])[], t: number, bevel = 0.05): THREE.BufferGeometry {
  const sh = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(sh, { depth: t, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 5, curveSegments: 16 });
  g.translate(0, 0, -t / 2);
  return g;
}
/** Points along an arc (centre cx, cy; radius r; from a0 to a1 radians). */
function arc(cx: number, cy: number, r: number, a0: number, a1: number, n = 14): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    out.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  return out;
}

/** A crescent (pick head): torus arc symmetric about +y with pointed cone tips; apex at (0, apexY). */
function crescent(R: number, t: number, arc: number, apexY: number, c: string, tip: string): Part[] {
  const cyY = apexY - R;
  const out: Part[] = [{ geo: to(R, t, arc), c, p: [0, cyY, 0], r: [0, 0, Math.PI / 2 - arc / 2] }];
  for (const side of [1, -1]) {
    const a = Math.PI / 2 - (side * arc) / 2;
    const ex = R * Math.cos(a);
    const ey = cyY + R * Math.sin(a);
    const tx = side * Math.sin(a);
    const ty = -side * Math.cos(a);
    const h = t * 2.4;
    out.push({ geo: co(t, h), c: tip, p: [ex + (tx * h) / 2, ey + (ty * h) / 2, 0], r: [0, 0, Math.atan2(-tx, ty)] });
  }
  return out;
}

/** A tool handle along +y from y0 to y1 (oak) with a walnut grip wrap at the bottom. */
function handle(y0: number, y1: number, w = 0.17): Part[] {
  return [
    { geo: rb(w, y1 - y0, w, w * 0.45), c: C.oak, p: [0, (y0 + y1) / 2, 0] },
    { geo: rb(w * 1.3, 0.42, w * 1.3, w * 0.5), c: C.walnut, p: [0, y0 + 0.24, 0] },
  ];
}

// ---- the tools (pose 'face'; built upright, the bake turns every tool -45 degrees so the head sits top-right) ----
export const toolPickaxe = (m: Ramp): Part[] => [
  ...handle(-0.8, 0.9, 0.2),
  ...crescent(1.25, 0.17, 1.2, 1.0, m.m, m.l),
  { geo: rb(0.4, 0.44, 0.4, 0.13), c: m.d, p: [0, 0.92, 0] },
];
// The axe head: a flat bearded blade (extruded outline) to the right of the shaft, the bit edge one step lighter.
const AXE_EDGE_A = 1.0;
const AXE_BLADE: readonly [number, number][] = [[0.05, -0.02], [0.42, -0.14], ...arc(0.3, 0.1, 0.52, -AXE_EDGE_A, AXE_EDGE_A, 14), [0.42, 0.34], [0.05, 0.22]];
const AXE_EDGE: readonly [number, number][] = [...arc(0.3, 0.1, 0.52, -AXE_EDGE_A, AXE_EDGE_A, 14), ...arc(0.3, 0.1, 0.4, AXE_EDGE_A, -AXE_EDGE_A, 14)];
export const toolAxe = (m: Ramp): Part[] => [
  ...handle(-1.05, 0.95, 0.19),
  { geo: ext(AXE_BLADE, 0.14), c: m.m, p: [0, 0.55, 0] },
  { geo: ext(AXE_EDGE, 0.15, 0.04), c: m.l, p: [0.01, 0.55, 0] },
  { geo: rb(0.34, 0.5, 0.32, 0.1), c: m.d, p: [0, 0.65, 0] },
];
// The shovel: shaft with a T-grip, a socket and a rounded spade blade with a point.
const SPADE: readonly [number, number][] = [[-0.36, 0.3], [0.36, 0.3], [0.36, -0.1], ...arc(0, -0.1, 0.36, 0, -Math.PI / 2, 8), ...arc(0, -0.1, 0.36, -Math.PI / 2, -Math.PI, 8)];
export const toolShovel = (m: Ramp): Part[] => [
  { geo: rb(0.18, 1.45, 0.18, 0.08), c: C.oak, p: [0, -0.25, 0] },
  { geo: rb(0.56, 0.18, 0.2, 0.08), c: C.walnut, p: [0, -1.0, 0] },
  { geo: rb(0.26, 0.32, 0.24, 0.09), c: m.d, p: [0, 0.5, 0] },
  { geo: ext(SPADE, 0.1), c: m.m, p: [0, 0.98, 0], r: [0, 0, Math.PI] },
];
export const toolSword = (m: Ramp): Part[] => [
  { geo: rb(0.38, 1.35, 0.12, 0.06), c: m.m, p: [0, 0.38, 0] },
  { geo: rb(0.13, 1.2, 0.14, 0.05), c: m.l, p: [-0.05, 0.35, 0.01] },
  { geo: co(0.27, 0.4, 4), c: m.m, p: [0, 1.25, 0], s: [1, 1, 0.33], r: [0, Math.PI / 4, 0] },
  { geo: rb(0.86, 0.18, 0.22, 0.08), c: C.amber, p: [0, -0.34, 0] },
  { geo: rb(0.15, 0.48, 0.15, 0.06), c: C.walnut, p: [0, -0.68, 0] },
  { geo: sp(0.15), c: C.amber, p: [0, -0.98, 0] },
];
export const toolHammer = (m: Ramp): Part[] => [
  ...handle(-1.05, 0.62),
  { geo: rb(0.9, 0.44, 0.44, 0.12), c: m.m, p: [0, 0.75, 0] },
  { geo: rb(0.14, 0.5, 0.5, 0.05), c: m.l, p: [-0.42, 0.75, 0] },
  { geo: rb(0.14, 0.5, 0.5, 0.05), c: m.l, p: [0.42, 0.75, 0] },
];
export const toolRod = (m: Ramp): Part[] => [
  { geo: cy(0.075, 0.12, 2.1, 14), c: C.oak, p: [0, 0.05, 0] },
  { geo: rb(0.22, 0.5, 0.22, 0.09), c: C.walnut, p: [0, -0.8, 0] },
  { geo: cy(0.26, 0.26, 0.16, 24), c: m.m, p: [0.22, -0.42, 0], r: [0, 0, Math.PI / 2] },
  { geo: cy(0.13, 0.13, 0.2, 14), c: m.d, p: [0.22, -0.42, 0], r: [0, 0, Math.PI / 2] },
  ...line(0, 1.1, 0.62, 0.12, 0.025, C.cream),
  { geo: sp(0.2), c: C.red, p: [0.62, 0.08, 0], s: [1, 0.6, 1] },
  { geo: sp(0.2), c: C.white, p: [0.62, 0.0, 0], s: [1, 0.6, 1] },
];
/** A thin rod from (x0, y0) to (x1, y1) in the tool plane. */
function line(x0: number, y0: number, x1: number, y1: number, r: number, c: string): Part[] {
  const dx = x1 - x0;
  const dy = y1 - y0;
  return [{ geo: cy(r, r, Math.hypot(dx, dy), 6), c, p: [(x0 + x1) / 2, (y0 + y1) / 2, 0], r: [0, 0, Math.atan2(-dx, dy)] }];
}
export function toolBucket(full: boolean): Part[] {
  const out: Part[] = [
    { geo: cy(0.62, 0.48, 0.95, 28), c: C.oak, p: [0, -0.1, 0] },
    { geo: to(0.6, 0.05), c: C.steel, p: [0, 0.22, 0], r: [Math.PI / 2, 0, 0] },
    { geo: to(0.51, 0.05), c: C.steel, p: [0, -0.4, 0], r: [Math.PI / 2, 0, 0] },
    { geo: to(0.6, 0.045, Math.PI), c: C.slate, p: [0, 0.37, 0], r: [0, Math.PI / 4, 0] },
  ];
  out.push({ geo: cy(0.56, 0.56, 0.02, 28), c: full ? C.sky : C.walnut, p: [0, 0.385, 0] });
  return out;
}

// ---- ores and ingots (pose 'stand'; ONE rock, ONE ingot shape, metal = hue; same size class) ----
export function ore(metal: Ramp, coal = false): Part[] {
  const rock = coal ? C.dusk : C.slate;
  const out: Part[] = [{ geo: ic(0.8), c: rock, s: [1.15, 0.8, 1], flat: true }];
  const bits: V3[] = [[0.35, 0.42, 0.25], [-0.3, 0.38, 0.32], [0.05, 0.5, -0.2], [0.55, 0.05, 0.45], [-0.05, 0.1, 0.72]];
  for (const [i, p] of bits.entries()) out.push({ geo: ic(i % 2 ? 0.22 : 0.27), c: i % 2 ? metal.l : metal.m, p, r: [i, i * 2, 0], flat: true });
  return out;
}
export const nugget = (m: Ramp): Part[] => [
  { geo: ic(0.62), c: m.m, s: [1.2, 0.8, 1], flat: true },
  { geo: ic(0.4), c: m.l, p: [0.6, -0.1, 0.35], r: [1, 2, 0], flat: true },
];
export const ingot = (m: Ramp): Part[] => [
  // a square frustum (4-sided cylinder turned 45 degrees), stretched to a bar: narrower top than foot
  { geo: cy(0.62, 0.8, 0.85, 4), c: m.m, s: [1.55, 1, 0.75], r: [0, Math.PI / 4, 0], flat: true },
  { geo: rb(0.9, 0.04, 0.3, 0.02), c: m.l, p: [-0.05, 0.43, -0.05] },
];

const HEART: readonly [number, number][] = [...arc(-0.36, 0.28, 0.4, -0.75, Math.PI, 12), [0, -0.85], ...arc(0.36, 0.28, 0.4, 0, Math.PI + 0.75, 12).reverse().reverse()];
const MOON: readonly [number, number][] = [...arc(0, 0, 0.85, Math.PI * 0.3, Math.PI * 1.7, 20), ...arc(0.42, 0, 0.7, Math.PI * 1.42, Math.PI * 0.58, 20)];
const SHIELD: readonly [number, number][] = [[-0.65, 0.7], [0.65, 0.7], [0.65, 0.05], ...arc(-0.35, 0.05, 1.0, 0, -1.25, 8), ...arc(0.35, 0.05, 1.0, Math.PI + 1.25, Math.PI, 8)];

// ---- the shape library (natural parts use C, ramp parts use k) ----
const T = (k: Ramp): Ramp => k;
const SHAPES: Record<string, Shape> = {
  pickaxe: { pose: 'face', parts: (k) => toolPickaxe(T(k)) },
  axe: { pose: 'face', parts: (k) => toolAxe(k) },
  shovel: { pose: 'face', parts: (k) => toolShovel(k) },
  sword: { pose: 'face', parts: (k) => toolSword(k) },
  hammer: { pose: 'face', parts: (k) => toolHammer(k) },
  rod: { pose: 'face', parts: (k) => toolRod(k) },
  bucket: { pose: 'stand', parts: () => toolBucket(false) },
  bucket_full: { pose: 'stand', parts: () => toolBucket(true) },
  ore: { pose: 'stand', parts: (k) => ore(k) },
  coal: { pose: 'stand', parts: (k) => ore(k, true) },
  nugget: { pose: 'stand', parts: (k) => nugget(k) },
  ingot: { pose: 'stand', parts: (k) => ingot(k) },

  // ---- mono-hue charms (k = branch ramp) ----
  mug: { pose: 'stand', parts: (k) => [
    { geo: cy(0.46, 0.5, 1.05, 24), c: k.m },
    { geo: to(0.49, 0.07), c: k.d, p: [0, -0.3, 0], r: [Math.PI / 2, 0, 0] },
    { geo: to(0.3, 0.12, Math.PI), c: k.d, p: [0.5, 0.02, 0], r: [0, 0, -Math.PI / 2] },
    { geo: sp(0.3), c: k.l, p: [-0.15, 0.55, 0.1] }, { geo: sp(0.28), c: k.l, p: [0.18, 0.56, -0.12] }, { geo: sp(0.26), c: k.l, p: [0.12, 0.6, 0.22] },
  ] },
  boot: { pose: 'stand', turn: 0.7, parts: (k) => [
    { geo: rb(0.55, 1.0, 0.55, 0.2), c: k.m, p: [-0.3, 0.2, 0] },
    { geo: rb(1.25, 0.46, 0.55, 0.2), c: k.m, p: [0.05, -0.32, 0] },
    { geo: sp(0.3), c: k.m, p: [0.6, -0.3, 0], s: [1, 0.8, 0.9] },
    { geo: rb(1.45, 0.14, 0.6, 0.06), c: k.d, p: [0.08, -0.6, 0] },
    { geo: rb(0.64, 0.2, 0.62, 0.08), c: k.l, p: [-0.3, 0.68, 0] },
  ] },
  eye: { pose: 'face', parts: (k) => [
    { geo: sp(0.85), c: k.l, s: [1, 0.55, 0.3] },
    { geo: sp(0.4), c: k.m, p: [0, 0, 0.12], s: [1, 1, 0.4] },
    { geo: sp(0.2), c: k.d, p: [0, 0, 0.26], s: [1, 1, 0.4] },
    { geo: to(0.86, 0.07, Math.PI), c: k.d, p: [0, -0.08, 0.05], s: [1, 0.62, 1] },
  ] },
  house: { pose: 'stand', parts: (k) => [
    { geo: rb(1.1, 0.8, 1.0, 0.08), c: k.l, p: [0, -0.3, 0] },
    { geo: cy(0.01, 0.92, 0.7, 4), c: k.d, p: [0, 0.42, 0], s: [1.15, 1, 0.98], r: [0, Math.PI / 4, 0], flat: true },
    { geo: rb(0.3, 0.46, 0.08, 0.05), c: k.m, p: [0.1, -0.47, 0.5] },
    { geo: rb(0.18, 0.4, 0.18, 0.04), c: k.m, p: [0.3, 0.65, -0.15] },
  ] },
  hourglass: { pose: 'stand', turn: 0.3, parts: (k) => [
    { geo: rb(1.0, 0.16, 0.8, 0.06), c: k.d, p: [0, 0.72, 0] },
    { geo: rb(1.0, 0.16, 0.8, 0.06), c: k.d, p: [0, -0.72, 0] },
    { geo: sp(0.38), c: k.m, p: [0, 0.3, 0], s: [1, 1.05, 1] },
    { geo: sp(0.38), c: k.m, p: [0, -0.3, 0], s: [1, 1.05, 1] },
    { geo: sp(0.3), c: k.l, p: [0, -0.42, 0], s: [1, 0.6, 1] },
    { geo: cy(0.1, 0.1, 0.3, 10), c: k.m },
    { geo: cy(0.06, 0.06, 1.3, 8), c: k.d, p: [0.44, 0, 0] }, { geo: cy(0.06, 0.06, 1.3, 8), c: k.d, p: [-0.44, 0, 0] },
  ] },
  barrel: { pose: 'stand', parts: (k) => [
    { geo: cy(0.52, 0.52, 1.1, 24), c: k.m, s: [1, 1, 1] },
    { geo: cy(0.6, 0.6, 0.6, 24), c: k.m },
    { geo: to(0.56, 0.05), c: k.d, p: [0, 0.32, 0], r: [Math.PI / 2, 0, 0] },
    { geo: to(0.56, 0.05), c: k.d, p: [0, -0.32, 0], r: [Math.PI / 2, 0, 0] },
    { geo: cy(0.46, 0.46, 0.02, 24), c: k.l, p: [0, 0.56, 0] },
  ] },
  twinbarrel: { pose: 'stand', parts: (k) => [
    ...[-0.55, 0.55].flatMap((x) => [
      { geo: cy(0.42, 0.42, 1.0, 22), c: k.m, p: [x, 0, x * -0.3] as V3 },
      { geo: to(0.43, 0.045), c: k.d, p: [x, 0.25, x * -0.3] as V3, r: [Math.PI / 2, 0, 0] as V3 },
      { geo: to(0.43, 0.045), c: k.d, p: [x, -0.25, x * -0.3] as V3, r: [Math.PI / 2, 0, 0] as V3 },
      { geo: cy(0.36, 0.36, 0.02, 22), c: k.l, p: [x, 0.51, x * -0.3] as V3 },
    ]),
  ] },
  tap: { pose: 'stand', turn: 0.6, parts: (k) => [
    { geo: rb(0.3, 1.1, 0.8, 0.1), c: k.d, p: [-0.75, 0, 0] },
    { geo: cy(0.2, 0.2, 0.9, 18), c: k.m, p: [-0.2, 0.15, 0], r: [0, 0, Math.PI / 2] },
    { geo: cy(0.18, 0.13, 0.5, 18), c: k.m, p: [0.25, -0.1, 0] },
    { geo: rb(0.16, 0.75, 0.16, 0.07), c: k.l, p: [-0.1, 0.62, 0], r: [0, 0, -0.25] },
    { geo: sp(0.14), c: k.l, p: [0.02, 1.0, 0] },
    { geo: sp(0.15), c: k.l, p: [0.25, -0.62, 0], s: [1, 1.35, 1] },
  ] },
  heart: { pose: 'face', parts: (k) => [
    { geo: ext(HEART, 0.16, 0.2), c: k.m, s: [0.85, 0.85, 1] },
    { geo: sp(0.14), c: k.l, p: [-0.42, 0.38, 0.3], s: [1, 1, 0.4] },
  ] },
  gem: { pose: 'stand', parts: (k) => [
    { geo: cy(0.45, 0.8, 0.35, 8), c: k.l, p: [0, 0.3, 0], flat: true },
    { geo: co(0.8, 0.95, 8), c: k.m, p: [0, -0.35, 0], r: [Math.PI, 0, 0], flat: true },
  ] },
  crowd: { pose: 'stand', parts: (k) => [
    ...([[-0.6, -0.15, k.d], [0.6, -0.15, k.d], [0, 0, k.m]] as const).flatMap(([x, z, c]) => [
      { geo: ca(0.3, 0.35), c, p: [x, -0.4 + (x === 0 ? 0.1 : 0), z] as V3 },
      { geo: sp(0.3), c: k.l, p: [x, 0.25 + (x === 0 ? 0.1 : 0), z] as V3 },
    ]),
  ] },
  chair: { pose: 'stand', turn: 0.55, parts: (k) => [
    { geo: rb(0.9, 0.16, 0.85, 0.05), c: k.m, p: [0, -0.05, 0] },
    { geo: rb(0.8, 0.14, 0.75, 0.06), c: k.l, p: [0, 0.07, 0.03] },
    { geo: rb(0.9, 0.95, 0.14, 0.05), c: k.m, p: [0, 0.48, -0.36] },
    ...[[-0.36, 0.33], [0.36, 0.33], [-0.36, -0.33], [0.36, -0.33]].map(([x, z]) => ({ geo: rb(0.13, 0.62, 0.13, 0.04), c: k.d, p: [x!, -0.42, z!] as V3 })),
  ] },
  crown: { pose: 'stand', parts: (k) => [
    { geo: cy(0.62, 0.62, 0.45, 28, ), c: k.m, p: [0, -0.2, 0] },
    ...[0, 1, 2, 3, 4].map((i) => {
      const a = (i / 5) * Math.PI * 2 + 0.3;
      return { geo: co(0.18, 0.45, 12), c: k.m, p: [Math.cos(a) * 0.55, 0.22, Math.sin(a) * 0.55] as V3 };
    }),
    ...[0, 1, 2, 3, 4].map((i) => {
      const a = (i / 5) * Math.PI * 2 + 0.3;
      return { geo: sp(0.09), c: k.l, p: [Math.cos(a) * 0.55, 0.47, Math.sin(a) * 0.55] as V3 };
    }),
    { geo: to(0.63, 0.06), c: k.d, p: [0, -0.38, 0], r: [Math.PI / 2, 0, 0] },
  ] },
  cauldron: { pose: 'stand', parts: (k) => [
    { geo: sp(0.7), c: k.d, p: [0, -0.15, 0], s: [1, 0.85, 1] },
    { geo: to(0.6, 0.1), c: k.d, p: [0, 0.32, 0], r: [Math.PI / 2, 0, 0] },
    { geo: cy(0.56, 0.56, 0.04, 24), c: k.m, p: [0, 0.3, 0] },
    { geo: sp(0.14), c: k.l, p: [0.15, 0.4, 0.1] }, { geo: sp(0.1), c: k.l, p: [-0.2, 0.38, -0.1] },
    { geo: ca(0.1, 0.25), c: k.l, p: [0.05, 0.75, 0], r: [0, 0, 0.3] },
  ] },
  bowl: { pose: 'stand', parts: (k) => [
    { geo: cy(0.85, 0.48, 0.6, 28), c: k.m, p: [0, -0.15, 0] },
    { geo: to(0.84, 0.08), c: k.d, p: [0, 0.15, 0], r: [Math.PI / 2, 0, 0] },
    { geo: rb(0.6, 0.12, 0.6, 0.05), c: k.d, p: [0, -0.5, 0] },
    { geo: sp(0.32), c: k.l, p: [-0.22, 0.25, 0.1] }, { geo: sp(0.3), c: k.l, p: [0.25, 0.22, -0.15] }, { geo: sp(0.26), c: k.l, p: [0.12, 0.3, 0.3] },
    { geo: ca(0.07, 0.25), c: k.l, p: [0, 0.75, 0], r: [0, 0, 0.3] },
  ] },
  drumstick: { pose: 'face', parts: (k) => [
    { geo: sp(0.62), c: k.m, p: [0.25, 0.3, 0], s: [1.15, 0.95, 0.75] },
    { geo: rb(0.24, 0.9, 0.24, 0.11), c: k.l, p: [-0.32, -0.38, 0], r: [0, 0, 0.75] },
    { geo: sp(0.19), c: k.l, p: [-0.72, -0.62, 0] }, { geo: sp(0.19), c: k.l, p: [-0.56, -0.8, 0] },
    { geo: sp(0.16), c: k.l, p: [0.05, 0.55, 0.38], s: [1, 0.6, 0.4] },
  ] },
  coin: { pose: 'face', parts: (k) => [
    { geo: cy(0.85, 0.85, 0.22, 32), c: k.m, r: [Math.PI / 2, 0, 0] },
    { geo: to(0.68, 0.06), c: k.d, p: [0, 0, 0.12] },
    { geo: rb(0.22, 0.6, 0.06, 0.03), c: k.l, p: [0, 0, 0.13] },
  ] },
  spoon: { pose: 'face', parts: (k) => [
    { geo: sp(0.5), c: k.m, p: [0.32, 0.38, 0], s: [0.9, 1.15, 0.4], r: [0, 0, -0.785] },
    { geo: sp(0.34), c: k.l, p: [0.3, 0.4, 0.1], s: [0.85, 1.1, 0.3], r: [0, 0, -0.785] },
    { geo: rb(0.22, 1.25, 0.16, 0.08), c: k.d, p: [-0.32, -0.32, 0], r: [0, 0, 0.785] },
  ] },
  crate: { pose: 'stand', parts: (k) => [
    { geo: rb(1.1, 0.8, 1.0, 0.06), c: k.m },
    { geo: rb(1.14, 0.14, 1.04, 0.04), c: k.d, p: [0, 0.33, 0] },
    { geo: rb(1.14, 0.14, 1.04, 0.04), c: k.d, p: [0, -0.33, 0] },
    { geo: rb(0.12, 0.8, 1.04, 0.03), c: k.l, p: [0, 0, 0], r: [0, 0, 0.62] },
  ] },
  flame: { pose: 'stand', parts: (k) => [
    { geo: rb(1.2, 0.22, 0.3, 0.1), c: C.walnut, p: [0, -0.62, 0.15], r: [0, 0.5, 0] },
    { geo: rb(1.2, 0.22, 0.3, 0.1), c: C.oak, p: [0, -0.62, -0.1], r: [0, -0.5, 0] },
    { geo: sp(0.5), c: k.d, p: [0, -0.2, 0] },
    { geo: co(0.5, 1.0, 20), c: k.d, p: [0, 0.4, 0] },
    { geo: sp(0.35), c: k.m, p: [0.02, -0.15, 0.1] },
    { geo: co(0.35, 0.6, 20), c: k.m, p: [0.02, 0.3, 0.1] },
    { geo: sp(0.18), c: k.l, p: [0.05, -0.15, 0.25] },
  ] },
  chefhat: { pose: 'stand', parts: (k) => [
    { geo: cy(0.5, 0.5, 0.45, 24), c: k.m, p: [0, -0.35, 0] },
    { geo: sp(0.4), c: k.l, p: [-0.3, 0.2, 0] }, { geo: sp(0.45), c: k.l, p: [0.15, 0.32, 0] }, { geo: sp(0.38), c: k.l, p: [0, 0.2, 0.3] },
    { geo: to(0.5, 0.06), c: k.d, p: [0, -0.55, 0], r: [Math.PI / 2, 0, 0] },
  ] },
  leaf: { pose: 'face', parts: (k) => [
    { geo: sp(0.75), c: k.m, p: [0.1, 0.1, 0], s: [0.6, 1.1, 0.25], r: [0, 0, -0.6] },
    { geo: rb(0.08, 1.4, 0.1, 0.03), c: k.d, p: [0.05, 0.05, 0.12], r: [0, 0, -0.6] },
    { geo: rb(0.12, 0.45, 0.12, 0.05), c: k.d, p: [-0.55, -0.75, 0], r: [0, 0, -0.6] },
  ] },
  sprout: { pose: 'stand', parts: (k) => [
    { geo: sp(0.65), c: k.d, p: [0, -0.55, 0], s: [1.2, 0.5, 1.1] },
    { geo: cy(0.07, 0.09, 0.75, 10), c: k.m, p: [0, 0, 0] },
    { geo: sp(0.42), c: k.m, p: [-0.38, 0.42, 0], s: [1.1, 0.45, 0.65], r: [0, 0, 0.45] },
    { geo: sp(0.42), c: k.l, p: [0.38, 0.5, 0], s: [1.1, 0.45, 0.65], r: [0, 0, -0.45] },
  ] },
  seed: { pose: 'face', parts: (k) => [
    { geo: sp(0.6), c: k.m, s: [0.75, 1.05, 0.5], r: [0, 0, -0.5] },
    { geo: sp(0.22), c: k.l, p: [-0.15, 0.25, 0.18], s: [0.8, 1.2, 0.4], r: [0, 0, -0.5] },
    { geo: cy(0.04, 0.06, 0.4, 8), c: k.d, p: [0.32, 0.65, 0], r: [0, 0, -0.5] },
    { geo: sp(0.2), c: k.d, p: [0.5, 0.82, 0], s: [1.2, 0.5, 0.5], r: [0, 0, -0.3] },
  ] },
  seeds2: { pose: 'face', parts: (k) => [
    { geo: sp(0.45), c: k.m, p: [-0.38, -0.15, 0], s: [0.75, 1.05, 0.5], r: [0, 0, 0.4] },
    { geo: sp(0.45), c: k.l, p: [0.38, 0.15, 0], s: [0.75, 1.05, 0.5], r: [0, 0, -0.4] },
    { geo: rb(0.5, 0.12, 0.12, 0.05), c: k.d, p: [0, 0, 0.2], r: [0, 0, 0.3] },
  ] },
  fist: { pose: 'stand', turn: 0.55, parts: (k) => [
    { geo: rb(0.9, 0.7, 0.7, 0.25), c: k.m, p: [0, 0, 0] },
    ...[-0.3, -0.1, 0.1, 0.3].map((x) => ({ geo: rb(0.22, 0.24, 0.25, 0.1), c: k.l, p: [x, 0.18, 0.4] as V3 })),
    { geo: rb(0.3, 0.42, 0.24, 0.11), c: k.l, p: [-0.5, -0.05, 0.25], r: [0, 0, 0.3] },
    { geo: rb(0.6, 0.5, 0.6, 0.15), c: k.d, p: [0, -0.55, -0.05] },
  ] },
  wheat: { pose: 'face', parts: (k) => [
    ...[-0.3, 0, 0.3].flatMap((x, i) => [
      { geo: cy(0.04, 0.05, 1.2, 8), c: k.d, p: [x * 0.6, -0.35, 0] as V3, r: [0, 0, -x * 0.6] as V3 },
      ...[0, 1, 2, 3].map((j) => ({ geo: sp(0.13), c: i === 1 ? k.l : k.m, p: [x * 1.5 + (j % 2 ? 0.07 : -0.07), 0.25 + j * 0.17, 0] as V3, s: [0.9, 1.3, 0.8] as V3 })),
    ]),
    { geo: to(0.12, 0.05), c: k.l, p: [0, -0.3, 0.05], r: [Math.PI / 2, 0, 0] },
  ] },
  arrow: { pose: 'face', parts: (k) => [
    { geo: rb(1.4, 0.2, 0.15, 0.07), c: k.m, p: [-0.15, 0, 0] },
    { geo: co(0.38, 0.55, 3), c: k.l, p: [0.75, 0, 0], r: [0, 0, -Math.PI / 2], s: [1, 1, 0.4] },
    { geo: rb(0.3, 0.55, 0.12, 0.05), c: k.d, p: [-0.8, 0, 0] },
  ] },
  clover: { pose: 'face', parts: (k) => [
    ...[0, 1, 2, 3].map((i) => {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      return { geo: sp(0.36), c: i === 1 ? k.l : k.m, p: [Math.cos(a) * 0.36, Math.sin(a) * 0.36 + 0.15, 0] as V3, s: [1, 1, 0.45] as V3 };
    }),
    { geo: rb(0.1, 0.7, 0.1, 0.04), c: k.d, p: [0.12, -0.6, 0], r: [0, 0, 0.3] },
  ] },
  book: { pose: 'stand', turn: 0.5, parts: (k) => [
    { geo: rb(1.0, 1.3, 0.36, 0.07), c: k.m },
    { geo: rb(0.9, 1.18, 0.3, 0.03), c: k.l, p: [0.08, 0, 0] },
    { geo: rb(0.18, 1.34, 0.4, 0.07), c: k.d, p: [-0.46, 0, 0] },
    { geo: rb(0.5, 0.36, 0.06, 0.03), c: k.d, p: [0.08, 0.2, 0.19] },
    { geo: rb(0.3, 0.12, 0.06, 0.02), c: k.l, p: [0.08, 0.2, 0.22] },
  ] },
  fence: { pose: 'stand', parts: (k) => [
    ...[-0.6, 0, 0.6].flatMap((x) => [
      { geo: rb(0.24, 1.1, 0.18, 0.06), c: k.m, p: [x, 0, 0] as V3 },
      { geo: co(0.17, 0.25, 4), c: k.m, p: [x, 0.66, 0] as V3, r: [0, Math.PI / 4, 0] as V3, flat: true },
    ]),
    { geo: rb(1.6, 0.16, 0.12, 0.05), c: k.d, p: [0, 0.18, 0.12] },
    { geo: rb(1.6, 0.16, 0.12, 0.05), c: k.d, p: [0, -0.28, 0.12] },
    { geo: sp(0.65), c: k.l, p: [0, -0.7, -0.2], s: [1.5, 0.25, 0.7] },
  ] },
  tree: { pose: 'stand', parts: (k) => [
    { geo: rb(0.26, 0.7, 0.26, 0.08), c: k.d, p: [0, -0.62, 0] },
    { geo: sp(0.55), c: k.m, p: [-0.25, 0.1, 0] }, { geo: sp(0.55), c: k.m, p: [0.28, 0.05, 0.1] }, { geo: sp(0.55), c: k.l, p: [0, 0.45, 0.05] },
    { geo: sp(0.11), c: k.d === C.forest ? C.red : k.l, p: [0.25, 0.25, 0.55] }, { geo: sp(0.11), c: k.d === C.forest ? C.red : k.l, p: [-0.3, 0.1, 0.5] },
  ] },
  flower: { pose: 'face', parts: (k) => [
    ...[0, 1, 2, 3, 4].map((i) => {
      const a = (i / 5) * Math.PI * 2 + Math.PI / 2;
      return { geo: sp(0.3), c: k.m, p: [Math.cos(a) * 0.38, Math.sin(a) * 0.38 + 0.2, 0] as V3, s: [1, 1, 0.4] as V3 };
    }),
    { geo: sp(0.22), c: k.l, p: [0, 0.2, 0.1], s: [1, 1, 0.6] },
    { geo: rb(0.1, 0.75, 0.1, 0.04), c: k.d, p: [0, -0.55, 0] },
    { geo: sp(0.2), c: k.d, p: [0.2, -0.55, 0], s: [1.4, 0.6, 0.5], r: [0, 0, 0.4] },
  ] },
  moon: { pose: 'face', parts: (k) => [
    { geo: ext(MOON, 0.16, 0.16), c: k.m },
    { geo: sp(0.12), c: k.l, p: [0.55, 0.55, 0], s: [1, 1, 0.5] },
    { geo: sp(0.08), c: k.l, p: [0.72, 0.15, 0], s: [1, 1, 0.5] },
  ] },
  reel: { pose: 'face', parts: (k) => [
    { geo: cy(0.7, 0.7, 0.3, 32), c: k.m, r: [Math.PI / 2, 0, 0] },
    { geo: cy(0.42, 0.42, 0.34, 24), c: k.l, r: [Math.PI / 2, 0, 0] },
    { geo: cy(0.14, 0.14, 0.4, 12), c: k.d, r: [Math.PI / 2, 0, 0] },
    { geo: rb(0.18, 0.55, 0.14, 0.06), c: k.d, p: [0.35, -0.35, 0.25], r: [0, 0, 0.8] },
    { geo: sp(0.14), c: k.l, p: [0.55, -0.55, 0.3] },
  ] },
  rodcharm: { pose: 'face', parts: (k) => [
    { geo: cy(0.05, 0.09, 2.1, 12), c: k.m, p: [0, 0.05, 0] },
    { geo: rb(0.16, 0.42, 0.16, 0.07), c: k.d, p: [0, -0.85, 0] },
    { geo: cy(0.2, 0.2, 0.14, 20), c: k.d, p: [0.17, -0.5, 0], r: [0, 0, Math.PI / 2] },
    { geo: cy(0.012, 0.012, 1.0, 4), c: k.l, p: [0.3, 0.6, 0], r: [0, 0, -0.08] },
    { geo: sp(0.17), c: k.l, p: [0.34, 0.05, 0] },
  ] },
  worm: { pose: 'face', parts: (k) => [
    ...[0, 1, 2, 3, 4].map((i) => ({ geo: sp(0.3 - i * 0.02), c: i === 0 ? k.l : k.m, p: [0.62 - i * 0.31, Math.sin(i * 1.3) * 0.28, 0] as V3, s: [1, 1, 0.8] as V3 })),
    { geo: sp(0.06), c: k.d, p: [0.7, 0.1, 0.24] },
  ] },
  drop: { pose: 'face', parts: (k) => [
    { geo: sp(0.6), c: k.m, p: [0, -0.25, 0], s: [1, 1, 0.6] },
    { geo: co(0.52, 0.85, 24), c: k.m, p: [0, 0.6, 0], s: [1, 1, 0.6] },
    { geo: sp(0.16), c: k.l, p: [-0.25, -0.05, 0.25], s: [0.7, 1.2, 0.4] },
  ] },
  trophy: { pose: 'stand', parts: (k) => [
    { geo: cy(0.6, 0.25, 0.75, 24), c: k.m, p: [0, 0.35, 0] },
    { geo: to(0.24, 0.07), c: k.m, p: [0.62, 0.35, 0] },
    { geo: to(0.24, 0.07), c: k.m, p: [-0.62, 0.35, 0] },
    { geo: cy(0.08, 0.1, 0.35, 12), c: k.d, p: [0, -0.2, 0] },
    { geo: rb(0.75, 0.25, 0.6, 0.08), c: k.d, p: [0, -0.5, 0] },
    { geo: cy(0.52, 0.52, 0.03, 24), c: k.l, p: [0, 0.73, 0] },
  ] },
  anchor: { pose: 'face', parts: (k) => [
    { geo: rb(0.2, 1.3, 0.2, 0.08), c: k.m, p: [0, 0, 0] },
    { geo: to(0.2, 0.07), c: k.d, p: [0, 0.78, 0] },
    { geo: rb(0.8, 0.16, 0.2, 0.07), c: k.d, p: [0, 0.42, 0] },
    { geo: to(0.6, 0.1, Math.PI), c: k.m, p: [0, -0.15, 0], r: [0, 0, Math.PI] },
    { geo: co(0.17, 0.32, 3), c: k.l, p: [0.62, -0.02, 0], s: [1, 1, 0.5] },
    { geo: co(0.17, 0.32, 3), c: k.l, p: [-0.62, -0.02, 0], s: [1, 1, 0.5] },
  ] },
  wave: { pose: 'face', parts: (k) => [
    ...[0, 1].flatMap((row) => [0, 1, 2].map((i) => ({ geo: to(0.28, 0.1, Math.PI), c: row ? k.m : k.l, p: [-0.56 + i * 0.56, 0.3 - row * 0.55, 0] as V3 }))),
  ] },
  fish: { pose: 'face', parts: (k) => [
    { geo: sp(0.65), c: k.m, p: [-0.1, 0, 0], s: [1.25, 0.8, 0.45] },
    { geo: sp(0.4), c: k.l, p: [-0.15, -0.18, 0.1], s: [1.4, 0.45, 0.4] },
    { geo: co(0.42, 0.5, 3), c: k.d, p: [0.85, 0, 0], r: [0, 0, Math.PI / 2], s: [1, 1, 0.3] },
    { geo: co(0.22, 0.35, 3), c: k.d, p: [-0.05, 0.55, 0], s: [1, 1, 0.3] },
    { geo: sp(0.1), c: C.black, p: [-0.62, 0.12, 0.2] },
  ] },
  hook: { pose: 'face', parts: (k) => [
    { geo: rb(0.13, 1.1, 0.13, 0.06), c: k.m, p: [0.3, 0.25, 0] },
    { geo: to(0.32, 0.075, Math.PI * 1.15), c: k.m, p: [-0.02, -0.3, 0], r: [0, 0, Math.PI * 0.95] },
    { geo: co(0.1, 0.24, 3), c: k.l, p: [-0.34, -0.12, 0] },
    { geo: to(0.12, 0.05), c: k.d, p: [0.3, 0.9, 0] },
  ] },
  lantern: { pose: 'stand', parts: (k) => [
    { geo: rb(0.7, 0.8, 0.7, 0.1), c: k.l, p: [0, -0.15, 0] },
    { geo: rb(0.82, 0.16, 0.82, 0.06), c: k.d, p: [0, -0.6, 0] },
    { geo: co(0.55, 0.4, 4), c: k.d, p: [0, 0.42, 0], r: [0, Math.PI / 4, 0], flat: true },
    ...[[-0.33, -0.33], [0.33, -0.33], [-0.33, 0.33], [0.33, 0.33]].map(([x, z]) => ({ geo: rb(0.1, 0.84, 0.1, 0.03), c: k.m, p: [x!, -0.15, z!] as V3 })),
    { geo: to(0.15, 0.05), c: k.d, p: [0, 0.75, 0] },
  ] },
  bag: { pose: 'stand', parts: (k) => [
    { geo: sp(0.68), c: k.m, p: [0, -0.2, 0], s: [1, 0.95, 0.9] },
    { geo: cy(0.18, 0.32, 0.35, 16), c: k.m, p: [0, 0.55, 0] },
    { geo: to(0.24, 0.07), c: k.d, p: [0, 0.42, 0], r: [Math.PI / 2, 0, 0] },
    { geo: rb(0.4, 0.3, 0.1, 0.05), c: k.l, p: [0, -0.15, 0.6] },
  ] },
  shield: { pose: 'face', parts: (k) => [
    { geo: ext(SHIELD, 0.24, 0.08), c: k.m },
    { geo: rb(0.22, 1.3, 0.1, 0.04), c: k.l, p: [0, 0.0, 0.17] },
    { geo: rb(1.0, 0.22, 0.1, 0.04), c: k.l, p: [0, 0.3, 0.17] },
  ] },
  swords2: { pose: 'face', parts: (k) => [
    ...[1, -1].flatMap((sgn) => {
      const rz = sgn * -0.785;
      const at = (x: number, y: number): V3 => [x * Math.cos(rz) - y * Math.sin(rz), x * Math.sin(rz) + y * Math.cos(rz), sgn * 0.08];
      return [
        { geo: rb(0.2, 1.3, 0.08, 0.04), c: sgn > 0 ? k.l : k.m, p: at(0, 0.25), r: [0, 0, rz] as V3 },
        { geo: rb(0.6, 0.14, 0.16, 0.06), c: k.d, p: at(0, -0.45), r: [0, 0, rz] as V3 },
        { geo: rb(0.13, 0.36, 0.13, 0.05), c: k.d, p: at(0, -0.7), r: [0, 0, rz] as V3 },
      ];
    }),
  ] },
  bolt: { pose: 'face', parts: (k) => [
    { geo: ext([[0.15, 1.0], [-0.5, -0.05], [-0.02, -0.05], [-0.25, -1.0], [0.5, 0.15], [0.02, 0.15], [0.3, 1.0]], 0.26, 0.07), c: k.m },
  ] },
  skull: { pose: 'stand', turn: 0.55, parts: (k) => [
    { geo: sp(0.62), c: k.l, p: [0, 0.15, 0] },
    { geo: rb(0.7, 0.4, 0.6, 0.15), c: k.l, p: [0, -0.35, 0.08] },
    { geo: sp(0.16), c: k.d, p: [-0.22, 0.08, 0.5], s: [1, 1.1, 0.5] },
    { geo: sp(0.16), c: k.d, p: [0.22, 0.08, 0.5], s: [1, 1.1, 0.5] },
    { geo: co(0.07, 0.14, 3), c: k.d, p: [0, -0.15, 0.6], r: [Math.PI, 0, 0] },
  ] },
  chest: { pose: 'stand', parts: (k) => [
    { geo: rb(1.25, 0.6, 0.8, 0.06), c: k.m, p: [0, -0.3, 0] },
    { geo: cy(0.4, 0.4, 1.25, 20, ), c: k.m, p: [0, 0.03, 0], r: [0, 0, Math.PI / 2] },
    { geo: rb(0.14, 1.06, 0.86, 0.04), c: k.d, p: [-0.38, -0.12, 0] },
    { geo: rb(0.14, 1.06, 0.86, 0.04), c: k.d, p: [0.38, -0.12, 0] },
    { geo: rb(0.22, 0.26, 0.1, 0.04), c: k.l, p: [0, -0.05, 0.42] },
  ] },
  helm: { pose: 'stand', turn: 0.6, parts: (k) => [
    { geo: cy(0.6, 0.64, 0.85, 26), c: k.m, p: [0, -0.2, 0] },
    { geo: sp(0.6), c: k.m, p: [0, 0.22, 0] },
    { geo: rb(0.85, 0.12, 0.2, 0.05), c: k.d, p: [0, 0.0, 0.55] },
    { geo: rb(0.12, 0.5, 0.2, 0.05), c: k.d, p: [0, -0.3, 0.57] },
    { geo: ca(0.13, 0.55), c: k.l, p: [0, 0.85, -0.05], r: [0.6, 0, 0] },
  ] },
  bone: { pose: 'face', parts: (k) => [
    { geo: rb(1.2, 0.24, 0.24, 0.11), c: k.l, r: [0, 0, 0.6] },
    ...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => {
      const cx = a! * 0.62 * Math.cos(0.6) - b! * 0.12 * Math.sin(0.6);
      const cy2 = a! * 0.62 * Math.sin(0.6) + b! * 0.12 * Math.cos(0.6);
      return { geo: sp(0.2), c: a! > 0 ? k.l : k.m, p: [cx, cy2, 0] as V3 };
    }),
    { geo: rb(0.1, 0.1, 0.05, 0.02), c: k.d, p: [-0.05, 0, 0.13], r: [0, 0, 0.6] },
  ] },
  basket: { pose: 'stand', parts: (k) => [
    { geo: cy(0.68, 0.52, 0.65, 24), c: k.m, p: [0, -0.25, 0] },
    { geo: to(0.66, 0.07), c: k.d, p: [0, 0.08, 0], r: [Math.PI / 2, 0, 0] },
    { geo: to(0.58, 0.07, Math.PI), c: k.d, p: [0, 0.1, 0], r: [0, Math.PI / 4, 0] },
    { geo: sp(0.3), c: k.l, p: [-0.15, 0.15, 0.1] }, { geo: sp(0.26), c: k.l, p: [0.25, 0.12, -0.05] },
  ] },
  cat: { pose: 'stand', turn: 0.55, parts: (k) => [
    { geo: rb(1.05, 0.85, 0.85, 0.32), c: k.m, p: [0, -0.1, 0] },
    { geo: co(0.22, 0.42, 4), c: k.m, p: [-0.3, 0.45, 0], r: [0, Math.PI / 4, 0.1], flat: true },
    { geo: co(0.22, 0.42, 4), c: k.m, p: [0.3, 0.45, 0], r: [0, Math.PI / 4, -0.1], flat: true },
    { geo: sp(0.09), c: k.d, p: [-0.22, -0.02, 0.43] }, { geo: sp(0.09), c: k.d, p: [0.22, -0.02, 0.43] },
    { geo: sp(0.07), c: k.l, p: [0, -0.18, 0.44] },
    { geo: rb(0.5, 0.2, 0.06, 0.03), c: k.l, p: [0, -0.3, 0.42] },
  ] },
  brush: { pose: 'face', parts: (k) => [
    { geo: rb(1.45, 1.2, 0.18, 0.06), c: k.d },
    { geo: rb(1.12, 0.88, 0.2, 0.03), c: k.l, p: [0, 0, 0.02] },
    { geo: sp(0.16), c: k.m, p: [0.28, 0.2, 0.12], s: [1, 1, 0.4] },
    { geo: co(0.42, 0.5, 3), c: k.m, p: [-0.15, -0.2, 0.12], s: [1, 1, 0.3] },
    { geo: co(0.3, 0.36, 3), c: k.m, p: [0.25, -0.27, 0.11], s: [1, 1, 0.3] },
  ] },
  scroll: { pose: 'face', parts: (k) => [
    { geo: rb(1.0, 1.1, 0.06, 0.03), c: k.l, p: [0, 0, 0] },
    { geo: cy(0.15, 0.15, 1.25, 16), c: k.m, p: [0, 0.6, 0.03], r: [0, 0, Math.PI / 2] },
    { geo: cy(0.15, 0.15, 1.25, 16), c: k.m, p: [0, -0.6, 0.03], r: [0, 0, Math.PI / 2] },
    { geo: rb(0.6, 0.07, 0.03, 0.01), c: k.d, p: [0, 0.2, 0.05] }, { geo: rb(0.6, 0.07, 0.03, 0.01), c: k.d, p: [0, 0, 0.05] },
    { geo: cy(0.14, 0.14, 0.06, 16), c: k.d, p: [0.22, -0.25, 0.06], r: [Math.PI / 2, 0, 0] },
  ] },
  pillow: { pose: 'stand', parts: (k) => [
    { geo: rb(1.3, 0.45, 0.95, 0.2), c: k.l, p: [0, -0.2, 0] },
    { geo: sp(0.14), c: k.d, p: [-0.6, -0.2, 0.42] }, { geo: sp(0.14), c: k.d, p: [0.6, -0.2, 0.42] },
    { geo: sp(0.14), c: k.m, p: [0.15, 0.42, 0], s: [1, 1, 0.5] }, { geo: sp(0.1), c: k.m, p: [0.42, 0.58, 0], s: [1, 1, 0.5] },
  ] },
  globe: { pose: 'stand', parts: (k) => [
    { geo: sp(0.68), c: k.m, p: [0, 0.12, 0] },
    { geo: sp(0.3), c: k.l, p: [-0.25, 0.32, 0.45], s: [1, 0.8, 0.5] }, { geo: sp(0.24), c: k.l, p: [0.3, -0.05, 0.5], s: [1, 1.2, 0.5] },
    { geo: to(0.78, 0.05, Math.PI), c: k.d, p: [0, 0.12, 0], r: [0, Math.PI / 4, -Math.PI / 2] },
    { geo: cy(0.08, 0.08, 0.3, 10), c: k.d, p: [0, -0.7, 0] },
    { geo: cy(0.4, 0.45, 0.12, 20), c: k.d, p: [0, -0.85, 0] },
  ] },
  ladder: { pose: 'face', parts: (k) => [
    { geo: rb(0.16, 1.9, 0.16, 0.06), c: k.m, p: [-0.38, 0, 0] },
    { geo: rb(0.16, 1.9, 0.16, 0.06), c: k.m, p: [0.38, 0, 0] },
    ...[-0.6, -0.2, 0.2, 0.6].map((y) => ({ geo: rb(0.72, 0.13, 0.12, 0.05), c: k.l, p: [0, y, 0.02] as V3 })),
  ] },
  // ---- tab charms (natural ramps given by the bake list) ----
  bread: { pose: 'stand', parts: (k) => [
    { geo: ca(0.48, 0.75), c: k.m, r: [0, 0, Math.PI / 2], s: [1, 1, 0.95], p: [0, -0.1, 0] },
    ...[-0.35, 0, 0.35].map((x) => ({ geo: rb(0.1, 0.06, 0.55, 0.03), c: k.l, p: [x, 0.37, 0] as V3, r: [0, 0, -0.5] as V3 })),
    { geo: rb(1.3, 0.12, 0.6, 0.06), c: k.d, p: [0, -0.5, 0] },
  ] },
  bricks: { pose: 'stand', parts: (k) => [
    { geo: rb(0.82, 0.4, 0.5, 0.06), c: k.m, p: [-0.44, -0.38, 0] },
    { geo: rb(0.82, 0.4, 0.5, 0.06), c: k.d, p: [0.44, -0.38, 0] },
    { geo: rb(0.82, 0.4, 0.5, 0.06), c: k.l, p: [0, 0.06, 0] },
    { geo: rb(1.75, 0.06, 0.48, 0.02), c: C.cream, p: [0, -0.15, 0] },
  ] },
  hat: { pose: 'stand', parts: (k) => [
    { geo: cy(0.85, 0.85, 0.12, 32), c: k.d, p: [0, -0.4, 0] },
    { geo: cy(0.45, 0.55, 0.75, 28), c: k.m, p: [0, 0.05, 0] },
    { geo: cy(0.56, 0.56, 0.16, 28), c: C.red, p: [0, -0.22, 0] },
    { geo: sp(0.3), c: k.l, p: [0.35, 0.5, -0.1], s: [0.35, 1.5, 0.5], r: [0, 0, -0.5] },
  ] },
  gift: { pose: 'stand', parts: (k) => [
    { geo: rb(1.1, 0.85, 1.0, 0.08), c: k.m, p: [0, -0.3, 0] },
    { geo: rb(1.2, 0.22, 1.1, 0.08), c: k.d, p: [0, 0.15, 0] },
    { geo: rb(0.2, 1.1, 1.12, 0.04), c: k.l, p: [0, -0.18, 0] },
    { geo: rb(1.22, 1.1, 0.2, 0.04), c: k.l, p: [0, -0.18, 0] },
    { geo: cy(0.18, 0.32, 0.18, 8), c: C.sky, p: [0, 0.4, 0], flat: true },
    { geo: co(0.32, 0.3, 8), c: C.navy, p: [0, 0.22, 0], r: [Math.PI, 0, 0], s: [1, 0.6, 1], flat: true },
  ] },
  magnifier: { pose: 'face', parts: (k) => [
    { geo: to(0.48, 0.12), c: k.m, p: [0.2, 0.25, 0] },
    { geo: cy(0.46, 0.46, 0.06, 28), c: C.sky, p: [0.2, 0.25, -0.02], r: [Math.PI / 2, 0, 0] },
    { geo: sp(0.12), c: C.white, p: [0.05, 0.42, 0.04], s: [1, 1, 0.3] },
    { geo: rb(0.2, 0.7, 0.2, 0.08), c: k.d, p: [-0.42, -0.42, 0], r: [0, 0, 0.785] },
  ] },
  logs: { pose: 'stand', parts: (k) => [
    ...([[-0.4, -0.3], [0.4, -0.3], [0, 0.32]] as const).flatMap(([x, y]) => [
      { geo: cy(0.36, 0.36, 1.1, 22), c: k.m, p: [x, y, 0] as V3, r: [Math.PI / 2, 0, 0] as V3 },
      { geo: cy(0.3, 0.3, 0.02, 22), c: k.l, p: [x, y, 0.56] as V3, r: [Math.PI / 2, 0, 0] as V3 },
      { geo: to(0.15, 0.025), c: k.d, p: [x, y, 0.575] as V3 },
    ]),
  ] },
  potion: { pose: 'stand', parts: (k) => [
    { geo: sp(0.62), c: k.m, p: [0, -0.3, 0] },
    { geo: cy(0.18, 0.22, 0.4, 16), c: C.silver, p: [0, 0.45, 0] },
    { geo: cy(0.2, 0.17, 0.22, 16), c: C.oak, p: [0, 0.72, 0] },
    { geo: sp(0.17), c: k.l, p: [-0.25, -0.1, 0.42], s: [0.8, 1.1, 0.5] },
  ] },
  anvil: { pose: 'stand', parts: (k) => [
    { geo: rb(1.1, 0.32, 0.6, 0.08), c: k.m, p: [0, 0.32, 0] },
    { geo: co(0.3, 0.55, 4), c: k.m, p: [0.78, 0.32, 0], r: [0, 0, -Math.PI / 2], s: [1, 1, 0.7] },
    { geo: rb(0.5, 0.5, 0.42, 0.06), c: k.d, p: [0, -0.1, 0] },
    { geo: rb(1.0, 0.25, 0.7, 0.08), c: k.d, p: [0, -0.45, 0] },
    { geo: rb(1.0, 0.04, 0.5, 0.02), c: k.l, p: [-0.05, 0.49, 0] },
  ] },
  bomb: { pose: 'stand', parts: (k) => [
    { geo: sp(0.68), c: k.m, p: [0, -0.15, 0] },
    { geo: cy(0.2, 0.22, 0.18, 16), c: k.d, p: [0, 0.55, 0] },
    { geo: cy(0.04, 0.04, 0.35, 6), c: k.d, p: [0.12, 0.75, 0], r: [0, 0, -0.5] },
    { geo: sp(0.12), c: k.l, p: [0.25, 0.92, 0] },
    { geo: sp(0.17), c: k.l, p: [-0.25, 0.08, 0.45], s: [1, 1, 0.5] },
  ] },
};

/** Every shape id the library has. */
export const SHAPE_IDS: readonly string[] = Object.keys(SHAPES);

export function shapeOf(id: string): Shape {
  const s = SHAPES[id];
  if (!s) throw new Error(`icon charm: unknown shape ${id}`);
  return s;
}
