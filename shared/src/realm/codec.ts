// REALM CODEC (B1 S1, docs/PLAN-REALM-B1.md 1): a saved realm keeps only its DIFF against the seeded base terrain, per chunk
// ("cx,cz" -> a short run-length string); an untouched chunk has no entry. Format, one token per run, in the order
// (y * CHUNK + lz) * CHUNK + lx: "." = same as the base, a letter A-Z a-z = palette index 0..51, "_" + 2 base-36 digits = index 52+;
// a decimal count follows when the run is 2 or longer. Example ".120B5A" = 120 base cells, 5 x index 1, 1 x index 0.
import { REALM_CHUNK, REALM_GEN, REALM_H, REALM_MAX, REALM_START_SIZE } from '../config/realm.ts';
import { newGrid, REALM_BASE_PALETTE, type RealmGrid } from './grid.ts';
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
/** The chunk columns of the full footprint per side. */
export const REALM_CHUNKS_PER_SIDE = REALM_MAX / REALM_CHUNK;

/** A fresh realm terrain: the current generator, an empty diff. */
export function newRealmTerrain(seed: number, size = REALM_START_SIZE): RealmTerrain {
  return { gen: REALM_GEN, seed: seed >>> 0, size, palette: [...REALM_BASE_PALETTE], chunks: {} };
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
export function decodeRealm(realm: RealmTerrain): RealmGrid {
  const g = newGrid(realm.gen, realm.seed, realm.size, realm.palette);
  for (let cz = 0; cz < REALM_CHUNKS_PER_SIDE; cz++)
    for (let cx = 0; cx < REALM_CHUNKS_PER_SIDE; cx++) {
      const base = pondBaseChunk(realm.gen, realm.seed, realm.size, cx, cz);
      const diff = realm.chunks[chunkKey(cx, cz)];
      putChunk(g, cx, cz, diff === undefined ? base : decodeChunk(diff, base, realm.palette.length));
    }
  return g;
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
