// SEED PIPS 9 DEC (owner: "make a really good seed and do it like Growtopia, different colours and patterns"; the SYSTEM, never their
// art): every block / splice seed is ONE pip shape (fx/seedPip3d.ts) in its own TWO colours + ONE of 13 PATTERNS (seedLooks.json), and a
// block seed grows one of 6 tree silhouettes tinted the same way (blocks/seedTrees3d.ts). Pure (no three.js): the pattern is a function of
// the surface (u around, v along), so the texture, the tests and any later 2D use agree. Food seeds keep their burlap sacks.
import data from './seedLooks.json';
import { BLOCK_TYPES, familyCell, formOf, isDyeWork, isPaletteName, isRareWork, paletteColor, workChain, type PaletteName } from '@pixel-hotel/shared';

// SPLICE TREE S2 (plan 2.5): + hexes (glazed tiles), chevrons (carved), flakes (weathered), grain (wood)
// SPLICE TREE S3: + drops (dye drops: the seven pigments' seeds; a dyed block's seed is its material's seed in the pigment's colour)
// SPLICE TREE S4: + steps (stairs), ledges (slabs), pillars (posts): a shaped block's seed is its material's seed with the shape drawn on it
export const SEED_PATTERNS = ['stripes', 'spots', 'checks', 'bricks', 'waves', 'cracks', 'rings', 'speckles', 'stars', 'zigzag', 'diamonds', 'scales', 'plaid', 'hexes', 'chevrons', 'flakes', 'grain', 'drops', 'steps', 'ledges', 'pillars'] as const;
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
export const WORK_SEED_PATTERN: Readonly<Record<string, SeedPattern>> = { bricks: 'bricks', polished: 'diamonds', mossy: 'spots', tiles: 'hexes', carved: 'chevrons', weathered: 'flakes', frosted: 'stars', ember: 'cracks', gilded: 'rings' };
/** The pattern colours of each work, best first: the first that stands out from the material's colour is used. */
const WORK_SEED_COLORS: Readonly<Record<string, readonly PaletteName[]>> = { bricks: ['cream', 'slate', 'ink'], polished: ['white', 'orchid', 'navy'], mossy: ['lime', 'forest', 'pine'], tiles: ['cyan', 'navy', 'sky'], carved: ['butter', 'dusk', 'ink'], weathered: ['silver', 'steel', 'white'], frosted: ['white', 'cyan', 'sky'], ember: ['orange', 'butter', 'red', 'gold', 'clay'], gilded: ['gold', 'butter', 'orange'] };
const lin = (c: number): number => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
/** Linear luminance of a palette colour (0..1), without three.js. */
export function paletteLum(name: PaletteName): number {
  const n = Number.parseInt(paletteColor(name).slice(1), 16);
  return 0.2126 * lin(((n >> 16) & 255) / 255) + 0.7152 * lin(((n >> 8) & 255) / 255) + 0.0722 * lin((n & 255) / 255);
}
/** One step lighter for the very dark colours, so a pip never sinks into the dark bag slot or the night field (seedPip3d draws with it). */
const LIFT: Partial<Record<PaletteName, PaletteName>> = { ink: 'night', outline: 'plum', night: 'dusk', dusk: 'slate', walnut: 'oak', pine: 'forest', forest: 'green', navy: 'sky', plum: 'orchid' };
export function lifted(c: PaletteName, min: number): PaletteName {
  let out = c;
  for (let i = 0; i < 3 && paletteLum(out) < min && LIFT[out]; i++) out = LIFT[out]!;
  return out;
}
const contrast = (a: PaletteName, b: PaletteName): number => (Math.max(paletteLum(a), paletteLum(b)) + 0.05) / (Math.min(paletteLum(a), paletteLum(b)) + 0.05);

