// JEWEL HEARTS 19 DEC (RB1 remainder, artist): each of the six jewel blocks carries its own glowing HEART inside the gem cut, so they are
// told apart by SHAPE as well as colour: Cinderheart a live coal ember, Tarnwater a water line, Fernlight a fern frond, Honeyknot a honey
// leaf, Sunvault a riveted vault dial with a sweep, Stillfrost a frost star. Original pixel art (fill only; the outline is added round it
// by code), Endesga 32 names only. Pure data and maths (no three.js), tested in Node.
// GLOW: every heart texel has a glow share (its lights 0.8-1, its body less, its outline 0); a soft HALO of HEART_HALO lights the table
// round the heart (emissive only, the colours stay); the rest of the gem keeps the family's inner glow (GEM_INNER_GLOW). Rooms bake it into
// the look's emissive map (blockTextures heartGlow), the land into the atlas alpha (realmChunks); no light, mesh or draw call per block.
import type { PaletteName } from '@pixel-hotel/shared';
import { GEM_INNER_GLOW, gemZone } from './gemLooks.ts';

export const HEART_KINDS = ['ember', 'tide', 'fern', 'leaf', 'vault', 'frost'] as const;
export type HeartKind = (typeof HEART_KINDS)[number];

export function isHeartKind(v: unknown): v is HeartKind {
  return typeof v === 'string' && (HEART_KINDS as readonly string[]).includes(v);
}

/** One ink of a heart: its colour and how much it glows (0..1). */
export interface HeartInk {
  c: PaletteName;
  glow: number;
}

export interface HeartArt {
  /** Fill rows ('.' = empty), at most HEART_SIZE x HEART_SIZE. */
  rows: readonly string[];
  ink: Readonly<Record<string, HeartInk>>;
  /** The 1-texel outline drawn round the fill (never glows). */
  outline: PaletteName;
  /** Optional dark BACKING one texel round the outline (table only), so a heart close to its gem's colour still stands out. */
  back?: PaletteName;
  /** The colour of its soft coloured light (rooms: a pooled block light at night, blocks3d.ts). */
  light: PaletteName;
}

/** The fill box (texels); its top-left corner on the 32 face (the outline goes one texel round it). The family's star glint is drawn over its top-left outline, never over its fill. */
export const HEART_SIZE = 11;
export const HEART_AT = { x: 12, y: 12 } as const;
/** The soft halo: table texels within this many texels of the outline glow by HEART_HALO (their colour stays). */
export const HEART_HALO_R = 2;
export const HEART_HALO = 0.45;
/** The heart's emissive strength (room materials; it breathes by HEART_PULSE over HEART_PULSE_S, never with reduced motion). */
export const HEART_GLOW = 1.3;
export const HEART_PULSE = 0.14;
export const HEART_PULSE_S = 3.2;
/** A jewel heart's soft coloured light: a share of a block light, and only from a pooled light no lantern uses (blocks3d MAX_BLOCK_LIGHTS). */
export const JEWEL_LIGHT_SHARE = 0.45;

export const HEARTS: Readonly<Record<HeartKind, HeartArt>> = {
  // CINDERHEART: an uneven lump of coal (lit slate and dusk top-left, notched) split by a FORKED glowing crack, orange round butter
  ember: {
    rows: [
      '...ssk.....',
      '.sskkkn.n..',
      '.skknnnnnn.',
      'skknyynnnnn',
      'sknnnhynyn.',
      'knnnnyhyhn.',
      '.nnyyhnnyn.',
      '.nynnhynnn.',
      '..nnnynnn..',
      '...nnnn.n..',
    ],
    ink: { s: { c: 'slate', glow: 0.3 }, k: { c: 'dusk', glow: 0.1 }, n: { c: 'night', glow: 0 }, y: { c: 'orange', glow: 0.85 }, h: { c: 'butter', glow: 1 } },
    outline: 'ink',
    light: 'orange',
  },
  // TARNWATER: a round pool, night above, a cyan water line with white crests, sky-blue water below with a second small ripple
  tide: {
    rows: [
      '...nnnnn...',
      '.nnnnnnwnn.',
      'nnnnnnnnnnn',
      'nwwnnnnnwwn',
      'ccccnnncccc',
      'ssccwwwccss',
      'sssscccssss',
      'sssssssssss',
      '.ssscwcsss.',
      '...ddddd...',
    ],
    ink: { n: { c: 'night', glow: 0.1 }, w: { c: 'white', glow: 1 }, c: { c: 'cyan', glow: 0.9 }, s: { c: 'sky', glow: 0.5 }, d: { c: 'navy', glow: 0.25 } },
    outline: 'ink',
    light: 'cyan',
  },
  // FERNLIGHT: a fern frond, its tip still a curled fiddlehead, drooping lime leaflets with butter tips on a forest stem, set on a dark backing
  fern: {
    rows: [
      '....lll....',
      '...l...l...',
      '...l.b.l...',
      '....ll.l...',
      '.....llfl..',
      '....b..f.b.',
      '...llllflll',
      '..b....f..b',
      '.llllllflll',
      'b......f...',
      '.......f...',
    ],
    ink: { b: { c: 'butter', glow: 1 }, l: { c: 'lime', glow: 0.75 }, f: { c: 'forest', glow: 0.2 } },
    outline: 'pine',
    back: 'forest',
    light: 'lime',
  },
  // HONEYKNOT: one broad honey leaf on the slant, butter on its lit half, gold below a rust midrib with vein pairs, on a dark rust backing
  leaf: {
    rows: [
      '........bbr',
      '......bbbrg',
      '.....brbrgg',
      '....bbbrgrg',
      '...brbrggg.',
      '...bbrgrg..',
      '..bbrggg...',
      '..brggg....',
      '..rgg......',
      '.r.........',
      'r..........',
    ],
    ink: { b: { c: 'butter', glow: 0.95 }, g: { c: 'gold', glow: 0.6 }, r: { c: 'rust', glow: 0.15 } },
    outline: 'walnut',
    back: 'rust',
    light: 'gold',
  },
  // SUNVAULT: a round vault wheel: a rust rim (heavier walnut bottom-right) with four butter rivets at 12 / 3 / 6 / 9 o'clock, a gold face,
  // white spokes straight to the rim and a lit sweep round its top-left
  vault: {
    rows: [
      '...rrbrr...',
      '..rrrwrrr..',
      '.ryygwggrr.',
      'rryggwgggrr',
      'rrygwwwggrk',
      'bwwwwwwwwwb',
      'rrggwwwggkk',
      'rrgggwgggkk',
      '.rrggwggkk.',
      '..rrkwkkk..',
      '...rrbkk...',
    ],
    ink: { r: { c: 'rust', glow: 0.1 }, k: { c: 'walnut', glow: 0 }, b: { c: 'butter', glow: 1 }, y: { c: 'butter', glow: 0.7 }, g: { c: 'gold', glow: 0.5 }, w: { c: 'white', glow: 1 } },
    outline: 'walnut',
    light: 'butter',
  },
  // STILLFROST: an eight-armed frost star, cyan arms with white tips and a white heart
  frost: {
    rows: [
      '.....w.....',
      '.w...c...w.',
      '..c..c..c..',
      '...c.c.c...',
      '....ccc....',
      'wccccHccccw',
      '....ccc....',
      '...c.c.c...',
      '..c..c..c..',
      '.w...c...w.',
      '.....w.....',
    ],
    ink: { w: { c: 'white', glow: 1 }, c: { c: 'cyan', glow: 0.85 }, H: { c: 'white', glow: 1 } },
    outline: 'slate',
    light: 'cyan',
  },
};

