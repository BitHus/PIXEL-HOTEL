// THE TOOLS OF POCKETBARREL (24 Dec, design sheet 'gereedschap': chunky heads, thick wrapped hafts; Bouwlijst 67: each tier its own outline): one set of parts for BOTH
// the bag icon (iconBakeList.ts) and the thing in the hand (people/held3d.ts), so what you forged is what you carry.
// One family: an oak haft, a dark red leather grip wound in slanting laps, iron collars and an iron butt; the head tells what it is.
// Told apart by OUTLINE first (32 px, or a phone's doll), then by the colour of the metal. A tool gives no light of its own (owner, 24 Dec).
// The sheet's copper patch with a gold stud is a repeated mark of its maker: NOT built, on nothing.
// Upright tools: the grip at the bottom, the business end up. Sword: the fist closes at y = -0.68. Pickaxe, axe, shovel: at y = -0.43.
// Hanging things (bucket, can, lantern): the bar in the fist lies along x at y = 0, the rest hangs under it.
import * as THREE from 'three';
import { C, ic, line, type Part, type Ramp, type V3 } from './charmGeo.ts';
import { cutStone, starGem } from './findCharms3d.ts';
import { bar, block, col, CUT, cutSq, horn, leaf, ngon, SQ, wrap, type Trace } from './toolGeo.ts';

/** A part of a tool; glow = its own light in the 3D world (the icon stays flat): up to 0.5 a lift in the dark, above that a lamp. */
export interface ToolPart extends Part {
  readonly glow?: number;
  /** Its colour in the 3D world, where that is another than the palette colour of the icon. */
  readonly world?: string;
}
export type SwordTier = 'starter' | 'copper' | 'iron' | 'mithril';
export type PickTier = 'starter' | 'copper' | 'iron' | 'steel';
export type AxeTier = 'starter' | 'copper' | 'iron' | 'steel';
export type ShovelTier = 'copper' | 'iron' | 'steel';
export type RodTier = 'starter' | 'copper' | 'mithril' | 'merrow' | 'star';

const LEATHER = C.wine;
const IRON = C.slate;
export const put = (geo: THREE.BufferGeometry, c: string, p?: V3, r?: V3, glow?: number): ToolPart => ({ geo, c, ...(p ? { p } : {}), ...(r ? { r } : {}), ...(glow ? { glow } : {}) });

