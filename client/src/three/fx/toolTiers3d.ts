// THE TOOLS OF POCKETBARREL (24 Dec, design sheet 'legend-tools-2'; Bouwlijst 67: each tier its own outline): one set of parts for BOTH
// the bag icon (iconBakeList.ts) and the thing in the hand (people/held3d.ts), so what you forged is what you carry.
// One family: an oak haft, a dark red leather grip wound in slanting laps, iron collars and an iron butt; the head tells what it is.
// Told apart by OUTLINE first (32 px, or a phone's doll), then by colour; the best tier also gives light.
// The sheet's copper patch with a gold stud is a repeated mark of its maker: NOT built, on nothing.
// Upright tools: the grip at the bottom, the business end up. Sword: the fist closes at y = -0.68. Pickaxe, axe, shovel: at y = -0.43.
// Hanging things (bucket, can, lantern): the bar in the fist lies along x at y = 0, the rest hangs under it.
import type * as THREE from 'three';
import { C, ic, line, type Part, type Ramp, type V3 } from './charmGeo.ts';
import { bar, block, col, CUT, leaf, ngon, SQ, wrap } from './toolGeo.ts';

/** A part of a tool; glow = its own light in the 3D world (the icon stays flat): up to 0.5 a lift in the dark, above that a lamp. */
export interface ToolPart extends Part {
  readonly glow?: number;
}
export type SwordTier = 'starter' | 'copper' | 'iron' | 'mithril';
export type PickTier = 'starter' | 'copper' | 'iron' | 'steel';
export type RodTier = 'starter' | 'copper' | 'mithril';

const LEATHER = C.wine;
const IRON = C.slate;
const put = (geo: THREE.BufferGeometry, c: string, p?: V3, r?: V3, glow?: number): ToolPart => ({ geo, c, ...(p ? { p } : {}), ...(r ? { r } : {}), ...(glow ? { glow } : {}) });

// ---------- SWORDS ----------
/** A blade keeps a little light of its own: the crypt is dark and the arc must read. */
const BLADE_GLOW = 0.3;
/** A blade from rows [y, half width]; the last row is the point. Two ground edges in `edge`, the flat between them in `face`. */
function blade(rows: readonly (readonly [number, number])[], o: { inset: number; t: number; drop: number; face: string; edge: string; ridge?: number }): ToolPart[] {
  const tip = rows.length - 1;
  const inner = rows.map(([y, w], i) => (i === tip ? ([0, y - o.drop] as const) : ([Math.max(0.02, w - o.inset), y] as const)));
  const side = (s: number): ToolPart => put(leaf(s < 0
    ? [rows.map(([y, w]) => [-w, y, 0, 1.15] as const), inner.map(([x, y]) => [-x, y, o.t] as const)]
    : [inner.map(([x, y]) => [x, y, o.t] as const), rows.map(([y, w]) => [w, y, 0, 1.15] as const)], s < 0 ? 'r' : 'l'), o.edge, undefined, undefined, BLADE_GLOW);
  const z = o.t * (o.ridge ?? 1);
  return [side(-1), side(1), put(leaf([
    inner.map(([x, y]) => [-x, y, o.t, 0.92] as const),
    inner.map(([, y], i) => [0, y, i === tip ? o.t : z, 1.08] as const),
    inner.map(([x, y]) => [x, y, o.t, 0.92] as const),
  ], 'lr'), o.face, undefined, undefined, BLADE_GLOW)];
}
const swordGrip = (c: string, w = 0.11): ToolPart => put(wrap(-0.95, -0.42, w, 3), c);

