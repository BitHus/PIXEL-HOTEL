// EACH TIER ITS OWN SHAPE (24 Dec, Bouwlijst 67; design sheets 'Crypt 6', 'Mijn 4', 'Vissen 5'): the swords, pickaxes and rods, one set of
// parts for BOTH the bag icon (iconBakeList.ts) and the thing in the hand (people/held3d.ts), so what you forged is what you carry.
// Told apart by OUTLINE first (you see it at 32 px and at the size of a phone's doll), then by colour; the best tier also gives light.
// Built upright: the grip at the bottom, the business end up. Sword: the fist closes at y = -0.68. Pickaxe: the handle runs -1.05 .. 0.9.
import type * as THREE from 'three';
import { C, cy, ext, ic, line, rb, sp, to, type Part } from './charmGeo.ts';

/** A part of a tool; glow = its own light in the 3D world (the icon stays flat). */
export interface ToolPart extends Part {
  readonly glow?: number;
}
type Pts = readonly (readonly [number, number])[];
const flip = (p: Pts): Pts => p.map(([x, y]) => [-x, y] as const).reverse();
/** low = the 3D world's cheap bevel. */
const slab = (p: Pts, t: number, bevel: number, low: boolean): THREE.BufferGeometry => ext(p, t, bevel, low ? 1 : 5);

export type SwordTier = 'starter' | 'copper' | 'iron' | 'mithril';
export type PickTier = 'starter' | 'copper' | 'iron' | 'steel';
export type RodTier = 'starter' | 'copper' | 'mithril';

const grip = (c: string, w = 0.17): ToolPart => ({ geo: rb(w, 0.52, w, 0.06), c, p: [0, -0.68, 0] });

export function swordParts(tier: SwordTier, low = false): ToolPart[] {
  if (tier === 'starter') {
    // Short and straight, a plain wooden cross.
    return [
      { geo: slab([[-0.17, -0.3], [0.17, -0.3], [0.17, 0.52], [0, 0.78], [-0.17, 0.52]], 0.1, 0.04, low), c: C.steel, glow: 0.25 },
      { geo: rb(0.1, 0.72, 0.2, 0.03), c: C.silver, p: [-0.05, 0.08, 0], glow: 0.25 },
      { geo: rb(0.66, 0.18, 0.24, 0.07), c: C.walnut, p: [0, -0.36, 0] },
      grip(C.oak),
      { geo: rb(0.26, 0.16, 0.24, 0.06), c: C.walnut, p: [0, -0.98, 0] },
    ];
  }
  if (tier === 'copper') {
    // A broad leaf: slim at the root, widest two thirds up, a point.
    const leaf: Pts = [[-0.13, -0.3], [0.13, -0.3], [0.17, 0.05], [0.36, 0.55], [0.37, 0.82], [0.24, 1.12], [0, 1.42], [-0.24, 1.12], [-0.37, 0.82], [-0.36, 0.55], [-0.17, 0.05]];
    return [
      { geo: slab(leaf, 0.1, 0.05, low), c: C.orange, glow: 0.3 },
      { geo: slab([[-0.05, -0.2], [0.05, -0.2], [0.13, 0.68], [0, 1.16], [-0.13, 0.68]], 0.24, 0.02, low), c: C.sand, glow: 0.35 },
      { geo: rb(0.3, 0.2, 0.26, 0.08), c: C.rust, p: [0, -0.36, 0] },
      ...[-1, 1].map((s): ToolPart => ({ geo: rb(0.32, 0.16, 0.2, 0.07), c: C.rust, p: [s * 0.25, -0.3, 0], r: [0, 0, s * 0.5] })),
      grip(C.walnut),
      { geo: to(0.12, 0.06), c: C.clay, p: [0, -1.02, 0] },
    ];
  }
  if (tier === 'iron') {
    // Long, with a heavy crossguard: the biggest T of the four.
    return [
      { geo: slab([[-0.19, -0.2], [0.19, -0.2], [0.17, 1.45], [0, 1.78], [-0.17, 1.45]], 0.1, 0.05, low), c: C.silver, glow: 0.3 },
      { geo: rb(0.1, 1.25, 0.24, 0.03), c: C.slate, p: [0, 0.48, 0] },
      { geo: rb(1.0, 0.22, 0.28, 0.07), c: C.dusk, p: [0, -0.32, 0] },
      ...[-1, 1].map((s): ToolPart => ({ geo: rb(0.24, 0.42, 0.36, 0.09), c: C.steel, p: [s * 0.54, -0.32, 0] })),
      grip(C.wine, 0.19),
      { geo: sp(0.19), c: C.steel, p: [0, -1.04, 0] },
    ];
  }
  // Mithril: slim, the tip an open fork with a light between its two points; gold wings for a guard.
  const prong: Pts = [[0.02, -0.25], [0.17, -0.25], [0.17, 0.62], [0.36, 1.08], [0.29, 1.78], [0.11, 1.28], [0.02, 0.86]];
  const wing: Pts = [[0.05, -0.44], [0.3, -0.42], [0.62, -0.08], [0.3, -0.2], [0.05, -0.22]];
  return [
    ...[prong, flip(prong)].map((p): ToolPart => ({ geo: slab(p, 0.09, 0.045, low), c: C.sky, glow: 0.35 })),
    { geo: rb(0.1, 1.0, 0.22, 0.03), c: C.cyan, p: [0, 0.28, 0], glow: 1.3 },
    { geo: ic(0.17), c: C.cyan, p: [0, 1.0, 0], s: [0.8, 1.35, 0.8], flat: true, glow: 1.6 },
    ...[wing, flip(wing)].map((p): ToolPart => ({ geo: slab(p, 0.14, 0.05, low), c: C.amber, glow: 0.25 })),
    { geo: ic(0.16), c: C.cyan, p: [0, -0.33, 0.12], flat: true, glow: 1.2 },
    grip(C.navy),
    { geo: ic(0.18), c: C.amber, p: [0, -1.02, 0], flat: true, glow: 0.25 },
  ];
}