// ---------- SWORDS ----------
/** A blade keeps a little light of its own: the crypt is dark and the arc must read. */
const BLADE_GLOW = 0.3;
/** A blade from rows [y, half width]; the last row is the point. Two ground edges in `edge`, the flat between them in `face`. */
export function blade(rows: readonly (readonly [number, number])[], o: { inset: number; t: number; drop: number; face: string; edge: string; ridge?: number }): ToolPart[] {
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
/** PIXELS OF THE SHEET (24 Dec, second round: 'as close to the drawing as you can'): the parts below are measured off the drawn pickaxe,
 *  542 px from the wedge on top (171) to the butt (713); Y and K turn them into tool units. */
const K = 1 / 240;
const Y = (px: number): number => (713 - px) * K - 1.12;
const HAFT_SEC = cutSq(0.62);
/** Round over a cut corner: wood and leather are soft, forged iron keeps its hard bevels. */
const ROUND = 1;
/** An eighth of the way round the grip; 0 = the middle of the front. */
const TURN = Math.PI / 4;
/** The stout oak haft from the butt up to y1: two leather bands with a slanting lap between them, an iron butt; `plain` = the starter's. */
function haft(y1: number, plain = false, thin = 1): ToolPart[] {
  const r = (px: number, half: number, deep = half): readonly [number, number, number, number] => [Y(px), half * K * thin, deep * K * thin, 1];
  return [
    put(col([[Y(640), 34 * K * thin, 31 * K * thin, 0.95], [y1, 36 * K * thin, 31.5 * K * thin, 1]], HAFT_SEC, {
      hollow: true, crease: ROUND, across: [[0.8, 0.98], [1, 0.94], [0.98, 0.8], [0.88, 0.88]],
      trace: (i) => { const [a, b] = [i * 24, i * 24 + 24]; const top = 713 - (y1 + 1.12) / K; return [[a, 640, -1, 0], [b, 640, -1, 0], [b, top, -1, 0], [a, top, -1, 0]]; },
    }), C.oak),
    put(col([r(640, 41.5), r(607, 42.5), r(602, 38.5), r(595, 43), r(550, 43), r(541, 38.5), r(536, 42.5), r(504, 42), r(500, 34, 30.5)], HAFT_SEC, {
      hollow: true, crease: ROUND,
      along: [[0.95, 1.12], [1, 0.45], [0.45, 0.95], [0.97, 1.05], [1, 0.45], [0.5, 1], [0.98, 1.12], [1.25, 0.95]],
      trace: (i, k) => { if (k !== 3) return null; const [a, b] = [(i - 5.5) * TURN, (i - 4.5) * TURN]; return [[a, 595, -2, 0], [b, 595, -2, 0], [b, 550, -2, 0], [a, 550, -2, 0]]; },
    }), plain ? C.walnut : LEATHER),
    put(col([r(713, 33, 32), r(694, 47, 45), r(651, 47, 45), r(640, 38, 37)], cutSq(0.58), {
      hollow: 'last', along: [[0.62, 0.72], [0.95, 1.05], [1.4, 1.2]], across: CORNER, trace: rim(1, 27, 21.5),
    }), IRON),
  ];
}
/** A cut corner of forged iron runs light to the face it borders. */
const CORNER: readonly (readonly [number, number])[] = [[1.0, 1.2], [1, 1], [1.2, 1.0], [1, 1]];
/** The light rim on the four faces of a block: ring segment `seg`, half width and height of the face in px. */
const rim = (seg: number, w: number, h: number) => (i: number, k: number): readonly [Trace, Trace, Trace, Trace] | null => (k === seg && i % 2 ? [[-w, -h, w, h], [w, -h, w, h], [w, h, w, h], [-w, h, w, h]] : null);
/** The wedge of the haft that sticks out over the head; y = the top of the head. */
const capped = (y: number, c: string = C.oak): ToolPart => put(col([[y - 0.02, 36.5 * K, 31 * K, 0.7], [y + 12 * K, 36.5 * K, 31 * K, 1], [y + 17 * K, 32 * K, 27 * K, 1.2]], cutSq(0.72), { hollow: 'first', along: [[0.55, 0.92], [0.97, 1.12]] }), c);
/** A forged bar: broad cheeks, a ground bevel above and below. */
const FORGE: readonly (readonly [number, number])[] = [[1, 0.35], [0.4, 1], [-0.4, 1], [-1, 0.35], [-1, -0.35], [-0.4, -1], [0.4, -1], [1, -0.35]];
/** A forged eye round the haft, from px `low` up to `top`: bevelled all round, a light rim on its four faces (half width `face`); `shut` = it reaches past the haft. */
function forged(low: number, top: number, w: number, d: number, face: number, shut = false): THREE.BufferGeometry {
  const b = 14 * K;
  return col([shut ? [Y(low), w - b, d - b, 0.62] : [Y(low), 35 * K, 30.5 * K], [Y(low - 13), w, d], [Y(top + 12), w, d], shut ? [Y(top), w - b, d - b, 1.12] : [Y(top), 36 * K, 30.5 * K]], cutSq(0.7), {
    hollow: !shut, along: [[0.62, 0.78], [0.96, 1.04], [1.2, 1.35]], across: CORNER, trace: rim(1, face, (low - top - 25) / 2),
  });
}
/** A pickaxe point's cross-section, from its upper edge: a flat back, a bevel that catches the light, the cheek, a dark ground underside. */
const HORN: readonly (readonly [number, number])[] = [[1, -0.8], [1, 0.8], [0.36, 1], [-0.7, 1], [-1, 0], [-0.7, -1], [0.36, -1]];
/** The drawn point: upper and lower edge in px of the sheet from the middle of the haft, and the half depth. */
const POINT: readonly (readonly [number, number, number, number, number])[] = [
  [44, 199, 44, 276, 31], [77, 203.5, 80, 277, 30], [108, 212, 106, 281.5, 28], [136, 225.5, 129, 288, 25.5], [161, 243, 150, 294, 23], [181, 262.5, 169, 300.5, 20.5], [198, 284.5, 185, 307, 17.5], [209, 304, 202, 313.5, 14.5],
];
/** How each metal pulls the drawn head: reach of the points, droop of the tips, size of the eye. MINE LADDER 27 DEC: far enough apart to
 *  tell on a phone's doll: copper short and hooked, iron with a heavy block for an eye, steel long and flat (longer and it scrapes the floor at rest: grip.test.ts). */
const PICK_SIZE: Readonly<Record<PickTier, readonly [number, number, number]>> = { starter: [1, 1, 1], copper: [0.94, 1.22, 0.98], iron: [1.1, 1, 1.2], steel: [1.13, 0.78, 1.1] };

/** The drawn pickaxe: two curved points out of a bevelled eye, the wedge of the haft on top. Every metal is the same tool, like the sheet's row. */
export function pickParts(tier: PickTier): ToolPart[] {
  const k = TOOL_METAL[tier];
  const [reach, droop, eye] = PICK_SIZE[tier];
  const arm = (s: number): ToolPart => metal(tier, put(horn(POINT.map(([tx, ty, lx, ly, d], i) => {
    const x = (v: number): number => s * (44 + (v - 44) * reach) * K;
    const y = (v: number): number => Y(199 + (v - 199) * (i ? droop : 1));
    return [x(tx), y(ty), x(lx), y(ly), d * K, [0.72, 0.95, 1, 1.02, 1.05, 1.08, 1.12, 1.16][i]!] as const;
  }), HORN, {
    hollow: 'first', crease: 0.62,
    // the ridge between the bevel and the cheek is drawn as a light line
    trace: (i, k) => {
      const h = (n: number): number => Math.hypot(POINT[n]![0] - POINT[n]![2], POINT[n]![1] - POINT[n]![3]) * 0.54;
      const [p, q] = [h(k), h(k + 1)];
      const [f, g] = [POINT[k]![4] * 0.8, POINT[k + 1]![4] * 0.8];
      if (i === 0) return [[-f, 0, f, 1e3], [f, 0, f, 1e3], [g, 0, g, 1e3], [-g, 0, g, 1e3]];
      return i === 2 ? [[0, p, 1e3, p], [0, 0, 1e3, p], [0, 0, 1e3, q], [0, q, 1e3, q]] : i === 5 ? [[0, 0, 1e3, p], [0, p, 1e3, p], [0, q, 1e3, q], [0, 0, 1e3, q]] : null;
    },
    across: [[1.15, 1.15], [1.1, 1.25], [1, 0.9], [0.66, 0.5], [0.5, 0.66], [0.9, 1], [1.25, 1.1]] }), k.m));
  const [w, d] = [53 * K * eye, 45.5 * K * eye];
  return [
    ...haft(Y(290)), capped(Y(188)), arm(-1), arm(1),
    metal(tier, put(forged(300, 188, w, d, 37), k.d)),
  ];
}

/** The metal of a tier in the icon (the world has HEAD_METAL): d = eye and collar, m = the cheek, l = the ground edge. */
export const TOOL_METAL: Readonly<Record<AxeTier, Ramp>> = {
  starter: { d: C.slate, m: C.steel, l: C.silver },
  copper: { d: C.rust, m: C.clay, l: C.peach },
  iron: { d: C.dusk, m: C.slate, l: C.silver },
  steel: { d: C.steel, m: C.silver, l: C.white },
};
/** The head's metal in the world, read off the sheet: the grey of the drawn pickaxe, then its row of metals. */
const HEAD_METAL: Readonly<Record<AxeTier, string>> = { starter: '#8b8792', copper: '#c66f45', iron: '#6d7182', steel: '#b3b7c4' };
/** The same metal where it is ground bright. */
const GROUND_METAL: Readonly<Record<AxeTier, string>> = { starter: '#b0acb6', copper: '#e09768', iron: '#a7a9b6', steel: '#dfe3ea' };
const metal = (tier: AxeTier, q: ToolPart): ToolPart => ({ ...q, world: HEAD_METAL[tier] });
const ground = (tier: AxeTier, q: ToolPart): ToolPart => ({ ...q, world: GROUND_METAL[tier] });
/** How much each metal pulls the drawn blade: reach, and height. */
const AXE_SIZE: Readonly<Record<AxeTier, readonly [number, number]>> = { starter: [0.94, 0.92], copper: [0.98, 0.97], iron: [1.02, 1.02], steel: [1.06, 1.1] };
/** The drawn axe blade from the beard up, px of the sheet: x and y at the eye, twice between, where the grind starts, and at the edge. */
const AXE_ROWS: readonly (readonly [number, number, number, number, number, number, number, number, number, number])[] = [
  [26, 296, 72, 313, 104, 331, 128, 356, 171, 393], [26, 279, 74, 291, 109, 304, 141, 322, 188, 351], [26, 261, 75, 268, 112, 276, 147, 291, 201, 306],
  [26, 243, 75, 245, 113, 248, 151, 253, 205, 257], [26, 225, 73, 220, 110, 215, 146, 211, 200, 208], [26, 206, 68, 192, 98, 181, 131, 171, 180, 158],
];

/** The drawn axe: a deep blade to +x with a broad ground edge, a square eye that runs through to a poll. */
export function axeParts(tier: AxeTier): ToolPart[] {
  const k = TOOL_METAL[tier];
  const [sx, sy] = AXE_SIZE[tier];
  const at = (i: 0 | 2 | 4 | 6 | 8, half: number, s: number, low = s): (readonly [number, number, number, number])[] =>
    AXE_ROWS.map((r, j) => [(26 + (r[i] - 26) * sx) * K, Y(250 + (r[(i + 1) as 1] - 250) * (i ? sy : 1)), half * K, low + ((s - low) * j) / 5] as const);
  return [
    ...haft(Y(290)), capped(Y(194)),
    metal(tier, put(leaf([at(0, 33, 0.72), at(2, 30, 0.95, 0.88), at(4, 27, 1.02, 0.92), at(6, 24, 1.08, 0.95)], 'lr', { crease: 0.6 }), k.m)),
    // the grind: a light line where it starts, a blunt bright edge
    ground(tier, put(leaf([at(6, 24, 1), at(8, 9, 1.1, 1)], 'l', { crease: 0.5, trace: (c) => (c ? [0, 0, 50, 1e3] : [50, 0, 50, 1e3]) }), k.l)),
    metal(tier, put(forged(309, 187, 58 * K, 43 * K, 41, true), k.d, [-19 * K, 0, 0])),
  ];
}

/** How much each metal pulls the drawn shovel blade: width, and length. */
const SHOVEL_SIZE: Readonly<Record<ShovelTier, readonly [number, number]>> = { copper: [0.94, 0.95], iron: [1, 1], steel: [1.04, 1.06] };
/** The drawn blade from the shoulders to the point, px of the sheet: half width and height of the rim outside and inside, and the fold's height. */
const SHOVEL_ROWS: readonly (readonly [number, number, number, number, number])[] = [
  [110, 328, 92, 331, 338], [112, 317, 94, 310, 314], [112, 197, 94, 203, 205], [93, 169, 79, 181, 181], [64, 141, 54, 157, 160], [32, 121, 27, 137, 141], [0, 109, 0, 125, 125],
];
/** The drawn shovel, blade up: a folded scoop with a bright rim, a pointed socket with a collar. */
export function shovelParts(tier: ShovelTier): ToolPart[] {
  const k = TOOL_METAL[tier];
  const [sx, sy] = SHOVEL_SIZE[tier];
  type P = readonly [number, number, number, number, number];
  const y = (px: number): number => Y(338 + (px - 338) * sy);
  const side = (s: number, i: 0 | 2, front: number, back: number, shade: number): P[] => SHOVEL_ROWS.map((r) => [s * r[i] * sx * K, y(r[(i + 1) as 1]), front * K, shade, back * K] as const);
  const fold: P[] = SHOVEL_ROWS.map((r, i) => [0, y(r[4]), (i === 6 ? 9 : i === 5 ? 2 : -7) * K, i ? 0.82 : 1.3, -(37 - i * 4) * K] as const);
  const rimLine = (inner: number) => (c: number): Trace => (c === inner ? [18, 0, 18, 1e3] : [0, 0, 18, 1e3]);
  return [
    ...haft(Y(360), false, 0.92),
    metal(tier, put(leaf([side(-1, 2, 10, -16, 1.02), fold, side(1, 2, 10, -16, 1.02)], 'lr', { crease: 0.3 }), k.m)),
    ground(tier, put(leaf([side(-1, 0, 14, -11, 1), side(-1, 2, 10, -16, 0.92)], 'r', { trace: rimLine(1) }), k.l)),
    ground(tier, put(leaf([side(1, 2, 10, -16, 0.92), side(1, 0, 14, -11, 1)], 'l', { trace: rimLine(0) }), k.l)),
    metal(tier, put(col([[Y(386), 33 * K, 29 * K], [Y(382), 36 * K, 32 * K], [Y(347), 36 * K, 32 * K], [Y(343), 32 * K, 29 * K], [Y(303), 33 * K, 29 * K], [Y(270), 21 * K, 21 * K], [Y(241), 1 * K, 5 * K]], HAFT_SEC, {
      hollow: true, crease: 0.9, mod: (p, _i, n) => { if (n > 3) p[2] += [6, 10, 5][n - 4]! * K; }, // the point lies on the front of the blade
      along: [[0.6, 0.85], [0.95, 1.1], [1.5, 0.75], [0.75, 1.05], [1.05, 1.15], [1.15, 1.3]],
    }), k.m)),
  ];
}

/** THE INSECT NET (29 Dec): the family's haft, an iron hoop and a deep cloth bag; the mouth looks ahead, the bag trails behind it.
 *  The picture (icon) has a wider hoop turned half away, so the bag is seen from the side: at 32 px a net from the front is a spoon. */
export function netParts(icon = false): ToolPart[] {
  const r = icon ? 0.62 : 0.42;
  const yaw = icon ? 0.7 : 0;
  const y = 0.72;
  // Up the outside of the bag to its tip and back along the inside: a cloth with two sides.
  const out = ([[1, 0], [0.98, -0.2], [0.86, -0.42], [0.6, -0.62], [0.24, -0.74], [0, -0.77]] as const).map(([x, h]) => [x * r, h * (icon ? 1.45 : 1)] as const);
  const bag = [...out, ...out.slice(0, -1).reverse().map(([x, h]) => [Math.max(0, x - 0.035), h + (h < 0 ? 0.05 : 0)] as const)];
  const cloth = new THREE.LatheGeometry(bag.map(([x, h]) => new THREE.Vector2(x, h)), 14).rotateX(Math.PI / 2).rotateY(yaw).translate(0, y, 0);
  return [
    ...haft(y - r - 0.02, false, 0.8),
    { geo: cloth, c: icon ? C.white : C.cream, world: '#e6dcc6' },
    // The threads of the bag, in the picture.
    ...(icon ? [[0.6, -0.42], [0.86, -0.2]].map(([k, h]) => ({ geo: new THREE.TorusGeometry(r * (k! + 0.17), 0.035, 5, 18).translate(0, 0, h! * 1.45).rotateY(yaw).translate(0, y, 0), c: C.steel })) : []),
    { geo: new THREE.TorusGeometry(r, icon ? 0.1 : 0.052, 6, 22).rotateY(yaw).translate(0, y, 0), c: icon ? C.slate : C.silver, world: '#8f9bab' },
    { geo: new THREE.CylinderGeometry(0.1, 0.12, 0.16, 8).translate(0, y - r - 0.06, 0), c: IRON },
  ];
}

/** The smith's hammer (a picture only: buttons and tabs): a square head with a face at both ends. */
export function hammerParts(k: Ramp): ToolPart[] {
  const h = (x: number, r: number, s?: number): readonly [number, number, number, number, number] => [x, 0.8, r, r, s ?? 1];
  return [...haft(1.05), capped(1.17), put(bar([h(-0.72, 0.27, 0.85), h(-0.63, 0.35), h(-0.32, 0.35), h(-0.26, 0.29, 0.85), h(0.26, 0.29, 0.85), h(0.32, 0.35), h(0.63, 0.35), h(0.72, 0.27, 1.15)], CUT), k.m)];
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
  /** What sits on the pole (rodTrim): the fishmonger's two rods. */
  readonly trim?: 'scales' | 'star';
}
/** FISHING LADDER 27 DEC: far enough apart to tell on a phone's doll: a thin stick with a small reel, a stout pole with a drum, a heavy pole with a big open wheel. */
export const ROD_LOOKS: Readonly<Record<RodTier, RodLook>> = {
  starter: { pole: C.oak, wrap: LEATHER, band: C.slate, thick: 1.6, reel: { r: 0.115, rim: C.slate, hub: C.slate, knob: C.walnut, open: false }, tip: null },
  copper: { pole: C.rust, wrap: C.night, band: C.amber, thick: 1.95, reel: { r: 0.16, rim: C.amber, hub: C.clay, knob: LEATHER, open: false }, tip: null },
  mithril: { pole: C.navy, wrap: LEATHER, band: C.silver, thick: 2.2, reel: { r: 0.2, rim: C.silver, hub: C.sky, knob: LEATHER, open: true }, tip: C.cyan },
  // THE FISHMONGER'S RODS (29 Dec): a sea-green pole in a coat of scales with a fin; and the one with the Drowned Star itself on its tip, held by coral.
  merrow: { pole: C.forest, wrap: C.navy, band: C.cream, thick: 2.25, reel: { r: 0.19, rim: C.white, hub: C.cyan, knob: C.navy, open: true }, tip: C.white, trim: 'scales' },
  star: { pole: C.plum, wrap: C.night, band: C.amber, thick: 2.35, reel: { r: 0.21, rim: C.amber, hub: C.rose, knob: C.night, open: true }, tip: C.white, trim: 'star' },
};
/** What the fishmonger's rods carry on the pole. `pt` = a point of the pole (0 = butt, 1 = tip), `u` = one unit of the 3D rod in this picture. */
export function rodTrim(tier: RodTier, pt: (share: number) => V3, u: number, w: number): ToolPart[] {
  const trim = ROD_LOOKS[tier].trim;
  if (!trim) return [];
  if (trim === 'scales') {
    const cup = (s: number, c: string, k: number): ToolPart => put(col([[-0.035 * u, w * 0.9, w * 0.9, 0.8], [0.03 * u, w * k, w * k, 1.1]], ngon(5), { hollow: 'first' }), c, pt(s));
    // the fin: a sail of three rays on the back of the pole
    const fin: [number, number][] = [[0, -0.14], [-0.075, -0.02], [-0.045, 0.0], [-0.1, 0.11], [-0.05, 0.11], [-0.07, 0.22], [0, 0.16]];
    const [fx, fy, fz] = pt(0.56);
    return [
      cup(0.3, C.cyan, 1.75), cup(0.35, C.sky, 1.65), cup(0.4, C.cyan, 1.5),
      put(cutStone(fin.map(([x, y]) => [x * u * 1.35, y * u * 1.1] as const).reverse(), 0.02 * u, undefined, [-0.02 * u, 0.02 * u]), C.cyan, [fx, fy, fz], u > 1.5 ? [0, 0, 0] : [0, -Math.PI / 2, 0], 0.25),
    ];
  }
  const [tx, ty, tz] = pt(1);
  const lie: V3 = u > 1.5 ? [0, 0, 0.12] : [0, -Math.PI / 2, 0];
  const coral = (from: number, x: number, y: number, s: number): ToolPart => {
    const [px, py, pz] = pt(from);
    const g = bar([[0, 0, 0.017 * u, 0.017 * u, 0.85], [x * 0.55 * u, y * 0.45 * u, 0.015 * u, 0.015 * u], [x * u, y * u, 0.007 * u, 0.007 * u, 1.15]], ngon(u > 1.5 ? 5 : 3), undefined, false, { hollow: 'first' });
    return put(g, C.rose, [px, py, pz], u > 1.5 ? [0, 0, 0] : [0, s, 0]);
  };
  return [
    // the star stands on the tip, its face to the side: seen from every side as a star or as a bright blade
    put(starGem(0.14 * u, 0.05 * u, 'dark'), C.sky, [tx, ty + 0.05 * u, tz], lie, 0.6),
    put(starGem(0.14 * u, 0.05 * u, 'lit'), C.cyan, [tx, ty + 0.05 * u, tz], lie, 0.8),
    put(starGem(0.065 * u, 0.06 * u, 'lit'), C.white, [tx, ty + 0.05 * u, tz], lie, 0.9),
    coral(0.9, 0.07, 0.13, -1.2), coral(0.9, -0.07, 0.12, -1.2), coral(0.34, 0.085, 0.12, 0.6), coral(0.42, -0.08, 0.11, 0.6),
  ];
}
/** Where the line rings sit (share of the pole's length) and the reel (length units from the butt). */
export const ROD_RINGS = [0.42, 0.66, 0.9] as const;

/** The reel and its crank: the wheel stands in the pole's plane, its axle along x (it sits at the +x side of the pole). r = wheel radius, n = its corners (the angler's own rod is seen from close by: rounder). */
export function reelParts(k: RodLook, r = k.reel.r, n = 8): ToolPart[] {
  const q = k.reel;
  const lie: V3 = [0, 0, -Math.PI / 2]; // +y becomes +x
  const spokes: ToolPart[] = q.open ? [put(block(r * 0.24, r * 1.7, r * 0.2, r * 0.04), q.rim, [r * 0.36, 0, 0], [Math.PI / 2, 0, 0])] : [];
  // shut: two iron cheeks with the wound line between them
  const cheek = (x: number): ToolPart => put(col([[x * r, r, r, 0.85], [(x + 0.2) * r, r, r, 1.15]], ngon(n)), q.rim, [0, 0, 0], lie);
  const rim = q.open
    ? [put(ringGeo(r, r * 0.74, r * 0.4, n), q.rim, [r * 0.36, 0, 0], lie)]
    : [cheek(0), put(col([[r * 0.1, r * 0.78, r * 0.78, 0.8], [r * 0.6, r * 0.78, r * 0.78, 1]], ngon(n), { hollow: true }), C.sand, [0, 0, 0], lie), cheek(0.5)];
  return [
    ...rim, ...spokes,
    put(col([[-r * 0.3, r * 0.2, r * 0.2, 0.8], [r * 0.86, r * 0.3, r * 0.3, 1.1]], ngon(6)), q.hub, [0, 0, 0], lie),
    // the crank: an arm across the hub and a round grip standing out of its end
    put(col([[-r * 0.47, r * 0.08, r * 0.12, 0.85], [r * 0.47, r * 0.08, r * 0.12, 1.15]]), q.hub, [r * 0.9, -r * 0.34, 0]),
    put(col([[0, r * 0.16, r * 0.16, 0.8], [r * 0.6, r * 0.22, r * 0.22, 1.15]], ngon(5)), q.knob, [r * 0.92, -r * 0.72, 0], lie),
  ];
}
/** A flat square-cut ring round +y (an open reel). */
function ringGeo(ro: number, ri: number, h: number, n = 8): THREE.BufferGeometry {
  // the wall runs down the outside, in and up the inside: a closed loop of rings
  return col([[h / 2, ri, ri, 0.8], [h / 2, ro, ro, 1.15], [-h / 2, ro, ro, 0.9], [-h / 2, ri, ri, 0.7], [h / 2, ri, ri, 0.7]], ngon(n), { hollow: true });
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
  const sec = ngon(k.tip ? 6 : 7);
  return [
    // three leather bands, an iron collar over the reel's seat, a bevelled butt
    put(col([[0.03, w * 1.5], [0.092, w * 1.55], [0.102, w * 1.32], [0.112, w * 1.55], [0.168, w * 1.55], [0.178, w * 1.32], [0.188, w * 1.55], [0.246, w * 1.5], [0.255, w * 0.7]], sec, {
      hollow: true, crease: ROUND, along: [[0.95, 1.1], [1, 0.45], [0.45, 1], [0.95, 1.1], [1, 0.45], [0.45, 1], [0.95, 1.12], [1.2, 0.9]],
    }), k.wrap),
    put(col([[0.302, w * 1.35], [0.352, w * 1.3], [0.358, w * 0.5]], sec, { hollow: 'last', crease: ROUND, along: [[0.95, 1.15], [1.3, 1.2]] }), k.band),
    put(col([[-0.05, w * 1.15], [-0.03, w * 1.6], [0.02, w * 1.6], [0.032, w * 1.4]], cutSq(0.58), { along: [[0.62, 0.75], [0.95, 1.05], [1.4, 1.2]], across: CORNER }), k.tip ? C.silver : IRON),
  ];
}

/** How far the bake leans the rod (iconBake.ts): with the camera's own tilt it runs from corner to corner. */
export const ROD_LEAN = 0.74;
/** The lit side of the pole in the picture: what makes it look new. */
const ROD_SHINE: Readonly<Record<RodTier, string>> = { starter: C.sand, copper: C.orange, mithril: C.sky, merrow: C.lime, star: C.orchid };
/** The icon (sheets 'gereedschap' and 'legend-tools-2'; owner 29 Dec: a firm, straight, new rod). ONE pole for every tier: the same length, angle
 *  and thickness from corner to corner. Reel, bands, grip and the ornament near the tip differ and stay inside the pole's own box, so the bake
 *  never scales a pole down to make room for them. */
export function rodIconParts(tier: RodTier): ToolPart[] {
  const k = ROD_LOOKS[tier];
  const [b, t] = [-1.42, 1.42]; // butt and tip
  const half = (y: number): number => 0.145 - ((y - b) / (t - b)) * 0.055;
  const R = 0.31;
  const face = (p: ToolPart): ToolPart => ({ ...p, geo: turned(p), p: [0.13 + R * 0.8, -0.56, 0.1], r: [0, 0, 0] });
  const band = (y: number): ToolPart => put(col([[-0.055, half(y) + 0.04, half(y) + 0.04, 0.95], [0.055, half(y) + 0.04, half(y) + 0.04, 1.15]], ngon(6)), tier === 'starter' ? C.steel : k.band, [0, y, 0]);
  // straight down in the picture = this way on the pole's own axes
  const L = 1.5;
  const [fx, fy] = [L * Math.sin(ROD_LEAN), t - L * Math.cos(ROD_LEAN)];
  const down = (p: ToolPart): ToolPart => ({ ...p, p: [fx, fy, 0], r: [0, 0, ROD_LEAN] });
  return [
    put(bar([[0, b, half(b), half(b), 0.95], [0, t, half(t), half(t), 1.1]], ngon(6)), k.pole),
    put(bar([[-half(-0.6) * 0.45, -0.75, 0.065, 0.03, 1.1], [-half(t) * 0.45, t - (k.trim === 'star' ? 0.55 : 0.04), 0.045, 0.03, 1.2]], ngon(4)), ROD_SHINE[tier], [0, 0, 0.11]),
    put(wrap(b + 0.1, -0.82, 0.2, 3), k.wrap),
    put(block(0.38, 0.17, 0.38, 0.05, CUT), k.tip ? C.silver : C.steel, [0, b, 0]),
    band(-0.2), band(0.42), ...(k.trim === 'star' ? [] : [band(1.02)]),
    ...reelParts(k, R).map(face),
    ...line(0, t, fx, fy, 0.024, C.cream),
    down(put(col([[-0.1, 0.03, 0.03, 0.9], [0.06, 0.15, 0.15]], ngon(8)), C.white)),
    down(put(col([[0.06, 0.15, 0.15], [0.22, 0.05, 0.05, 1.15]], ngon(8)), C.red)),
    ...(k.trim ? [] : k.tip ? [put(ic(0.12), k.tip, [0, t - 0.1, 0.05])] : []),
    ...iconTrim(k.trim, t),
  ];
}
/** The fishmonger's rods in the picture: a low fin and a pearl; the star threaded on the pole just under its tip. */
function iconTrim(trim: RodLook['trim'], t: number): ToolPart[] {
  if (trim === 'scales') {
    const fin: [number, number][] = [[0, -0.3], [-0.2, -0.06], [-0.14, 0.0], [-0.26, 0.2], [-0.15, 0.2], [-0.2, 0.42], [0, 0.32]];
    return [put(cutStone(fin.map(([x, y]) => [x, y] as const).reverse(), 0.05, undefined, [-0.05, 0.05]), C.cyan, [-0.06, 0.66, 0], undefined, 0.25), put(ic(0.12), C.white, [0, t - 0.1, 0.05])];
  }
  if (trim !== 'star') return [];
  const at: V3 = [0, t - 0.4, 0.22];
  return [
    put(starGem(0.38, 0.1, 'dark'), C.sky, at, [0, 0, ROD_LEAN], 0.6),
    put(starGem(0.38, 0.1, 'lit'), C.cyan, at, [0, 0, ROD_LEAN], 0.8),
    put(starGem(0.15, 0.13, 'lit'), C.white, at, [0, 0, ROD_LEAN], 0.9),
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

/** The watering can: a round iron pot on a broad foot band, open under a thick rim, an arched handle with a leather grip, a stout spout and
 *  a big rose. */
export function canParts(): ToolPart[] {
  const sec = ngon(9);
  const rose = Math.PI / 4;
  const at = (d: number, h: number): readonly [number, number] => [1.0 + d * Math.cos(rose) - h * Math.sin(rose), -0.46 + d * Math.sin(rose) + h * Math.cos(rose)];
  const arm = (s: number): ToolPart => put(bar([[s * 0.28, 0, 0.075, 0.1, 1.15], [s * 0.47, -0.14, 0.075, 0.1, 1.05], [s * 0.52, -0.76, 0.075, 0.1, 0.85]], SQ, [0, 2], true), IRON);
  return [
    // up the outside, over the rim, down to the dark inside
    put(col([[-1.42, 0.6, 0.6, 0.6], [-1.25, 0.6, 0.6, 0.9], [-1.22, 0.54, 0.54, 1.1], [-0.76, 0.49, 0.49, 0.95], [-0.74, 0.56, 0.56, 0.75], [-0.62, 0.56, 0.56, 1.1], [-0.62, 0.46, 0.46, 1.3], [-0.84, 0.43, 0.43, 0.35]], sec), C.steel),
    put(bar([[0.34, -1.14, 0.2, 0.17, 0.75], [0.66, -0.88, 0.14, 0.13, 0.95], [0.96, -0.5, 0.11, 0.11, 1.1]], ngon(6)), C.steel),
    put(bar([[...at(-0.08, 0), 0.1, 0.1, 0.75], [...at(0.1, 0), 0.28, 0.28, 0.95], [...at(0.18, 0), 0.28, 0.28, 1.2]], ngon(8, Math.PI / 8)), C.silver),
    ...([[0, 0], [0.15, 0], [-0.15, 0], [0, 0.15], [0, -0.15]] as const).map(([h, z]) => put(bar([[...at(0.14, h), 0.04, 0.04], [...at(0.19, h), 0.04, 0.04]]), C.ink, [0, 0, z])),
    arm(-1), arm(1),
    ...handBar(0.32, 0.1),
    // the ear at the back, for tipping it (carried by the leather on top)
    put(bar([[-0.46, -0.66, 0.08, 0.088, 1.15], [-0.86, -0.6, 0.08, 0.088, 1.2], [-1.05, -0.8, 0.08, 0.088, 1.1], [-0.98, -1.1, 0.08, 0.088, 0.95], [-0.52, -1.32, 0.08, 0.088, 0.75]], SQ, [0, 4], true), IRON),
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
/** The broom, straw down: a stout stick, a full flat skirt of straw tied under a tuft by two leather bands. The stick runs to y = 1.06. */
export function broomParts(straw: string = C.sand, stick: string = C.oak, thick = 1): ToolPart[] {
  const w = 0.1 * thick;
  const sec = ngon(10);
  const tie = (y: number, w: number, d: number): ToolPart => put(col([[y - 0.05, w, d, 0.8], [y + 0.05, w, d, 1.15]], sec), LEATHER);
  return [
    put(bar([[0, -0.3, w, w, 0.8], [0.02, 0.3, w, w], [-0.01, 0.98, w * 1.05, w * 1.05, 1.1], [0, 1.06, w * 0.8, w * 0.8, 1.25]], ngon(6)), stick),
    put(col([[-1.08, 0.5, 0.25, 0.95], [-0.72, 0.42, 0.23, 1.05], [-0.42, 0.22, 0.17, 0.85], [-0.27, 0.19, 0.155, 0.85], [-0.12, 0.24, 0.19, 1.15]], sec, {
      sides: [1.15, 0.8, 1.02, 0.72, 1.12, 0.84],
      mod: (p, i, k) => { if (k === 0 || k === 4) p[1] += [0, 0.07, 0.015, 0.09, 0.03][i % 5]!; },
    }), straw),
    tie(-0.43, 0.25, 0.2), tie(-0.28, 0.225, 0.19),
  ];
}

/** The ladle, bowl down and open upward: a stout handle with a leather grip and a hanging ring, an iron neck, a deep beaten bowl to +x. */
export function ladleParts(bowl: string = C.steel, stem: string = C.oak, big = 1): ToolPart[] {
  const bx = 0.36;
  return [
    put(bar([[0.02, -0.82, 0.08, 0.07, 0.85], [0, -0.55, 0.07, 0.07], [0, -0.22, 0.07, 0.07, 1.05]], SQ), bowl),
    put(col([[-0.3, 0.12, 0.12, 0.85], [-0.16, 0.14, 0.14, 1.15]], ngon(6)), IRON),
    put(col([[-0.2, 0.105, 0.105, 0.85], [0.66, 0.115, 0.115], [0.77, 0.085, 0.085, 1.2]], CUT), stem),
    put(wrap(-0.12, 0.46, 0.155, 3, 0.25), LEATHER),
    put(ringGeo(0.16, 0.095, 0.08, 6), IRON, [0, 0.9, 0], [Math.PI / 2, 0, 0]),
    // down the outside, over the rim, down the inside
    put(col([[-1.14, 0.17, 0.17, 0.7], [-1.02, 0.32, 0.32, 0.85], [-0.74, 0.41, 0.41, 1.05], [-0.72, 0.35, 0.35, 1.35], [-0.98, 0.2, 0.2, 0.6]].map(([y, x, z, s]) => [-0.74 + (y! + 0.74) * big, x! * big, z! * big, s!] as const), ngon(8, Math.PI / 8)), bowl, [bx * big, 0, 0]),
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
export function broomLean(thick = 1): ToolPart[] {
  const sec = ngon(8);
  const open = { hollow: true };
  const tie = (y: number, w: number, d: number): ToolPart => put(col([[y - 0.06, w, d, 0.8], [y + 0.06, w, d, 1.15]], sec, open), LEATHER);
  return [
    put(bar([[0, -0.3, 0.1 * thick, 0.1 * thick, 0.8], [0, 1.06, 0.095 * thick, 0.095 * thick, 1.2]]), C.oak),
    put(col([[-1.08, 0.5, 0.25, 0.95], [-0.42, 0.21, 0.16, 0.85], [-0.12, 0.24, 0.19, 1.1]], sec, { sides: [1.15, 0.8, 1.02, 0.72], mod: (p, i, k) => { if (k === 0) p[1] += i % 2 ? 0.08 : 0; } }), C.sand),
    tie(-0.44, 0.26, 0.2), tie(-0.28, 0.245, 0.195),
  ];
}
export function ladleLean(bowl: string, big = 1): ToolPart[] {
  return [
    put(bar([[0.02, -0.82, 0.08, 0.07, 0.85], [0, -0.2, 0.07, 0.07]]), bowl),
    put(col([[-0.24, 0.115, 0.115, 0.85], [0.84, 0.11, 0.11, 1.15]]), C.oak),
    put(col([[-0.12, 0.15, 0.15, 0.85], [0.46, 0.15, 0.15, 1.1]]), LEATHER),
    put(col([[-1.14, 0.2, 0.2, 0.7], [-0.74, 0.41, 0.41, 1.05], [-0.72, 0.35, 0.35, 1.35], [-0.98, 0.18, 0.18, 0.6]].map(([y, x, z, s]) => [-0.74 + (y! + 0.74) * big, x! * big, z! * big, s!] as const), ngon(7)), bowl, [0.36 * big, 0, 0]),
  ];
}

const leanHaft = (y1: number): ToolPart[] => [
  put(col([[-1.08, 0.12, 0.12, 0.8], [y1, 0.12, 0.12, 1.1]]), C.oak),
  put(col([[-0.82, 0.16, 0.16, 0.85], [-0.12, 0.16, 0.16, 1.1]]), LEATHER),
];
/** The tools of the townsfolk behind their stalls (square/stalls3d.ts): the square counts every triangle, a seller's axe is 20 px. */
export function pickLean(): ToolPart[] {
  const arm = (s: number): ToolPart => put(bar([[s * 0.1, 0.82, 0.2, 0.17, 0.85], [s * 0.6, 0.8, 0.18, 0.14, 1.05], [s * 1.15, 0.28, 0.02, 0.025, 1.2]]), C.steel);
  return [...leanHaft(1.16), arm(-1), arm(1), put(col([[0.54, 0.24, 0.24, 0.85], [1.08, 0.24, 0.24, 1.1]]), IRON)];
}
export function axeLean(): ToolPart[] {
  return [
    ...leanHaft(1.18),
    put(leaf([[[0.1, 0.54, 0.17, 0.8], [0.1, 0.98, 0.17]], [[0.7, 0.02, 0.07], [0.7, 1.18, 0.07, 1.1]]], 'r'), IRON),
    put(leaf([[[0.7, 0.02, 0.07], [0.7, 0.62, 0.07], [0.7, 1.18, 0.07]], [[0.8, -0.1, 0, 1.1], [0.97, 0.62, 0, 1.1], [0.8, 1.28, 0, 1.1]]], 'l'), C.silver),
    put(col([[0.48, 0.23, 0.23, 0.85], [1.05, 0.23, 0.23, 1.15]]), IRON),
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
