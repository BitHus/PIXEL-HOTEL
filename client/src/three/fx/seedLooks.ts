// SEED PIPS 9 DEC (owner: "make a really good seed and do it like Growtopia, different colours and patterns"; the SYSTEM, never their
// art): every block / splice seed is ONE pip shape (fx/seedPip3d.ts) in its own TWO colours + ONE of 13 PATTERNS (seedLooks.json), and a
// block seed grows one of 6 tree silhouettes tinted the same way (blocks/seedTrees3d.ts). Pure (no three.js): the pattern is a function of
// the surface (u around, v along), so the texture, the tests and any later 2D use agree. Food seeds keep their burlap sacks.
import data from './seedLooks.json';
import { familyCell, isPaletteName, paletteColor, workChain, type PaletteName } from '@pixel-hotel/shared';

export const SEED_PATTERNS = ['stripes', 'spots', 'checks', 'bricks', 'waves', 'cracks', 'rings', 'speckles', 'stars', 'zigzag', 'diamonds', 'scales', 'plaid'] as const;
export type SeedPattern = (typeof SEED_PATTERNS)[number];
export const SEED_TREES = ['puff', 'tiers', 'parasol', 'fork', 'gumdrop', 'bulb'] as const;
export type SeedTree = (typeof SEED_TREES)[number];

export interface SeedLook {
  readonly pattern: SeedPattern;
  /** Base colour of the pip (palette name). */
  readonly a: PaletteName;
  /** Pattern colour (palette name). */
  readonly b: PaletteName;
  readonly tree: SeedTree;
  /** One key per look (materials and textures are shared by it). */
  readonly key: string;
}

type Row = readonly [string, string, string, string?];
export const SEED_LOOK_ROWS = (data as unknown as { seeds: Readonly<Record<string, Row>> }).seeds;

/** SPLICE TREE S1 (docs/PLAN-SPLICE-TREE.md 2.5): the pip pattern of each WORK (the same on every material). */
export const WORK_SEED_PATTERN: Readonly<Record<string, SeedPattern>> = { bricks: 'bricks', polished: 'diamonds', mossy: 'spots' };
/** The pattern colours of each work, best first: the first that stands out from the material's colour is used. */
const WORK_SEED_COLORS: Readonly<Record<string, readonly PaletteName[]>> = { bricks: ['cream', 'slate', 'ink'], polished: ['white', 'orchid', 'navy'], mossy: ['lime', 'forest', 'pine'] };
const lin = (c: number): number => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
/** Linear luminance of a palette colour (0..1), without three.js. */
export function paletteLum(name: PaletteName): number {
  const n = Number.parseInt(paletteColor(name).slice(1), 16);
  return 0.2126 * lin(((n >> 16) & 255) / 255) + 0.7152 * lin(((n >> 8) & 255) / 255) + 0.0722 * lin((n & 255) / 255);
}
const contrast = (a: PaletteName, b: PaletteName): number => (Math.max(paletteLum(a), paletteLum(b)) + 0.05) / (Math.min(paletteLum(a), paletteLum(b)) + 0.05);

/**
 * The seed row of a WORKED block of the splice tree (no line in seedLooks.json): the pattern of its LAST work, the base colour and tree of
 * its root material's seed (the material's signature), and the colour of its FIRST work (so polished granite and granite tiles differ).
 * Undefined for any other seed. Pure.
 */
export function derivedSeedRow(id: string): Row | undefined {
  if (!id.endsWith('_seed')) return undefined;
  const block = id.slice(0, -'_seed'.length);
  const cell = familyCell(block);
  if (!cell || cell.existing) return undefined;
  const { root, works } = workChain(block);
  const rootRow = SEED_LOOK_ROWS[`${root}_seed`];
  const colors = WORK_SEED_COLORS[works[0]!];
  const pattern = WORK_SEED_PATTERN[cell.w];
  if (!rootRow || !colors || !pattern || !isPaletteName(rootRow[1])) return undefined;
  const a = rootRow[1];
  const b = colors.find((c) => c !== a && contrast(a, c) >= 1.6) ?? colors[colors.length - 1]!;
  return [pattern, a, b, rootRow[3]];
}

const hash = (s: string): number => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};
const FALLBACK: readonly PaletteName[] = ['sand', 'clay', 'lime', 'sky', 'orchid', 'butter', 'steel', 'rose'];

/** The look of a seed: its data line, else a stable hashed one (colours from `colors`, the seed's icon colours, when given). */
export function seedLook(id: string, colors: readonly string[] = []): SeedLook {
  const row = SEED_LOOK_ROWS[id] ?? derivedSeedRow(id);
  const h = hash(id);
  const pal = (v: string | undefined, d: PaletteName): PaletteName => (v !== undefined && isPaletteName(v) ? v : d);
  const pattern = (row && (SEED_PATTERNS as readonly string[]).includes(row[0]) ? row[0] : SEED_PATTERNS[h % SEED_PATTERNS.length]) as SeedPattern;
  const a = pal(row?.[1] ?? colors[0], FALLBACK[h % FALLBACK.length]!);
  let b = pal(row?.[2] ?? colors[1], FALLBACK[(h >>> 4) % FALLBACK.length]!);
  if (b === a) b = a === 'white' ? 'steel' : 'white';
  const tree = (row?.[3] && (SEED_TREES as readonly string[]).includes(row[3]) ? row[3] : SEED_TREES[(h >>> 8) % SEED_TREES.length]) as SeedTree;
  return { pattern, a, b, tree, key: `${pattern}|${a}|${b}` };
}