/** S2 round 2: more pattern colours to fall back on when the work's own ones would repeat a look-alike pip. */
const SPARE_SEED_COLORS: readonly PaletteName[] = ['ink', 'white', 'gold', 'navy', 'rust', 'plum', 'orange', 'green', 'red'];
/** Hand picks where the rule's colour stands apart but reads weak on the pip (slate chevrons on steel). */
const PICKED_SEED_COLOR: Readonly<Record<string, PaletteName>> = { carved_stone_bricks: 'white' };
/** The S1 works: their seeds keep the first rule (their icons are baked); only later works step aside. */
const S1_WORKS: ReadonlySet<string> = new Set(['bricks', 'polished', 'mossy']);
let derivedRows: Map<string, Row> | null = null;
/** S3: the pip colour of each pigment (a dyed seed's pip IS the colour; the pigments' own seeds are hand rows with dye drops). */
const DYE_PIP: Readonly<Record<string, PaletteName>> = { red: 'red', yellow: 'gold', blue: 'sky', orange: 'orange', green: 'green', purple: 'plum', black: 'night' };
/** S4: the pattern of each SHAPE (the shape drawn on the material's pip) and its pattern colours, best first. */
const FORM_SEED_PATTERN: Readonly<Record<string, SeedPattern>> = { stairs: 'steps', slab: 'ledges', post: 'pillars' };
const FORM_SEED_COLORS: Readonly<Record<string, readonly PaletteName[]>> = { stairs: ['dusk', 'tan', 'cream'], slab: ['navy', 'silver', 'white'], post: ['night', 'oak', 'butter'] };
/** S5: the charred pip of an ember seed (one step darker, so the orange cracks show). */
const CHARRED_PIP: Partial<Record<PaletteName, PaletteName>> = { steel: 'slate', slate: 'dusk', rose: 'plum', white: 'silver', cream: 'tan', sand: 'tan', navy: 'night', red: 'crimson', ink: 'night' };
const rowKey = (r: Row): string => `${r[0]}|${[r[1], r[2]].sort().join('+')}|${r[3] ?? ''}`;

/**
 * The seed rows of all WORKED blocks, in block order: the pattern of the LAST work, the base colour and tree of the root material's seed
 * (the material's signature), and the colour of the FIRST work (so polished granite and granite tiles differ). Round 2 (18 Dec): two pips
 * of the same pattern on a look-alike base (the same base: carved planks and carved sandstone on sand, carved chalk and marble on white) never take
 * look-alike pattern colours: the next colour that stands apart is used (the tree alone did not show on the icon).
 */
