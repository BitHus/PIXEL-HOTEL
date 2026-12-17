// 3D blocks: the LOOK of every block, fully DATA-DRIVEN (owner: hundreds of blocks to come). A look = one of a small set of reusable
// PATTERNS (planks, brick, stone, tile, glass, metal, leaves, cloth, glow, soil, straw, crystal, rune, plain; C3 toys: chime, cushion, bell) + an optional OVERLAY
// (moss, speckle, veins, frost, bands) + palette colours + glow / glass / shine, + a RARITY effect from the block's rank.
// A new block needs NO code: an optional line in blockLooks.json (else the look is derived from its name and icon colours).
// Blocks with the same look share one texture, one material and one instanced mesh. Pure data, no three.js: tested in Node.
import { BLOCK_TYPES, familyCell, getBlockType, isPaletteName, workChain, type PaletteName, type Rank } from '@pixel-hotel/shared';
import lookData from './blockLooks.json';

export const BLOCK_PATTERN_LIST = ['planks', 'brick', 'stone', 'tile', 'glass', 'metal', 'leaves', 'cloth', 'glow', 'soil', 'straw', 'crystal', 'rune', 'plain', 'chime', 'cushion', 'bell', 'sunburst', 'starfield', 'tide', 'hearth', 'moon',
  // MORE BLOCKS 10 DEC (blockTextures.ts): building sets, nature, cosy and festive, glowing
  'limewash', 'trellis', 'coping', 'scallop', 'hawser', 'sea_brick',
  'dock', 'landing', 'gravel', 'shingles', 'cobble', 'ashlar', 'timber', 'logs', 'herringbone', 'lattice', 'window', 'hedge', 'snow', 'moss', 'flowers', 'toadstool',
  'glowshroom', 'gift', 'banner', 'rug', 'gingerbread', 'starlight', 'aurora',
  // SPLICE TREE S1: small square tiles (polished bricks: granite tiles, chalk tiles); art pass 17 Dec: polished slabs, flint nodules
  // in chalk, knapped flint courses, trowelled mortar, wind-rippled sand
  'mosaic', 'slab', 'nodule', 'knapped', 'trowel', 'ripple',
  // SPLICE TREE S2: glazed tiles (cut-corner lattice), varnished parquet (glazed wood), carved stone relief, carved wood panel
  'hextile', 'parquet', 'relief', 'panel'] as const;
export type BlockPattern = (typeof BLOCK_PATTERN_LIST)[number];
export const BLOCK_OVERLAY_LIST = ['none', 'moss', 'speckle', 'veins', 'frost', 'bands', 'fireflies', 'lichen', 'overgrown', 'weathered'] as const;
export type BlockOverlay = (typeof BLOCK_OVERLAY_LIST)[number];

/** One line of blockLooks.json (every field optional). */
export interface BlockLookEntry {
  pattern?: string;
  overlay?: string;
  base?: string;
  detail?: string;
  top?: string;
  mortar?: string;
  glow?: number;
  opacity?: number;
  light?: boolean;
  shine?: number;
  /** MORE BLOCKS 10 DEC: only these palette colours of a face glow (an emissive mask), so the lights glow and the rest stays matte. */
  glowOnly?: string[];
}

export interface BlockLook {
  pattern: BlockPattern;
  overlay: BlockOverlay;
  /** Main colour of the sides. */
  base: PaletteName;
  /** Detail colour (lines, grain, veins, moss). */
  detail: PaletteName;
  /** The top face. */
  top: PaletteName;
  /** Joints between bricks, tiles and stones (default: a dark shade of base). */
  mortar: PaletteName | null;
  /** Emissive strength (0 = none). */
  glow: number;
  /** 1 = solid; glass lets light through. */
  opacity: number;
  /** True = a real point light (blocks3d.ts caps how many). */
  light: boolean;
  /** 0 rough to 1 polished. */
  shine: number;
  /** Rarity effect: rare a sheen, ultra rare twinkles, legendary twinkles and glows a little. */
  rarity: 'none' | 'sheen' | 'twinkle' | 'radiant';
  /** MORE BLOCKS 10 DEC: the palette colours that glow (emissive mask); empty = the whole face glows by glow (as before). */
  glowOnly: PaletteName[];
  /** Blocks with the same key share a texture, a material and an instanced mesh. */
  key: string;
}

export const BLOCK_LOOK_DATA = lookData as unknown as Readonly<Record<string, BlockLookEntry>>;

