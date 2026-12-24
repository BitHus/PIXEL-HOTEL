// BLOCK FACES THAT ARE NO COPIES (24 Dec, owner: "every side looks like a copy of the other"). Three things, all drawing only:
//   1. a block with a sign on it (a rune, a jewel's mark, a carving) has more than one side face; the mesher picks one by place and by side,
//      so two faces that touch are never the same (sidePick);
//   2. precious blocks JOIN: the gold line and the cut edge are no longer painted on every face but drawn round the whole group
//      (realmMeshCore.ts framedFace), so the picture runs on from block to block; a room paints the edge on each loose cube (blockTextures.ts);
//   3. tidestone is ONE stream: lip, middle and foot by its place in the stack, moving water (realmGems.ts).
// The extra faces fill places of the sheet that were empty, so the picture on the
// graphics card stays exactly as large as it was. Pure data (the baker, the land and the rooms read it).
import { ATLAS_PAIRS, ATLAS_ROWS, PAINTED } from '../realm/realmMeshCore.ts';

export type FacePart = 'side' | 'top';
/** Block, which face, which variant (1.. ; 0 = the face the block always had). `gold` = the plain shining texel of the joined gold line. */
export const EXTRA_FACES: readonly (readonly [string, FacePart, number])[] = [
  // the stream first: these three lie side by side in one row of the sheet (the shader finds them there, STREAM_RECTS)
  ['tidestone', 'side', 1], ['tidestone', 'side', 2], ['tidestone', 'side', 3],
  ['gold', 'side', 0],
  ['rune_stone', 'side', 1], ['rune_stone', 'side', 2], ['rune_stone', 'side', 3], ['rune_stone', 'side', 4], ['rune_stone', 'top', 1],
  ['moonwell', 'side', 1], ['hearthstar', 'side', 1], ['sevenfold', 'side', 1],
  ['starcore', 'side', 1], ['starcore', 'side', 2], ['sunstone', 'side', 1], ['quartz', 'side', 1], ['lava_glass', 'side', 1], ['aurora_glass', 'side', 1],
  ['glowshroom', 'side', 1], ['amber_block', 'side', 1],
  ['cinderheart', 'side', 1], ['tarnwater', 'side', 1], ['fernlight', 'side', 1], ['honeyknot', 'side', 1], ['sunvault', 'side', 1], ['stillfrost', 'side', 1],
  ['star_lantern', 'side', 1], ['banner_block', 'side', 1], ['banner_block', 'side', 2], ['campfire_block', 'side', 1], ['woven_rug', 'side', 1],
  ['red_porcelain', 'side', 1], ['yellow_porcelain', 'side', 1], ['blue_porcelain', 'side', 1], ['orange_porcelain', 'side', 1], ['green_porcelain', 'side', 1], ['purple_porcelain', 'side', 1], ['black_porcelain', 'side', 1],
  ['carved_planks', 'side', 1], ['carved_oak', 'side', 1], ['carved_bog_oak', 'side', 1], ['carved_stone', 'side', 1], ['carved_granite', 'side', 1], ['carved_chalk', 'side', 1], ['carved_marble', 'side', 1], ['carved_terracotta', 'side', 1], ['carved_porcelain', 'side', 1], ['mossy_carved_stone', 'side', 1],
];
/** The rooms' own faces stand from the last place down (faceAtlas.ts ROOM_FACES). */
export const ROOM_FACE_COUNT = 13;

/** A place in the sheet as one number: slot * 2 + (side ? 1 : 0). */
const FREE: readonly number[] = [
  ...Array.from({ length: (ATLAS_PAIRS * ATLAS_ROWS - ROOM_FACE_COUNT - PAINTED.length - 1) * 2 }, (_, i) => (PAINTED.length + 1) * 2 + i),
];
export const extraTile = (i: number): number => FREE[i] ?? -1;
export const FREE_TILES = FREE.length;