export function swordParts(tier: SwordTier): ToolPart[] {
  if (tier === 'starter') {
    // Short and straight, a plain wooden cross and a wooden knob: what you begin with.
    return [
      ...blade([[-0.3, 0.17], [0.42, 0.16], [0.74, 0]], { inset: 0.06, t: 0.06, drop: 0.12, face: C.slate, edge: C.steel }),
      put(block(0.72, 0.18, 0.24, 0.05), C.oak, [0, -0.36, 0]),
      put(wrap(-0.95, -0.42, 0.1, 2, 0), C.walnut),
      put(block(0.26, 0.17, 0.26, 0.06), C.oak, [0, -1.0, 0]),
    ];
  }
  if (tier === 'copper') {
    // A broad leaf: slim at the root, widest halfway, a long point.
    return [
      ...blade([[-0.26, 0.17], [-0.08, 0.2], [0.46, 0.31], [0.74, 0.27], [1.16, 0]], { inset: 0.09, t: 0.06, drop: 0.2, face: C.clay, edge: C.peach, ridge: 1.5 }),
      put(block(0.3, 0.24, 0.28, 0.06), C.amber, [0, -0.35, 0]),
      ...[-1, 1].map((s) => put(bar([[s * 0.12, -0.35, 0.07, 0.09, 0.9], [s * 0.38, -0.35, 0.07, 0.09], [s * 0.46, -0.35, 0.1, 0.12, 1.1], [s * 0.52, -0.35, 0.07, 0.09, 1.1]]), C.amber)),
      swordGrip(LEATHER),
      put(col([[-1.2, 0.09, 0.09, 0.8], [-1.07, 0.17, 0.15], [-0.95, 0.12, 0.11, 1.1]], ngon(6)), C.amber),
    ];
  }
  if (tier === 'iron') {
    // Broad, heavy and straight with a square shoulder: the biggest T of the four.
    return [
      ...blade([[-0.02, 0.25], [1.16, 0.24], [1.58, 0]], { inset: 0.09, t: 0.075, drop: 0.2, face: C.steel, edge: C.silver }),
      put(leaf([[[-0.055, 0.02, 0.09, 0.8], [-0.045, 1.02, 0.09]], [[0.055, 0.02, 0.09, 0.8], [0.045, 1.02, 0.09]]]), IRON),
      put(block(0.36, 0.3, 0.2, 0.05), IRON, [0, -0.12, 0]),
      put(block(0.34, 0.27, 0.32, 0.07), IRON, [0, -0.36, 0]),
      ...[-1, 1].map((s) => put(bar([[s * 0.15, -0.36, 0.08, 0.1, 0.85], [s * 0.42, -0.36, 0.08, 0.1], [s * 0.46, -0.36, 0.14, 0.15, 1.05], [s * 0.6, -0.36, 0.14, 0.15, 1.15], [s * 0.64, -0.36, 0.09, 0.1, 1.2]]), IRON)),
      swordGrip(LEATHER, 0.12),
      put(col([[-1.24, 0.1, 0.1, 0.75], [-1.1, 0.19, 0.17], [-0.95, 0.13, 0.13, 1.15]], ngon(6)), IRON),
    ];
  }
  // Mithril: long and slim with a high ridge, silver wings swept up for a guard, a line of cold light down the blade.
  const wing = (s: number): ToolPart => put(bar([[s * 0.06, -0.34, 0.11, 0.13, 0.85], [s * 0.3, -0.33, 0.1, 0.11], [s * 0.52, -0.2, 0.075, 0.08, 1.1], [s * 0.68, 0.06, 0.012, 0.02, 1.25]]), C.silver);
  return [
    ...blade([[-0.2, 0.2], [0.05, 0.15], [1.42, 0.17], [1.9, 0]], { inset: 0.1, t: 0.07, drop: 0.24, face: C.silver, edge: C.white, ridge: 1.3 }),
    put(leaf([[[-0.03, -0.1, 0.105], [-0.012, 1.36, 0.105]], [[0.03, -0.1, 0.105], [0.012, 1.36, 0.105]]]), C.cyan, undefined, undefined, 1.3),
    put(block(0.26, 0.3, 0.3, 0.07), C.steel, [0, -0.33, 0]),
    wing(-1), wing(1),
    swordGrip(LEATHER),
    put(col([[-1.24, 0.03, 0.03, 0.8], [-1.08, 0.17, 0.15], [-0.95, 0.11, 0.11, 1.15]], ngon(6)), C.silver),
  ];
}

// ---------- HAFTED TOOLS ----------
/** The oak haft from the butt up to y1 with a leather grip and an iron butt; `plain` = the starter's bare stick. */
function haft(y1: number, plain = false): ToolPart[] {
  return [
    put(plain ? col([[-1, 0.095, 0.095, 0.8], [y1 - 0.04, 0.095, 0.095, 1], [y1, 0.07, 0.07, 1.2]], CUT) : col([[-0.9, 0.095, 0.095, 0.8], [y1, 0.095, 0.095, 1]], CUT, { hollow: true }), C.oak),
    put(wrap(-0.8, plain ? -0.35 : -0.05, plain ? 0.125 : 0.14, plain ? 2 : 3, plain ? 0 : 0.35), plain ? C.walnut : LEATHER),
    plain ? put(block(0.26, 0.14, 0.26, 0.04), C.walnut, [0, -0.94, 0]) : put(col([[-1.07, 0.12, 0.12, 0.75], [-1.02, 0.16, 0.16, 0.9], [-0.81, 0.15, 0.15, 1.15]], CUT), IRON),
  ];
}
const capped = (y: number, c: string): ToolPart => put(col([[y - 0.06, 0.135, 0.135], [y + 0.07, 0.1, 0.1, 1.2]], CUT), c);
/** One curved point of a pickaxe: out to `s` (-1 left, 1 right), falling to a tip; light where it is ground sharp. */
const point = (s: number, pts: readonly (readonly [number, number, number, number])[], c: string, tip: string): ToolPart[] => {
  const p = pts.map(([x, y, h, d], i) => [s * x, y, h, d, i ? 1 : 0.8] as const);
  const cut = p.length - 2;
  return [put(bar(p, SQ, [0, cut]), c), put(bar(p, SQ, [cut, cut + 1]), tip)];
};

