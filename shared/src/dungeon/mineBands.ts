// D12 MINE 2 (docs/PLAN-DEPTH-14DEC.md Mine M3 + M4; NOTES D12 MINE 2). Pure.
// - M3 DEEP BANDS: depths fall in bands (MINE_DEEP_BANDS); in a band a plain STONE node broken drops the band's building block
//   (marble, quartz, obsidian: the existing blocks.json ids) with the band's chance, instead of the stone's own filler drop. The roll is a
//   hash of the floor seed, depth and cell (no rng drawn, so every other roll of the run stays where it was). Never a gem.
// - M4 CRACKED WALL + VAULT: from VAULT_FROM_DEPTH a floor may have ONE notch in its bedrock wall: that bedrock cell becomes a cracked
//   STONE wall (VAULT_WALL_HITS hits) and the 2 x 2 bedrock behind it is the vault. Broken, the vault cells turn to floor and the
//   band's blocks lie inside (vaultLoot). Laid out with its OWN seeded rng after the floor is built, so nodes, ladder, mobs and finds
//   stay as they were.

import {
  CAVE_SALT_CHANCE,
  MINE_BANDS_ENABLED,
  MINE_DEEP_BANDS,
  VAULT_BLOCKS_MAX,
  VAULT_BLOCKS_MIN,
  VAULT_CHANCE,
  VAULT_FROM_DEPTH,
  VAULT_WALL_HITS,
} from '../config.ts';
import { getBlockType } from '../blockTypes.ts';
import { rngInt } from '../rng.ts';
import type { Rank, Rng } from '../types.ts';
import { floorRng } from './layoutCommon.ts';
import type { MineBlockId } from './mineBlocks.ts';
import type { DungeonRun } from './run.ts';

export type DeepBand = (typeof MINE_DEEP_BANDS)[number];

/** The band a depth lies in, or null (shallow depths, or the kill switch off). */
export function deepBandAt(depth: number, on: boolean = MINE_BANDS_ENABLED): DeepBand | null {
  if (!on) return null;
  return MINE_DEEP_BANDS.find((b) => depth >= b.from && depth <= b.to) ?? null;
}