const byBlock = new Map<string, Record<FacePart, number[]>>();
EXTRA_FACES.forEach(([id, part], i) => {
  let b = byBlock.get(id);
  if (!b) {
    const slot = PAINTED.indexOf(id) + 1;
    byBlock.set(id, (b = { side: slot ? [slot * 2 + 1] : [], top: slot ? [slot * 2] : [] }));
  }
  b[part].push(extraTile(i));
});
/** The sheet is full: this one wears its own top as the second side. */
for (const id of ['carved_stone_bricks']) {
  const slot = PAINTED.indexOf(id) + 1;
  byBlock.set(id, { side: [slot * 2 + 1, slot * 2], top: [slot * 2] });
}
/** Every tile of one face of a block, its first face first; null = it has only that one. */
export function faceTiles(id: string, part: FacePart): readonly number[] | null {
  const t = byBlock.get(id)?.[part];
  return t && t.length > 1 ? t : null;
}
export const GOLD_TILE = byBlock.get('gold')!.side[0]!;

/** Blocks whose top is mirrored block by block: the picture still runs on, but four in a square are not four copies. */
export const TURNED_TOPS: ReadonlySet<string> = new Set(['lava_glass', 'quartz', 'starcore', 'aurora_glass', 'glowshroom', 'amber_block', 'cinderheart', 'tarnwater', 'fernlight', 'honeyknot', 'sunvault', 'stillfrost', 'campfire_block', 'obsidian', 'tidestone']);

export interface FrameSpec {
  /** The colour of the line. */
  trim: string;
  /** Its width, and the width of the slanting edge inside it (hundredths of a block: packed positions are exact on 0.01). */
  w: number;
  cheek: number;
  /** The line gives light (ultra rare). */
  glow: boolean;
  /** Its colour along the top (water: foam in place of gold). */
  lip?: string;
}
const GOLD: FrameSpec = { trim: '#f7c04a', w: 0.03, cheek: 0.07, glow: true };
const GILT: FrameSpec = { trim: '#f0ae2e', w: 0.09, cheek: 0, glow: false };
/** The blocks that join, with the edge that goes round the group. */
export const FRAMED: Readonly<Record<string, FrameSpec>> = {
  cinder_block: GOLD, lava_glass: GOLD, quartz: GOLD, obsidian: GOLD, sunstone: GOLD, starcore: GOLD, glowshroom: GOLD, aurora_glass: GOLD, gilt: GOLD,
  cinderheart: GOLD, tarnwater: GOLD, fernlight: GOLD, honeyknot: GOLD, sunvault: GOLD, stillfrost: GOLD,
  tidestone: { ...GOLD, cheek: 0.04, lip: '#e9fcff' },
  gilded_marble: GILT, gilded_granite: GILT, gilded_porcelain: GILT, gilded_obsidian: GILT, gilded_slate: GILT, gilded_bog_oak: GILT, gilded_terracotta: GILT,
  amber_block: { trim: '#ffd977', w: 0.02, cheek: 0.08, glow: false },
  rime: { trim: '#e6f6ff', w: 0.02, cheek: 0.08, glow: false },
  woven_rug: { trim: '#d9b27c', w: 0.06, cheek: 0, glow: false },
};
const PAIR_W = 1 / (2 * ATLAS_PAIRS);
const rectOf = (code: number, n: number): readonly [number, number, number, number] => {
  const slot = code >> 1;
  const x = (slot % ATLAS_PAIRS) * 2 + (code & 1), y = Math.floor(slot / ATLAS_PAIRS);
  return [x * PAIR_W, y / ATLAS_ROWS, (x + n) * PAIR_W, (y + 1) / ATLAS_ROWS];
};
/** Where the falling water lies in the sheet (u0, v0, u1, v1): the loose face, and the three of a stack side by side. */
export const STREAM_RECTS = [rectOf(faceTiles('tidestone', 'side')![0]!, 1), rectOf(faceTiles('tidestone', 'side')![1]!, 3)] as const;