export function pickParts(tier: PickTier): ToolPart[] {
  if (tier === 'starter') {
    // A stone wedge lashed to a stick: one point, a blunt back.
    return [
      ...haft(1.05, true),
      ...point(1, [[-0.44, 0.76, 0.15, 0.13], [-0.36, 0.76, 0.21, 0.17], [0.3, 0.74, 0.2, 0.16], [0.66, 0.68, 0.12, 0.1], [0.98, 0.56, 0.015, 0.02]], C.steel, C.silver),
      ...[0.35, -0.35].map((r) => put(block(0.09, 0.5, 0.4, 0.02), C.cream, [0, 0.75, 0], [0, 0, r])),
    ];
  }
  if (tier === 'copper') {
    // A round crescent, both points hanging down.
    const horn = [[0.12, 0.8, 0.17, 0.13], [0.46, 0.74, 0.15, 0.11], [0.78, 0.5, 0.11, 0.09], [1.0, 0.06, 0.012, 0.02]] as const;
    return [
      ...haft(0.95), capped(1.03, C.oak),
      ...point(-1, horn, C.clay, C.peach), ...point(1, horn, C.clay, C.peach),
      put(block(0.4, 0.46, 0.38, 0.07, CUT), C.rust, [0, 0.8, 0]),
    ];
  }
  if (tier === 'iron') {
    // The sheet's miner's pick: a long curved point on one side, a broad chisel on the other.
    return [
      ...haft(0.95), capped(1.07, C.clay),
      ...point(-1, [[0.14, 0.82, 0.16, 0.14], [0.5, 0.82, 0.14, 0.12], [0.82, 0.66, 0.1, 0.09], [1.1, 0.36, 0.012, 0.02]], IRON, C.silver),
      ...point(1, [[0.14, 0.82, 0.14, 0.14], [0.42, 0.84, 0.13, 0.13], [0.86, 0.8, 0.22, 0.1], [1.02, 0.78, 0.25, 0.02]], IRON, C.silver),
      put(block(0.42, 0.5, 0.42, 0.07, CUT), IRON, [0, 0.8, 0]),
    ];
  }
  // Steel: two long blades swept down, a crown spike on top, a thin line of cold light round its heart (it is the one that breaks mithril).
  const sweep = [[0.14, 0.82, 0.19, 0.14], [0.55, 0.82, 0.17, 0.12], [0.95, 0.52, 0.12, 0.1], [1.26, -0.08, 0.012, 0.02]] as const;
  return [
    ...haft(0.8),
    ...point(-1, sweep, C.silver, C.white), ...point(1, sweep, C.silver, C.white),
    put(col([[0.96, 0.18, 0.18], [1.14, 0.12, 0.12, 1.1], [1.52, 0.01, 0.01, 1.25]]), C.white),
    put(block(0.44, 0.54, 0.44, 0.08, CUT), IRON, [0, 0.8, 0]),
    put(col([[0.76, 0.232], [0.84, 0.232]], CUT), C.cyan, undefined, undefined, 1.3),
  ];
}

/** The felling axe: a deep bearded blade to +x with a ground edge, iron eye and poll. d / m / l = eye, blade, edge. */
export function axeParts(k: Ramp): ToolPart[] {
  // rows from the beard (bottom) to the upper horn: x at the eye, halfway, where the grind starts, and the edge itself
  const row: readonly (readonly [number, number, number, number, number, number, number, number])[] = [
    [0.1, 0.56, 0.42, 0.42, 0.7, 0.0, 0.8, -0.12],
    [0.1, 0.65, 0.45, 0.58, 0.79, 0.34, 0.94, 0.28],
    [0.1, 0.76, 0.46, 0.74, 0.81, 0.68, 0.97, 0.68],
    [0.1, 0.87, 0.45, 0.9, 0.78, 0.97, 0.92, 1.03],
    [0.1, 0.96, 0.42, 1.02, 0.68, 1.2, 0.78, 1.3],
  ];
  const c = (i: 0 | 2 | 4 | 6, z: number, s: number): (readonly [number, number, number, number])[] => row.map((r) => [r[i], r[(i + 1) as 1]!, z, s] as const);
  return [
    ...haft(1.02), capped(1.13, C.clay),
    put(leaf([c(0, 0.13, 0.75), c(2, 0.1, 1), c(4, 0.06, 1.05)], 'r'), k.m),
    put(leaf([c(4, 0.06, 1), c(6, 0, 1.12)], 'l'), k.l),
    put(block(0.38, 0.54, 0.36, 0.07, CUT), k.d, [0, 0.76, 0]),
    put(block(0.16, 0.36, 0.3, 0.05), k.d, [-0.24, 0.76, 0]),
  ];
}