const haft = (y1: number, wrap: string, w = 0.22): ToolPart[] => [
  { geo: rb(w, y1 + 1.05, w, w * 0.4), c: C.oak, p: [0, (y1 - 1.05) / 2, 0] },
  { geo: rb(w * 1.3, 0.42, w * 1.3, w * 0.5), c: wrap, p: [0, -0.81, 0] },
];

export function pickParts(tier: PickTier, low = false): ToolPart[] {
  if (tier === 'starter') {
    // A stone wedge lashed to a stick: one point, a blunt back.
    return [
      ...haft(1.05, C.walnut, 0.2),
      { geo: slab([[-0.42, 0.52], [0.3, 0.5], [0.98, 0.56], [0.36, 0.94], [-0.36, 0.96]], 0.26, 0.05, low), c: C.steel },
      { geo: slab([[0.6, 0.6], [0.98, 0.56], [0.62, 0.8]], 0.3, 0.03, low), c: C.silver },
      { geo: rb(0.32, 0.12, 0.46, 0.04), c: C.sand, p: [0, 0.6, 0], r: [0, 0, 0.35] },
      { geo: rb(0.32, 0.12, 0.46, 0.04), c: C.sand, p: [0, 0.82, 0], r: [0, 0, -0.35] },
    ];
  }
  if (tier === 'copper') {
    // A round crescent, both points hanging down.
    const horn: Pts = [[0, 0.62], [0.4, 0.58], [0.76, 0.36], [1.02, -0.06], [0.98, 0.42], [0.76, 0.76], [0.4, 0.98], [0, 1.06]];
    return [
      ...haft(0.8, C.walnut),
      ...[horn, flip(horn)].map((p): ToolPart => ({ geo: slab(p, 0.18, 0.05, low), c: C.orange, glow: 0.15 })),
      ...[-1, 1].map((s): ToolPart => ({ geo: sp(0.09), c: C.sand, p: [s * 0.72, 0.56, 0.12], glow: 0.2 })),
      { geo: rb(0.44, 0.4, 0.42, 0.12), c: C.rust, p: [0, 0.82, 0] },
    ];
  }
  if (tier === 'iron') {
    // A miner's mattock: a long point on one side, a broad chisel on the other.
    return [
      ...haft(1.18, C.walnut),
      { geo: slab([[0, 0.6], [0.55, 0.62], [1.18, 0.5], [0.6, 0.92], [0, 1.0]], 0.2, 0.05, low), c: C.steel },
      { geo: slab([[-0.62, 0.68], [0, 0.62], [0, 0.98], [-0.62, 0.92], [-0.86, 1.18], [-0.98, 1.1], [-0.98, 0.5], [-0.86, 0.42]], 0.24, 0.05, low), c: C.steel },
      { geo: rb(0.14, 0.74, 0.38, 0.04), c: C.white, p: [-0.98, 0.8, 0] },
      { geo: rb(0.46, 0.56, 0.42, 0.1), c: C.dusk, p: [0, 0.8, 0] },
      { geo: sp(0.09), c: C.silver, p: [0, 0.8, 0.22] },
    ];
  }
  // Steel: two long blades swept down, a crown spike on top, a cold blue heart (it is the one that breaks mithril).
  const blade: Pts = [[0.05, 0.56], [0.5, 0.6], [0.84, 0.36], [1.26, -0.12], [1.04, 0.56], [0.7, 0.92], [0.05, 1.04]];
  const edge: Pts = [[0.84, 0.36], [1.26, -0.12], [1.04, 0.56]];
  return [
    ...haft(0.8, C.wine, 0.24),
    ...[blade, flip(blade)].map((p): ToolPart => ({ geo: slab(p, 0.2, 0.05, low), c: C.silver, glow: 0.2 })),
    ...[edge, flip(edge)].map((p): ToolPart => ({ geo: slab(p, 0.26, 0.03, low), c: C.white, glow: 0.45 })),
    { geo: slab([[-0.2, 0.95], [0.2, 0.95], [0, 1.52]], 0.2, 0.05, low), c: C.white, glow: 0.3 },
    { geo: rb(0.5, 0.52, 0.46, 0.12), c: C.amber, p: [0, 0.8, 0], glow: 0.2 },
    { geo: ic(0.21), c: C.cyan, p: [0, 0.8, 0.22], flat: true, glow: 1.3 },
    { geo: ic(0.21), c: C.cyan, p: [0, 0.8, -0.22], flat: true, glow: 1.3 },
  ];
}

