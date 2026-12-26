// BIG-LAND-4 WILD FINDS, the PURE part of the 3D look (rule: shared/src/realm/wildFinds.ts). Each find kind is a handful of box PARTS
// (one unit box, instanced: ONE draw call for every find and the mushroom ring), chunky, cute and medieval-cosy, our own designs. RARE
// finds LOOK rare: their glowing parts are drawn brighter and a small sparkle twinkles over them (commons have none: they are just nature).
// Also: which finds are drawn (the nearest within WILD_SEE, at most WILD_BUDGET.shown), the motion, the ring's glow, the tap pick and the
// toast words. No THREE here (tested in wildFindsPlan.test.ts); wildFinds3d.ts draws.
import { getCell, isFindKind, KIND_SOLID, type PaletteName, type RealmGrid } from '@pixel-hotel/shared';

/** One box: palette colour, bottom-centre offset from the ground block top's middle (blocks), size, turn about y / z (rad). */
export interface WildPart {
  pal: PaletteName;
  x: number;
  y: number;
  z: number;
  sx: number;
  sy: number;
  sz: number;
  ry: number;
  rz: number;
  /** Drawn brighter than the lit world (a rare find's glow, the ring's caps when lit). */
  glow?: boolean;
  /** The sparkle: twinkles and spins. */
  spark?: boolean;
  /** How wide the top is against the foot: 1 (absent) = a box, 0 = a point. Such a part is stone or ice: it never sways. */
  tip?: number;
  /** 0..1 toward white (an in-between shade: ice). */
  pale?: number;
}

const p = (pal: PaletteName, x: number, y: number, z: number, sx: number, sy: number, sz: number, ry = 0, rz = 0, extra: { glow?: boolean; spark?: boolean; tip?: number; pale?: number } = {}): WildPart => ({
  pal, x, y, z, sx, sy, sz, ry, rz, ...extra,
});
const g = { glow: true } as const;

/** LAND GROUND 26 DEC: one clear crystal: a prism that widens a little and a long point on it, leaning by rz about its foot. */
const crystal = (pal: PaletteName, x: number, y: number, z: number, w: number, h: number, ry: number, rz = 0): WildPart[] => {
  const b = h * 0.62;
  return [
    p(pal, x, y, z, w, b, w, ry, rz, { tip: 1.18, pale: 0.24 }),
    p(pal, x - b * Math.sin(rz) * Math.cos(ry), y + b * Math.cos(rz), z + b * Math.sin(rz) * Math.sin(ry), w * 1.18, h - b, w * 1.18, ry, rz, { tip: 0, pale: 0.4, glow: true }),
  ];
};

/** Height of a rare find's sparkle over the ground top. */
export const WILD_SPARK_Y = 0.85;
/** The rare sparkle: two crossed bars (the same "something special here" look as the daily finds, a little higher). */
const SPARKLE: WildPart[] = [
  p('butter', 0, WILD_SPARK_Y, 0, 0.22, 0.05, 0.05, Math.PI / 4, 0, { spark: true }),
  p('white', 0, WILD_SPARK_Y - 0.09, 0, 0.05, 0.22, 0.05, Math.PI / 4, 0, { spark: true }),
];

