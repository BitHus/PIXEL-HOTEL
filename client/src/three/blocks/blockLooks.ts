// 3D blocks: the LOOK of every block, fully DATA-DRIVEN (owner: hundreds of blocks to come). A look = one of a small set of reusable
// PATTERNS (planks, brick, stone, tile, glass, metal, leaves, cloth, glow, soil, straw, crystal, rune, plain; C3 toys: chime, cushion, bell) + an optional OVERLAY
// (moss, speckle, veins, frost, bands) + palette colours + glow / glass / shine, + a RARITY effect from the block's rank.
// A new block needs NO code: an optional line in blockLooks.json (else the look is derived from its name and icon colours).
// Blocks with the same look share one texture, one material and one instanced mesh. Pure data, no three.js: tested in Node.
import { BLOCK_TYPES, familyCell, formOf, getBlockType, isPaletteName, workChain, type PaletteName, type Rank } from '@pixel-hotel/shared';
import lookData from './blockLooks.json';
import { gemShimmerOf, isGemKind, type GemKind, type GemShimmer } from './gemLooks.ts';
import { isHeartKind, type HeartKind } from './gemHearts.ts';

export const BLOCK_PATTERN_LIST = ['planks', 'brick', 'stone', 'tile', 'glass', 'metal', 'leaves', 'cloth', 'glow', 'soil', 'straw', 'crystal', 'rune', 'plain', 'chime', 'cushion', 'bell', 'padlock', 'sunburst', 'starfield', 'tide', 'hearth', 'moon',
  // MORE BLOCKS 10 DEC (blockTextures.ts): building sets, nature, cosy and festive, glowing
  'limewash', 'trellis', 'coping', 'scallop', 'hawser', 'sea_brick',
  'dock', 'landing', 'gravel', 'shingles', 'cobble', 'ashlar', 'timber', 'logs', 'herringbone', 'lattice', 'window', 'hedge', 'snow', 'moss', 'flowers', 'toadstool',
  'glowshroom', 'gift', 'banner', 'rug', 'gingerbread', 'starlight', 'aurora',
  // SPLICE TREE S1: small square tiles (polished bricks: granite tiles, chalk tiles); art pass 17 Dec: polished slabs, flint nodules
  // in chalk, knapped flint courses, trowelled mortar, wind-rippled sand
  'mosaic', 'slab', 'nodule', 'knapped', 'trowel', 'ripple',
  // SPLICE TREE S2: glazed tiles (cut-corner lattice), varnished parquet (glazed wood), carved stone relief, carved wood panel
  'hextile', 'parquet', 'relief', 'panel',
  // SPLICE TREE S2 round 2 (18 Dec): every carved material its own carving (stone family reliefs, wood panels)
  'tracery', 'sunwheel', 'chevron', 'spiral', 'fluted', 'fleur', 'diaper', 'vinescroll', 'leafboss', 'knotwork',
  // SPLICE TREE S3: the dyed families each have their own face (the colour is the point, the face says what was dyed): coloured plaster
  // with a stencilled frieze, painted upright boards worn to the wood, a flat-woven kilim, round pantiles, painted porcelain tiles;
  // and the pressed dye cake of the seven pigments
  'plaster', 'painted', 'kilim', 'pantile', 'delft', 'dyecake',
  // GEM BLOCKS 19 DEC (gemLooks.ts): the full gem face (a step cut with a star glint); any other pattern + `gem` = that emblem set in the cut
  'gem',
  // B1 (21 Dec, b1Faces.ts): cinder Y crack, lava waves, quartz point, obsidian shell fracture, amber honey with a leaf
  'cinder', 'lava', 'quartz', 'conch', 'honey',
  // B2 + B3 (21 Dec, b2Faces.ts): stair treads with a worn nose, sandstone layers, granite crystals, tilled soil, thatch coats, the tied hay
  // bale, the lantern cage, marble's gold vein, ice bricks under rime
  'steps', 'strata', 'fleck', 'tilled', 'reed', 'bale', 'lamp', 'marble', 'icebrick'] as const;
