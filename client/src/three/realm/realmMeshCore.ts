// REALM MESH CORE (OW1, docs/RESEARCH-ONE-WORLD-TECH.md 9): the realm mesher's pure heart, free of three.js and of the shared barrel so
// the mesh WORKER (realmMeshWorker.ts) bundles only this file and heightReads. It meshes one column chunk from a PADDED SLAB (the chunk's
// cells plus a one-cell border, read through the grid's own window rules on the main thread, realmMesher.ts chunkSlab) with a LOOK TABLE
// (colours, solid flags and stair facings per palette index, realmMesher.ts lookTable), then PACKS the vertices (23 bytes a vertex, 4 of them marks):
//   position Uint16 x3 = (world - chunk origin) x POS_Q (the mesh is placed at the origin and scaled 1 / POS_Q; every corner the mesher
//   makes is a multiple of 0.01, so the packed position is exact), normal Int8 x3 (normalized), colour Uint16 x3 normalized as
//   colour / COL_MAX (the solid material's colour is COL_MAX, so vertex colours above 1 stay as bright as before), uv Uint16 x2 normalized.
// The face and corner maths are the old realmMesher.ts meshChunk line by line (per-corner AO, tone, drop-edge lips, the brighter diagonal),
// so the look is unchanged: realmMeshGolden.test.ts compares it with a frozen copy of the old mesher.
import { DROP_LIP, levelTone, toneJitter } from '../blocks/heightReads.ts';
import { BANK_AROUND, bankAt, bankLines, LINE_AT } from './landBank.ts';
import { glassJoin, hedgeJoin, JOIN_GLASS, JOIN_HEDGE, JOIN_PATH, pathKerb, roofTrim } from './realmJoins.ts';

/** The shared grid's fixed indices and flag (asserted equal to shared/src/realm/grid.ts in realmMeshGolden.test.ts). */
export const AIR = 0;
export const BEDROCK = 1;
export const GRASS = 4;
export const LAVA = 5;
export const WATER = 255;
export const CHUNK_W = 16;
// Row zero is grass/bevel. Keep the dock first for its north-facing weave.
export const PAINTED: readonly string[] = ['dock_planks', 'pale_gravel', 'landing_stairs', 'limewash', 'grape_trellis', 'terracotta_edge', 'shell_tile', 'rope_post', 'sea_brick', 'roof_tiles', 'slate_roof', 'wood_shingles', 'half_timber', 'oak_log', 'leaded_window', 'granite',
  // SPLICE TREE S1: the 24 family blocks, textured on the land like in rooms (realmRoof.test.ts checks this list = FAMILY_BLOCKS)
  'sand', 'chalk', 'flint', 'mortar', 'grit', 'lichen', 'stone_bricks', 'granite_bricks', 'sandstone_bricks', 'chalk_bricks', 'flint_wall', 'marble_bricks', 'polished_stone', 'polished_granite', 'polished_sandstone', 'polished_flint', 'polished_marble', 'mossy_granite', 'mossy_sandstone', 'mossy_chalk', 'mossy_stone_bricks', 'mossy_granite_bricks', 'granite_tiles', 'chalk_tiles',
  // SPLICE TREE S2: the 39 wood / made / glazed / carved / weathered blocks (same check)
  'kaolin', 'bog_oak', 'terracotta', 'glaze', 'whetstone', 'rock_salt', 'glazed_terracotta', 'porcelain', 'parquet', 'birch_parquet', 'bog_oak_parquet',
  'glazed_sandstone', 'glazed_marble', 'glazed_roof_tiles', 'carved_planks', 'carved_oak', 'carved_bog_oak', 'carved_stone', 'carved_granite', 'carved_sandstone',
  'carved_chalk', 'carved_marble', 'carved_terracotta', 'carved_brick', 'carved_stone_bricks', 'carved_porcelain', 'weathered_planks', 'weathered_birch',
  'weathered_oak', 'weathered_bog_oak', 'weathered_stone', 'weathered_granite', 'weathered_sandstone', 'weathered_chalk', 'weathered_terracotta', 'verdigris',
  'weathered_stone_bricks', 'mossy_carved_stone', 'worn_parquet',
  // SPLICE TREE S3: the 7 pigments and the 33 dyed blocks (same check; 120 painted rows = 2 pairs per row, still 64 rows = 4096 px)
  'madder', 'weld', 'woad', 'marigold', 'sap_green', 'mulberry', 'gall_ink',
  'red_plaster', 'yellow_plaster', 'blue_plaster', 'orange_plaster', 'green_plaster', 'purple_plaster', 'black_plaster',
  'red_planks', 'yellow_planks', 'blue_planks', 'orange_planks', 'green_planks', 'purple_planks', 'tarred_planks',
  'yellow_rug', 'blue_rug', 'orange_rug', 'green_rug', 'purple_rug', 'black_rug',
  'yellow_roof_tiles', 'blue_roof_tiles', 'orange_roof_tiles', 'green_roof_tiles', 'purple_roof_tiles', 'black_roof_tiles',
  'red_porcelain', 'yellow_porcelain', 'blue_porcelain', 'orange_porcelain', 'green_porcelain', 'purple_porcelain', 'black_porcelain',
  // SPLICE TREE S4: slate and the three form agents (124 painted rows, still 2 pairs x 64 rows); the 47 shapes use their material's row (realmChunks.ts atlasId)
  'slate', 'tread', 'ledge', 'stake',
  // SPLICE TREE S5: the three scarce agents and the 20 rimed / ember / gilded blocks (147 painted rows: 4 pairs per row, 64 rows = 512 x 4096 px)
  'rime', 'cinder', 'gilt',
  'rimed_stone', 'rimed_granite', 'rimed_slate', 'rimed_chalk', 'rimed_marble', 'rimed_glass', 'rimed_stone_bricks',
  'ember_stone', 'ember_granite', 'ember_slate', 'ember_flint', 'ember_brick', 'ember_stone_bricks',
  'gilded_marble', 'gilded_granite', 'gilded_porcelain', 'gilded_obsidian', 'gilded_slate', 'gilded_bog_oak', 'gilded_terracotta',
  // JEWEL HEARTS 19 DEC: the six jewels wear their gem cut and heart on the land too (153 painted rows, still 4 pairs x 64 rows)
  'cinderheart', 'tarnwater', 'fernlight', 'honeyknot', 'sunvault', 'stillfrost',
  // RB7 SEVENFOLD: the legendary jewel's prism cut on the land too (154 painted rows)
  'sevenfold',
  // LAND JOINS 23 DEC: a joined hedge and cobble path need their leaves and stones (157 painted rows)
  'hedge_block', 'firefly_hedge', 'cobblestone',
  // B7 23 DEC (owner: "many blocks are still really ugly"): every other cube that was one flat colour on the land
  'dirt', 'clay', 'thatch', 'planks', 'stone', 'brick', 'mossy_stone', 'cinder_block', 'sandstone', 'hay_bale', 'wicker', 'copper_plate', 'rich_soil', 'marble', 'frost_brick', 'rune_stone', 'amber_block', 'lava_glass', 'quartz', 'obsidian', 'sunstone', 'starcore', 'tidestone', 'hearthstar', 'moonwell', 'plank_fence', 'song_block', 'spring_cushion', 'call_bell', 'campfire_block', 'lantern_block', 'birch_planks', 'snow_block', 'castle_stone', 'herringbone', 'lattice', 'moss_block', 'gingerbread', 'woven_rug', 'flower_bed', 'toadstool', 'gift_box', 'banner_block', 'star_lantern', 'glowshroom', 'aurora_glass', 'oak_stairs',
  // the wild finds: only seen as a cube when a block stands on one (FORM_FIND)
  'wild_bush', 'berry_bush', 'clover_patch', 'wildflowers', 'golden_clover', 'reed_bundle', 'cattails', 'sea_pebbles', 'driftwood_log', 'pearl_shell', 'pine_shrub', 'frost_fern', 'frosted_stone', 'fairy_cap',
  // OWN WORLDS 23 DEC
  'world_lock'];