export interface RodLook {
  /** Pole colour, its grip, the bands along it. */
  readonly pole: string;
  readonly wrap: string;
  readonly band: string | null;
  /** How thick against the starter's pole. */
  readonly thick: number;
  readonly reel: { readonly r: number; readonly rim: string; readonly hub: string; readonly open: boolean };
  /** The light on the tip, or none. */
  readonly tip: string | null;
}
export const ROD_LOOKS: Readonly<Record<RodTier, RodLook>> = {
  starter: { pole: C.oak, wrap: C.walnut, band: null, thick: 1, reel: { r: 0.075, rim: C.slate, hub: C.steel, open: false }, tip: null },
  copper: { pole: C.walnut, wrap: C.rust, band: C.orange, thick: 1.4, reel: { r: 0.12, rim: C.orange, hub: C.rust, open: false }, tip: null },
  mithril: { pole: C.navy, wrap: C.night, band: C.cyan, thick: 1.5, reel: { r: 0.17, rim: C.cyan, hub: C.amber, open: true }, tip: C.cyan },
};

/** The icon: the pole, its reel at the side, a line to a float. */
export function rodIconParts(tier: RodTier): ToolPart[] {
  const k = ROD_LOOKS[tier];
  const w = tier === 'starter' ? 0.07 : 0.105;
  const R = { starter: 0.22, copper: 0.36, mithril: 0.46 }[tier];
  const x = R * 0.85;
  return [
    { geo: cy(w * 0.75, w * 1.35, 2.1, 14), c: k.pole, p: [0, 0.05, 0] },
    { geo: rb(w * 2.8, 0.5, w * 2.8, 0.07), c: k.wrap, p: [0, -0.8, 0] },
    ...(k.band ? [0.22, 0.68].map((y): ToolPart => ({ geo: cy(w * 1.35, w * 1.35, 0.09, 14), c: k.band!, p: [0, y, 0] })) : []),
    ...(k.reel.open
      ? [{ geo: to(R - 0.09, 0.1), c: k.reel.rim, p: [x, -0.42, 0.05] as const }, { geo: rb(R * 1.6, 0.1, 0.1, 0.03), c: C.white, p: [x, -0.42, 0.05] as const }]
      : [{ geo: cy(R, R, 0.2, 24), c: k.reel.rim, p: [x, -0.42, 0.05] as const, r: [Math.PI / 2, 0, 0] as const }]),
    { geo: cy(R * 0.42, R * 0.42, 0.3, 14), c: k.reel.hub, p: [x, -0.42, 0.05], r: [Math.PI / 2, 0, 0] },
    ...line(0, 1.08, 0.72, 0.34, 0.025, C.cream),
    { geo: sp(0.19), c: C.red, p: [0.72, 0.32, 0], s: [1, 0.6, 1] },
    { geo: sp(0.19), c: C.white, p: [0.72, 0.24, 0], s: [1, 0.6, 1] },
    ...(k.tip ? [{ geo: ic(0.2), c: k.tip, p: [0, 1.16, 0] as const, flat: true }] : []),
  ];
}