/** The shovel, blade up: a D-grip at the foot, a leather grip, an iron socket and a pointed blade with a raised spine. */
export function shovelParts(k: Ramp): ToolPart[] {
  const y = [0.36, 0.42, 0.88, 1.18, 1.46] as const;
  const w = [0.36, 0.43, 0.38, 0.22, 0] as const;
  const edge = (s: number): (readonly [number, number, number, number])[] => y.map((yy, i) => [s * w[i]!, yy, i === 4 ? 0 : 0.012, 1.15] as const);
  const mid = (s: number): (readonly [number, number, number, number])[] => y.map((yy, i) => [s * Math.max(0, w[i]! - 0.09), i === 4 ? yy - 0.13 : yy, 0.045, 1] as const);
  return [
    put(col([[-0.72, 0.085, 0.085, 0.85], [0.3, 0.085, 0.085, 1.05]], CUT, { hollow: true }), C.oak),
    put(wrap(-0.62, 0.02, 0.135, 4), LEATHER),
    put(block(0.24, 0.13, 0.24, 0.035, CUT), IRON, [0, -0.7, 0]),
    ...[-1, 1].map((s) => put(bar([[s * 0.05, -0.74, 0.055, 0.07, 0.85], [s * 0.24, -0.88, 0.055, 0.07], [s * 0.25, -1.12, 0.055, 0.07, 1.1]]), IRON)),
    put(bar([[-0.34, -1.1, 0.07, 0.08, 0.8], [-0.3, -1.1, 0.1, 0.11], [0.3, -1.1, 0.1, 0.11, 1.05], [0.34, -1.1, 0.07, 0.08, 1.2]], CUT), C.oak),
    put(col([[0.06, 0.13, 0.13, 0.8], [0.14, 0.13, 0.13], [0.42, 0.12, 0.1], [0.92, 0.035, 0.05, 1.15]], CUT), k.d),
    put(leaf([mid(-1), mid(1)], 'lr'), k.m),
    put(leaf([edge(-1), mid(-1)], 'r'), k.l), put(leaf([mid(1), edge(1)], 'l'), k.l),
  ];
}

// ---------- FISHING ROD ----------
export interface RodLook {
  /** Pole colour, its grip, the line rings along it. */
  readonly pole: string;
  readonly wrap: string;
  readonly band: string;
  /** How thick against the starter's pole. */
  readonly thick: number;
  readonly reel: { readonly r: number; readonly rim: string; readonly hub: string; readonly knob: string; readonly open: boolean };
  /** The light on the tip, or none. */
  readonly tip: string | null;
}
export const ROD_LOOKS: Readonly<Record<RodTier, RodLook>> = {
  starter: { pole: C.oak, wrap: C.walnut, band: C.slate, thick: 1, reel: { r: 0.085, rim: C.oak, hub: C.slate, knob: C.walnut, open: false }, tip: null },
  copper: { pole: C.walnut, wrap: LEATHER, band: C.amber, thick: 1.35, reel: { r: 0.125, rim: C.amber, hub: C.clay, knob: LEATHER, open: false }, tip: null },
  mithril: { pole: C.navy, wrap: LEATHER, band: C.silver, thick: 1.45, reel: { r: 0.165, rim: C.silver, hub: C.sky, knob: LEATHER, open: true }, tip: C.cyan },
};
/** Where the line rings sit (share of the pole's length) and the reel (length units from the butt). */
export const ROD_RINGS = [0.42, 0.66, 0.9] as const;

/** The reel and its crank: the wheel stands in the pole's plane, its axle along x (it sits at the +x side of the pole). r = wheel radius. */
export function reelParts(k: RodLook, r = k.reel.r): ToolPart[] {
  const q = k.reel;
  const lie: V3 = [0, 0, -Math.PI / 2]; // +y becomes +x
  const spokes: ToolPart[] = q.open ? [put(block(r * 0.24, r * 1.7, r * 0.2, r * 0.04), q.rim, [r * 0.36, 0, 0], [Math.PI / 2, 0, 0])] : [];
  const rim = q.open
    ? put(ringGeo(r, r * 0.74, r * 0.4), q.rim, [r * 0.36, 0, 0], lie, 0.2)
    : put(col([[0, r, r, 0.85], [r * 0.5, r, r, 0.95], [r * 0.66, r * 0.82, r * 0.82, 1.15]], ngon(9)), q.rim, [0, 0, 0], lie);
  return [
    rim, ...spokes,
    put(col([[-r * 0.3, r * 0.2, r * 0.2, 0.8], [r * 0.86, r * 0.3, r * 0.3, 1.1]], ngon(6)), q.hub, [0, 0, 0], lie),
    // the crank: an arm across the hub and a round grip standing out of its end
    put(col([[-r * 0.47, r * 0.08, r * 0.12, 0.85], [r * 0.47, r * 0.08, r * 0.12, 1.15]]), q.hub, [r * 0.9, -r * 0.34, 0]),
    put(col([[0, r * 0.16, r * 0.16, 0.8], [r * 0.6, r * 0.22, r * 0.22, 1.15]], ngon(5)), q.knob, [r * 0.92, -r * 0.72, 0], lie),
  ];
}
/** A flat square-cut ring round +y (an open reel). */
function ringGeo(ro: number, ri: number, h: number): THREE.BufferGeometry {
  // the wall runs down the outside, in and up the inside: a closed loop of rings
  return col([[h / 2, ri, ri, 0.8], [h / 2, ro, ro, 1.15], [-h / 2, ro, ro, 0.9], [-h / 2, ri, ri, 0.7], [h / 2, ri, ri, 0.7]], ngon(8), { hollow: true });
}
/** A line ring: an iron cuff round the pole and a small open eye under it. w = the pole's half width there. */
export function eyeParts(k: RodLook, w: number): ToolPart[] {
  return [
    put(col([[-w * 1.1, w * 1.5, w * 1.5, 0.85], [w * 1.1, w * 1.5, w * 1.5, 1.1]], ngon(6)), k.band),
    put(bar([[w * 1.2, -w * 0.9, w * 0.32, w * 0.45, 0.9], [w * 3.4, 0, w * 0.32, w * 0.45, 1.05], [w * 1.2, w * 0.9, w * 0.32, w * 0.45, 1.1]], SQ, [0, 2], true), k.band),
  ];
}
/** The grip and the iron butt of a rod, from the butt end up (length units). */
export function rodGripParts(k: RodLook, w: number): ToolPart[] {
  return [
    put(wrap(0, 0.25, w * 1.45, 3), k.wrap),
    put(col([[-0.035, w * 1.3, w * 1.3, 0.75], [-0.02, w * 1.75, w * 1.75, 0.9], [0.03, w * 1.6, w * 1.6, 1.15]], ngon(6)), k.tip ? C.silver : IRON),
  ];
}