/**
 * The atlas (blocks/faceAtlas.ts) keeps 32 rows of 128 px (4096 px tall, inside every phone's texture limit) and
 * puts ATLAS_PAIRS (top + side) pairs side by side in a row. Logical row r (0 = grass) sits in pair r % ATLAS_PAIRS of physical row
 * floor(r / ATLAS_PAIRS).
 */
export const ATLAS_PAIRS = 8;
export const ATLAS_ROWS = 32;
/** The part of a tile on each side of the face that holds the face's own wrapped continuation (so nothing of the next tile shines in). */
export const ATLAS_INSET = 1 / 16;
/** The lava surface sits this high in its cell (a liquid, below the rim). */
export const LAVA_TOP = 0.82;
/** Corner brightness by occlusion count (0 = fully open). */
export const AO = [1, 0.84, 0.7, 0.56];
/** Packed position steps per block (positions are multiples of 0.01: halves, quarters of the stair steps, the lava top 0.82). */
export const POS_Q = 100;
/** Packed colours are stored as colour / COL_MAX (AO x tone x lip can lift a channel a little above 1). */
export const COL_MAX = 2;

export interface MeshArrays {
  pos: number[];
  nrm: number[];
  col: number[];
  uv: number[];
  idx: number[];
  /** LAND GROUND 26 DEC: vertex index, then its four mark bytes (groundMark), only for the vertices that have one. */
  mark?: number[];
}

/** What the mesher knows per palette index (256 entries; index i at i, colours at i * 6: top rgb, side rgb). */
export interface LookTable {
  solid: Uint8Array;
  /** Stair facing 0..3, -1 = a full cube (or not a stair). */
  stair: Int8Array;
  /** Tagged roof slopes use the same facing lookup as stairs. */
  roof?: Uint8Array;
  col: Float64Array;
  sideTile: Uint8Array;
  /** Optional atlas row per palette entry. */
  atlasRow?: Uint8Array;
  /** SH4: 1 = a see-through glass kind (clear and stained glass): meshed into its own list, never hides or shades what is behind it.
   *  Optional so an older table (golden tests) still meshes as before. */
  glass?: Uint8Array;
  /** The stair step boxes in cell space (stairGeo.ts stairSteps(1, 1)): cx, cy, cz, sx, sy, sz per box. */
  steps: Float64Array;
  /** SPLICE TREE S4: FORM_SLAB = a half block (the lower half of its cell), FORM_POST = a pillar (POST_W wide, full height); 0 / absent = a
   *  cube. Never opaque for its neighbours (like a stair), so the faces beside it are drawn. Optional so an older table meshes as before. */
  form?: Uint8Array;
  /** LAND JOINS (realmJoins.ts): how an index joins its neighbours (JOIN_*, 0 = not) and the colour of its frame, kerb or boards (rgb at
   *  i * 3). Optional so an older table meshes as before; realmChunks.ts atlasTable fills them. */
  join?: Uint8Array;
  trim?: Float64Array;
  /** B7: the blocks with a shape of their own (landModels.ts), at the palette index: with air on top / with a block on it (null = the cube). */
  models?: ({ open: LandModel | null; capped: LandModel | null } | null)[];
  /** NO COPIES (blocks/faceVariants.ts): the side and top tiles of a block with more than one (tile = slot * 2 + side), which tops are mirrored
   *  block by block, which block is a stream (lip, middle, foot), and the joined edge: FRAME_N numbers per index (width, slanting edge, rgb,
   *  the tile of its colour, rgb along the top; width 0 = none). `sides` present = a side pattern walks round the corner. */
  sides?: (readonly number[] | null)[];
  tops?: (readonly number[] | null)[];
  turnTop?: Uint8Array;
  stream?: Uint8Array;
  frame?: Float64Array;
  /** LAND BANK 25 DEC: natural ground (GROUND_*): it slopes into still water and shows painted earth at its sides. Absent = as before. */
  ground?: Uint8Array;
  /** The colours of the slope: wet earth at the waterline, sand under water (rgb, rgb). */
  bank?: Float64Array;
  /** LAND GROUND 26 DEC: which ground lies over which (LAY_*, groundLip.ts): a higher one hangs over a lower one beside it; 0 = neither. */
  lay?: Uint8Array;
}
export const LAY_LOW = 1;
/** Bare earth: it is painted as trodden earth with stones. */
export const LAY_EARTH = 2;
export const LAY_HEATH = 3;
export const LAY_MOSS = 4;
export const LAY_GRASS = 5;
/** The first mark byte of a side face: turf hangs over it / plain earth. */
export const MARK_HEM = 1;
export const MARK_EARTH = 2;
/** The fourth byte from here on = a bank: hundredths of the way to the waterline. */
export const MARK_BANK = 10;
/** Ground whose own tile goes round it; with bare earth sides; with a turf fringe over the earth (like grass: moss and heath). */
export const GROUND_OWN = 1;
export const GROUND_EARTH = 2;
export const GROUND_TURF = 3;
/** The water's surface in its cell (shared REALM_POND_WATER_TOP; asserted in landBank.test.ts: this file bundles nothing of shared). */
export const BANK_WATER = 0.8;
/** Earth sides are lifted this much: a wall in the shade read as a black hole. */
export const EARTH_LIFT = 1.95;
export const FRAME_N = 9;

/** B7: one block shape in cell space (0..1). `col` = its own vertex colours (no tile); `turns` = a flat thing that turns with its neighbours. */
export interface LandModel {
  pos: Float32Array;
  nrm: Float32Array;
  uv: Float32Array;
  side: Uint8Array;
  col: Float32Array | null;
  idx: Uint16Array;
  turns: boolean;
}

export const FORM_SLAB = 1;
export const FORM_POST = 2;
/** BIG-LAND-4 (19 Dec): a placed wild find: no faces here (wildFinds3d.ts draws its model) unless a solid block sits on it (an older
 *  stack): then it keeps its cube, so nothing ever floats over a bush. */
export const FORM_FIND = 3;
/** B7: a block drawn as its model (LookTable.models), and a fence: a post with rails to what stands beside it. */
export const FORM_MODEL = 4;
export const FORM_FENCE = 5;
/** The land post: as wide as the room post (blocks/shapeGeo.ts POST_W 0.44), on 0.01 steps so the packed positions stay exact. */
const POST_LO = 0.28;
const POST_HI = 0.72;