function derivedAll(): Map<string, Row> {
  if (derivedRows) return derivedRows;
  derivedRows = new Map();
  const used = new Map<string, [PaletteName, PaletteName][]>();
  for (const t of BLOCK_TYPES) {
    const block = t.id as string;
    const cell = familyCell(block);
    if (!cell || cell.existing) continue;
    const { root, works } = workChain(block);
    const rootRow = SEED_LOOK_ROWS[`${root}_seed`];
    if (isDyeWork(cell.w)) {
      // S3 DYED: the MATERIAL's own seed dyed: its pattern and tree, the pip in the pigment's colour, the pattern in the material seed's
      // pattern colour (else the first that shows and is not taken by this colour + pattern). Red plaster = mortar's waves on a red pip.
      const a = DYE_PIP[cell.w];
      const mat = SEED_LOOK_ROWS[`${cell.m}_seed`] ?? derivedRows.get(`${cell.m}_seed`); // porcelain comes earlier in block order
      if (!a || !mat) continue;
      const pat = mat[0] as SeedPattern;
      const kin = (used.get(pat) ?? []).filter(([ua]) => ua === a);
      const show = (c: string): c is PaletteName => isPaletteName(c) && c !== a && contrast(lifted(a, 0.035), lifted(c, 0.03)) >= 1.6 && kin.every(([, ub]) => ub !== c);
      const b = [mat[2], mat[1], 'white', 'cream', 'ink', 'night', ...SPARE_SEED_COLORS].find(show) as PaletteName | undefined ?? 'white';
      used.set(pat, [...(used.get(pat) ?? []), [a, b]]);
      derivedRows.set(`${block}_seed`, [pat, a, b, mat[3]]);
      continue;
    }
    const form = formOf(block);
    if (form) {
      // S4 SHAPED: the MATERIAL's seed (its base colour and tree) with the shape's pattern in the first colour that shows and keeps the
      // pip apart from every other seed (granite stairs and granite bricks stairs share a base: the colour tells them apart)
      const mat = SEED_LOOK_ROWS[`${cell.m}_seed`] ?? derivedRows.get(`${cell.m}_seed`);
      const pattern = FORM_SEED_PATTERN[form.form];
      if (!mat || !pattern || !isPaletteName(mat[1])) continue;
      const a = mat[1];
      const taken = new Set([...Object.values(SEED_LOOK_ROWS), ...derivedRows.values()].map(rowKey));
      const show = (c: string): c is PaletteName => isPaletteName(c) && c !== a && contrast(lifted(a, 0.035), lifted(c, 0.03)) >= 1.6 && !taken.has(rowKey([pattern, a, c, mat[3]]));
      const b = [...(FORM_SEED_COLORS[form.form] ?? []), mat[2], 'white', 'ink', ...SPARE_SEED_COLORS, 'butter', 'lime', 'cyan', 'rose'].find(show) as PaletteName | undefined ?? 'white';
      derivedRows.set(`${block}_seed`, [pattern, a, b, mat[3]]);
      continue;
    }
    if (isRareWork(cell.w)) {
      // S5 RARE WORKS: the root material's base colour and tree, the rare work's pattern (frost stars, ember cracks, gold rings) in the
      // rare work's own colour first, else the next that shows and keeps the whole pip apart from every other seed
      const pattern = WORK_SEED_PATTERN[cell.w];
      if (!rootRow || !pattern || !isPaletteName(rootRow[1])) continue;
      // an ember seed is CHARRED a step (like its block), so the glowing orange cracks stand out on it
      const a = cell.w === 'ember' ? CHARRED_PIP[rootRow[1]] ?? rootRow[1] : rootRow[1];
      const taken = new Set([...Object.values(SEED_LOOK_ROWS), ...derivedRows.values()].map(rowKey));
      const show = (c: string): c is PaletteName => isPaletteName(c) && c !== a && contrast(lifted(a, 0.035), lifted(c, 0.03)) >= 1.6 && !taken.has(rowKey([pattern, a, c, rootRow[3]]));
      const b = [...(WORK_SEED_COLORS[cell.w] ?? []), 'white', 'ink', ...SPARE_SEED_COLORS, 'butter', 'lime', 'cyan', 'rose'].find(show) as PaletteName | undefined ?? 'white';
      derivedRows.set(`${block}_seed`, [pattern, a, b, rootRow[3]]);
      continue;
    }
    const colors = WORK_SEED_COLORS[works[0]!];
    const pattern = WORK_SEED_PATTERN[cell.w];
    if (!rootRow || !colors || !pattern || !isPaletteName(rootRow[1])) continue;
    const a = rootRow[1];
    const kin = (used.get(pattern) ?? []).filter(([ua]) => ua === a);
    const fits = (c: PaletteName): boolean => c !== a && contrast(a, c) >= 1.6;
    // compared as the pip SHOWS them (dark colours lifted: ink and dusk both show as slate)
    const apart = (c: PaletteName): boolean => kin.every(([, ub]) => lifted(ub, 0.03) !== lifted(c, 0.03) && contrast(lifted(ub, 0.03), lifted(c, 0.03)) >= 1.5);
    const s1 = works.every((w) => S1_WORKS.has(w));
    const b = (s1 ? undefined : PICKED_SEED_COLOR[block] ?? [...colors, ...SPARE_SEED_COLORS].find((c) => fits(c) && apart(c))) ?? colors.find(fits) ?? colors[colors.length - 1]!;
    used.set(pattern, [...(used.get(pattern) ?? []), [a, b]]);
    derivedRows.set(`${block}_seed`, [pattern, a, b, rootRow[3]]);
  }
  return derivedRows;
}