/** The icon: a short stout rod with its reel at the side, rings, the line and a float. */
export function rodIconParts(tier: RodTier): ToolPart[] {
  const k = ROD_LOOKS[tier];
  const w = tier === 'starter' ? 0.08 : 0.1;
  const R = { starter: 0.24, copper: 0.34, mithril: 0.42 }[tier];
  const face = (p: ToolPart): ToolPart => ({ ...p, geo: turned(p), p: [w * 0.6 + R * 0.55, -0.38, 0.1], r: [0, 0, 0] });
  return [
    put(bar([[0, -0.95, w * 1.15, w * 1.15, 0.85], [0, 0.1, w, w], [0.05, 0.75, w * 0.75, w * 0.75], [0.2, 1.15, w * 0.6, w * 0.6, 1.15]], ngon(6)), k.pole),
    put(wrap(-1, -0.58, w * 1.65, 3), k.wrap),
    put(block(w * 3.9, 0.2, w * 3.9, 0.05, CUT), k.tip ? C.silver : IRON, [0, -1.06, 0]),
    // at 32 px the cuffs read, their little eyes are noise
    ...([[0, 0.22], [0.08, 0.8]] as const).map(([x, y]) => put(col([[-0.05, w * 1.3, w * 1.3, 0.9], [0.05, w * 1.2, w * 1.2, 1.1]], ngon(6)), k.band, [x, y, 0])),
    ...reelParts(k, R).map(face),
    ...line(0.24, 1.1, 0.78, 0.34, 0.022, C.cream),
    put(col([[0.02, 0.03, 0.03, 0.9], [0.2, 0.17, 0.17]], ngon(8)), C.white, [0.78, 0, 0]),
    put(col([[0.2, 0.17, 0.17], [0.34, 0.06, 0.06, 1.15]], ngon(8)), C.red, [0.78, 0, 0]),
    ...(k.tip ? [put(ic(0.16), k.tip, [0.2, 1.2, 0])] : []),
  ];
}
/** The reel turned to face the picture (its axle toward the viewer). */
function turned(p: ToolPart): THREE.BufferGeometry {
  const g = p.geo.clone();
  const [rx, , rz] = p.r ?? [0, 0, 0];
  g.rotateX(rx).rotateZ(rz).translate(...((p.p ?? [0, 0, 0]) as [number, number, number]));
  return g.rotateY(-Math.PI / 2);
}

// ---------- THINGS THAT HANG FROM THE FIST ----------
/** The bar in the fist: oak with leather laps, along x at y = 0. */
const handBar = (half: number, r = 0.1): ToolPart[] => [
  put(bar([[-half, 0, r, r, 0.9], [half, 0, r, r, 1.1]], ngon(6)), C.oak),
  put(wrap(-half + 0.1, half - 0.1, r * 1.3, 3), LEATHER, undefined, [0, 0, -Math.PI / 2]),
];

/** The bucket: nine staves, wider at the rim, two iron hoops, an angular bail on two ears. FULL = the water shows under the rim. */
export function bucketParts(full: boolean): ToolPart[] {
  const staves = [1, 0.86, 1.08, 0.92, 1.04, 0.82];
  const n = 9;
  const sec = ngon(n, Math.PI / n);
  const hoop = (y: number, r: number): ToolPart => put(col([[y + 0.065, r - 0.04, r - 0.04], [y + 0.065, r + 0.015, r + 0.015, 1.1], [y - 0.065, r, r, 0.8], [y - 0.065, r - 0.04, r - 0.04, 0.6], [y + 0.065, r - 0.04, r - 0.04]], sec, { hollow: true }), IRON);
  const at = (y: number): number => 0.5 + ((y + 1.42) / 0.88) * 0.13;
  return [
    put(col([[-1.42, 0.5, 0.5, 0.7], [-0.54, 0.63, 0.63, 1.05], [-0.54, 0.54, 0.54, 1.2], [-1.0, 0.47, 0.47, 0.4]], sec, {
      sides: staves,
      mod: (p, i, k) => { if (k === 1 || k === 2) p[1] += [0, 0.05, 0.02, 0.06, 0.01][i % 5]!; },
    }), C.oak),
    hoop(-1.2, at(-1.2) + 0.02), hoop(-0.74, at(-0.74) + 0.02),
    put(col(full ? [[-0.72, 0.49], [-0.66, 0.525]] : [[-1.02, 0.45], [-0.985, 0.468]], sec), full ? C.sky : C.walnut, undefined, undefined, full ? 0.35 : 0),
    ...[-1, 1].flatMap((s) => [
      put(bar([[s * 0.32, 0, 0.055, 0.075, 1.1], [s * 0.46, -0.05, 0.055, 0.075, 1.1], [s * 0.7, -0.4, 0.055, 0.075], [s * 0.68, -0.72, 0.055, 0.075, 0.85]], SQ, [0, 3], true), C.steel),
      put(block(0.12, 0.2, 0.2, 0.035), IRON, [s * 0.68, -0.74, 0]),
    ]),
    ...handBar(0.36, 0.085),
  ];
}

