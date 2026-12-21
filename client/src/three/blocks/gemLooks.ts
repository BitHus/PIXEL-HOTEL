// GEM BLOCKS 19 DEC (artist; owner: precious gem blocks that look great and are hard to get): OUR OWN gem-block family look. Pure data and
// pure maths (no three.js), tested in Node. Original design: a STEP CUT (a chamfered octagon, a thick 4-texel bevel lit from the top-left,
// a reversed inner step that sets the table into the stone) with a four-point STAR GLINT and an L-shaped corner reflection on the table;
// the chamfer corners are the rim colour, so a wall of gem blocks reads as separate jewels set in dark notches.
// HOW A BLOCK GETS IT: a line in blockLooks.json with `"gem": "<kind>"` (alone = the full gem face; with a `pattern` = that emblem set into
// the gem cut, e.g. hearthstar). The family lines a rules coder can copy as they are: GEM_LOOKS. No block, drop or SAVE change here.
// SHIMMER: a gem-cut look of rank rare+ (or the prism) gets a slow light band sweeping its faces (blocks3d.ts, one shader band, no extra
// draw call or triangle); reduced motion parks it off the face.
import type { PaletteName, Rank } from '@pixel-hotel/shared';

// B1 (21 Dec): two dark SETTINGS for the ultra rare blocks whose table is dark: charcoal (cinder, lava glass, glowshroom: black volcanic rock)
// and onyx (obsidian: an orchid top-left rim line on black glass)
export const GEM_KINDS = ['ruby', 'sapphire', 'emerald', 'amethyst', 'crystal', 'topaz', 'prism', 'charcoal', 'onyx'] as const;
export type GemKind = (typeof GEM_KINDS)[number];

export function isGemKind(v: unknown): v is GemKind {
  return typeof v === 'string' && (GEM_KINDS as readonly string[]).includes(v);
}

/** The seven colour roles of a cut, dark to light (palette names only). */
export interface GemRamp {
  /** The outline and the chamfer notches. */
  rim: PaletteName;
  /** The bottom bevel (furthest from the light). */
  deep: PaletteName;
  /** The right bevel and the inner step's top-left walls. */
  shadow: PaletteName;
  /** The table (the flat middle). */
  face: PaletteName;
  /** The left bevel and the inner step's bottom-right lips. */
  mid: PaletteName;
  /** The top bevel and the table's corner reflection. */
  light: PaletteName;
  /** The star glint. */
  glint: PaletteName;
}

export const GEM_RAMPS: Readonly<Record<GemKind, GemRamp>> = {
  ruby: { rim: 'outline', deep: 'crimson', shadow: 'crimson', face: 'red', mid: 'magenta', light: 'rose', glint: 'white' },
  sapphire: { rim: 'ink', deep: 'night', shadow: 'dusk', face: 'navy', mid: 'sky', light: 'cyan', glint: 'white' },
  emerald: { rim: 'pine', deep: 'pine', shadow: 'forest', face: 'green', mid: 'lime', light: 'butter', glint: 'white' },
  amethyst: { rim: 'ink', deep: 'night', shadow: 'plum', face: 'orchid', mid: 'rose', light: 'white', glint: 'white' },
  crystal: { rim: 'slate', deep: 'steel', shadow: 'steel', face: 'silver', mid: 'cyan', light: 'white', glint: 'white' },
  topaz: { rim: 'walnut', deep: 'rust', shadow: 'rust', face: 'orange', mid: 'gold', light: 'butter', glint: 'white' },
  // the legendary one: every bevel facet its own gem colour round the wheel, an opal table with fire flecks (blockTextures 'gem')
  prism: { rim: 'ink', deep: 'plum', shadow: 'navy', face: 'silver', mid: 'white', light: 'butter', glint: 'white' },
  charcoal: { rim: 'ink', deep: 'ink', shadow: 'night', face: 'night', mid: 'dusk', light: 'slate', glint: 'butter' },
  onyx: { rim: 'ink', deep: 'ink', shadow: 'night', face: 'ink', mid: 'plum', light: 'orchid', glint: 'white' },
};

