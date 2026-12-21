// GEM STACKS (owner 2 Dec): how a gem amount LIES on the ground. A total is split into denomination gems (1 blue, 5 green, 10 violet,
// 50 amber, 100 crimson; each bigger than the one before; G1 21 Dec: the 25 and the 500 heart are gone) by a greedy split, so a boss never scatters 120 loose gems: 120 = 100 + 2 x 10.
// The total is always kept exactly; at most GEM_STACK_MAX_PIECES pieces per drop event (the larger ones first, the last piece carries
// the rest). Display and pickup only: each piece pays its own value when picked up; the gem amounts and the ledger do not change.
// Pure: no rng, no clock. Used by the crypt, the mine (dungeon/step.ts dropGems, drops.ts spawnDrops for 'gem' loot) and the 3D gem
// meshes (client/src/three/fx/gems3d.ts gemLookOf).

import { GEM_STACK_MAX_PIECES } from './config.ts';

/** The gem denominations, largest first. */
export const GEM_DENOMS = [100, 50, 10, 5, 1] as const;
export type GemDenom = (typeof GEM_DENOMS)[number];

/** One gem on the ground: what it pays (`value`) and how it looks (`denom`, the largest denomination not above the value). */
export interface GemStackPiece {
  value: number;
  denom: GemDenom;
}

/** The look of a gem worth `value`: the largest denomination not above it (1 for anything under 5, also 0 or less). */
export function gemDenomOf(value: number): GemDenom {
  for (const d of GEM_DENOMS) if (value >= d) return d;
  return 1;
}

/**
 * Splits a gem total into denomination pieces, largest first (greedy: the fewest pieces for 1/5/10/50/100). Totals under 1 give no
 * pieces; a fraction is dropped (gem amounts are whole). When the split would need more than `maxPieces`, the first maxPieces - 1 pieces
 * stay and the LAST piece carries the rest (its look = gemDenomOf of that rest), so the sum is always the total.
 */
export function gemStacks(total: number, maxPieces: number = GEM_STACK_MAX_PIECES): GemStackPiece[] {
  let left = Math.floor(total);
  if (!(left >= 1)) return [];
  const cap = Math.max(1, Math.floor(maxPieces));
  const out: GemStackPiece[] = [];
  for (const d of GEM_DENOMS) {
    while (left >= d) {
      if (out.length === cap - 1) {
        out.push({ value: left, denom: gemDenomOf(left) });
        return out;
      }
      out.push({ value: d, denom: d });
      left -= d;
    }
  }
  return out;
}