/** Pattern from a name when blockLooks.json has no line: the first keyword that matches wins. */
const KEYWORDS: readonly [RegExp, BlockPattern][] = [
  [/plank|wood|log|timber|board/, 'planks'],
  [/brick/, 'brick'],
  [/tile|marble|sandstone|terracotta|mosaic/, 'tile'],
  [/glass|window|ice/, 'glass'],
  [/crystal|quartz|amber|gem|jade|amethyst/, 'crystal'],
  [/metal|iron|copper|gold|steel|plate|bronze|silver/, 'metal'],
  [/leaf|leaves|hedge|moss|vine|bush/, 'leaves'],
  [/cloth|wool|carpet|wicker|silk|felt|rug/, 'cloth'],
  [/lantern|lamp|glow|lava|ember|fire|light/, 'glow'],
  [/dirt|soil|mud|earth|loam/, 'soil'],
  [/hay|thatch|straw|reed/, 'straw'],
  [/rune|sigil|arcane/, 'rune'],
  [/stone|rock|cobble|slate|granite|obsidian|basalt/, 'stone'],
  [/clay|plaster|concrete|snow/, 'plain'],
];

/** The pattern for a block id and display name (the fallback of a block with no data line). */
export function patternFromName(id: string, name: string): BlockPattern {
  const s = `${id} ${name}`.toLowerCase();
  return KEYWORDS.find(([re]) => re.test(s))?.[1] ?? 'stone';
}

const RARITY: Readonly<Record<Rank, BlockLook['rarity']>> = { common: 'none', rare: 'sheen', ultra_rare: 'twinkle', legendary: 'radiant' };

const pal = (v: string | undefined, d: PaletteName): PaletteName => (v !== undefined && isPaletteName(v) ? v : d);

/** Builds a look from a data line, the block's icon colours, its rank and name (pure; also used for blocks that are not in the data yet). */
export function makeLook(id: string, name: string, colors: readonly string[], rank: Rank, e: BlockLookEntry | undefined): BlockLook {
  const pattern = (BLOCK_PATTERN_LIST as readonly string[]).includes(e?.pattern ?? '') ? (e!.pattern as BlockPattern) : patternFromName(id, name);
  const overlay = (BLOCK_OVERLAY_LIST as readonly string[]).includes(e?.overlay ?? '') ? (e!.overlay as BlockOverlay) : 'none';
  const base = pal(e?.base, pal(colors[0], 'slate'));
  const detail = pal(e?.detail, pal(colors[1], base));
  const top = pal(e?.top, base);
  const mortar = e?.mortar !== undefined && isPaletteName(e.mortar) ? e.mortar : null;
  const rarity = RARITY[rank] ?? 'none';
  const glow = e?.glow ?? (pattern === 'glow' ? 1 : 0) + (rarity === 'radiant' ? 0.25 : 0);
  const opacity = e?.opacity ?? (pattern === 'glass' ? 0.55 : 1);
  const light = e?.light ?? false;
  const shine = Math.min(1, (e?.shine ?? (pattern === 'metal' || pattern === 'glass' || pattern === 'crystal' ? 0.7 : 0.1)) + (rarity === 'none' ? 0 : 0.15));
  const glowOnly = (e?.glowOnly ?? []).filter(isPaletteName);
  const key = [pattern, overlay, base, detail, top, mortar ?? '', glow, opacity, light ? 1 : 0, shine.toFixed(2), rarity, glowOnly.join('+')].join('|');
  return { pattern, overlay, base, detail, top, mortar, glow, opacity, light, shine, rarity, glowOnly, key };
}

// ---------- SPLICE TREE S1 (docs/PLAN-SPLICE-TREE.md 2.5): the look of a WORKED block is derived from its material's look ----------

/** One step lighter (a polished top catches the light). */
const LIGHTER: Partial<Record<PaletteName, PaletteName>> = {
  ink: 'dusk', night: 'dusk', slate: 'steel', steel: 'silver', silver: 'white', rose: 'sand', plum: 'rose', sand: 'cream', tan: 'sand', cream: 'white', dusk: 'steel', clay: 'sand',
};
const PALE: ReadonlySet<PaletteName> = new Set(['white', 'cream', 'sand', 'silver', 'butter']);
/** SPLICE TREE S2: one step bleached by sun and salt (paler and greyer; weathered wood goes silver). */
const FADED: Partial<Record<PaletteName, PaletteName>> = {
  oak: 'tan', walnut: 'oak', night: 'dusk', cream: 'silver', slate: 'steel', steel: 'silver', rose: 'skin', sand: 'cream', clay: 'sand', tan: 'sand',
  rust: 'clay', dusk: 'steel', silver: 'white', red: 'rust', orange: 'clay', plum: 'rose', white: 'silver',
};
/** Wood patterns: a work on wood takes its wooden form (parquet, panel). */
const WOODEN: ReadonlySet<string> = new Set(['planks', 'logs', 'timber', 'dock', 'herringbone']);