/** One column chunk's cells with a one-cell border: x and z from origin - 1 to origin + CHUNK_W, y 0..h-1, at (y * S + z) * S + x. */
export interface ChunkSlab {
  cx: number;
  cz: number;
  h: number;
  cells: Uint8Array;
  /** LAND PLATE S2: the first level drawn (a gen 3 plate draws its y 0 itself, plate3d.ts). Absent = 0. The cells below still shade (AO). */
  from?: number;
}

export interface PackedMesh {
  pos: Uint16Array;
  nrm: Int8Array;
  /** Null for lava (its material has no vertex colours). */
  col: Uint16Array | null;
  uv: Uint16Array;
  /** LAND GROUND 26 DEC: four bytes a vertex (groundMark), 0 = nothing special. Only with colours. */
  mark: Uint8Array | null;
  idx: Uint16Array | Uint32Array;
}

export interface PackedChunk {
  solid: PackedMesh | null;
  lava: PackedMesh | null;
  /** SH4: the see-through glass blocks (one transparent material in realmChunks.ts). */
  glass: PackedMesh | null;
}

export const SLAB_W = CHUNK_W + 2;

export const FACES: readonly { n: readonly [number, number, number]; c: readonly (readonly [number, number, number])[] }[] = [
  { n: [1, 0, 0], c: [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]] },
  { n: [-1, 0, 0], c: [[0, 0, 1], [0, 1, 1], [0, 1, 0], [0, 0, 0]] },
  { n: [0, 1, 0], c: [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]] },
  { n: [0, -1, 0], c: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]] },
  { n: [0, 0, 1], c: [[1, 0, 1], [1, 1, 1], [0, 1, 1], [0, 0, 1]] },
  { n: [0, 0, -1], c: [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]] },
];

function empty(): MeshArrays {
  return { pos: [], nrm: [], col: [], uv: [], idx: [] };
}

/** The place of a face point in the atlas, inside the tile's wrapped margin. Textures flip Y. */
export function atlasUv(m: MeshArrays, row: number, side: boolean, u: number, v: number): void {
  const pair = row % ATLAS_PAIRS;
  const r = (row - pair) / ATLAS_PAIRS;
  const k = 1 - 2 * ATLAS_INSET;
  m.uv.push((pair * 2 + (side ? 1 : 0) + ATLAS_INSET + u * k) / (2 * ATLAS_PAIRS), (r + ATLAS_INSET + v * k) / ATLAS_ROWS);
}

/** The faces +x, -x, top, bottom, +z, -z: going round the block no two that touch share a number. */
const ROUND = [0, 2, 0, 0, 1, 3];
/** NO COPIES: which of `n` side faces shows at this place: never the same as the face beside it, above it or round the corner. */
export function sidePick(n: number, x: number, y: number, z: number, face: number): number {
  const r = n === 3 && face === 5 ? 1 : ROUND[face]!;
  const k = x + z + y * (n > 2 ? 2 : 1) + r;
  return ((k % n) + n) % n;
}
/** Tidestone: 0 = a loose one (lip and foot), 1 = the lip, 2 = the middle, 3 = the foot. */
export const streamPick = (above: boolean, below: boolean): number => (above ? (below ? 2 : 3) : below ? 1 : 0);

/** The same for a tile number (slot * 2 + side). */
const tileUv = (m: MeshArrays, tile: number, u: number, v: number): void => atlasUv(m, tile >> 1, (tile & 1) === 1, u, v);
/** The faces +x and -z are seen with their axis running to the left: turned round, a pattern walks on round the corner instead of being mirrored there. */
/** How the slanting edge catches the light: low and high end of the face's first axis, then of its second (faceVariants.ts CHEEK for rooms). */
export const CHEEK_SIDE = [1.12, 0.84, 0.7, 1.34];
const CHEEK_TOP = [1.16, 0.88, 1.16, 0.88];
const LEFTWARD = [true, false, false, false, false, true];
/** Slow light and dark over a big wall (world place, so it runs on from block to block): it hides that a pattern comes back every block. */
const drift = (x: number, y: number, z: number): number => 1 + 0.035 * Math.sin(x * 1.13 + z * 0.71 + 1.3) + 0.03 * Math.sin(y * 1.37 + x * 0.41 - z * 0.83);
const faceOf = (nx: number, ny: number, nz: number): number =>
  Math.abs(ny) > Math.abs(nx) && Math.abs(ny) > Math.abs(nz) ? (ny > 0 ? 2 : 3) : Math.abs(nx) > Math.abs(nz) ? (nx > 0 ? 0 : 1) : nz > 0 ? 4 : 5;

/** One face of a joined precious block: the picture runs on where the same block lies beside it; elsewhere the line goes round, with a slanting
 *  edge inside it. The face is cut up, never covered: no two planes in one place. `sh` = the shade of the four corners (order of f.c). */
function framedFace(m: MeshArrays, x: number, y: number, z: number, fi: number, id: number, t: LookTable, sh: readonly number[], uv: (a: number, b: number) => void, get: (x: number, y: number, z: number) => number, cheeks: readonly number[]): void {
  const f = FACES[fi]!;
  const ax = f.n[0] !== 0 ? 0 : f.n[1] !== 0 ? 1 : 2;
  const t1 = ax === 0 ? 2 : 0;
  const t2 = ax === 1 ? 2 : 1;
  const q = id * FRAME_N;
  const F = t.frame!;
  const [w, ch] = [F[q]!, F[q + 1]!];
  const open = (axis: number, d: number): boolean => get(x + (axis === 0 ? d : 0), y + (axis === 1 ? d : 0), z + (axis === 2 ? d : 0)) !== id;
  const edge = [open(t1, -1), open(t1, 1), open(t2, -1), open(t2, 1)];
  const water = F[q + 6]! >= 0;
  if (water && ax !== 1) edge[3] = false; // the water comes over the top edge
  /** The shade at a point of the face, from its four corners. */
  const at = (a: number, b: number): number => {
    let s = 0;
    f.c.forEach((c, i) => { s += sh[i]! * (c[t1] ? a : 1 - a) * (c[t2] ? b : 1 - b); });
    return s;
  };
  const rect = (d: number): number[] => [edge[0] ? d : 0, edge[1] ? 1 - d : 1, edge[2] ? d : 0, edge[3] ? 1 - d : 1];
  const flip = (f.c[1]![t1]! - f.c[0]![t1]!) * (f.c[2]![t2]! - f.c[0]![t2]!) - (f.c[1]![t2]! - f.c[0]![t2]!) * (f.c[2]![t1]! - f.c[0]![t1]!) < 0;
  /** Four points (a, b) going round from low-low by a, wound like the face. */
  const quad = (pts: readonly (readonly [number, number])[], k: number, trim: number): void => {
    const base = m.pos.length / 3;
    for (const [a, b] of pts) {
      const p = [0, 0, 0];
      p[ax] = f.n[ax]! > 0 ? 1 : 0;
      p[t1] = a;
      p[t2] = b;
      m.pos.push(x + p[0]!, y + p[1]!, z + p[2]!);
      m.nrm.push(f.n[0], f.n[1], f.n[2]);
      const s = at(a, b) * k;
      if (trim < 0) {
        uv(a, b);
        m.col.push(s, s, s);
      } else {
        tileUv(m, F[q + 5]!, 0.5, 0.5);
        m.col.push(F[q + trim]! * s, F[q + trim + 1]! * s, F[q + trim + 2]! * s);
      }
    }
    if (flip) m.idx.push(base, base + 2, base + 1, base, base + 3, base + 2);
    else m.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };
  const ring = (o: readonly number[], i: readonly number[], trim: number, k: (e: number) => number): void => {
    const sides: readonly (readonly (readonly [number, number])[])[] = [
      [[o[0]!, o[2]!], [i[0]!, i[2]!], [i[0]!, i[3]!], [o[0]!, o[3]!]],
      [[i[1]!, i[2]!], [o[1]!, o[2]!], [o[1]!, o[3]!], [i[1]!, i[3]!]],
      [[o[0]!, o[2]!], [o[1]!, o[2]!], [i[1]!, i[2]!], [i[0]!, i[2]!]],
      [[i[0]!, i[3]!], [i[1]!, i[3]!], [o[1]!, o[3]!], [o[0]!, o[3]!]],
    ];
    sides.forEach((p, e) => { if (edge[e]) quad(p, k(e), trim); });
  };
  const mid = rect(w), inner = rect(w + ch);
  ring([0, 1, 0, 1], mid, water && ax === 1 && f.n[1] > 0 ? 6 : 2, () => 1);
  // seen from outside the right hand of +x and -z is the low end of their axis
  if (ch > 0) ring(mid, inner, -1, (e) => cheeks[ax !== 1 && LEFTWARD[fi] && e < 2 ? 1 - e : e]!);
  quad([[inner[0]!, inner[2]!], [inner[1]!, inner[2]!], [inner[1]!, inner[3]!], [inner[0]!, inner[3]!]], 1, -1);
}

