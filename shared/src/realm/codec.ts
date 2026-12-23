// REALM CODEC (B1 S1, docs/PLAN-REALM-B1.md 1): a saved realm keeps only its DIFF against the seeded base terrain, per chunk
// ("cx,cz" -> a short run-length string); an untouched chunk has no entry. Format, one token per run, in the order
// (y * CHUNK + lz) * CHUNK + lx: "." = same as the base, a letter A-Z a-z = palette index 0..51, "_" + 2 base-36 digits = index 52+;
// a decimal count follows when the run is 2 or longer. Example ".120B5A" = 120 base cells, 5 x index 1, 1 x index 0.
import { REALM_CHUNK, REALM_GEN_PLATE, REALM_H, REALM_MAX, REALM_PLATE_START, REALM_START_SIZE } from '../config/realm.ts';
import { REALM_GEN_WORLD, REALM_WORLD_SIZE } from '../config/worlds.ts';
import { basePaletteOf, footprintOf, getCell, newGrid, R_AIR, R_WATER, setCell, type RealmGrid } from './grid.ts';
import { pondBaseChunk } from './pond.ts';

/** The terrain part of a saved realm (S2 adds plants, cracks, drops and spawn around it). */
export interface RealmTerrain {
  /** The generator version the base terrain comes from. */
  gen: number;
  seed: number;
  /** The window size (columns per side). */
  size: number;
  /** Append-only kinds; starts with REALM_BASE_PALETTE. */
  palette: string[];
  /** Diff vs the base per chunk "cx,cz"; absent = untouched. */
  chunks: Record<string, string>;
}

const SKIP = '.';
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
const CHUNK_CELLS = REALM_CHUNK * REALM_H * REALM_CHUNK;
/** The chunk columns of the full gen 1 footprint per side. */
export const REALM_CHUNKS_PER_SIDE = REALM_MAX / REALM_CHUNK;
/** The chunk columns of a generator's footprint (gen 1: 4 x 4, gen 2: the island, 6 x 6). */
export function chunksOf(gen: number): { nx: number; nz: number } {
  const f = footprintOf(gen);
  return { nx: Math.ceil(f.w / REALM_CHUNK), nz: Math.ceil(f.d / REALM_CHUNK) };
}
/** A new realm's window of a generator: gen 1 REALM_START_SIZE, gen 2 the whole island (the claim rules come later), gen 3 REALM_PLATE_START. */
export const startSizeOf = (gen: number): number =>
  gen === 2 ? Math.min(footprintOf(2).w, footprintOf(2).d) : gen === REALM_GEN_WORLD ? REALM_WORLD_SIZE : gen === REALM_GEN_PLATE ? REALM_PLATE_START : REALM_START_SIZE;

/** A fresh realm terrain: gen 1 (the frozen generator) unless one is given, an empty diff. NEW GAMES pass REALM_GEN (newPlayer.ts, the
 * SAVE 52 migration, a reset in saveRepair), so the switch only reaches realms made from then on. */
export function newRealmTerrain(seed: number, size?: number, gen = 1): RealmTerrain {
  return { gen, seed: seed >>> 0, size: size ?? startSizeOf(gen), palette: [...basePaletteOf(gen)], chunks: {} };
}

/** The palette index of a kind, appended when new. */
export function paletteIndex(realm: { palette: string[] }, kind: string): number {
  const i = realm.palette.indexOf(kind);
  return i >= 0 ? i : realm.palette.push(kind) - 1;
}

export const chunkKey = (cx: number, cz: number): string => `${cx},${cz}`;

function token(idx: number): string {
  if (idx < LETTERS.length) return LETTERS[idx]!;
  return `_${idx.toString(36).padStart(2, '0')}`;
}

/** The cells of chunk (cx, cz) of a grid, in the codec order. */
function chunkCells(g: RealmGrid, cx: number, cz: number): Uint8Array {
  const C = REALM_CHUNK;
  const out = new Uint8Array(CHUNK_CELLS);
  for (let y = 0; y < g.h; y++)
    for (let lz = 0; lz < C; lz++) {
      const row = (y * g.d + cz * C + lz) * g.w + cx * C;
      out.set(g.cells.subarray(row, row + C), (y * C + lz) * C);
    }
  return out;
}

/** The diff string of chunk (cx, cz) vs its base, or null when it equals the base (no entry). */
export function encodeChunk(g: RealmGrid, cx: number, cz: number, base: Uint8Array = pondBaseChunk(g.gen, g.seed, g.size, cx, cz)): string | null {
  const cells = chunkCells(g, cx, cz);
  // WG4: PLACED water (water where the base has none) is saved as air here and laid back from realm.water (decodeRealm), so no
  // chunk ever names R_WATER (it is outside every palette).
  for (let k = 0; k < CHUNK_CELLS; k++) if (cells[k] === R_WATER && base[k] !== R_WATER) cells[k] = R_AIR;
  let out = '';
  let changed = false;
  let i = 0;
  while (i < CHUNK_CELLS) {
    const same = cells[i] === base[i];
    let j = i + 1;
    if (same) while (j < CHUNK_CELLS && cells[j] === base[j]) j++;
    else {
      changed = true;
      while (j < CHUNK_CELLS && cells[j] === cells[i] && cells[j] !== base[j]) j++;
    }
    const n = j - i;
    out += (same ? SKIP : token(cells[i]!)) + (n > 1 ? String(n) : '');
    i = j;
  }
  return changed ? out : null;
}