// ---- patterns: u in [0,1) around the pip (wraps), v in [0,1] along it. Cells: 6 around x 3 along (square on the pip's belly). ----
export const PATTERN_AROUND = 6;
export const PATTERN_ALONG = 3;
const fr = (x: number): number => x - Math.floor(x);
const mod = (a: number, n: number): number => ((a % n) + n) % n;
/** A stable 0..1 number per integer cell. */
const cellRnd = (i: number, j: number, k = 0): number => (hash(`${i},${j},${k}`) % 10007) / 10007;

function starIn(px: number, py: number, ro: number, ri: number): boolean {
  const r = Math.hypot(px, py);
  if (r > ro) return false;
  const a = Math.atan2(py, px) + Math.PI / 2;
  const t = Math.abs(fr((a / (Math.PI * 2)) * 5) - 0.5) * 2; // 1 at a point, 0 between two
  return r <= ri + (ro - ri) * t;
}

/** True where the pattern colour shows at (u, v). */
export function patternAt(p: SeedPattern, u: number, v: number): boolean {
  const x = fr(u) * PATTERN_AROUND;
  const y = v * PATTERN_ALONG;
  switch (p) {
    case 'stripes':
      return fr((x + y) / 2) < 0.38;
    case 'rings':
      return fr(y * 0.9 + 0.2) < 0.34;
    case 'spots': {
      // big polka dots, 3 around, staggered rows
      const yy = y * 0.75;
      const row = Math.floor(yy);
      const sx = (fr(x / 2 + (row % 2) * 0.5) - 0.5) * 2;
      const sy = (fr(yy) - 0.5) * 2;
      return Math.hypot(sx, sy * 0.9) < 0.6;
    }
    case 'speckles': {
      const gx = x * 2.5;
      const gy = y * 2.5;
      const i = Math.floor(gx);
      const j = Math.floor(gy);
      const n = PATTERN_AROUND * 2.5;
      const cx = 0.25 + cellRnd(mod(i, n), j) * 0.5;
      const cy = 0.25 + cellRnd(mod(i, n), j, 1) * 0.5;
      return cellRnd(mod(i, n), j, 2) < 0.88 && Math.hypot(fr(gx) - cx, fr(gy) - cy) < 0.24;
    }
    case 'checks':
      return (Math.floor(x) + Math.floor(y)) % 2 === 0;
    case 'plaid': {
      const bx = fr(x / 2) < 0.3;
      const by = fr(y / 1.5) < 0.3;
      return bx !== by || (fr(x / 2 + 0.55) < 0.06 && !by);
    }
    case 'bricks': {
      const row = Math.floor(y * 1.5);
      const ry = fr(y * 1.5);
      const rx = fr(x / 2 + (row % 2) * 0.5);
      return ry < 0.2 || rx < 0.1;
    }
    case 'waves':
      return fr(y * 1.2 + 0.18 * Math.sin((x / PATTERN_AROUND) * Math.PI * 2 * 4)) < 0.36;
    case 'zigzag':
      return fr(y * 1.2 + 0.35 * Math.abs(fr(x / 2) - 0.5) * 2) < 0.34;
    case 'diamonds': {
      const dx = Math.abs(fr(x / 2) - 0.5) * 2;
      const dy = Math.abs(fr(y) - 0.5) * 2;
      return dx + dy < 0.62;
    }
    case 'scales': {
      // overlapping half discs: the pattern colour is each scale's rim
      const row = Math.floor(y * 1.5);
      const sy = fr(y * 1.5);
      const sx = fr(x / 2 + (row % 2) * 0.5) - 0.5;
      const d = Math.hypot(sx * 1.6, sy);
      return d > 0.6 && d < 0.86;
    }
    case 'cracks': {
      // the edges of a wrapped cell noise: thin veins that branch
      const n = PATTERN_AROUND;
      const gx = x;
      const gy = y * 1.2;
      let d1 = 9;
      let d2 = 9;
      for (let di = -1; di <= 1; di++) {
        for (let dj = -1; dj <= 1; dj++) {
          const i = Math.floor(gx) + di;
          const j = Math.floor(gy) + dj;
          const px = i + 0.15 + cellRnd(mod(i, n), j) * 0.7;
          const py = j + 0.15 + cellRnd(mod(i, n), j, 1) * 0.7;
          const d = Math.hypot(gx - px, gy - py);
          if (d < d1) [d1, d2] = [d, d1];
          else if (d < d2) d2 = d;
        }
      }
      return d2 - d1 < 0.14;
    }
    case 'stars': {
      const row = Math.floor(y);
      const sx = (fr(x / 1.5 + (row % 2) * 0.5) - 0.5) * 2;
      const sy = (fr(y) - 0.5) * 2;
      return starIn(sx, sy * 0.67, 0.78, 0.33);
    }
  }
}

/** How much of the surface the pattern colour covers (0..1), sampled on a grid: a readable pattern covers 15% to 60%. */
export function patternCover(p: SeedPattern, n = 64): number {
  let on = 0;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (patternAt(p, (i + 0.5) / n, (j + 0.5) / n)) on++;
  return on / (n * n);
}
