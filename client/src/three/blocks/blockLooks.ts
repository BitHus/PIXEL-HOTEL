// 3D blocks: the LOOK of every block, fully DATA-DRIVEN (owner: hundreds of blocks to come). A look = one of a small set of reusable
// PATTERNS (planks, brick, stone, tile, glass, metal, leaves, cloth, glow, soil, straw, crystal, rune, plain; C3 toys: chime, cushion, bell) + an optional OVERLAY
// (moss, speckle, veins, frost, bands) + palette colours + glow / glass / shine, + a RARITY effect from the block's rank.
// A new block needs NO code: an optional line in blockLooks.json (else the look is derived from its name and icon colours).
// Blocks with the same look share one texture, one material and one instanced mesh. Pure data, no three.js: tested in Node.
import { BLOCK_TYPES, getBlockType, isPaletteName, type PaletteName, type Rank } from '@pixel-hotel/shared';
import lookData from './blockLooks.json';

export const BLOCK_PATTERN_LIST = ['planks', 'brick', 'stone', 'tile', 'glass', 'metal', 'leaves', 'cloth', 'glow', 'soil', 'straw', 'crystal', 'rune', 'plain', 'chime', 'cushion', 'bell', 'sunburst', 'starfield', 'tide', 'hearth', 'moon',
  // MORE BLOCKS 10 DEC (blockTextures.ts): building sets, nature, cosy and festive, glowing
  'limewash', 'trellis', 'coping', 'scallop', 'hawser', 'sea_brick',
  'dock', 'landing', 'gravel', 'shingles', 'cobble', 'ashlar', 'timber', 'logs', 'herringbone', 'lattice', 'window', 'hedge', 'snow', 'moss', 'flowers', 'toadstool',
  'glowshroom', 'gift', 'banner', 'rug', 'gingerbread', 'starlight', 'aurora'] as const;
export type BlockPattern = (typeof BLOCK_PATTERN_LIST)[number];
export const BLOCK_OVERLAY_LIST = ['none', 'moss', 'speckle', 'veins', 'frost', 'bands', 'fireflies'] as const;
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

const cache = new Map<string, BlockLook>();

/** The look of a block id (data line, else derived; never throws for a known block). */
export function blockLook(id: string): BlockLook {
  let look = cache.get(id);
  if (!look) {
    const t = getBlockType(id);
    look = makeLook(id, t.name, t.icon.colors, t.rank, BLOCK_LOOK_DATA[id]);
    cache.set(id, look);
  }
  return look;
}

/** Every block id of the data (for the preview and the tests). */
export function allBlockIds(): string[] {
  return BLOCK_TYPES.map((b) => b.id as string);
}