/** The cells of a chunk from its diff string and its base. Throws on a damaged string. */
export function decodeChunk(s: string, base: Uint8Array, paletteSize = 256): Uint8Array {
  const out = new Uint8Array(base);
  let p = 0;
  let i = 0;
  while (p < s.length) {
    const ch = s[p]!;
    let idx: number;
    if (ch === SKIP) {
      idx = -1;
      p++;
    } else if (ch === '_') {
      idx = Number.parseInt(s.slice(p + 1, p + 3), 36);
      p += 3;
    } else {
      idx = LETTERS.indexOf(ch);
      p++;
    }
    if (Number.isNaN(idx) || idx < -1 || idx >= paletteSize) throw new Error(`bad realm chunk token at ${p}`);
    let q = p;
    while (q < s.length && s.charCodeAt(q) >= 48 && s.charCodeAt(q) <= 57) q++;
    const n = q > p ? Number(s.slice(p, q)) : 1;
    p = q;
    if (n < 1 || i + n > CHUNK_CELLS) throw new Error('bad realm chunk length');
    if (idx >= 0) out.fill(idx, i, i + n);
    i += n;
  }
  if (i !== CHUNK_CELLS) throw new Error('short realm chunk');
  return out;
}

/** Writes chunk cells (codec order) into the grid. */
function putChunk(g: RealmGrid, cx: number, cz: number, cells: Uint8Array): void {
  const C = REALM_CHUNK;
  for (let y = 0; y < g.h; y++)
    for (let lz = 0; lz < C; lz++) g.cells.set(cells.subarray((y * C + lz) * C, (y * C + lz + 1) * C), (y * g.d + cz * C + lz) * g.w + cx * C);
}

/** The playable grid of a saved realm: the base terrain (with the W6 pond laid in, pond.ts) everywhere plus each chunk's diff. Throws on damaged data. */
export function decodeRealm(realm: RealmTerrain & { water?: readonly string[] }): RealmGrid {
  const g = newGrid(realm.gen, realm.seed, realm.size, realm.palette);
  const { nx, nz } = chunksOf(realm.gen);
  for (let cz = 0; cz < nz; cz++)
    for (let cx = 0; cx < nx; cx++) {
      const base = pondBaseChunk(realm.gen, realm.seed, realm.size, cx, cz);
      const diff = realm.chunks[chunkKey(cx, cz)];
      putChunk(g, cx, cz, diff === undefined ? base : decodeChunk(diff, base, realm.palette.length));
    }
  layWater(g, realm.water ?? []);
  return g;
}

/**
 * WG4: lays PLACED water keys back into the grid (only into air: a key that is no cell, or a cell an older build filled, is skipped).
 * `only` = just the keys inside these chunks (the client's per-chunk sync after a pour or scoop). Returns how many cells it laid.
 */
export function layWater(g: RealmGrid, water: readonly string[], only?: readonly { cx: number; cz: number }[]): number {
  const keep = only ? new Set(only.map((c) => chunkKey(c.cx, c.cz))) : null;
  let n = 0;
  for (const k of water) {
    const p = typeof k === 'string' ? k.split(',').map(Number) : [];
    if (p.length !== 3 || !p.every(Number.isInteger)) continue;
    if (keep && !keep.has(chunkKey(Math.floor(p[0]! / REALM_CHUNK), Math.floor(p[2]! / REALM_CHUNK)))) continue;
    if (getCell(g, p[0]!, p[1]!, p[2]!) === R_AIR && p[1]! > 0) {
      setCell(g, p[0]!, p[1]!, p[2]!, R_WATER);
      n++;
    }
  }
  return n;
}

/** Re-encodes one chunk of the grid into the realm (an unchanged chunk loses its entry). */
export function storeChunk(realm: RealmTerrain, g: RealmGrid, cx: number, cz: number): void {
  const s = encodeChunk(g, cx, cz);
  const k = chunkKey(cx, cz);
  if (s === null) delete realm.chunks[k];
  else realm.chunks[k] = s;
}

/** The chunk (cx, cz) that holds block column (x, z). */
export function chunkOf(x: number, z: number): { cx: number; cz: number } {
  return { cx: Math.floor(x / REALM_CHUNK), cz: Math.floor(z / REALM_CHUNK) };
}