/** The models of the 15 wild finds (fairy_cap is the ring's gift: never stands wild, drawn when it drops only as a block). */
export const WILD_MODELS: Readonly<Record<string, readonly WildPart[]>> = {
  // MEADOW: a round green bush, a darker bush with red berries, a low clover patch, a tuft of wild flowers, a golden clover (rare).
  wild_bush: [
    // a round bush: a broad skirt, a crown and leaf clumps on every side, lit clumps on top
    p('forest', 0, 0, 0, 0.5, 0.2, 0.5, 0.4),
    p('green', 0, 0.08, 0, 0.58, 0.22, 0.42, 1.2),
    p('green', 0, 0.08, 0, 0.58, 0.22, 0.42, -0.4),
    p('green', 0, 0.28, 0, 0.4, 0.16, 0.4, 0.8),
    p('lime', 0.02, 0.42, 0.02, 0.24, 0.08, 0.24, 0.3),
    p('lime', 0.2, 0.28, 0.12, 0.14, 0.07, 0.14, 0.9),
    p('lime', -0.18, 0.28, 0.16, 0.12, 0.07, 0.12, 0.2),
    p('lime', -0.06, 0.28, -0.22, 0.14, 0.07, 0.12, 0.5),
  ],
  berry_bush: [
    p('pine', 0, 0, 0, 0.5, 0.2, 0.5, 0.4),
    p('forest', 0, 0.08, 0, 0.58, 0.22, 0.42, 1.2),
    p('forest', 0, 0.08, 0, 0.58, 0.22, 0.42, -0.4),
    p('forest', 0, 0.28, 0, 0.4, 0.16, 0.4, 0.8),
    p('green', 0, 0.42, 0, 0.24, 0.08, 0.24, 0.3),
    p('red', 0.24, 0.24, 0.17, 0.1, 0.1, 0.1, 0.4),
    p('red', -0.17, 0.3, 0.2, 0.1, 0.1, 0.1, 0.2),
    p('red', 0.16, 0.36, -0.16, 0.1, 0.1, 0.1, 0.7),
    p('red', -0.26, 0.14, -0.12, 0.1, 0.1, 0.1),
    p('rose', 0.06, 0.46, 0.06, 0.1, 0.1, 0.1, 0.5),
  ],
  clover_patch: [
    // three clovers of three round leaves over a low mat, one white flower
    p('forest', 0, 0, 0, 0.56, 0.05, 0.5, 0.2),
    p('green', -0.2, 0.05, -0.1, 0.16, 0.06, 0.16, 0.2),
    p('lime', -0.08, 0.07, -0.18, 0.16, 0.06, 0.16, 0.9),
    p('green', -0.06, 0.09, -0.02, 0.16, 0.06, 0.16, 0.5),
    p('lime', 0.18, 0.05, -0.02, 0.16, 0.06, 0.16, 0.4),
    p('green', 0.1, 0.08, 0.14, 0.18, 0.06, 0.18, 1.1),
    p('lime', -0.12, 0.06, 0.18, 0.15, 0.06, 0.15, 0.7),
    p('green', 0.02, 0, 0.04, 0.03, 0.2, 0.03),
    p('white', 0.02, 0.19, 0.04, 0.11, 0.1, 0.11, 0.4),
  ],
  wildflowers: [
    p('green', -0.14, 0, -0.08, 0.04, 0.3, 0.04),
    p('green', 0.1, 0, 0.1, 0.04, 0.24, 0.04),
    p('green', 0.14, 0, -0.14, 0.04, 0.34, 0.04),
    p('green', -0.08, 0, 0.16, 0.04, 0.2, 0.04),
    p('orchid', -0.14, 0.28, -0.08, 0.12, 0.08, 0.12, 0.4),
    p('butter', 0.1, 0.22, 0.1, 0.12, 0.08, 0.12, 0.7),
    p('red', 0.14, 0.32, -0.14, 0.12, 0.08, 0.12, 0.2),
    p('sky', -0.08, 0.18, 0.16, 0.1, 0.07, 0.1, 0.9),
  ],
  golden_clover: [
    p('green', 0, 0, 0, 0.04, 0.3, 0.04),
    p('gold', 0.09, 0.28, 0, 0.16, 0.04, 0.12, 0, 0, g),
    p('gold', -0.09, 0.28, 0, 0.16, 0.04, 0.12, 0, 0, g),
    p('gold', 0, 0.28, 0.09, 0.12, 0.04, 0.16, 0, 0, g),
    p('butter', 0, 0.28, -0.09, 0.12, 0.04, 0.16, 0, 0, g),
    p('green', 0, 0, 0, 0.36, 0.04, 0.32, 0.5),
    ...SPARKLE,
  ],
  // SHORE: a bound reed bundle, cattails, smooth sea pebbles, a grey driftwood log, a pearl shell (rare).
  reed_bundle: [
    p('tan', -0.06, 0, 0, 0.05, 0.72, 0.05, 0, 0.12),
    p('sand', 0.02, 0, 0.04, 0.05, 0.78, 0.05, 0, -0.05),
    p('tan', 0.08, 0, -0.04, 0.05, 0.66, 0.05, 0, -0.16),
    p('sand', -0.02, 0, -0.07, 0.05, 0.7, 0.05, 0, 0.06),
    p('walnut', 0, 0.26, 0, 0.2, 0.06, 0.18),
  ],
  cattails: [
    p('green', -0.12, 0, 0.02, 0.04, 0.62, 0.04, 0, 0.08),
    p('green', 0.06, 0, -0.08, 0.04, 0.7, 0.04, 0, -0.06),
    p('green', 0.12, 0, 0.12, 0.04, 0.5, 0.04, 0, -0.14),
    p('walnut', -0.17, 0.46, 0.02, 0.09, 0.18, 0.09, 0, 0.08),
    p('walnut', 0.1, 0.56, -0.08, 0.09, 0.18, 0.09, 0, -0.06),
    p('oak', 0.2, 0.36, 0.12, 0.09, 0.16, 0.09, 0, -0.14),
  ],
  sea_pebbles: [
    p('silver', -0.12, 0, -0.06, 0.2, 0.1, 0.16, 0.4),
    p('steel', 0.12, 0, 0.08, 0.16, 0.12, 0.14, 1.1),
    p('cream', 0.04, 0, -0.16, 0.12, 0.08, 0.12, 0.2),
    p('slate', -0.04, 0, 0.16, 0.14, 0.09, 0.1, 0.8),
    p('white', -0.12, 0.1, -0.06, 0.12, 0.03, 0.08, 0.4),
  ],
  driftwood_log: [
    p('silver', 0, 0, 0, 0.7, 0.16, 0.18, 0.5),
    p('tan', 0.06, 0.16, -0.02, 0.5, 0.03, 0.14, 0.5),
    p('silver', -0.12, 0.1, 0.14, 0.08, 0.2, 0.08, 0.5, 0.6),
    p('steel', 0.3, 0.02, -0.2, 0.06, 0.12, 0.18, 0.5),
  ],
  pearl_shell: [
    p('rose', 0, 0, 0, 0.36, 0.08, 0.3, 0.2, 0, g),
    p('cream', 0, 0.06, -0.04, 0.3, 0.18, 0.06, 0.2, 0, g),
    p('rose', -0.1, 0.06, 0, 0.06, 0.16, 0.24, 0.2, 0.3, g),
    p('rose', 0.1, 0.06, 0, 0.06, 0.16, 0.24, 0.2, -0.3, g),
    p('white', 0.02, 0.08, 0.06, 0.08, 0.08, 0.08, 0.6, 0, g),
    ...SPARKLE,
  ],
  // HIGHLAND (the cold pine heights): a small snowy pine, a frosted fern, a frosted stone, an ice crystal (rare).
  pine_shrub: [
    // a little fir: three skirts that get smaller, snow on each shoulder and a white tip
    p('walnut', 0, 0, 0, 0.1, 0.14, 0.1),
    p('pine', 0, 0.1, 0, 0.48, 0.16, 0.48, 0.3),
    p('white', 0, 0.26, 0, 0.42, 0.04, 0.42, 0.3),
    p('forest', 0, 0.28, 0, 0.36, 0.14, 0.36, 0.9),
    p('white', 0, 0.42, 0, 0.3, 0.04, 0.3, 0.9),
    p('forest', 0, 0.44, 0, 0.23, 0.13, 0.23, 0.3),
    p('green', 0, 0.56, 0, 0.12, 0.1, 0.12, 0.9),
    p('white', 0, 0.64, 0, 0.08, 0.07, 0.08, 0.3),
  ],
  frost_fern: [
    // six fronds that arch out of one heart, their tips white with rime
    p('pine', 0, 0, 0, 0.16, 0.12, 0.16, 0.4),
    p('forest', 0.13, 0.12, 0, 0.32, 0.05, 0.13, 0, 0.5),
    p('forest', -0.13, 0.12, 0, 0.32, 0.05, 0.13, 0, -0.5),
    p('green', 0.06, 0.14, 0.13, 0.32, 0.05, 0.12, -1.1, 0.5),
    p('green', -0.06, 0.14, 0.13, 0.32, 0.05, 0.12, -2, 0.5),
    p('green', 0.06, 0.16, -0.12, 0.3, 0.05, 0.12, 1.1, 0.6),
    p('white', 0.29, 0.19, 0, 0.1, 0.06, 0.12, 0, 0.3),
    p('white', -0.29, 0.19, 0, 0.1, 0.06, 0.12, 0, -0.3),
    p('white', 0.13, 0.22, 0.27, 0.1, 0.06, 0.1, -1.1, 0.3),
    p('cyan', -0.13, 0.22, 0.27, 0.1, 0.06, 0.1, -2, 0.3),
  ],
  frosted_stone: [
    p('steel', 0, 0, 0, 0.44, 0.26, 0.38, 0.3),
    p('slate', 0.14, 0, 0.12, 0.2, 0.14, 0.18, 0.9),
    p('white', 0, 0.26, 0, 0.4, 0.05, 0.32, 0.3),
    p('sky', -0.1, 0.2, -0.17, 0.16, 0.06, 0.04, 0.3),
  ],
  ice_crystal: [
    // three ice crystals grown out of a foot of grey stones
    p('steel', -0.02, 0, 0.02, 0.5, 0.17, 0.42, 0.35, 0, { tip: 0.66 }),
    p('silver', 0.23, 0, 0.17, 0.25, 0.13, 0.22, 0.9, 0, { tip: 0.6 }),
    p('steel', -0.25, 0, -0.16, 0.22, 0.11, 0.2, 0.2, 0, { tip: 0.6 }),
    ...crystal('cyan', 0, 0.1, -0.04, 0.19, 0.68, Math.PI / 4),
    ...crystal('cyan', -0.17, 0.08, 0.07, 0.14, 0.4, 0.35, 0.16),
    ...crystal('cyan', 0.18, 0.08, 0.03, 0.13, 0.34, 0.6, -0.2),
    ...SPARKLE,
  ],
  // THE RING'S GIFT (placed as a block it is a cube; this is how it lies when it pops).
  fairy_cap: [
    p('cream', 0, 0, 0, 0.13, 0.22, 0.13, 0.3),
    p('skin', 0, 0.18, 0, 0.26, 0.04, 0.26, 0.3),
    p('orchid', 0, 0.21, 0, 0.42, 0.1, 0.42, 0.3, 0, g),
    p('orchid', 0, 0.31, 0, 0.28, 0.08, 0.28, 0.3, 0, g),
    p('butter', 0.12, 0.31, 0.12, 0.09, 0.03, 0.09, 0.3, 0, g),
    p('butter', -0.13, 0.31, 0.06, 0.08, 0.03, 0.08, 0.3, 0, g),
    p('butter', 0.02, 0.39, 0, 0.1, 0.03, 0.1, 0.3, 0, g),
    ...SPARKLE,
  ],
};

