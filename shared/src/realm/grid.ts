// REALM GRID (B1 S1, docs/PLAN-REALM-B1.md 1-2): the decoded block realm as plain data. Cells hold palette indices (0 = air); the
// palette is the realm's own, append-only list of kinds: the fixed base kinds first (REALM_BASE_PALETTE), then blocks.json ids
// ("<id>", stairs "<id>@<0-3>"). The grid always spans the full REALM_MAX x REALM_H x REALM_MAX footprint; only the centred window of
// `size` columns is playable: outside it every read is air (and below y 0 bedrock, so no bottom faces are drawn).
import { getBlockType, isBlockId } from '../blockTypes.ts';
import { isWildFindId } from '../wildFindTypes.ts';
import { WORLD_LOCK_ID } from '../config/worlds.ts';
import { REALM_GEN_PLATE, REALM_H, REALM_ISLAND_H, REALM_ISLAND_W, REALM_MAX, REALM_PLATE_MAX } from '../config/realm.ts';

/** The base kinds, always the first palette entries in this order (gen 1 terrain uses only these). */
export const REALM_BASE_PALETTE: readonly string[] = ['air', 'bedrock', 't:stone', 't:dirt', 'grass', 'lava'];
export const R_AIR = 0;
export const R_BEDROCK = 1;
export const R_STONE = 2;
export const R_DIRT = 3;
export const R_GRASS = 4;
export const R_LAVA = 5;
/** GEN 2 (shared/src/realm/gen2/): its base palette = the gen 1 kinds, then these terrain kinds in this fixed order (indices 6..16).
 * Aliases (kinds.ts realmBlockId) break as cheap common blocks: sand, path, tilled, moss, heath = dirt; fence = planks; cobble = stone. */
export const REALM_GEN2_KINDS: readonly string[] = ['t:sand', 't:path', 't:tilled', 't:fence', 't:cobble', 't:planks', 't:thatch', 't:brick', 't:clay', 't:moss', 't:heath'];
export const R2_SAND = 6;
export const R2_PATH = 7;
export const R2_TILLED = 8;
export const R2_FENCE = 9;
export const R2_COBBLE = 10;
export const R2_PLANKS = 11;
export const R2_THATCH = 12;
export const R2_BRICK = 13;
export const R2_CLAY = 14;
export const R2_MOSS = 15;
export const R2_HEATH = 16;
/** GEN 4 (gen4/world.ts, the wild worlds): the gen 2 base palette plus two terrain kinds for the marsh's old tree. */
export const REALM_GEN4_KINDS: readonly string[] = ['t:oak_log', 't:hedge_block'];
export const R4_LOG = 17;
export const R4_HEDGE = 18;
/** W6 POND: the realm-only water kind. A FIXED index outside every palette (a palette stops at 255 entries) and never saved: the codec's
 * base (pond.ts pondBaseChunk) holds it, so a diff never names it. kindOf says 'water'. */
export const R_WATER = 255;

/** Kind flags per palette index. */
export const KIND_SOLID = 1;
export const KIND_LAVA = 2;
export const KIND_UNBREAKABLE = 4;
/** W6: pond water (not solid, never stood in, never filled). */
export const KIND_WATER = 8;
/** SPLICE TREE S4: a POST (a pillar): solid, but nothing stands on it (walk.ts standable / supported). */
export const KIND_NO_STAND = 16;

export interface RealmCell {
  x: number;
  y: number;
  z: number;
}

export interface RealmGrid {
  gen: number;
  seed: number;
  /** The full footprint (REALM_MAX, REALM_H, REALM_MAX). */
  w: number;
  h: number;
  d: number;
  /** The playable window: `size` columns per side from (x0, z0). */
  size: number;
  x0: number;
  z0: number;
  /** Palette index per cell, at (y * d + z) * w + x. */
  cells: Uint8Array;
  /** The realm's palette (the same array as the saved realm's, append-only). */
  palette: string[];
  /** Kind flags per palette index (KIND_*). */
  flags: Uint8Array;
}

/** The gen 2 base palette: the gen 1 kinds, then REALM_GEN2_KINDS. */
export const REALM_BASE_PALETTE_2: readonly string[] = [...REALM_BASE_PALETTE, ...REALM_GEN2_KINDS];
/** The gen 4 base palette: the gen 2 one, then REALM_GEN4_KINDS. */
export const REALM_BASE_PALETTE_4: readonly string[] = [...REALM_BASE_PALETTE_2, ...REALM_GEN4_KINDS];
/**
 * True for the generators that build a whole island-sized World2 (worldOf): gen 2 the HOME island, gen 4 a WILD world. Terrain, codec, trees,
 * plots and water ask this. What belongs to your own land only (landmarks, lanterns, forage, daily and wild finds, land jobs, the Today card,
 * naturalLand, granite veins, the first wild seed) keeps asking gen === 2.
 */
export const islandGen = (gen: number | undefined): boolean => gen === 2 || gen === 4;
/** The base palette a generator's terrain uses (a saved realm's palette starts with it). */
export const basePaletteOf = (gen: number): readonly string[] => (gen === 4 ? REALM_BASE_PALETTE_4 : gen === 2 ? REALM_BASE_PALETTE_2 : REALM_BASE_PALETTE);
/** The footprint (columns along x and z) of a generator: gen 1 the REALM_MAX square, gen 2 and 4 the island, gen 3 (the plate) REALM_PLATE_MAX. */
export const footprintOf = (gen: number): { w: number; d: number } =>
  islandGen(gen) ? { w: REALM_ISLAND_W, d: REALM_ISLAND_H } : gen === REALM_GEN_PLATE ? { w: REALM_PLATE_MAX, d: REALM_PLATE_MAX } : { w: REALM_MAX, d: REALM_MAX };