/** The watering can: an eight-sided pot on a stout foot with a round lid, an angular handle over the top, a long spout and a brass rose. */
export function canParts(): ToolPart[] {
  const sec = ngon(8, Math.PI / 8);
  const rose = Math.PI / 4;
  const at = (d: number, h: number): readonly [number, number] => [0.98 + d * Math.cos(rose) - h * Math.sin(rose), -0.4 + d * Math.sin(rose) + h * Math.cos(rose)];
  return [
    put(col([[-1.12, 0.53, 0.53, 0.85], [-0.5, 0.39, 0.39, 1.05]], sec), C.forest),
    put(col([[-1.3, 0.55, 0.55, 0.7], [-1.24, 0.6, 0.6, 0.85], [-1.13, 0.6, 0.6, 1.1], [-1.09, 0.55, 0.55, 1.3]], sec), C.forest),
    put(col([[-0.54, 0.42, 0.42, 1.25], [-0.46, 0.42, 0.42, 1.35], [-0.35, 0.2, 0.2, 1.2]], sec), C.forest),
    put(col([[-0.36, 0.07, 0.07, 0.9], [-0.3, 0.11, 0.11, 1.1], [-0.24, 0.07, 0.07, 1.4]], ngon(6)), IRON),
    put(bar([[0.3, -1.0, 0.17, 0.13, 0.85], [0.62, -0.78, 0.11, 0.09], [0.92, -0.46, 0.075, 0.07, 1.25]], ngon(6)), C.forest),
    put(bar([[...at(-0.1, 0), 0.08, 0.08, 0.75], [...at(0.08, 0), 0.22, 0.22, 0.95], [...at(0.15, 0), 0.22, 0.22, 1.2]], ngon(8, Math.PI / 8)), C.amber),
    ...([[0, 0], [0.12, 0], [-0.12, 0], [0, 0.12], [0, -0.12]] as const).map(([h, z]) => put(bar([[...at(0.12, h), 0.03, 0.03], [...at(0.158, h), 0.03, 0.03]]), C.ink, [0, 0, z])),
    put(bar([[0.26, 0, 0.055, 0.08, 1.15], [0.38, -0.08, 0.055, 0.08], [0.38, -0.52, 0.055, 0.08, 0.85]]), IRON),
    put(bar([[-0.26, 0, 0.055, 0.08, 1.15], [-0.42, -0.06, 0.055, 0.08, 1.1], [-0.7, -0.36, 0.055, 0.08], [-0.66, -0.68, 0.055, 0.08, 0.95], [-0.42, -0.88, 0.055, 0.08, 0.8]]), IRON),
    ...handBar(0.3, 0.085),
  ];
}

/** The hand lantern: a six-sided iron cage on a stepped foot, warm panes with a flame, a copper roof with a chimney, a high bail.
 *  `roof` / `trim` = the roof and the two bolts of the bail. */
export function lanternParts(roof: string = C.clay, trim: string = C.amber): ToolPart[] {
  const sec = ngon(6, Math.PI / 6);
  const cage = C.forest;
  const corners = ngon(6, Math.PI / 6);
  return [
    put(col([[-1.6, 0.47, 0.47, 0.75], [-1.45, 0.47, 0.47, 1.05], [-1.41, 0.41, 0.41, 1.3], [-1.32, 0.41, 0.41, 1.1]], sec), cage),
    put(col([[-1.34, 0.3], [-0.82, 0.3]], sec, { hollow: true }), C.amber, undefined, undefined, 1.1),
    ...corners.map(([x, z]) => put(col([[-1.34, 0.045, 0.045, 0.9], [-0.8, 0.045, 0.045, 1.2]], SQ, { hollow: true }), cage, [x * 0.345, 0, z * 0.345])),
    // a flame on every pane (0.26 = the pane's distance from the middle)
    ...[0, 1, 2, 3, 4, 5].map((i) => put(leaf([[[0, -1.27, 0], [-0.075, -1.16, 0], [0, -0.9, 0]], [[0, -1.27, 0], [0.075, -1.16, 0], [0, -0.9, 0]]]), C.butter,
      [Math.sin((i * Math.PI) / 3 + Math.PI / 2) * 0.272, 0, Math.cos((i * Math.PI) / 3 + Math.PI / 2) * 0.272], [0, (i * Math.PI) / 3 + Math.PI / 2, 0], 1.8)),
    put(col([[-0.82, 0.41, 0.41, 0.8], [-0.72, 0.41, 0.41, 1.1]], sec), cage),
    put(col([[-0.76, 0.5, 0.5, 0.55], [-0.7, 0.54, 0.54, 0.9], [-0.42, 0.2, 0.2, 1.15], [-0.36, 0.2, 0.2, 1.25]], sec), roof),
    put(block(0.17, 0.2, 0.17, 0.035), IRON, [0, -0.29, 0]),
    ...[-1, 1].flatMap((s) => [
      put(bar([[s * 0.3, 0, 0.05, 0.07, 1.15], [s * 0.42, -0.06, 0.05, 0.07, 1.1], [s * 0.6, -0.5, 0.05, 0.07], [s * 0.54, -0.8, 0.05, 0.07, 0.85]], SQ, [0, 3], true), IRON),
      put(col([[-0.87, 0.08, 0.09, 0.8], [-0.71, 0.085, 0.095, 1.2]]), trim, [s * 0.5, 0, 0]),
    ]),
    ...handBar(0.34, 0.085),
  ];
}