/** The seed row of a WORKED block of the splice tree (no line in seedLooks.json; derivedAll). Undefined for any other seed. Pure. */
export function derivedSeedRow(id: string): Row | undefined {
  if (!id.endsWith('_seed')) return undefined;
  return derivedAll().get(id);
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
    case 'hexes': {
      // S2: a honeycomb: the pattern colour is the rim between hexagonal tiles (a regular lattice, 6 around)
      const gy = y * 1.25;
      let d1 = 9;
      let d2 = 9;
      for (let dj = -1; dj <= 1; dj++) {
        const j = Math.floor(gy / 0.866) + dj;
        for (let di = -1; di <= 1; di++) {
          const i = Math.floor(x) + di;
          const d = Math.hypot(x - (i + (mod(j, 2) ? 0.5 : 0) + 0.5), gy - (j * 0.866 + 0.433));
          if (d < d1) [d1, d2] = [d, d1];
          else if (d < d2) d2 = d;
        }
      }
      return d2 - d1 < 0.16;
    }
    case 'chevrons':
      // S2: sharp V bands, one point per cell around (a carved border)
      return fr(y * 0.9 + Math.abs(fr(x) - 0.5) * 1.1) < 0.32;
    case 'flakes': {
      // S2: weathered flakes: whole cells of a wobbly cell noise filled, about two in five
      const n = PATTERN_AROUND * 1.5;
      const gx = x * 1.5;
      const gy = y * 1.6;
      let best = 9;
      let pick = 0;
      for (let di = -1; di <= 1; di++)
        for (let dj = -1; dj <= 1; dj++) {
          const i = Math.floor(gx) + di;
          const j = Math.floor(gy) + dj;
          const d = Math.hypot(gx - (i + 0.15 + cellRnd(mod(i, n), j, 3) * 0.7), gy - (j + 0.15 + cellRnd(mod(i, n), j, 4) * 0.7));
          if (d < best) [best, pick] = [d, cellRnd(mod(i, n), j, 5)];
        }
      return pick < 0.4;
    }
    case 'drops': {
      // S3: dye drops: rows of teardrops (a round belly, a point upwards), staggered, three around
      const row = Math.floor(y);
      const sx = (fr(x / 2 + (row % 2) * 0.5) - 0.5) * 2;
      const sy = (fr(y) - 0.5) * 2;
      return Math.hypot(sx, sy - 0.25) < 0.52 || (sy > -0.85 && sy <= 0.25 && Math.abs(sx) < (0.5 * (sy + 0.85)) / 1.1);
    }
    case 'steps': {
      // S4: stairs: a three-step staircase rising to the right, three around
      const k = Math.floor(fr(x / 2) * 3);
      return 1 - fr(y) < ((k + 1) / 3) * 0.72;
    }
    case 'ledges': {
      // S4: slabs: short thick ledges laid in staggered courses
      const row = Math.floor(y * 1.5);
      return fr(y * 1.5) < 0.36 && fr(x / 3 + (row % 2) * 0.5) < 0.78;
    }
    case 'pillars': {
      // S4: posts: upright pillars with a wider cap, four around
      const sx = fr(x / 1.5);
      return sx < 0.28 || (fr(y) < 0.16 && sx < 0.48);
    }
    case 'grain':
      // S2: wood grain: long wavy lines running along the pip, a knot-like bulge now and then
      return fr(x * 1.5 + 0.22 * Math.sin(y * 4.1 + Math.floor(x * 1.5) * 1.7)) < 0.2;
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