/** One texel of a heart on the 32 face: its colour and glow (outline texels glow 0). */
export interface HeartTexel {
  x: number;
  y: number;
  c: PaletteName;
  glow: number;
  /** The outline or the backing (never the heart's own fill). */
  outline: boolean;
  /** The backing (art.back) round the outline. */
  back?: boolean;
}

const cache = new Map<HeartKind, HeartTexel[]>();

/** Every texel of a heart on the face: the fill, then a 1-texel outline round it (4-neighbours), then the optional backing, all in the table. */
export function heartTexels(kind: HeartKind): readonly HeartTexel[] {
  const had = cache.get(kind);
  if (had) return had;
  const art = HEARTS[kind];
  const fill = new Map<string, HeartInk>();
  art.rows.forEach((row, y) => [...row].forEach((ch, x) => {
    const ink = art.ink[ch];
    if (ink) fill.set(`${HEART_AT.x + x},${HEART_AT.y + y}`, ink);
  }));
  const out: HeartTexel[] = [];
  for (const [k, ink] of fill) {
    const [x, y] = k.split(',').map(Number) as [number, number];
    out.push({ x, y, c: ink.c, glow: ink.glow, outline: false });
  }
  const seen = new Set<string>();
  for (const t of [...out])
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const k = `${t.x + dx},${t.y + dy}`;
      if (fill.has(k) || seen.has(k)) continue;
      seen.add(k);
      out.push({ x: t.x + dx, y: t.y + dy, c: art.outline, glow: 0, outline: true });
    }
  if (art.back) {
    const taken = new Set(out.map((t) => `${t.x},${t.y}`));
    for (const t of out.filter((o) => o.outline))
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const x = t.x + dx, y = t.y + dy, k = `${x},${y}`;
          if (taken.has(k) || gemZone(x, y).zone !== 'table') continue;
          taken.add(k);
          out.push({ x, y, c: art.back, glow: 0, outline: true, back: true });
        }
  }
  cache.set(kind, out);
  return out;
}

const glowCache = new Map<HeartKind, Float32Array>();

/** The glow share of every texel of a 32 face with this heart (row-major, y down): heart texels their ink's glow x HEART_GLOW, the halo HEART_HALO
 * (table only), everything else the family's GEM_INNER_GLOW. Stored / HEART_GLOW (room emissive map, land atlas alpha), lit x heartPulse. */
export function heartGlowShares(kind: HeartKind | null): Float32Array {
  const key = kind ?? ('none' as HeartKind);
  const had = glowCache.get(key);
  if (had) return had;
  const s = 32;
  const a = new Float32Array(s * s).fill(GEM_INNER_GLOW);
  if (kind) {
    const ts = heartTexels(kind);
    for (const t of ts)
      for (let dy = -HEART_HALO_R; dy <= HEART_HALO_R; dy++)
        for (let dx = -HEART_HALO_R; dx <= HEART_HALO_R; dx++) {
          const x = t.x + dx, y = t.y + dy;
          if (x < 0 || y < 0 || x >= s || y >= s || gemZone(x, y).zone !== 'table') continue;
          a[y * s + x] = Math.max(a[y * s + x]!, HEART_HALO);
        }
    for (const t of ts) if (!t.back) a[t.y * s + t.x] = t.outline ? Math.min(a[t.y * s + t.x]!, GEM_INNER_GLOW) : t.glow * HEART_GLOW;
  }
  glowCache.set(key, a);
  return a;
}

/** The breathing of a heart's glow at time t (s); reduced motion = steady. */
export function heartPulse(t: number, phase: number, reduced: boolean): number {
  if (reduced) return HEART_GLOW;
  return HEART_GLOW * (1 + HEART_PULSE * Math.sin(((t + phase) / HEART_PULSE_S) * Math.PI * 2));
}