export type BlockPattern = (typeof BLOCK_PATTERN_LIST)[number];
// SPLICE TREE S5: the rare works' finishes: rime (hoarfrost feathers + an iced top), embers (glowing cracks), gilt (a gold frame and filigree)
export const BLOCK_OVERLAY_LIST = ['none', 'moss', 'speckle', 'veins', 'frost', 'bands', 'fireflies', 'lichen', 'overgrown', 'weathered', 'silvered', 'rime', 'embers', 'gilt'] as const;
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
  /** GEM BLOCKS 19 DEC: the gem cut (gemLooks.ts GEM_KINDS) framing the face; alone = the full gem face. */
  gem?: string;
  /** JEWEL HEARTS 19 DEC: the glowing heart inside the cut (gemHearts.ts HEART_KINDS; needs `gem`). */
  heart?: string;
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
  /** GEM BLOCKS 19 DEC: the gem cut round the face (null = none). */
  gem: GemKind | null;
  /** GEM BLOCKS 19 DEC: the sweeping light band of a rare+ gem (prism = colour play); blocks3d.ts draws it. */
  shimmer: GemShimmer;
  /** JEWEL HEARTS 19 DEC: the glowing heart in the gem's table (null = none; only with a gem). */
  heart: HeartKind | null;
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
  const gemId = e?.gem;
  const gem: GemKind | null = isGemKind(gemId) ? gemId : null;
  const pattern = (BLOCK_PATTERN_LIST as readonly string[]).includes(e?.pattern ?? '') ? (e!.pattern as BlockPattern) : gem ? 'gem' : patternFromName(id, name);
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
  const shimmer = gemShimmerOf(gem, rank);
  const heart: HeartKind | null = gem && isHeartKind(e?.heart) ? e!.heart as HeartKind : null;
  const key = [pattern, overlay, base, detail, top, mortar ?? '', glow, opacity, light ? 1 : 0, shine.toFixed(2), rarity, glowOnly.join('+'), gem ?? '', shimmer, heart ?? ''].join('|');
  return { pattern, overlay, base, detail, top, mortar, glow, opacity, light, shine, rarity, glowOnly, gem, shimmer, heart, key };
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
/** SPLICE TREE S5: one step CHARRED (ember blocks: the fire darkened the stone; the glowing cracks are the light). */
const SOOT: Partial<Record<PaletteName, PaletteName>> = {
  slate: 'dusk', steel: 'slate', silver: 'steel', white: 'silver', cream: 'sand', sand: 'tan', tan: 'clay', rose: 'plum', plum: 'outline', navy: 'night',
  red: 'crimson', crimson: 'outline', ink: 'night', dusk: 'night', clay: 'rust', rust: 'walnut', orange: 'rust',
};
/** Wood patterns: a work on wood takes its wooden form (parquet, panel). */
const WOODEN: ReadonlySet<string> = new Set(['planks', 'logs', 'timber', 'dock', 'herringbone']);
/**
 * SPLICE TREE S2 round 2: the CARVING of each material (a carved block used to be the same lozenge or linenfold on every material).
 * Stone family: a quatrefoil (stone), a twin lancet window (stone bricks), a spoked wheel (granite), Norman chevrons (sandstone), a
 * spiral (chalk), a fluted pilaster (marble), a fleur-de-lis tile (terracotta), a diamond diaper (brick), a vine scroll (porcelain);
 * wood: linenfold (planks), an oak-leaf boss (oak), a gilt knot (bog oak). A material with no line keeps the plain relief or panel.
 */
export const CARVING: Readonly<Record<string, BlockPattern>> = {
  stone: 'relief', stone_bricks: 'tracery', granite: 'sunwheel', sandstone: 'chevron', chalk: 'spiral', marble: 'fluted', terracotta: 'fleur',
  brick: 'diaper', porcelain: 'vinescroll', planks: 'panel', oak_log: 'leafboss', bog_oak: 'knotwork',
};

/**
 * A WORK applied to a material look (pure data -> data). The material keeps its SIGNATURE (base and detail colours, its speckle or veins);
 * the work changes the geometry and the finish: bricks = coursed blocks in pale joints (flint: knapped cobbles, chalk: big ashlar),
 * polished = large tiles (small mosaic squares on bricks, ashlar on a tiled stone), a lighter top and shine; mossy = the moss overlay with
 * a green top. `root` = the first material of the chain, `over` = the cell's own look overrides (blockFamilies.json `look`).
 */
export function derivedLook(m: BlockLook, work: string, root: string, over: BlockLookEntry = {}, mat = ''): BlockLookEntry {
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
    // round 2: the marble veins would scribble over the flutes, so the carved marble keeps its colours and drops them
    const carving = CARVING[mat] ?? (wood ? 'panel' : 'relief');
    e = { ...base, pattern: carving, overlay: carving === 'fluted' ? 'none' : signature, top: m.base, mortar: PALE.has(m.base) ? 'steel' : 'night' };
  } else if (work === 'weathered') {
    // S2: WEATHERED: same pattern, bleached a step; stone: salt honeycomb pits, a crack, a chipped corner and a white salt bloom at the
    // foot (round 2); wood (and parquet): 'silvered', split open grain, rusty nails weeping down the boards
    const wood = WOODEN.has(m.pattern) || m.pattern === 'parquet';
    e = { ...base, pattern: m.pattern, overlay: wood ? 'silvered' : 'weathered', base: FADED[m.base] ?? m.base, top: FADED[m.top] ?? m.top, shine: 0.05 };
  } else if (work === 'frosted') {
    // S5: RIMED (rare): the material stays; white hoarfrost feathers grow down from the top edge and along the joints, the top is iced
    // white, a cold sheen
    e = { ...base, pattern: m.pattern, overlay: 'rime', top: 'white', shine: Math.max(m.shine, 0.55) };
  } else if (work === 'ember') {
    // S5: EMBER (ultra rare): the stone is CHARRED a step darker and split by glowing cracks (only the orange and butter of the cracks glow:
    // glowOnly) and it gives off a real light
    e = { ...base, pattern: m.pattern, overlay: 'embers', base: SOOT[m.base] ?? m.base, top: SOOT[m.top] ?? m.top, detail: SOOT[m.detail] ?? m.detail, glow: 0.9, glowOnly: ['orange', 'butter'], light: true, shine: 0.1 };
  } else if (work === 'gilded') {
    // S5: GILDED (ultra rare): a gold frame round every face, gold corner bosses and a thin gold filigree line; the joints gold; polished
    e = { ...base, pattern: m.pattern, overlay: 'gilt', mortar: 'gold', shine: Math.max(m.shine, 0.75) };
  } else {
    e = { ...base, pattern: m.pattern, overlay: m.overlay };
  }
  return { ...e, ...over };
}

