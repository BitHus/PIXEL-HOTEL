// REALM GRID (B1 S1, docs/PLAN-REALM-B1.md 1-2): the decoded block realm as plain data. Cells hold palette indices (0 = air); the
// palette is the realm's own, append-only list of kinds: the fixed base kinds first (REALM_BASE_PALETTE), then blocks.json ids
// ("<id>", stairs "<id>@<0-3>"). The grid always spans the full REALM_MAX x REALM_H x REALM_MAX footprint; only the centred window of
// `size` columns is playable: outside it every read is air (and below y 0 bedrock, so no bottom faces are drawn).
import { REALM_H, REALM_MAX } from '../config/realm.ts';

/** The base kinds, always the first palette entries in this order (gen 1 terrain uses only these). */
export const REALM_BASE_PALETTE: readonly string[] = ['air', 'bedrock', 't:stone', 't:dirt', 'grass', 'lava'];
export const R_AIR = 0;
export const R_BEDROCK = 1;
export const R_STONE = 2;
export const R_DIRT = 3;
export const R_GRASS = 4;
export const R_LAVA = 5;
/** W6 POND: the realm-only water kind. A FIXED index outside every palette (a palette stops at 255 entries) and never saved: the codec's
 * base (pond.ts pondBaseChunk) holds it, so a diff never names it. kindOf says 'water'. */
export const R_WATER = 255;

/** Kind flags per palette index. */
export const KIND_SOLID = 1;
export const KIND_LAVA = 2;
export const KIND_UNBREAKABLE = 4;
/** W6: pond water (not solid, never stood in, never filled). */
export const KIND_WATER = 8;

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

/** The playable window of a land of `size` columns, centred in the REALM_MAX footprint (x1, z1 exclusive). */
export function realmWindow(size: number): { x0: number; z0: number; x1: number; z1: number } {
  const s = Math.max(1, Math.min(REALM_MAX, Math.floor(size)));
  const x0 = Math.floor((REALM_MAX - s) / 2);
  return { x0, z0: x0, x1: x0 + s, z1: x0 + s };
}

/** The flags of a kind: air none, lava liquid, bedrock solid and unbreakable, everything else solid. */
export function kindFlags(kind: string): number {
  if (kind === 'air') return 0;
  if (kind === 'lava') return KIND_LAVA;
  if (kind === 'water') return KIND_WATER;
  if (kind === 'bedrock') return KIND_SOLID | KIND_UNBREAKABLE;
  return KIND_SOLID;
}

/** An all-air grid (the codec fills it with terrain). */
export function newGrid(gen: number, seed: number, size: number, palette: string[] = [...REALM_BASE_PALETTE]): RealmGrid {
  const win = realmWindow(size);
  const flags = new Uint8Array(256);
  palette.forEach((k, i) => {
    flags[i] = kindFlags(k);
  });
  flags[R_WATER] = KIND_WATER;
  return { gen, seed, w: REALM_MAX, h: REALM_H, d: REALM_MAX, size: win.x1 - win.x0, x0: win.x0, z0: win.z0, cells: new Uint8Array(REALM_MAX * REALM_H * REALM_MAX), palette, flags };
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