/** The two step boxes of a stairs block in cell space (0..1), turned to `facing` (it rises toward FACING_VEC[facing]). */
function stairQuads(m: MeshArrays, x: number, y: number, z: number, facing: number, t: LookTable, ci: number, tone: number): void {
  const row = t.atlasRow?.[ci / 6] ?? 0;
  // three.js rotation.y by stairYaw(facing) = -facing * 90 degrees about the cell's middle.
  const a = -facing * (Math.PI / 2);
  const ca = Math.round(Math.cos(a));
  const sa = Math.round(Math.sin(a));
  const rot = (px: number, pz: number): [number, number] => [px * ca + pz * sa, -px * sa + pz * ca];
  for (let b = 0; b < t.steps.length; b += 6) {
    const scx = t.steps[b]!;
    const scy = t.steps[b + 1]!;
    const scz = t.steps[b + 2]!;
    const ssx = t.steps[b + 3]!;
    const ssy = t.steps[b + 4]!;
    const ssz = t.steps[b + 5]!;
    const lo = [scx - ssx / 2, scy - ssy / 2 + 0.5, scz - ssz / 2];
    const hi = [scx + ssx / 2, scy + ssy / 2 + 0.5, scz + ssz / 2];
    for (const f of FACES) {
      const base = m.pos.length / 3;
      const [nx, nz] = rot(f.n[0], f.n[2]);
      for (const c of f.c) {
        const px = c[0] ? hi[0]! : lo[0]!;
        const py = c[1] ? hi[1]! : lo[1]!;
        const pz = c[2] ? hi[2]! : lo[2]!;
        const [rx, rz] = rot(px, pz);
        m.pos.push(x + 0.5 + rx, y + py, z + 0.5 + rz);
        m.nrm.push(nx, f.n[1], nz);
        const ax = f.n[0] !== 0 ? 0 : f.n[1] !== 0 ? 1 : 2;
        const t1 = ax === 0 ? 2 : 0;
        const t2 = ax === 1 ? 2 : 1;
        // Project the woven landing in local space before rotation. Both treads share one
        // board length, and each front riser uses half the side tile at the same scale.
        if (row && f.n[1] === 1) atlasUv(m, row, false, px + 0.5, 0.5 - pz);
        else if (row && f.n[2] === 1) atlasUv(m, row, true, px + 0.5, py);
        else if (row) atlasUv(m, row, true, (t1 === 2 ? pz : px) + 0.5, t2 === 1 ? py : pz + 0.5); // B7: by place, so a brick is one size on every side
        else if (t.atlasRow) atlasUv(m, row, false, c[t1]!, c[t2]!);
        else m.uv.push(0.01 + c[t1]! * 0.48, c[t2]!);
        const o = f.n[1] === 1 ? ci : ci + 3;
        const shade = tone * (f.n[1] === -1 ? 0.6 : 1);
        if (row) m.col.push(shade, shade, shade);
        else m.col.push(t.col[o]! * shade, t.col[o + 1]! * shade, t.col[o + 2]! * shade);
      }
      m.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
}

/** S4: one box (lo..hi in cell space) of a slab or post: six faces, the material's atlas tile (or colour), shaded like a stair step. */
function boxQuads(m: MeshArrays, x: number, y: number, z: number, lo: readonly number[], hi: readonly number[], t: LookTable, ci: number, tone: number): void {
  const row = t.atlasRow?.[ci / 6] ?? 0;
  for (const [fi, f] of FACES.entries()) {
    const base = m.pos.length / 3;
    const ax = f.n[0] !== 0 ? 0 : f.n[1] !== 0 ? 1 : 2;
    const t1 = ax === 0 ? 2 : 0;
    const t2 = ax === 1 ? 2 : 1;
    for (const c of f.c) {
      const p = [c[0] ? hi[0]! : lo[0]!, c[1] ? hi[1]! : lo[1]!, c[2] ? hi[2]! : lo[2]!];
      m.pos.push(x + p[0]!, y + p[1]!, z + p[2]!);
      m.nrm.push(f.n[0], f.n[1], f.n[2]);
      // the tile is sampled where the box sits in its cell (a slab shows the lower half of the side tile, a post its middle strip)
      if (t.atlasRow) atlasUv(m, row, row !== 0 && f.n[1] !== 1, row && t.sides && LEFTWARD[fi] ? 1 - p[t1]! : p[t1]!, p[t2]!);
      else m.uv.push(0.01 + p[t1]! * 0.48, p[t2]!);
      const o = f.n[1] === 1 ? ci : ci + 3;
      const shade = tone * (f.n[1] === -1 ? 0.6 : 1);
      if (row) m.col.push(shade, shade, shade);
      else m.col.push(t.col[o]! * shade, t.col[o + 1]! * shade, t.col[o + 2]! * shade);
    }
    m.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
}

/** B7: a block's own shape. Its foot and its underside lie in soft shade, like the corners of a cube. `turn` = a quarter turn about its middle. */
function modelQuads(m: MeshArrays, x: number, y: number, z: number, model: LandModel, row: number, tone: number, turn: boolean, sides?: readonly number[] | null): void {
  const base = m.pos.length / 3;
  const { pos, nrm, uv, side, col, idx } = model;
  for (let i = 0; i < side.length; i++) {
    const px = pos[i * 3]!, py = pos[i * 3 + 1]!, pz = pos[i * 3 + 2]!;
    const nx = nrm[i * 3]!, ny = nrm[i * 3 + 1]!, nz = nrm[i * 3 + 2]!;
    m.pos.push(x + (turn ? pz : px), y + py, z + (turn ? 1 - px : pz));
    m.nrm.push(turn ? nz : nx, ny, turn ? -nx : nz);
    const shade = tone * (ny < -0.5 ? 0.6 : py < 0.1 ? AO[1]! : 1);
    if (col) {
      atlasUv(m, 0, false, 0.5, 0.5);
      m.col.push(col[i * 3]! * shade, col[i * 3 + 1]! * shade, col[i * 3 + 2]! * shade);
    } else {
      if (sides && side[i] === 1) tileUv(m, sides[sidePick(sides.length, x, y, z, faceOf(nx, ny, nz))]!, uv[i * 2]!, uv[i * 2 + 1]!);
      else atlasUv(m, row, side[i] === 1, uv[i * 2]!, uv[i * 2 + 1]!);
      m.col.push(shade, shade, shade);
    }
  }
  for (const i of idx) m.idx.push(base + i);
}

/** One side of natural ground: painted earth (the soil part of the ground's side tile, at its own size: mirrored halfway up, never stretched).
 *  `sh` = the shade of the four corners (order of FACES[fi].c). */
function earthSide(m: MeshArrays, x: number, y: number, z: number, fi: number, sh: readonly number[]): void {
  const f = FACES[fi]!;
  const [a, , b] = f.c;
  const t1 = f.n[0] !== 0 ? 2 : 0;
  for (const lo of [0, 0.5]) {
    const base = m.pos.length / 3;
    for (const [c, h, s0, s1] of [[a!, lo, 0, 1], [a!, lo + 0.5, 0, 1], [b!, lo + 0.5, 3, 2], [b!, lo, 3, 2]] as const) {
      m.pos.push(x + c[0], y + h, z + c[2]);
      m.nrm.push(f.n[0], f.n[1], f.n[2]);
      const k = (sh[s0]! + (sh[s1]! - sh[s0]!) * h) * EARTH_LIFT;
      atlasUv(m, 0, true, c[t1]!, 0.08 + (h > 0.5 ? 1 - h : h));
      m.col.push(k, k, k);
      (m.mark ??= []).push(m.pos.length / 3 - 1, MARK_EARTH, 0, 0, 0);
    }
    m.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
}

/** LAND BANK: the ground beside still water runs into it (landBank.ts): its own colour over the shoulder, wet earth at the line, sand below;
 *  `bed` = a step in the bed under deeper water: one slope of sand. */
function bankQuads(m: MeshArrays, bed: boolean, x: number, y: number, z: number, t: LookTable, get: (x: number, y: number, z: number) => number, opaque: (i: number) => boolean): void {
  const land = BANK_AROUND.map(([dx, dz]) => t.ground![get(x + dx, y, z + dz)]! > 0);
  if (!land.includes(true)) return;
  const tops = BANK_AROUND.map(([dx, dz], i) => {
    if (!land[i]) return null;
    const c = get(x + dx, y, z + dz) * 6 + (!bed && opaque(get(x + dx, y + 1, z + dz)) ? 3 : 0);
    const k = toneJitter(x + dx, y, z + dz) * levelTone(y);
    return [t.col[c]! * k, t.col[c + 1]! * k, t.col[c + 2]! * k];
  });
  const [U, V] = bankLines(land, bed);
  const n = U.length;
  const at = (u: number, v: number) => bankAt(land, x, z, u, v, bed ? 1 : BANK_WATER);
  const pts = V.flatMap((v) => U.map((u) => at(u, v)));
  const slot = new Int32Array(pts.length).fill(-1);
  const bank = t.bank!;
  const vertex = (i: number): number => {
    if (slot[i]! >= 0) return slot[i]!;
    const u = U[i % n]!, v = V[Math.floor(i / n)]!, p = pts[i]!;
    const E = 0.02;
    const nx = (at(u - E, v).h - at(u + E, v).h) / (2 * E), nz = (at(u, v - E).h - at(u, v + E).h) / (2 * E);
    const len = Math.hypot(nx, 1, nz);
    // the ground's colour here: the nearest land counts most
    const c = [0, 0, 0];
    let sum = 0;
    tops.forEach((top, k) => {
      if (!top) return;
      const [dx, dz] = BANK_AROUND[k]!;
      const w = Math.max(0, 1 - Math.hypot(Math.max(dx - u, u - dx - 1, 0), Math.max(dz - v, v - dz - 1, 0))) ** 6;
      sum += w;
      for (let j = 0; j < 3; j++) c[j]! += top[j]! * w;
    });
    // LAND GROUND 26 DEC: with marks the shader draws the turf's lip, the wet earth and the sand itself, point by point (realmChunks.ts)
    const marked = !bed && t.lay !== undefined;
    const wet = bed || marked ? 0 : Math.max(0, Math.min(1, (p.t / LINE_AT - 0.45) / 0.45));
    const sand = bed ? 1 : marked ? 0 : Math.max(0, Math.min(1, (p.t / LINE_AT - 0.95) / 0.7));
    for (let j = 0; j < 3; j++) {
      let k = sum > 0 ? c[j]! / sum : bank[j + 3]!;
      k += (bank[j]! - k) * wet;
      m.col.push(k + (bank[j + 3]! - k) * sand);
    }
    m.pos.push(x + u, y + Math.round(p.h * POS_Q) / POS_Q, z + v);
    m.nrm.push(nx / len, 1 / len, nz / len);
    atlasUv(m, 0, false, 0.5, 0.5);
    if (marked) (m.mark ??= []).push(m.pos.length / 3 - 1, 0, 0, 127, MARK_BANK + Math.round(Math.min(2.3, p.t / LINE_AT) * 100));
    return (slot[i] = m.pos.length / 3 - 1);
  };
  for (let r = 0; r + 1 < V.length; r++)
    for (let c = 0; c + 1 < n; c++) {
      const i = r * n + c;
      if (Math.max(pts[i]!.h, pts[i + 1]!.h, pts[i + n]!.h, pts[i + n + 1]!.h) < 0.02) continue;
      const [p, q, s, o] = [vertex(i), vertex(i + n), vertex(i + n + 1), vertex(i + 1)];
      m.idx.push(p, q, s, p, s, o);
    }
}

const FENCE_LO = 0.4;
const FENCE_HI = 0.6;
/** B7: a fence: one post, two rails to every side where a fence or a full block stands; alone it keeps a short rail left and right. */
function fenceQuads(m: MeshArrays, x: number, y: number, z: number, to: (dx: number, dz: number) => boolean, t: LookTable, ci: number, tone: number): void {
  boxQuads(m, x, y, z, [FENCE_LO, 0, FENCE_LO], [FENCE_HI, 1, FENCE_HI], t, ci, tone);
  const ways = UPHILL.filter(([a, b]) => to(a, b));
  for (const [a, b] of ways.length ? ways : ([[1, 0], [-1, 0]] as const))
    for (const y0 of [0.28, 0.64]) {
      const lo = [a < 0 ? 0 : a > 0 ? FENCE_HI : 0.44, y0, b < 0 ? 0 : b > 0 ? FENCE_HI : 0.44];
      const hi = [a > 0 ? 1 : a < 0 ? FENCE_LO : 0.56, y0 + 0.16, b > 0 ? 1 : b < 0 ? FENCE_LO : 0.56];
      boxQuads(m, x, y, z, lo, hi, t, ci, tone);
    }
}

// The corner reads cardinal neighbours only. A turned row must have a matching
// return on the other side, so two isolated pieces never both become corners.
export const UPHILL = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const;
const EAVES = 0.04;

export function roofProfile(facing: number, neighbour: (a: number, b: number) => number) {
  const [dx, dz] = UPHILL[facing]!;
  let turn = 0;
  let sx = 0;
  let sz = 0;
  for (const sign of [1, -1]) {
    const cross = neighbour(sign * dx, sign * dz);
    if (cross < 0 || (cross & 1) === (facing & 1)) continue;
    const [a, b] = UPHILL[cross]!;
    if (neighbour(sign * a, sign * b) !== facing) continue;
    turn = sign;
    sx = a;
    sz = b;
    break;
  }
  const along = (u: number, v: number, a: number, b: number) => 0.5 + (u - 0.5) * a + (v - 0.5) * b;
  const high = (u: number, v: number): number => {
    const h = along(u, v, dx, dz);
    if (!turn) return h;
    const k = along(u, v, sx, sz);
    return turn > 0 ? Math.min(h, k) : Math.max(h, k);
  };
  const height = (u: number, v: number) => EAVES + (1 - EAVES) * high(u, v);
  return { turn, dx, dz, sx, sz, along, high, height };
}

function roofQuads(m: MeshArrays, x: number, y: number, z: number, facing: number, t: LookTable, ci: number,
  tone: number, get: (x: number, y: number, z: number) => number): void {
  const row = t.atlasRow?.[ci / 6] ?? 0;

  const neighbour = (a: number, b: number): number => {
    const id = get(x + a, y, z + b);
    return t.roof?.[id] ? t.stair[id]! : -1;
  };
  const { turn, dx, dz, sx, sz, along, high, height } = roofProfile(facing, neighbour);
  const vertex = (u: number, h: number, v: number, nx: number, ny: number, nz: number, a: number, b: number): void => {
    m.pos.push(x + u, y + h, z + v);
    m.nrm.push(nx, ny, nz);
    const top = ny > 0;
    if (t.atlasRow) atlasUv(m, row, !!row && !top, a, b); // the tile wraps: the slope's rows run on by themselves
    else m.uv.push(0.01 + a * 0.48, b);
    const shade = tone * (ny < 0 ? 0.55 : top ? 1 : 0.79);
    const c = top ? ci : ci + 3;
    if (row) m.col.push(shade, shade, shade);
    else m.col.push(t.col[c]! * shade, t.col[c + 1]! * shade, t.col[c + 2]! * shade);
  };

  // Both triangles share the hip or valley diagonal. Each has its own normal
  // and shingle grain, with the rounded edge always pointing to the eaves.
  const corners = FACES[2]!.c;
  const start = turn ? corners.findIndex(([u, , v]) => high(u, v) === (turn > 0 ? 1 : 0)) : 0;
  for (let i = 1; i <= 2; i++) {
    const tri = [corners[start]!, corners[(start + i) % 4]!, corners[(start + i + 1) % 4]!];
    const main = tri.every(([u, , v]) => high(u, v) === along(u, v, dx, dz));
    const a = main ? dx : sx;
    const b = main ? dz : sz;
    const ny = 1 / Math.hypot(1, 1 - EAVES);
    const k = ny * (EAVES - 1);
    const base = m.pos.length / 3;
    for (const [u, , v] of tri) vertex(u, height(u, v), v, a * k, ny, b * k, along(u, v, -b, a), along(u, v, a, b));
    m.idx.push(base, base + 1, base + 2);
  }
  for (const f of FACES) {
    const [a, b, c] = f.n;
    if (b > 0) continue;
    const base = m.pos.length / 3;
    for (const [u, top, v] of f.c) {
      const h = top ? height(u, v) : 0;
      vertex(u, h, v, a, b, c, a ? v : u, b ? v : h);
    }
    m.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
}

/** LAND GROUND 26 DEC: what the shader needs to lay soft lips on the four vertices of a top face: which of the eight neighbours lie over this
 *  cell (bits, order BANK_AROUND), the kind that does (low half) with the sides that drop (n, w, e, s in the high half), and 1 for bare earth.
 *  The third byte, the shade of the corner, is the caller's. */
function groundMark(x: number, y: number, z: number, id: number, t: LookTable, get: (x: number, y: number, z: number) => number, opaque: (i: number) => boolean, drop: (i: number) => boolean): [number, number, number] {
  const lay = t.lay!;
  const own = lay[id]!;
  const near = BANK_AROUND.map(([dx, dz]) => { const n = get(x + dx, y, z + dz); return lay[n]! > own && lay[n]! >= LAY_HEATH && !opaque(get(x + dx, y + 1, z + dz)) ? lay[n]! : 0; });
  const top = own ? Math.max(...near) : 0;
  const over = top ? near.reduce((m, l, i) => (l === top ? m | (1 << i) : m), 0) : 0;
  const open = [1, 3, 4, 6].reduce((m, i, b) => (drop(get(x + BANK_AROUND[i]![0], y, z + BANK_AROUND[i]![1])) ? m | (1 << b) : m), 0);
  return [over, top | (open << 4), own === LAY_EARTH ? 1 : 0];
}

/** The faces of the slab's chunk in world coordinates: `solid` = every block (stairs too), `lava` = the lava, `glass` = the see-through
 * glass blocks (SH4: a glass face is skipped against an opaque block or the SAME glass kind, so a wall of one colour is one clear pane;
 * glass never hides nor shades (AO) the faces behind it). */
export function meshSlab(s: ChunkSlab, t: LookTable): { solid: MeshArrays; lava: MeshArrays; glass: MeshArrays } {
  const out = { solid: empty(), lava: empty(), glass: empty() };
  const see = t.glass;
  const x0 = s.cx * CHUNK_W;
  const z0 = s.cz * CHUNK_W;
  const cells = s.cells;
  const h = s.h;
  /** The grid's getCell over the slab: bedrock below y 0, air above (the border holds the window's air already). */
  const get = (x: number, y: number, z: number): number => (y < 0 ? BEDROCK : y >= h ? AIR : cells[(y * SLAB_W + (z - z0 + 1)) * SLAB_W + (x - x0 + 1)]!);
  const form = t.form;
  const join = t.join;
  const opaque = (idx: number): boolean => t.solid[idx] === 1 && t.stair[idx]! < 0 && (see === undefined || see[idx] !== 1) && join?.[idx] !== JOIN_HEDGE && (form === undefined || form[idx] === 0);
  const ctx = { t, get, opaque };
  const occ = (x: number, y: number, z: number): number => {
    const i = get(x, y, z);
    return opaque(i) || join?.[i] === JOIN_HEDGE || (form?.[i] === FORM_MODEL && !t.models?.[i]?.open?.turns) ? 1 : 0; // a joined hedge is not a full cube, but its foot still shades the ground
  };
  /** Water with this over it gets its sloping bank (open water, or a step in the bed). */
  const banked = (over: number): boolean => over === AIR || over === WATER;
  /** A top's rim beside this cell is a drop (ground beside still water is not: it slopes on into it). */
  const drop = (i: number, ground: number): boolean => t.solid[i] !== 1 && !(ground > 0 && i === WATER);
  for (let y = s.from ?? 0; y < h; y++)
    for (let z = z0; z < z0 + CHUNK_W; z++)
      for (let x = x0; x < x0 + CHUNK_W; x++) {
        const id = get(x, y, z);
        // W6: pond water is drawn by water3d.ts (WT1 shared look); the faces round it are made like faces to air.
        if (id === AIR) continue;
        if (id === WATER) {
          const over = get(x, y + 1, z);
          if (t.ground && banked(over)) bankQuads(out.solid, over === WATER, x, y, z, t, get, opaque);
          continue;
        }
        const isLava = id === LAVA;
        const isGlass = see !== undefined && see[id] === 1;
        const m = isLava ? out.lava : isGlass ? out.glass : out.solid;
        const ci = id * 6;
        // Height reads (heightReads.ts): each level a little lighter, a small tone jitter per block.
        const j = toneJitter(x, y, z) * levelTone(y);
        const facing = isLava ? -1 : t.stair[id]!;
        const shaped = form?.[id] ?? 0;
        if (shaped === FORM_FIND && t.solid[get(x, y + 1, z)] !== 1) continue;
        if (shaped === FORM_FENCE) {
          fenceQuads(m, x, y, z, (a, b) => { const n = get(x + a, y, z + b); return n === id || opaque(n); }, t, ci, j);
          continue;
        }
        if (shaped === FORM_MODEL) {
          if (FACES.every((f) => opaque(get(x + f.n[0], y + f.n[1], z + f.n[2])))) continue;
          const pair = t.models![id]!;
          const model = t.solid[get(x, y + 1, z)] === 1 ? pair.capped : pair.open;
          if (model) {
            // a flat thing stands in line with the wall it is part of
            const line = (a: number, b: number): number => { const n = get(x + a, y, z + b); return n === id || opaque(n) ? 1 : 0; };
            modelQuads(m, x, y, z, model, t.atlasRow?.[id] ?? 0, j, model.turns && line(0, 1) + line(0, -1) > line(1, 0) + line(-1, 0), t.sides?.[id]);
            continue;
          }
        }
        if (shaped === FORM_SLAB || shaped === FORM_POST) {
          if (shaped === FORM_SLAB) boxQuads(m, x, y, z, [0, 0, 0], [1, 0.5, 1], t, ci, j);
          else boxQuads(m, x, y, z, [POST_LO, 0, POST_LO], [POST_HI, 1, POST_HI], t, ci, j);
          continue;
        }
        if (facing >= 0) {
          if (t.roof?.[id]) {
            roofQuads(m, x, y, z, facing, t, ci, j, get);
            if (join) roofTrim(m, x, y, z, id, facing, j, ctx);
          } else stairQuads(m, x, y, z, facing, t, ci, j);
          continue;
        }
        const joins = join?.[id] ?? 0;
        if (joins === JOIN_GLASS) {
          glassJoin(out, x, y, z, id, j, ctx);
          continue;
        }
        if (joins === JOIN_HEDGE) {
          hedgeJoin(m, x, y, z, id, j, ctx);
          continue;
        }
        const row = t.atlasRow?.[id] ?? 0;
        const ground = t.ground?.[id] ?? 0;
        if (joins === JOIN_PATH) pathKerb(m, x, y, z, id, j, ctx);
        const capped = opaque(get(x, y + 1, z));
        const lavaTop = isLava && get(x, y + 1, z) !== LAVA ? LAVA_TOP : 1;
        // NO COPIES: which of the block's own faces shows here, turned so its pattern runs on
        const own = row !== 0 && t.sides !== undefined;
        const edged = own && t.frame![id * FRAME_N]! > 0;
        for (const [fi, f] of FACES.entries()) {
          const nb = get(x + f.n[0], y + f.n[1], z + f.n[2]);
          if (isLava ? nb !== AIR : opaque(nb) || (isGlass && nb === id)) continue;
          // behind a sloping bank the cube's own side is never seen; left in, it threw a ragged shadow on the slope
          if (ground > 0 && f.n[1] === 0 && nb === WATER && banked(get(x + f.n[0], y + 1, z + f.n[2]))) continue;
          const ax = f.n[0] !== 0 ? 0 : f.n[1] !== 0 ? 1 : 2;
          const t1 = ax === 0 ? 2 : 0;
          const t2 = ax === 1 ? 2 : 1;
          const base = m.pos.length / 3;
          const ao: number[] = [];
          const framed = edged && f.n[1] !== -1; // nobody sees the underside
          const upright = f.n[1] === 0;
          const under = ground > 0 && nb === WATER; // the bed: the water gives it its depth, no corner shade (that read as a dark chessboard)
          const fringed = upright && !capped && (id === GRASS || ground === GROUND_TURF); // turf hangs over the earth
          const earth = ground >= GROUND_EARTH && upright && !fringed;
          const sandy = under && f.n[1] === 1; // every bed is one sand: the banks run down to it in that colour
          const list = own ? (upright ? t.sides![id] : f.n[1] === 1 ? t.tops![id] : null) : null;
          const tileNo = !list ? row * 2 + (f.n[1] === 1 ? 0 : 1)
            : list[!upright ? (((x + z) % list.length) + list.length) % list.length : t.stream![id] ? streamPick(get(x, y + 1, z) === id, get(x, y - 1, z) === id) : sidePick(list.length, x, y, z, fi)]!;
          const turned = own && f.n[1] === 1 && t.turnTop![id] === 1;
          const faceUv = (a: number, b: number): void =>
            tileUv(m, tileNo, (upright && LEFTWARD[fi]) || (turned && (x & 1) === 1) ? 1 - a : a, turned && (z & 1) === 1 ? 1 - b : b);
          const sh: number[] = [];
          const mark = t.lay && ground > 0 && !under && f.n[1] !== -1 && !isLava ? (upright ? [fringed ? MARK_HEM : MARK_EARTH, fringed ? t.lay[id]! : 0, 0] : groundMark(x, y, z, id, t, get, opaque, (i) => drop(i, ground))) : null;
          for (const c of f.c) {
            if (!framed && !earth) {
              m.pos.push(x + c[0], y + (c[1] === 1 ? lavaTop : 0), z + c[2]);
              m.nrm.push(f.n[0], f.n[1], f.n[2]);
            }
            const grassSide = f.n[1] === 0 && ((id === GRASS && t.sideTile[id] === 1) || (fringed && ground > 0));
            const tile = grassSide || row !== 0;
            // Dock planks (first painted row) face north like the unturned landing and room boards.
            if (sandy) atlasUv(m, 0, false, 0.5, 0.5);
            else if (framed || earth) { /* framedFace and earthSide place their own points */ }
            else if (own && row !== 1) faceUv(c[t1]!, c[t2]!);
            else if (row === 1 && f.n[1] === 1) atlasUv(m, row, false, c[0], 1 - c[2]);
            else if (t.atlasRow && !isLava) atlasUv(m, row, grassSide || (row !== 0 && f.n[1] !== 1), c[t1]!, c[t2]!);
            else m.uv.push((grassSide ? 0.51 : 0.01) + c[t1]! * 0.48, c[t2]!);
            // Occlusion from the three blocks around this corner in the layer the face looks into.
            const o = [x + f.n[0], y + f.n[1], z + f.n[2]];
            const s1 = [...o];
            const s2 = [...o];
            s1[t1] = s1[t1]! + (c[t1]! * 2 - 1);
            s2[t2] = s2[t2]! + (c[t2]! * 2 - 1);
            const k = [...s1];
            k[t2] = k[t2]! + (c[t2]! * 2 - 1);
            const a1 = occ(s1[0]!, s1[1]!, s1[2]!);
            const a2 = occ(s2[0]!, s2[1]!, s2[2]!);
            // SH4: glass takes no occlusion and no lip (a clear, even tint).
            const n = isLava || isGlass ? 0 : a1 && a2 ? 3 : a1 + a2 + occ(k[0]!, k[1]!, k[2]!);
            ao.push(n);
            const co = f.n[1] === 1 ? ci : ci + 3;
            const r0 = sandy ? t.bank![3]! : tile ? 1 : t.col[co]!;
            const r1 = sandy ? t.bank![4]! : tile ? 1 : t.col[co + 1]!;
            const r2 = sandy ? t.bank![5]! : tile ? 1 : t.col[co + 2]!;
            // Dark lip on every drop edge: the top of an exposed side face, and the rim of a top face that has air beside it.
            let lip = 1;
            if (!isLava && !isGlass && !under) {
              if (f.n[1] === 0 && c[1] === 1 && !capped) lip = DROP_LIP.side;
              else if (f.n[1] === 1 && (drop(get(x + (c[0] * 2 - 1), y, z), ground) || drop(get(x, y, z + (c[2] * 2 - 1)), ground))) lip = DROP_LIP.top;
            }
            const shade = (under ? 1 : AO[n]!) * j * lip * (f.n[1] === -1 ? 0.6 : 1) * (own ? drift(x + c[0], y + c[1], z + c[2]) : 1) * (fringed && ground ? EARTH_LIFT : 1);
            if (framed || earth) { sh.push(shade); continue; }
            m.col.push(r0 * shade, r1 * shade, r2 * shade);
            if (mark) (m.mark ??= []).push(m.pos.length / 3 - 1, mark[0]!, mark[1]!, Math.min(255, Math.round((fringed ? shade / EARTH_LIFT : shade) * 127)), mark[0] === MARK_HEM && upright ? c[1] * 255 : mark[2]!);
          }
          if (framed) {
            framedFace(m, x, y, z, fi, id, t, sh, faceUv, get, f.n[1] === 0 ? CHEEK_SIDE : CHEEK_TOP);
            continue;
          }
          if (earth) {
            earthSide(m, x, y, z, fi, sh);
            continue;
          }
          // Split the quad along the brighter diagonal (no dark streaks across a lit face).
          if (ao[0]! + ao[2]! > ao[1]! + ao[3]!) m.idx.push(base + 1, base + 2, base + 3, base + 1, base + 3, base);
          else m.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
        }
      }
  return out;
}

const q16 = (v: number): number => Math.max(0, Math.min(65535, Math.round(v * 65535)));

/** Packs one vertex list relative to the chunk origin (ox, oz); `uvScale` scales the uvs (lava 0.5), `color` keeps the colours. */
export function packMesh(a: MeshArrays, ox: number, oz: number, uvScale: number, color: boolean): PackedMesh | null {
  if (a.idx.length === 0) return null;
  const n = a.pos.length / 3;
  const pos = new Uint16Array(n * 3);
  for (let i = 0; i < n; i++) {
    pos[i * 3] = Math.round((a.pos[i * 3]! - ox) * POS_Q);
    pos[i * 3 + 1] = Math.round(a.pos[i * 3 + 1]! * POS_Q);
    pos[i * 3 + 2] = Math.round((a.pos[i * 3 + 2]! - oz) * POS_Q);
  }
  const nrm = new Int8Array(n * 3);
  for (let i = 0; i < n * 3; i++) nrm[i] = a.nrm[i]! * 127;
  let col: Uint16Array | null = null;
  if (color) {
    col = new Uint16Array(n * 3);
    for (let i = 0; i < n * 3; i++) col[i] = q16(a.col[i]! / COL_MAX);
  }
  const uv = new Uint16Array(n * 2);
  for (let i = 0; i < n * 2; i++) uv[i] = q16(a.uv[i]! * uvScale);
  const mark = color ? new Uint8Array(n * 4) : null;
  if (mark && a.mark) for (let i = 0; i < a.mark.length; i += 5) mark.set(a.mark.slice(i + 1, i + 5), a.mark[i]! * 4);
  const idx = n > 65535 ? Uint32Array.from(a.idx) : Uint16Array.from(a.idx);
  return { pos, nrm, col, uv, mark, idx };
}

/** One chunk, meshed and packed (the same call on the main thread and in the worker). */
export function buildPacked(s: ChunkSlab, t: LookTable): PackedChunk {
  const m = meshSlab(s, t);
  const ox = s.cx * CHUNK_W;
  const oz = s.cz * CHUNK_W;
  return { solid: packMesh(m.solid, ox, oz, 1, true), lava: packMesh(m.lava, ox, oz, 0.5, false), glass: packMesh(m.glass, ox, oz, 1, true) };
}

/** The buffers of a packed chunk (to transfer them out of the worker). */
export function packedBuffers(p: PackedChunk): ArrayBuffer[] {
  const out: ArrayBuffer[] = [];
  for (const m of [p.solid, p.lava, p.glass]) if (m) for (const a of [m.pos, m.nrm, m.col, m.uv, m.mark, m.idx]) if (a) out.push(a.buffer as ArrayBuffer);
  return out;
}

// ---------- The worker protocol (pure: realmMeshWorker.ts is only the postMessage glue, tested here) ----------
export type ToWorker =
  | { t: 'look'; view: number; table: LookTable }
  | { t: 'mesh'; view: number; k: number; seq: number; slab: ChunkSlab }
  | { t: 'drop'; view: number };
export interface FromWorker {
  t: 'done';
  view: number;
  k: number;
  seq: number;
  chunk: PackedChunk;
  ms: number;
}

/** The worker's state: the look table per chunk view. */
export function meshWorkerState(): Map<number, LookTable> {
  return new Map();
}

/** Handles one message; a mesh job answers with the packed chunk (and the buffers to transfer). */
export function handleMeshMessage(tables: Map<number, LookTable>, msg: ToWorker, now: () => number): { reply: FromWorker; transfer: ArrayBuffer[] } | null {
  if (msg.t === 'look') {
    tables.set(msg.view, msg.table);
    return null;
  }
  if (msg.t === 'drop') {
    tables.delete(msg.view);
    return null;
  }
  const table = tables.get(msg.view);
  if (!table) return null;
  const t0 = now();
  const chunk = buildPacked(msg.slab, table);
  return { reply: { t: 'done', view: msg.view, k: msg.k, seq: msg.seq, chunk, ms: now() - t0 }, transfer: packedBuffers(chunk) };
}