/** The playable window of a land of `size` columns, centred in the footprint (default gen 1's REALM_MAX; x1, z1 exclusive). */
export function realmWindow(size: number, foot: { w: number; d: number } = { w: REALM_MAX, d: REALM_MAX }): { x0: number; z0: number; x1: number; z1: number } {
  const s = Math.max(1, Math.min(foot.w, foot.d, Math.floor(size)));
  const x0 = Math.floor((foot.w - s) / 2);
  const z0 = Math.floor((foot.d - s) / 2);
  return { x0, z0, x1: x0 + s, z1: z0 + s };
}

/** The flags of a kind: air none, lava liquid, bedrock and a world's lock solid and unbreakable, everything else solid. */
export function kindFlags(kind: string): number {
  if (kind === 'air') return 0;
  if (kind === 'lava') return KIND_LAVA;
  if (kind === 'water') return KIND_WATER;
  if (kind === 'bedrock' || kind === WORLD_LOCK_ID) return KIND_SOLID | KIND_UNBREAKABLE;
  if (!kind.startsWith('t:') && !kind.includes('@') && isBlockId(kind) && getBlockType(kind).shape === 'post') return KIND_SOLID | KIND_NO_STAND; // S4
  if (!kind.startsWith('t:') && !kind.includes('@') && isWildFindId(kind)) return KIND_SOLID | KIND_NO_STAND; // BIG-LAND-4: a placed find (kinds.ts isFindKind)
  return KIND_SOLID;
}

/** An all-air grid (the codec fills it with terrain). */
export function newGrid(gen: number, seed: number, size: number, palette: string[] = [...basePaletteOf(gen)]): RealmGrid {
  const foot = footprintOf(gen);
  const win = realmWindow(size, foot);
  const flags = new Uint8Array(256);
  palette.forEach((k, i) => {
    flags[i] = kindFlags(k);
  });
  flags[R_WATER] = KIND_WATER;
  return { gen, seed, w: foot.w, h: REALM_H, d: foot.d, size: win.x1 - win.x0, x0: win.x0, z0: win.z0, cells: new Uint8Array(foot.w * REALM_H * foot.d), palette, flags };
}

/** S4: the most kinds one land's palette holds (indices 0..R_WATER - 1; R_WATER is the pond's fixed index). */
export const REALM_PALETTE_MAX = R_WATER;

/** S4: true when `kind` is NEW to this grid's palette and the palette is full (placeRealmBlock refuses it with 'palette_full'). */
export function realmPaletteFull(g: RealmGrid, kind: string): boolean {
  return g.palette.length >= REALM_PALETTE_MAX && !g.palette.includes(kind);
}

/** The palette index of a kind in this grid, appended (with its flags) when new. */
export function kindIndex(g: RealmGrid, kind: string): number {
  let i = g.palette.indexOf(kind);
  if (i < 0) {
    if (g.palette.length >= R_WATER) throw new Error('realm palette full');
    i = g.palette.push(kind) - 1;
  }
  g.flags[i] = kindFlags(kind);
  return i;
}

/** Inside the playable window and the height. */
export function inside(g: RealmGrid, x: number, y: number, z: number): boolean {
  return y >= 0 && y < g.h && x >= g.x0 && z >= g.z0 && x < g.x0 + g.size && z < g.z0 + g.size;
}

/** The palette index at a cell: air outside the window and above, bedrock below y 0. */
export function getCell(g: RealmGrid, x: number, y: number, z: number): number {
  if (y < 0) return R_BEDROCK;
  if (!inside(g, x, y, z)) return R_AIR;
  return g.cells[(y * g.d + z) * g.w + x]!;
}

/** Sets a cell inside the window (outside: ignored). */
export function setCell(g: RealmGrid, x: number, y: number, z: number, idx: number): void {
  if (inside(g, x, y, z)) g.cells[(y * g.d + z) * g.w + x] = idx;
}

/** The kind name at a cell (palette string). */
export function kindOf(g: RealmGrid, x: number, y: number, z: number): string {
  const i = getCell(g, x, y, z);
  return i === R_WATER ? 'water' : (g.palette[i] ?? 'air');
}

export const solidIdx = (g: RealmGrid, idx: number): boolean => (g.flags[idx]! & KIND_SOLID) !== 0;
export const isSolid = (g: RealmGrid, x: number, y: number, z: number): boolean => solidIdx(g, getCell(g, x, y, z));
/** S4: a solid block something can STAND on (not a post). */
export const isStandTop = (g: RealmGrid, x: number, y: number, z: number): boolean => (g.flags[getCell(g, x, y, z)]! & (KIND_SOLID | KIND_NO_STAND)) === KIND_SOLID;
export const isLava = (g: RealmGrid, x: number, y: number, z: number): boolean => (g.flags[getCell(g, x, y, z)]! & KIND_LAVA) !== 0;
/** W6: pond water at a cell (named so it never clashes with lakeLayout's isWater). */
export const isRealmWater = (g: RealmGrid, x: number, y: number, z: number): boolean => getCell(g, x, y, z) === R_WATER;

/** A block the fist can break: solid, not bedrock (unbreakable) and never the bottom layer y 0. */
export function breakable(g: RealmGrid, x: number, y: number, z: number): boolean {
  const idx = getCell(g, x, y, z);
  return y > 0 && inside(g, x, y, z) && solidIdx(g, idx) && (g.flags[idx]! & KIND_UNBREAKABLE) === 0;
}

/** The highest solid block in a column (-1 = none). */
export function topSolid(g: RealmGrid, x: number, z: number): number {
  for (let y = g.h - 1; y >= 0; y--) if (isSolid(g, x, y, z)) return y;
  return -1;
}
