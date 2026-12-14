// MINE 10 Dec (look + feel only, no rules): pure helpers for the mine's small moments. Which standing nodes twinkle and how often
// (by the block's rank: ore twinkles, rare ore sparkles in its rank colour, plain rock never), the first sight of a rare node (one
// "Something glints" moment per node per depth), the cave-in tiles that just fell (the rocks come down where they fell, whether or
// not you stood there), and how hard a fall shakes the camera by distance. No three.js, no state of the run is changed.
import { getMineBlock, PALETTE, PALETTE_NAMES, RANK_COLORS, type DungeonRun, type MineBlockId, type Rank } from '@pixel-hotel/shared';

export interface Sparkle {
  /** Twinkles per second on one node (0 = none). */
  rate: number;
  /** The colour of the twinkle (CSS hex from the palette). */
  color: string;
  /** Size of one twinkle (world units). */
  size: number;
}

const BY_RANK: Record<Rank, { rate: number; size: number }> = {
  common: { rate: 0.35, size: 0.07 },
  rare: { rate: 1.3, size: 0.1 },
  ultra_rare: { rate: 2.4, size: 0.12 },
  legendary: { rate: 3.6, size: 0.14 },
};

/** The twinkle of a node kind: plain rock (filler) and bedrock never; ore by its rank (common ore a faint white). */
export function oreSparkle(kind: MineBlockId | '' | undefined): Sparkle | null {
  if (!kind || kind === 'bedrock') return null;
  const b = getMineBlock(kind);
  if (b.filler || b.unbreakable) return null;
  const r = BY_RANK[b.rank];
  return { rate: r.rate, size: r.size, color: b.rank === 'common' ? PALETTE[PALETTE_NAMES.indexOf('white')]! : PALETTE[RANK_COLORS[b.rank]]! };
}

/** True when a node kind is rare enough for a sighting moment (rank above common). */
export function isRareNode(kind: MineBlockId | '' | undefined): boolean {
  if (!kind || kind === 'bedrock') return false;
  return getMineBlock(kind).rank !== 'common';
}

/**
 * The rare nodes seen for the first time: standing, seen, rank above common and not announced yet on this depth. The caller adds
 * them to `announced` (one moment per node). Sorted by cell, so the moment is stable.
 */
export function newRareSightings(run: DungeonRun, seen: ReadonlySet<number>, announced: ReadonlySet<number>): number[] {
  const kinds = run.dig?.kinds ?? [];
  const out: number[] = [];
  for (const cell of seen) if (!announced.has(cell) && isRareNode(kinds[cell] as MineBlockId)) out.push(cell);
  return out.sort((a, b) => a - b);
}

/** The words of a sighting: "Something glints: Crystal!" (the name from the block data). */
export function sightingLine(kind: MineBlockId): string {
  return `Something glints: ${getMineBlock(kind).name}!`;
}

/**
 * The cave-in tiles that fell since the last look: `before` = cell -> state seen last time (updated in place, returned for clarity).
 * A tile seen for the first time already fallen (a resumed visit) does not count.
 */
export function fallenSince(run: DungeonRun, before: Map<number, string>): number[] {
  const cols = run.map.cols;
  const out: number[] = [];
  for (const h of run.dig?.hazards ?? []) {
    if (h.kind === 'gas') continue; // D4 M2: a gas pocket bursts as a cloud (mineFinds3d), never a rockfall
    const cell = h.r * cols + h.c;
    const was = before.get(cell);
    if (was !== undefined && was !== 'fallen' && h.state === 'fallen') out.push(cell);
    before.set(cell, h.state);
  }
  return out;
}

/** The camera shake (seconds of shake) of a cave-in this far away (blocks): strong on top, nothing past 6 blocks. */
export function fallShake(distBlocks: number): number {
  if (distBlocks >= 6) return 0;
  return 0.22 * (1 - distBlocks / 6);
}