// ---------- BROOM AND LADLE ----------
/** The broom, straw down: a crooked stick, an iron cuff, a wide flat skirt of straw held by two leather bands. The stick runs to y = 1.05. */
export function broomParts(straw: string = C.sand, stick: string = C.oak): ToolPart[] {
  const sec = ngon(10);
  const band = (y: number, w: number, d: number): ToolPart => put(col([[y - 0.045, w + 0.015, d + 0.015, 0.75], [y + 0.045, w, d, 1.15]], sec), LEATHER);
  return [
    put(bar([[0, -0.3, 0.07, 0.07, 0.8], [0, 0.06, 0.07, 0.07], [0.07, 0.3, 0.072, 0.072], [0.05, 0.5, 0.072, 0.072], [-0.05, 0.74, 0.072, 0.072, 1.05], [0.04, 1.02, 0.085, 0.085, 1.1], [0.06, 1.06, 0.06, 0.06, 1.25]], ngon(6)), stick),
    put(col([[-0.4, 0.17, 0.13, 0.8], [-0.34, 0.17, 0.13], [-0.2, 0.11, 0.11, 1.2]], ngon(8)), IRON),
    put(col([[-1.06, 0.44, 0.2, 0.95], [-0.7, 0.33, 0.16, 1.05], [-0.36, 0.14, 0.11, 0.8]], sec, {
      sides: [1.15, 0.78, 1.02, 0.7, 1.12, 0.82],
      mod: (p, i, k) => { if (k === 0) p[1] += [0, 0.07, 0.015, 0.09, 0.03][i % 5]!; },
    }), straw),
    band(-0.5, 0.215, 0.135), band(-0.71, 0.345, 0.18),
  ];
}

/** The ladle, bowl down and open upward: a hooked stem, a leather grip, an iron cuff, a beaten bowl. The bowl sits to +x of the stem. */
export function ladleParts(bowl: string = C.clay, stem: string = C.walnut): ToolPart[] {
  const sec = ngon(8, Math.PI / 8);
  const bx = 0.27;
  return [
    put(bar([[0.02, -0.78, 0.075, 0.06, 0.85], [0, -0.5, 0.055, 0.055], [0, 0.62, 0.055, 0.055], [0.05, 0.84, 0.05, 0.05], [0.2, 0.96, 0.05, 0.05, 1.1], [0.35, 0.88, 0.045, 0.045, 1.1], [0.37, 0.72, 0.03, 0.03, 1.2]], ngon(5)), stem),
    put(wrap(-0.14, 0.42, 0.105, 3), LEATHER),
    put(col([[0.42, 0.1, 0.1, 0.85], [0.54, 0.09, 0.09, 1.15]], ngon(6)), IRON),
    // down the outside, over the rim, down the inside
    put(col([[-1.08, 0.13, 0.13, 0.7], [-0.98, 0.26, 0.26, 0.85], [-0.74, 0.33, 0.33, 1.05], [-0.73, 0.28, 0.28, 1.35], [-0.92, 0.18, 0.18, 0.6]], sec), bowl, [bx, 0, 0]),
  ];
}

// ---------- LIGHT COPIES: WORN ON THE DOLL, AND THE TOWNSFOLK'S TOOLS ----------
/** The same lantern, broom and ladle as CLOTHING in the left hand (people/blocky/slots.ts): baked into the doll, so within its hand budget
 *  of 140 triangles. Same outline and colours; laps, bolts, flames and cut edges are left out. The bag icon shows the full model. */