/** PRISM: the colour of each outer bevel facet, round the wheel from the lit top (warm lights top-left, cool shades bottom-right). */
export const PRISM_FACETS: Readonly<Record<GemFacet, PaletteName>> = {
  top: 'butter', tr: 'lime', right: 'cyan', br: 'navy', bottom: 'plum', bl: 'magenta', left: 'red', tl: 'orange',
};
/** PRISM: the pale bands of the opal table (diagonal, 3 texels each, from the lit corner) and its fire flecks. */
export const PRISM_OPAL: readonly PaletteName[] = ['white', 'cyan', 'silver', 'rose', 'silver', 'butter', 'silver'];
export const PRISM_FIRE: readonly PaletteName[] = ['rose', 'butter', 'lime', 'cyan', 'orchid'];

/** The data lines of the family (copy into blockLooks.json under a block id; `gem` carries the cut, the rest are the usual fields). */
export const GEM_LOOKS: Readonly<Record<GemKind, { gem: GemKind; base: PaletteName; detail: PaletteName; top: PaletteName; shine: number; opacity?: number; glow?: number }>> = {
  ruby: { gem: 'ruby', base: 'red', detail: 'rose', top: 'red', shine: 0.85 },
  sapphire: { gem: 'sapphire', base: 'navy', detail: 'cyan', top: 'navy', shine: 0.85 },
  emerald: { gem: 'emerald', base: 'green', detail: 'lime', top: 'green', shine: 0.85 },
  amethyst: { gem: 'amethyst', base: 'orchid', detail: 'rose', top: 'orchid', shine: 0.85 },
  // clear: see-through (the look's opacity), a cold sheen
  crystal: { gem: 'crystal', base: 'silver', detail: 'cyan', top: 'silver', shine: 0.95, opacity: 0.74 },
  topaz: { gem: 'topaz', base: 'orange', detail: 'gold', top: 'orange', shine: 0.85 },
  prism: { gem: 'prism', base: 'silver', detail: 'white', top: 'silver', shine: 0.95, glow: 0.25 },
  charcoal: { gem: 'charcoal', base: 'night', detail: 'dusk', top: 'night', shine: 0.5 },
  onyx: { gem: 'onyx', base: 'ink', detail: 'orchid', top: 'ink', shine: 0.85 },
};

// ---------- the cut (32 x 32 face, pure) ----------

export type GemFacet = 'top' | 'bottom' | 'left' | 'right' | 'tl' | 'tr' | 'bl' | 'br';
export type GemZone =
  | { zone: 'rim' }
  | { zone: 'bevel'; facet: GemFacet }
  | { zone: 'step'; facet: GemFacet }
  | { zone: 'table' };

/** Face size in texels (blockTextures S). */
export const GEM_S = 32;
/** The chamfer: a corner texel with x + y below this is cut off (the rim notch). */
export const GEM_CHAMFER = 6;
/** Texels of the outer bevel (after the 1-texel rim). */
export const GEM_BEVEL = 4;
/** Texels of the reversed inner step. */
export const GEM_STEP = 2;

/** Where a texel of a 32 face sits in the cut (x right, y down, light from the top-left). */
export function gemZone(x: number, y: number): GemZone {
  const m = GEM_S - 1;
  const c = GEM_CHAMFER;
  const dist: [GemFacet, number][] = [
    ['top', y], ['left', x], ['right', m - x], ['bottom', m - y],
    ['tl', x + y - c], ['tr', m - x + y - c], ['bl', x + m - y - c], ['br', m - x + m - y - c],
  ];
  let facet: GemFacet = 'top';
  let d = Infinity;
  for (const [f, v] of dist) if (v < d) { d = v; facet = f; }
  if (d <= 0) return { zone: 'rim' };
  if (d <= GEM_BEVEL) return { zone: 'bevel', facet };
  if (d <= GEM_BEVEL + GEM_STEP) return { zone: 'step', facet };
  return { zone: 'table' };
}

/** The colour role of an OUTER bevel facet (lit top-left). */
export const BEVEL_ROLE: Readonly<Record<GemFacet, keyof GemRamp>> = {
  top: 'light', tl: 'light', left: 'mid', tr: 'mid', bl: 'shadow', right: 'shadow', br: 'deep', bottom: 'deep',
};
/** The colour role of the INNER step (reversed: the table is set in, so its top-left walls are in shadow, its bottom-right lips lit). */
export const STEP_ROLE: Readonly<Record<GemFacet, keyof GemRamp>> = {
  top: 'shadow', tl: 'shadow', left: 'shadow', tr: 'face', bl: 'face', right: 'mid', br: 'mid', bottom: 'mid',
};