/** One mushroom of the ring (stem + cap + a dot); its cap glows while the avatar stands in the ring. */
export const RING_MUSHROOM: readonly WildPart[] = [
  p('cream', 0, 0, 0, 0.07, 0.14, 0.07),
  p('rose', 0, 0.12, 0, 0.2, 0.07, 0.2, 0.3, 0, g),
  p('white', 0.05, 0.19, 0.03, 0.04, 0.02, 0.04, 0.3),
];

/** Triangles of the unit box every part uses. */
export const BOX_TRIS = 12;
/** The most parts any find model has (the instance buffer is sized by it). */
export const WILD_PARTS_MAX = Math.max(...Object.values(WILD_MODELS).map((m) => m.length));
/** At most this many ring mushrooms (a radius-2 ring has 12 cells). */
export const RING_MUSHROOMS_MAX = 16;
/** ONE instanced mesh for every wild find and the ring: at most `shown` finds drawn (the nearest), within WILD_SEE columns. */
export const WILD_BUDGET = { calls: 1, shown: 32, tris: 5000 } as const;
export const WILD_SEE = 20;
export const wildTris = (n: number): number => (Math.min(n, WILD_BUDGET.shown) * WILD_PARTS_MAX + RING_MUSHROOMS_MAX * RING_MUSHROOM.length) * BOX_TRIS;

