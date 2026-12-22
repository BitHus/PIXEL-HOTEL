// MINE FLOOR TALLY (RESEARCH-PIXELWORLDS-NETHER-FISH-MINE M-A). A cave floor counts its ORE VEINS: every group of touching (4 sides) ore
// nodes of one kind (coal, copper, iron; mithril only with a pickaxe that breaks it). The HUD shows 'veins n/m'; a vein is cleared when
// every node of it is broken. Going on through the ladder (deeper or out) with every vein cleared pays MINE_TALLY_BONUS once: a sure
// bar, never gems and never ore. Pure: no rng, no clock. run.ts newCaveRun and step.ts deeper start it (withTally), step.ts pays it.

import { MINE_TALLY_BONUS } from '../config.ts';
import type { Loot } from './loot.ts';
import { getMineBlock, type MineBlockId } from './mineBlocks.ts';
import type { DigState } from './run.ts';

export interface MineTally {
  /** The floor's veins: cell lists (row * cols + col), ascending, in order of their first cell. */
  veins: number[][];
  /** The bonus was paid (it never pays twice on one floor). */
  paid?: true;
}

/** An ore vein kind the player can break: not filler, rare or bedrock; hard (mithril) only with `canHard`. */
export function isVeinKind(kind: MineBlockId | '', canHard: boolean): boolean {
  if (kind === '') return false;
  const b = getMineBlock(kind);
  if (b.filler || b.rare || b.unbreakable || !b.drop) return false;
  return canHard || !b.hard;
}

/** The floor's veins: 4-connected groups of the same vein kind (flood fill), scanned row-major. */
export function floorVeins(kinds: readonly (MineBlockId | '')[], cols: number, canHard: boolean): number[][] {
  const seen = new Uint8Array(kinds.length);
  const veins: number[][] = [];
  for (let start = 0; start < kinds.length; start++) {
    const kind = kinds[start]!;
    if (seen[start] || !isVeinKind(kind, canHard)) continue;
    const vein: number[] = [];
    const stack = [start];
    seen[start] = 1;
    while (stack.length > 0) {
      const cell = stack.pop()!;
      vein.push(cell);
      const c = cell % cols;
      const near = [c > 0 ? cell - 1 : -1, c < cols - 1 ? cell + 1 : -1, cell - cols, cell + cols];
      for (const n of near) {
        if (n < 0 || n >= kinds.length || seen[n] || kinds[n] !== kind) continue;
        seen[n] = 1;
        stack.push(n);
      }
    }
    veins.push(vein.sort((a, b) => a - b));
  }
  return veins;
}

/** A cave floor's dig state with its tally (an old dig floor, without dig.cave, is returned as it is). */
export function withTally(dig: DigState, cols: number, canHard: boolean): DigState {
  if (!dig.cave) return dig;
  // M3: a vein in the wall is a choice, never a duty: it does not count.
  const inWall = new Set((dig.walls ?? []).map((v) => v.trunk[0]));
  const kinds = inWall.size > 0 ? dig.kinds.map((k, i) => (inWall.has(i) ? '' : k)) : dig.kinds;
  return { ...dig, tally: { veins: floorVeins(kinds, cols, canHard) } };
}

/** Veins cleared and the total (null = no tally on this floor). */
export function tallyCount(dig: Pick<DigState, 'kinds' | 'tally'> | undefined): { cleared: number; total: number } | null {
  const t = dig?.tally;
  if (!t) return null;
  const cleared = t.veins.filter((v) => v.every((cell) => dig!.kinds[cell] === '')).length;
  return { cleared, total: t.veins.length };
}

/** The HUD count, e.g. 'veins 3/8' (null = no tally or no veins). */
export function tallyLabel(dig: Pick<DigState, 'kinds' | 'tally'> | undefined): string | null {
  const n = tallyCount(dig);
  if (!n || n.total <= 0) return null;
  return `veins ${n.cleared}/${n.total}`;
}

/** The sure bonus for a depth (first MINE_TALLY_BONUS row it fits, else the last row). */
export function tallyBonusFor(depth: number): Loot {
  const row = MINE_TALLY_BONUS.find((b) => depth <= b.upTo) ?? MINE_TALLY_BONUS[MINE_TALLY_BONUS.length - 1]!;
  return { item: row.item, qty: row.qty };
}

/** What going on through the ladder pays now: the bonus when every vein is cleared and it was not paid yet; else null. */
export function tallyBonus(dig: Pick<DigState, 'kinds' | 'tally' | 'depth'> | undefined): Loot | null {
  const n = tallyCount(dig);
  if (!n || n.total <= 0 || n.cleared < n.total || dig!.tally!.paid) return null;
  return tallyBonusFor(dig!.depth);
}
