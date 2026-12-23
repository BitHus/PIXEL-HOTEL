// RARE BLOCKS FEEL SPECIAL (owner 7 Dec: "you get a cinder block, a 4.5% chance, but it is not a special block at all"): the look language
// of rare, ultra rare and legendary blocks in the world. Pure data (no three.js), drawn by blocks/rareBlocks3d.ts on the land and in rooms.
// Every rare+ block gets, on top of its texture:
//   EMBLEM    small shapes on its four side faces and its top in its THEME colour (ember cracks, frost flakes, crystal facets, a rune
//             glyph, copper rivets, a gold vein, an amber bubble ...): unlit, so they still read at night;
//   PULSE     the emblem breathes slowly (ultra rare and up; rare is steady);
//   MOTES     a few particles near the avatar: embers rise, frost flakes drift, sparks twinkle (ultra rare and up; rare only a rare glint);
//   HALO      a soft additive glow round its foot at night (ultra rare and up), in the RANK colour;
//   BURST     a break throws rank-coloured sparks (rare 6, ultra rare 12, legendary 18).
// RANK COLOURS in the world = the UI's slot colours (lantern.css --rank-*): B0 (21 Dec): ONE set everywhere: rare silver, ultra rare gold, legendary rainbow (the base here is gold; its hue cycles).
// RANK_COLORS (config, 2D borders) are their darker siblings navy / plum / gold. docs/NOTES.md RARE BLOCK LOOK.
import { familyCell, formOf, getBlockType, isBlockId, type PaletteName, type Rank } from '@pixel-hotel/shared';
import { BLOCK_LOOK_DATA } from './blockLooks.ts';
import { GEM_RAMPS, isGemKind } from './gemLooks.ts';
import { HEARTS, isHeartKind } from './gemHearts.ts';

export type RareEmblem = 'cracks' | 'flake' | 'facets' | 'glyph' | 'rivets' | 'vein' | 'bubble' | 'moss' | 'star' | 'glint';
export type RareMotes = 'embers' | 'flakes' | 'sparks' | 'motes' | 'none';

export interface RareFx {
  rank: Exclude<Rank, 'common'>;
  emblem: RareEmblem;
  /** The emblem and mote colour (palette name). */
  theme: PaletteName;
  /** A second, lighter emblem colour (the hot core of a crack, a flake's centre). */
  core: PaletteName;
  /** The rank colour (halo, burst, glints). */
  rankColor: PaletteName;
  /** the colour of the night aura, burst and glints: the rank colour, or a jewel heart's own */
  auraColor: PaletteName;
  motes: RareMotes;
  /** Pulse speed (Hz); 0 = steady. */
  pulseHz: number;
  /** A night halo round the foot. */
  halo: boolean;
  /** Sparks thrown on a break. */
  burst: number;
}

/** The world rank colours (UI slot colours). */
export const RARE_RANK_COLOR: Readonly<Record<Exclude<Rank, 'common'>, PaletteName>> = { rare: 'silver', ultra_rare: 'gold', legendary: 'gold' };
const BURST: Readonly<Record<Exclude<Rank, 'common'>, number>> = { rare: 6, ultra_rare: 12, legendary: 18 };

/** B7 (23 Dec): moss, cracks, rivets and veins are drawn IN the faces (b7Faces.ts, b2Faces.ts): bars over them doubled every mark.
 *  Hand-picked emblems for the rare+ blocks of today (blocks.json); a block added later falls back on its rank (rareFxOf). */