/** The nearest `max` of the spots within `see` columns of (x, z), nearest first. */
export function nearestFinds<T extends { x: number; z: number }>(spots: readonly T[], at: { x: number; z: number }, see = WILD_SEE, max: number = WILD_BUDGET.shown): T[] {
  return spots
    .map((s) => ({ s, d: Math.hypot(s.x + 0.5 - at.x, s.z + 0.5 - at.z) }))
    .filter((e) => e.d <= see)
    .sort((a, b) => a.d - b.d)
    .slice(0, max)
    .map((e) => e.s);
}

/** A stable phase per spot id (finds next to each other never sway in step). */
export function wildPhase(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619) >>> 0;
  return ((h % 1000) / 1000) * Math.PI * 2;
}

/** The motion at clock t (s): plants sway a hair, the sparkle twinkles and turns. `still` (reduced motion) = all rest. */
export function wildPose(t: number, phase: number, still: boolean): { sway: number; spark: number; spin: number } {
  if (still) return { sway: 0, spark: 1, spin: 0 };
  return { sway: 0.05 * Math.sin(t * 1.1 + phase), spark: 0.75 + 0.35 * Math.max(0, Math.sin(t * 2.4 + phase)), spin: t * 1.3 + phase };
}

/** The ring's caps: their brightness (1 = as lit; more = glowing). Lit = the avatar stands in it: they pulse warm; else a faint shimmer. */
export function ringGlow(t: number, lit: number, still: boolean): number {
  const base = 1 + 0.6 * lit;
  return still ? base : base + (0.12 + 0.35 * lit) * (0.5 + 0.5 * Math.sin(t * 2.2));
}