// ---------- SPLICE TREE S3: the PIGMENTS and the dyed families ----------

/** The palette ramp of each pigment: the paint, a deeper shade (frieze, shadow, motif) and a light one (lit crests). */
export const DYE_RAMP: Readonly<Record<string, { base: PaletteName; deep: PaletteName; light: PaletteName }>> = {
  red: { base: 'red', deep: 'crimson', light: 'rose' },
  yellow: { base: 'gold', deep: 'orange', light: 'butter' },
  blue: { base: 'sky', deep: 'navy', light: 'cyan' },
  orange: { base: 'orange', deep: 'rust', light: 'butter' },
  green: { base: 'green', deep: 'forest', light: 'lime' },
  purple: { base: 'plum', deep: 'outline', light: 'orchid' },
  black: { base: 'dusk', deep: 'ink', light: 'slate' }, // night and ink sink into the dark bag slot (iconLuminance.test); dusk reads as soot-black on the land
};
/**
 * The face of each dyeable material (two channels apart from the plain material AND from the same colour on another material: own pattern,
 * own joint colour): plaster (mortar) = a stencilled frieze in cream joints, planks = upright painted boards chipped to the oak, the woven
 * rug = a kilim with tan weft, roof tiles = pantiles in walnut gaps, porcelain = white tiles with a painted flower in the colour.
 */
export const DYED_FACE: Readonly<Record<string, { pattern: BlockPattern; mortar: PaletteName }>> = {
  mortar: { pattern: 'plaster', mortar: 'cream' },
  planks: { pattern: 'painted', mortar: 'oak' },
  woven_rug: { pattern: 'kilim', mortar: 'tan' },
  roof_tiles: { pattern: 'pantile', mortar: 'walnut' },
  porcelain: { pattern: 'delft', mortar: 'silver' },
};

/** A PIGMENT applied to a dyeable material (pure). Porcelain stays white and takes the colour in its painted motif. */
export function dyedLook(work: string, mat: string, over: BlockLookEntry = {}): BlockLookEntry | undefined {
  const d = DYE_RAMP[work];
  const f = DYED_FACE[mat];
  if (!d || !f) return undefined;
  const e: BlockLookEntry = mat === 'porcelain'
    ? { pattern: f.pattern, overlay: 'none', base: 'white', top: 'white', detail: d.base, mortar: f.mortar, shine: 0.75 }
    : { pattern: f.pattern, overlay: 'none', base: d.base, top: mat === 'mortar' ? d.light : d.base, detail: d.deep, mortar: f.mortar, shine: mat === 'roof_tiles' ? 0.35 : 0.1 };
  return { ...e, ...over };
}

/** The data line of a block: blockLooks.json, else (a worked block of the splice tree) derived from its material. */
function lookEntry(id: string): BlockLookEntry | undefined {
  const own = BLOCK_LOOK_DATA[id];
  if (own) return own;
  const cell = familyCell(id);
  if (!cell || cell.existing) return undefined;
  return dyedLook(cell.w, cell.m, cell.look as BlockLookEntry | undefined) ?? derivedLook(blockLook(cell.m), cell.w, workChain(id).root, cell.look as BlockLookEntry | undefined, cell.m);
}

const cache = new Map<string, BlockLook>();

/** The look of a block id (data line, else derived; never throws for a known block). */
export function blockLook(id: string): BlockLook {
  let look = cache.get(id);
  if (!look) {
    const t = getBlockType(id);
    // SPLICE TREE S4: a grown SHAPE (granite stairs, a marble post) wears its MATERIAL's look exactly (the shape is the difference), with
    // its own rank's rarity: a rare shape of a common material gets the sheen. The two old shaped blocks keep their own data lines.
    const form = familyCell(id)?.existing ? undefined : formOf(id);
    const m = form ? getBlockType(form.material) : t;
    look = makeLook(m.id, m.name, m.icon.colors, t.rank, lookEntry(m.id));
    cache.set(id, look);
  }
  return look;
}

/** Every block id of the data (for the preview and the tests). */
export function allBlockIds(): string[] {
  return BLOCK_TYPES.map((b) => b.id as string);
}