export function lanternLean(roof: string): ToolPart[] {
  const sec = ngon(6, Math.PI / 6);
  const open = { hollow: true };
  return [
    put(col([[-1.6, 0.47, 0.47, 0.8], [-1.36, 0.43, 0.43, 1.15]], sec), C.forest),
    put(col([[-1.36, 0.32], [-0.76, 0.32]], sec, open), C.butter, undefined, undefined, 1.1),
    ...sec.map(([x, z], i) => put(leaf([[[-0.055, -1.36, 0, 0.9], [-0.055, -0.74, 0, 1.2]], [[0.055, -1.36, 0, 0.9], [0.055, -0.74, 0, 1.2]]]), C.forest, [x * 0.345, 0, z * 0.345], [0, Math.PI / 2 - Math.PI / 6 - (i * Math.PI) / 3, 0])),
    put(col([[-0.76, 0.54, 0.54, 0.8], [-0.36, 0.17, 0.17, 1.15]], sec), roof),
    put(col([[-0.4, 0.1, 0.1, 0.9], [-0.2, 0.1, 0.1, 1.1]], ngon(3)), IRON),
    put(bar([[-0.43, -0.7, 0.07, 0.08, 0.8], [-0.6, -0.5, 0.07, 0.08], [-0.36, 0, 0.07, 0.08, 1.15], [0.36, 0, 0.07, 0.08, 1.15], [0.6, -0.5, 0.07, 0.08], [0.43, -0.7, 0.07, 0.08, 0.8]], ngon(3)), IRON),
    put(bar([[-0.26, 0, 0.11, 0.11, 0.9], [0.26, 0, 0.11, 0.11, 1.1]]), LEATHER),
  ];
}
export function broomLean(): ToolPart[] {
  const sec = ngon(8);
  const open = { hollow: true };
  const band = (y: number, w: number, d: number): ToolPart => put(col([[y - 0.05, w + 0.03, d + 0.03, 0.75], [y + 0.05, w + 0.01, d + 0.01, 1.15]], sec, open), LEATHER);
  return [
    put(bar([[0, -0.3, 0.075, 0.075, 0.8], [0.07, 0.3, 0.075, 0.075], [-0.05, 0.74, 0.075, 0.075, 1.05], [0.05, 1.06, 0.08, 0.08, 1.2]]), C.oak),
    put(col([[-0.4, 0.17, 0.13, 0.8], [-0.2, 0.11, 0.11, 1.2]], ngon(6), open), IRON),
    put(col([[-1.06, 0.44, 0.2, 0.95], [-0.36, 0.14, 0.11, 0.9]], sec, { sides: [1.15, 0.8, 1.02, 0.72], mod: (p, i, k) => { if (k === 0) p[1] += i % 2 ? 0.08 : 0; } }), C.sand),
    band(-0.52, 0.22, 0.135), band(-0.73, 0.33, 0.17),
  ];
}
export function ladleLean(bowl: string): ToolPart[] {
  return [
    put(bar([[0.02, -0.78, 0.075, 0.06, 0.85], [0, 0.66, 0.06, 0.06], [0.12, 0.93, 0.055, 0.055, 1.1], [0.33, 0.9, 0.05, 0.05, 1.1], [0.37, 0.72, 0.035, 0.035, 1.2]]), C.walnut),
    put(col([[-0.14, 0.1, 0.1, 0.9], [0.42, 0.1, 0.1, 1.1]]), LEATHER),
    put(col([[-1.08, 0.16, 0.16, 0.7], [-0.74, 0.33, 0.33, 1.05], [-0.73, 0.28, 0.28, 1.35], [-0.94, 0.15, 0.15, 0.6]], ngon(7)), bowl, [0.27, 0, 0]),
  ];
}

const leanHaft = (y1: number): ToolPart[] => [
  put(col([[-1, 0.09, 0.09, 0.8], [y1, 0.09, 0.09, 1.1]]), C.oak),
  put(col([[-0.8, 0.12, 0.12, 0.85], [-0.1, 0.12, 0.12, 1.1]]), LEATHER),
];
/** The tools of the townsfolk behind their stalls (square/stalls3d.ts): the square counts every triangle, a seller's axe is 20 px. */
export function pickLean(): ToolPart[] {
  const head = [[-0.42, 0.76, 0.2, 0.16, 0.85], [0.3, 0.75, 0.2, 0.16, 1.05], [0.98, 0.56, 0.02, 0.02, 1.15]] as const;
  return [...leanHaft(1.03), put(bar(head), C.steel), put(col([[0.52, 0.12, 0.2], [0.98, 0.12, 0.2, 1.1]]), C.cream)];
}
export function axeLean(): ToolPart[] {
  return [
    ...leanHaft(1.08),
    put(leaf([[[0.1, 0.58, 0.12, 0.8], [0.1, 0.94, 0.12]], [[0.7, 0.02, 0.05], [0.7, 1.18, 0.05, 1.1]]], 'r'), IRON),
    put(leaf([[[0.7, 0.02, 0.05], [0.7, 0.62, 0.05], [0.7, 1.18, 0.05]], [[0.8, -0.1, 0, 1.1], [0.97, 0.62, 0, 1.1], [0.8, 1.28, 0, 1.1]]], 'l'), C.silver),
    put(col([[0.52, 0.18, 0.17, 0.85], [1.0, 0.18, 0.17, 1.15]]), IRON),
  ];
}
/** Length units, like the rod in the hand (y = 0 at the butt). */
export function rodLean(k: RodLook, length: number, w: number): ToolPart[] {
  const r = k.reel.r;
  return [
    put(col([[0, w, w, 0.85], [length, w * 0.5, w * 0.5, 1.1]], ngon(4)), k.pole),
    put(col([[-0.03, w * 1.5, w * 1.5, 0.85], [0.24, w * 1.3, w * 1.3, 1.1]], ngon(4)), k.wrap),
    put(col([[w, r, r, 0.85], [w + r * 0.6, r, r, 1.15]], ngon(7)), k.reel.rim, [0, 0.25 + r, 0], [0, 0, -Math.PI / 2]),
  ];
}