/** A stable 0..1 number from the floor seed, depth and cell (pure; draws no rng). */
export function bandRoll(seed: number, depth: number, cell: number): number {
  let h = Math.imul((seed >>> 0) ^ 0x5bd1e995, 0x9e3779b1) ^ Math.imul(depth + 1, 0x85ebca6b) ^ Math.imul(cell + 7, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** The upper end of the band roll leaves all deep-building-block drops intact. */
export function caveSaltDrop(kind: MineBlockId, seed: number, depth: number, cell: number) {
  return kind === 'stone' && bandRoll(seed, depth, cell) >= 1 - CAVE_SALT_CHANCE
    ? { item: 'cave_salt' as const, qty: 1 } : null;
}

/** Both drawing and breaking inspect the standing stone. Never advertise salt on a special rock. */
export function caveSaltAt(run: DungeonRun, cell: number) {
  const d = run.dig;
  const kind = d?.kinds[cell];
  if (!d || !kind || d.finds?.[cell] || d.great?.cell === cell || d.ladder === cell) return null;
  return caveSaltDrop(kind, run.map.seed, d.depth, cell);
}

/** M3: the building block a broken stone node at `cell` drops (with its rank), or null. Only plain stone, only in a band. */
export function deepBlockDrop(kind: MineBlockId, seed: number, depth: number, cell: number, on: boolean = MINE_BANDS_ENABLED): { block: DeepBand['block']; rank: Rank } | null {
  if (kind !== 'stone') return null;
  const band = deepBandAt(depth, on);
  if (!band || bandRoll(seed, depth, cell) >= band.chance) return null;
  return { block: band.block, rank: getBlockType(band.block).rank };
}

/** M4: what a vault holds: VAULT_BLOCKS_MIN..MAX of the band's block (empty outside a band). */
export function vaultLoot(depth: number, rng: Rng, on: boolean = MINE_BANDS_ENABLED): { item: string; qty: number; rank: Rank }[] {
  const band = deepBandAt(depth, on);
  if (!band) return [];
  return [{ item: band.block, qty: rngInt(rng, VAULT_BLOCKS_MIN, VAULT_BLOCKS_MAX), rank: getBlockType(band.block).rank }];
}

/** The hits a cracked vault wall needs. */
export const vaultWallHits = (base: number): number => Math.max(base, VAULT_WALL_HITS);

const NEIGH4 = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

export interface VaultPlan {
  /** The cracked wall: a bedrock notch that becomes a stone node. */
  wall: number;
  /** The 2 x 2 bedrock cells behind it (floor once the wall breaks). */
  cells: number[];
}

/**
 * M4: where a floor's vault goes, or null (too shallow, no luck, no spot, or off). The wall is a bedrock cell with exactly ONE open
 * neighbour (plain floor, `kinds` ''), far enough from the spawn (`clear` blocks, Manhattan); the vault is the 2 x 2 bedrock straight
 * behind it, at least one cell from the map edge, and every neighbour of the vault (but the wall) is bedrock, so nothing shows it and
 * nothing reaches it until the wall breaks. Same seed and depth = same vault.
 */
export function planVault(
  seed: number,
  depth: number,
  kinds: readonly (MineBlockId | '')[],
  cols: number,
  rows: number,
  spawn: number,
  clear: number,
  on: boolean = MINE_BANDS_ENABLED,
): VaultPlan | null {
  if (!on || depth < VAULT_FROM_DEPTH || !deepBandAt(depth, on)) return null;
  const rng = floorRng(seed, 4000 + depth);
  if (rng() >= VAULT_CHANCE) return null;
  const at = (c: number, r: number): number => (c < 0 || r < 0 || c >= cols || r >= rows ? -1 : r * cols + c);
  const bedrock = (i: number): boolean => i >= 0 && kinds[i] === 'bedrock';
  const sc = spawn % cols;
  const sr = Math.floor(spawn / cols);
  const spots: VaultPlan[] = [];
  for (let i = 0; i < kinds.length; i++) {
    if (kinds[i] !== 'bedrock') continue;
    const c = i % cols;
    const r = Math.floor(i / cols);
    if (Math.abs(c - sc) + Math.abs(r - sr) < clear) continue;
    const open = NEIGH4.filter(([dc, dr]) => kinds[at(c + dc, r + dr)] === '' && at(c + dc, r + dr) >= 0);
    if (open.length !== 1) continue;
    // A notch: the other three sides are bedrock (the side away from the floor is the vault).
    if (NEIGH4.some(([dc, dr]) => (dc !== open[0]![0] || dr !== open[0]![1]) && !bedrock(at(c + dc, r + dr)))) continue;
    const [fc, fr] = open[0]!;
    const dc = -fc;
    const dr = -fr;
    for (const side of [1, -1]) {
      const pc = dr * side;
      const pr = dc * side;
      const v = [at(c + dc, r + dr), at(c + 2 * dc, r + 2 * dr), at(c + dc + pc, r + dr + pr), at(c + 2 * dc + pc, r + 2 * dr + pr)];
      const inner = (j: number): boolean => {
        const jc = j % cols;
        const jr = Math.floor(j / cols);
        return jc >= 1 && jr >= 1 && jc <= cols - 2 && jr <= rows - 2;
      };
      if (!v.every((j) => bedrock(j) && inner(j))) continue;
      const set = new Set([...v, i]);
      const sealed = v.every((j) => NEIGH4.every(([ec, er]) => {
        const n = at((j % cols) + ec, Math.floor(j / cols) + er);
        return set.has(n) || bedrock(n);
      }));
      if (sealed) spots.push({ wall: i, cells: v });
    }
  }
  if (spots.length === 0) return null;
  return spots[Math.floor(rng() * spots.length)]!;
}