/**
 * A WORK applied to a material look (pure data -> data). The material keeps its SIGNATURE (base and detail colours, its speckle or veins);
 * the work changes the geometry and the finish: bricks = coursed blocks in pale joints (flint: knapped cobbles, chalk: big ashlar),
 * polished = large tiles (small mosaic squares on bricks, ashlar on a tiled stone), a lighter top and shine; mossy = the moss overlay with
 * a green top. `root` = the first material of the chain, `over` = the cell's own look overrides (blockFamilies.json `look`).
 */
export function derivedLook(m: BlockLook, work: string, root: string, over: BlockLookEntry = {}): BlockLookEntry {
  const signature: BlockOverlay = m.overlay === 'speckle' || m.overlay === 'veins' ? m.overlay : 'none';
  const base: BlockLookEntry = { base: m.base, detail: m.detail, top: m.top, ...(m.mortar ? { mortar: m.mortar } : {}) };
  let e: BlockLookEntry;
  if (work === 'bricks') {
    const pattern = root === 'flint' ? 'knapped' : root === 'chalk' ? 'ashlar' : 'brick';
    e = { ...base, pattern, overlay: signature, mortar: PALE.has(m.base) ? 'steel' : 'cream' };
  } else if (work === 'polished') {
    // art pass 17 Dec: one big glossy SLAB with a reflection (bricks polish into a grid of small checkered tiles)
    const pattern = m.pattern === 'brick' || m.pattern === 'ashlar' ? 'mosaic' : 'slab';
    e = { ...base, pattern, overlay: signature, top: LIGHTER[m.top] ?? m.top, shine: 0.6 };
  } else if (work === 'mossy') {
    // art pass 17 Dec: the material stays visible; moss clumps on the top and drips down the sides (the 'overgrown' overlay)
    e = { ...base, pattern: m.pattern, overlay: 'overgrown', detail: 'green' };
  } else if (work === 'tiles') {
    // S2: GLAZED: stone and clay become a cut-corner tile lattice in pale grout, wood becomes varnished parquet (its own top: a lighter white top drifted cyan); stone a glossy lighter top
    const wood = WOODEN.has(m.pattern);
    e = { ...base, pattern: wood ? 'parquet' : 'hextile', overlay: 'none', top: wood ? m.top : LIGHTER[m.top] ?? FADED[m.top] ?? m.top, mortar: wood ? m.detail : PALE.has(m.base) ? 'steel' : 'cream', shine: 0.7 };
  } else if (work === 'carved') {
    // S2: CARVED: stone gets a framed relief with a sunk field, wood a linenfold panel; the recess is dark (steel under a pale stone)
    const wood = WOODEN.has(m.pattern);
    e = { ...base, pattern: wood ? 'panel' : 'relief', overlay: signature, top: m.base, mortar: PALE.has(m.base) ? 'steel' : 'night' };
  } else if (work === 'weathered') {
    // S2: WEATHERED: same pattern, bleached a step (wood greys), cracks, chipped corners, pits and rain streaks
    e = { ...base, pattern: m.pattern, overlay: 'weathered', base: FADED[m.base] ?? m.base, top: FADED[m.top] ?? m.top, shine: 0.05 };
  } else {
    e = { ...base, pattern: m.pattern, overlay: m.overlay };
  }
  return { ...e, ...over };
}

/** The data line of a block: blockLooks.json, else (a worked block of the splice tree) derived from its material. */
function lookEntry(id: string): BlockLookEntry | undefined {
  const own = BLOCK_LOOK_DATA[id];
  if (own) return own;
  const cell = familyCell(id);
  if (!cell || cell.existing) return undefined;
  return derivedLook(blockLook(cell.m), cell.w, workChain(id).root, cell.look as BlockLookEntry | undefined);
}

const cache = new Map<string, BlockLook>();

/** The look of a block id (data line, else derived; never throws for a known block). */
export function blockLook(id: string): BlockLook {
  let look = cache.get(id);
  if (!look) {
    const t = getBlockType(id);
    look = makeLook(id, t.name, t.icon.colors, t.rank, lookEntry(id));
    cache.set(id, look);
  }
  return look;
}

/** Every block id of the data (for the preview and the tests). */
export function allBlockIds(): string[] {
  return BLOCK_TYPES.map((b) => b.id as string);
}