/** The palette colour of a cut texel outside the table (null = the table: the gem face or an emblem pattern). */
export function gemCutColor(kind: GemKind, x: number, y: number): PaletteName | null {
  const z = gemZone(x, y);
  const r = GEM_RAMPS[kind];
  if (z.zone === 'rim') return r.rim;
  if (z.zone === 'bevel') return kind === 'prism' ? PRISM_FACETS[z.facet] : r[BEVEL_ROLE[z.facet]];
  if (z.zone === 'step') return r[STEP_ROLE[z.facet]];
  return null;
}

/** GEM BLOCKS 19 DEC: every gem face glows faintly from within (emissive = its own texture), day and night, so the colour stays deep
 * and saturated on the shaded sides. Looks with their own glow keep that instead. */
export const GEM_INNER_GLOW = 0.22;

/** The table's four-point star glint (centre + arms), in table texels: the same spot on every gem (the family mark). */
export const GLINT_AT = { x: 11, y: 11 } as const;

// ---------- shimmer (pure timing; blocks3d.ts feeds it to the shader) ----------

export type GemShimmer = 'none' | 'glint' | 'prism';

export interface ShimmerSpec {
  /** Seconds from one sweep to the next. */
  periodS: number;
  /** Seconds the band takes to cross a face. */
  sweepS: number;
  /** Band strength (emissive). */
  amp: number;
  /** Band colours: one per sweep, in turn (prism = the colour play). */
  colors: readonly PaletteName[];
}

/** The shimmer of a look: none for a plain block or a common gem; rare a slow faint glint, ultra rare and legendary quicker and brighter. */
export function gemShimmerOf(gem: GemKind | null, rank: Rank): GemShimmer {
  if (!gem) return 'none';
  if (gem === 'prism') return 'prism';
  return rank === 'common' ? 'none' : 'glint';
}

export function shimmerSpec(gem: GemKind, rank: Rank): ShimmerSpec {
  const r = GEM_RAMPS[gem];
  if (gem === 'prism') return { periodS: 4.2, sweepS: 1.3, amp: 0.7, colors: ['rose', 'butter', 'lime', 'cyan', 'orchid'] };
  const byRank = rank === 'legendary' ? { periodS: 5, amp: 0.65 } : rank === 'ultra_rare' ? { periodS: 6.5, amp: 0.5 } : { periodS: 8.5, amp: 0.38 };
  return { ...byRank, sweepS: 1.2, colors: [r.glint === 'white' ? r.light : r.glint] };
}

/** First and last band position: the band is the anti-diagonal x + y = pos (0..62 on a 32 face), 3 texels wide. */
export const BAND_FROM = -4;
export const BAND_TO = 66;
/** The parked position (off every face): reduced motion and the rest between sweeps. */
export const BAND_OFF = -100;

/** The band position at time t (s) for a phase (s), whole texels (pixel-crisp), or BAND_OFF between sweeps / with reduced motion. */
export function shimmerBand(spec: ShimmerSpec, t: number, phase: number, reduced: boolean): number {
  if (reduced) return BAND_OFF;
  const u = (((t + phase) % spec.periodS) + spec.periodS) % spec.periodS;
  if (u >= spec.sweepS) return BAND_OFF;
  return Math.round(BAND_FROM + (u / spec.sweepS) * (BAND_TO - BAND_FROM));
}

/** The band colour of the sweep at time t (the prism changes colour every sweep). */
export function shimmerColor(spec: ShimmerSpec, t: number, phase: number): PaletteName {
  const n = Math.floor((t + phase) / spec.periodS);
  return spec.colors[((n % spec.colors.length) + spec.colors.length) % spec.colors.length]!;
}

/** The band's strength on a texel (x, y) of a face for a band at pos: 1 in the 2-texel core, 0.4 at its edges, 0 elsewhere (mirrors the shader). */
export function bandAt(x: number, y: number, pos: number): number {
  const d = x + y - pos;
  if (d >= 0 && d < 2) return 1;
  if (d >= -1 && d < 3) return 0.4;
  return 0;
}