/** A press within this many CSS px of a find's middle on screen takes it (finds are small and many: a little under the daily finds). */
export const WILD_TAP_PX = 26;

/** The nearest shown find to the press within `radius` px, or -1. */
export function pickWildOnScreen(points: readonly { x: number; y: number; shown: boolean }[], at: { x: number; y: number }, radius = WILD_TAP_PX): number {
  let best = -1;
  let bestD = radius;
  points.forEach((pt, i) => {
    if (!pt.shown) return;
    const d = Math.hypot(pt.x - at.x, pt.y - at.y);
    if (d <= bestD) {
      best = i;
      bestD = d;
    }
  });
  return best;
}

/** The toast after a take: only for a rare one or an extra ("Golden clover!" / "Berry bush, and a Berry."); a plain common says nothing (the popup does). */
export function wildTakeLine(name: string, rare: boolean, extraName: string | null): string | null {
  if (extraName) return `${name}, and a ${extraName}.`;
  return rare ? `${name}: a rare find.` : null;
}

/** How often the standing finds are asked for again while in the realm (taken ones grow back; built-over ones vanish). */
export const WILD_POLL_MS = 30_000;

/** BIG-LAND-4 (19 Dec): a wild find PLACED as a block on the land (kinds.ts isFindKind): drawn as its find model in its own cell. */
export interface PlacedFind {
  id: string;
  kind: string;
  x: number;
  y: number;
  z: number;
}

/** Does this placed kind draw as a find model (it has one)? Else it stays a cube (realmLooks.ts meshLookOf shape). */
export const placedFindModel = (kind: string): boolean => isFindKind(kind) && WILD_MODELS[kind] !== undefined;

/**
 * The placed finds within `see` columns of (at.x, at.z) that show their model: a find kind with a model and NO solid block on top (an
 * older stack keeps the cube look, realmMeshCore FORM_FIND). Nearest first, at most `max`. Same grid = same list.
 */
export function placedFindsNear(g: RealmGrid, at: { x: number; z: number }, see = WILD_SEE, max: number = WILD_BUDGET.shown): PlacedFind[] {
  const isFind = new Uint8Array(256);
  let any = false;
  g.palette.forEach((k, i) => {
    if (i < 256 && placedFindModel(k)) {
      isFind[i] = 1;
      any = true;
    }
  });
  if (!any) return [];
  const out: PlacedFind[] = [];
  const cx = Math.floor(at.x);
  const cz = Math.floor(at.z);
  for (let z = cz - see; z <= cz + see; z++)
    for (let x = cx - see; x <= cx + see; x++)
      for (let y = 0; y < g.h; y++) {
        const idx = getCell(g, x, y, z);
        if (isFind[idx] !== 1 || (g.flags[getCell(g, x, y + 1, z)]! & KIND_SOLID) !== 0) continue;
        out.push({ id: `p${x},${y},${z}`, kind: g.palette[idx]!, x, y, z });
      }
  return nearestFinds(out, at, see, max);
}