const TABLE: Readonly<Record<string, readonly [RareEmblem, PaletteName, PaletteName, RareMotes]>> = {
  cinder_block: ['glint', 'orange', 'butter', 'embers'], // B1: the Y crack is in its face (b1Faces.ts); the bars doubled it
  lava_glass: ['glint', 'orange', 'butter', 'embers'],
  obsidian: ['glint', 'orchid', 'white', 'sparks'],
  quartz: ['glint', 'white', 'white', 'sparks'],
  glass: ['glint', 'white', 'white', 'none'],
  // B3 (21 Dec): the rare blocks below carry their mark in the face (b2Faces.ts: vein, nails, rune, moss, flake); the bars doubled it
  lantern_block: ['glint', 'butter', 'white', 'none'],
  mossy_stone: ['glint', 'white', 'white', 'none'],
  copper_plate: ['glint', 'gold', 'butter', 'none'],
  marble: ['glint', 'gold', 'butter', 'none'],
  frost_brick: ['glint', 'white', 'cyan', 'none'],
  rune_stone: ['glint', 'white', 'white', 'none'],
  amber_block: ['glint', 'butter', 'white', 'none'], // B1: the leaf inside is the mark; the bubble emblem read as a stray dot
  world_lock: ['glint', 'gold', 'butter', 'sparks'],
  song_block: ['glint', 'gold', 'butter', 'none'],
  spring_cushion: ['glint', 'gold', 'butter', 'none'],
  // LEGENDARY ROAD 9 DEC: these five wear their own emblem face (blockTextures sunburst / starfield / tide / hearth / moon): only a glint here
  sunstone: ['glint', 'butter', 'white', 'embers'],
  starcore: ['glint', 'butter', 'white', 'sparks'],
  tidestone: ['glint', 'cyan', 'white', 'sparks'],
  hearthstar: ['glint', 'butter', 'white', 'embers'],
  moonwell: ['glint', 'silver', 'white', 'sparks'],
  // MORE BLOCKS 10 DEC: the seven new rares (steady) and the two glowing ultra rares (they breathe and give off motes)
  leaded_window: ['glint', 'white', 'white', 'none'],
  flower_bed: ['glint', 'rose', 'butter', 'none'],
  toadstool: ['glint', 'white', 'rose', 'none'],
  gift_box: ['glint', 'butter', 'white', 'none'],
  banner_block: ['glint', 'gold', 'butter', 'none'],
  star_lantern: ['glint', 'butter', 'white', 'none'],
  firefly_hedge: ['glint', 'butter', 'white', 'none'],
  glowshroom: ['glint', 'cyan', 'white', 'motes'],
  aurora_glass: ['glint', 'white', 'cyan', 'sparks'],
  // SPLICE TREE art pass 17 Dec: the six rare worked blocks wear their material's emblem (marble's gold vein, mossy stone's moss), the
  // two polished tile floors a white glint (the default sky star read as a stray blue cross on stone)
  marble_bricks: ['glint', 'gold', 'butter', 'none'],
  polished_marble: ['glint', 'gold', 'butter', 'none'],
  mossy_stone_bricks: ['glint', 'white', 'white', 'none'],
  mossy_granite_bricks: ['glint', 'white', 'white', 'none'],
  granite_tiles: ['glint', 'white', 'white', 'none'],
  chalk_tiles: ['glint', 'white', 'white', 'none'],
  // SPLICE TREE S2: carved blocks only a glint (a glyph emblem drowned the relief in the icon sheet; round 2: a warm butter glint that
  // matches their gilt studs, marble too, its gold vein scribbled over the flutes), verdigris copper its rivets in patina,
  // the crumbling bricks a steel crack, the moss its moss; worn parquet a white glint
  carved_planks: ['glint', 'butter', 'white', 'none'],
  carved_oak: ['glint', 'butter', 'white', 'none'],
  carved_bog_oak: ['glint', 'butter', 'white', 'none'],
  carved_stone: ['glint', 'butter', 'white', 'none'],
  carved_granite: ['glint', 'butter', 'white', 'none'],
  carved_sandstone: ['glint', 'butter', 'white', 'none'],
  carved_chalk: ['glint', 'butter', 'white', 'none'],
  carved_terracotta: ['glint', 'butter', 'white', 'none'],
  carved_brick: ['glint', 'butter', 'white', 'none'],
  carved_stone_bricks: ['glint', 'butter', 'white', 'none'],
  carved_porcelain: ['glint', 'butter', 'white', 'none'],
  carved_marble: ['glint', 'butter', 'white', 'none'],
  glazed_marble: ['glint', 'gold', 'butter', 'none'],
  verdigris: ['glint', 'white', 'white', 'none'],
  weathered_stone_bricks: ['glint', 'white', 'white', 'none'],
  mossy_carved_stone: ['glint', 'butter', 'white', 'none'],
  worn_parquet: ['glint', 'white', 'white', 'none'],
  // SPLICE TREE S3: painted porcelain (rare): a glaze glint in its own colour
  red_porcelain: ['glint', 'red', 'white', 'none'],
  yellow_porcelain: ['glint', 'gold', 'white', 'none'],
  blue_porcelain: ['glint', 'sky', 'white', 'none'],
  orange_porcelain: ['glint', 'orange', 'white', 'none'],
  green_porcelain: ['glint', 'green', 'white', 'none'],
  purple_porcelain: ['glint', 'orchid', 'white', 'none'],
  black_porcelain: ['glint', 'silver', 'white', 'none'],
  // SPLICE TREE S5: the three scarce agents (their works below wear the same emblem)
  rime: ['glint', 'white', 'cyan', 'flakes'],
  cinder: ['glint', 'orange', 'butter', 'embers'],
  gilt: ['glint', 'gold', 'butter', 'sparks'],
};

/** SPLICE TREE S5: every block of a RARE work wears its work's emblem: frost flakes (rimed), glowing cracks and rising embers (ember), gold sparks (gilded). */
const WORK_FX: Readonly<Record<string, readonly [RareEmblem, PaletteName, PaletteName, RareMotes]>> = {
  frosted: ['flake', 'white', 'cyan', 'flakes'],
  ember: ['glint', 'orange', 'butter', 'embers'],
  gilded: ['glint', 'gold', 'butter', 'sparks'],
};

const FORM_GLINT = ['glint', 'butter', 'white', 'none'] as const;

const cache = new Map<string, RareFx | null>();

/** The rare look of a block id, or null for a common block / not a block. The crafted coloured glass panes keep only their glint. */
export function rareFxOf(id: string): RareFx | null {
  const had = cache.get(id);
  if (had !== undefined) return had;
  let out: RareFx | null = null;
  if (isBlockId(id)) {
    const rank = getBlockType(id).rank;
    if (rank !== 'common') {
      // SPLICE TREE S4: a rare SHAPE (stairs, slab, post) wears its material's emblem (marble's gold vein); a shape made rare by depth
      // (stone brick stairs: a common material) a butter glint
      const form = formOf(id);
      const work = familyCell(id)?.w;
      // GEM BLOCKS 19 DEC: a gem-cut block with no line of its own wears only a glint in its gem's light colour (its face is the show)
      const gem = BLOCK_LOOK_DATA[id]?.gem;
      const gemRow = isGemKind(gem) ? (['glint', GEM_RAMPS[gem].light, 'white', 'sparks'] as const) : undefined;
      const row = TABLE[id] ?? gemRow ?? (work ? WORK_FX[work] : undefined) ?? (form ? TABLE[form.material] ?? FORM_GLINT : undefined) ?? (id.endsWith('_glass') ? (['glint', 'white', 'white', 'none'] as const) : (['star', RARE_RANK_COLOR[rank], 'white', 'none'] as const));
      const hot = rank !== 'rare';
      // JEWEL HEARTS 19 DEC (tester round 3 H1: the magenta rank aura turned Tarnwater violet and Stillfrost lilac at night): a jewel's night
      // aura, burst and glints are its heart's own colour
      const heart = BLOCK_LOOK_DATA[id]?.heart;
      const own = isHeartKind(heart) ? HEARTS[heart].light : null;
      out = {
        rank,
        emblem: row[0],
        theme: row[1],
        core: row[2],
        rankColor: RARE_RANK_COLOR[rank],
        auraColor: own ?? RARE_RANK_COLOR[rank],
        // rare is steady and quiet; ultra rare breathes and gives off motes; legendary breathes faster and always sparkles
        motes: hot ? (row[3] === 'none' ? 'sparks' : row[3]) : 'none',
        pulseHz: rank === 'legendary' ? 0.6 : hot ? 0.35 : 0,
        halo: hot,
        burst: BURST[rank],
      };
    }
  }
  cache.set(id, out);
  return out;
}

/** The emblem's brightness at time t (s) for a block at cell (x, z): 0.55..1 for a pulsing block, 0.85 steady; each block has its phase. */
export function rarePulse(fx: RareFx, t: number, x: number, z: number): number {
  if (fx.pulseHz === 0) return 0.85;
  const ph = (x * 1.73 + z * 2.31) % (Math.PI * 2);
  return 0.775 + 0.225 * Math.sin(t * fx.pulseHz * Math.PI * 2 + ph);
}

/** How many motes the nearest rare blocks may show at once (phone budget). */
export const RARE_MOTES_MAX = 48;
/** Motes only come from blocks within this many units of the avatar. */
export const RARE_MOTE_RANGE = 14;
/** At most this many rare blocks are decorated (the nearest first on the land). */
export const RARE_VIEWS_MAX = 160;
