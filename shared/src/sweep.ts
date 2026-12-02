// GP3-5 TOOL SWEEPS (config/sweep.ts; NOTES TOOL SWEEPS): the PURE target-list rule. The forged pickaxe sets a tier; the tier sets how many
// hits a block needs (toolHardness) and how long the line of one swing is (sweepLength). The line starts at the hit cell and runs AWAY from
// the avatar along the dominant axis of the swing (rooms: columns / rows; realm: x / z at the hit cell's height). Which of those cells really
// take a hit is the job of the hit rules (sweepHit.ts, realm/sweepHit.ts): a line stops at the first cell that is not a plain block.
import { SWEEP_ENABLED, SWEEP_HIT_FACTOR, SWEEP_LINE, SWEEP_TIER_OF_PICKAXE, type SweepTier } from './config/sweep.ts';
import { ownedPickaxe } from './gear.ts';
import type { RealmCell } from './realm/grid.ts';
import type { GearId } from './types.ts';

/** The tier of the player's forged pickaxe ('hand' = none). */
export function sweepTierOf(gear: readonly GearId[]): SweepTier {
  const p = ownedPickaxe(gear);
  return (p && SWEEP_TIER_OF_PICKAXE[p.id]) || 'hand';
}

/** Hits a block of this hardness needs with this tier (at least 1; a 1-hit block stays 1). */
export function toolHardness(hardness: number, tier: SweepTier): number {
  return Math.max(1, Math.ceil(hardness * SWEEP_HIT_FACTOR[tier] - 1e-9));
}

/** Blocks in one swing's line (1 = no sweep). `on` = the player's Sweep setting. */
export function sweepLength(tier: SweepTier, on = true): number {
  return on && SWEEP_ENABLED ? SWEEP_LINE[tier] : 1;
}

export interface GridCell {
  c: number;
  r: number;
}

/** The swing direction from the avatar's cell to the hit cell: one unit step on the dominant axis (a tie goes along c); null = same cell. */
export function swingDir2(from: GridCell, hit: GridCell): GridCell | null {
  const dc = hit.c - from.c;
  const dr = hit.r - from.r;
  if (dc === 0 && dr === 0) return null;
  return Math.abs(dc) >= Math.abs(dr) ? { c: Math.sign(dc), r: 0 } : { c: 0, r: Math.sign(dr) };
}

/** The cells BEHIND the hit cell a swing of this length also hits, nearest first (rooms). */
export function sweepLine2(from: GridCell, hit: GridCell, length: number): GridCell[] {
  const d = swingDir2(from, hit);
  if (!d) return [];
  const out: GridCell[] = [];
  for (let i = 1; i < length; i++) out.push({ c: hit.c + d.c * i, r: hit.r + d.r * i });
  return out;
}

/** The realm swing direction: feet column to the hit column on x or z; null when the hit is in the feet column (digging down or up: no sweep). */
export function swingDir3(feet: RealmCell, hit: RealmCell): { x: number; z: number } | null {
  const d = swingDir2({ c: feet.x, r: feet.z }, { c: hit.x, r: hit.z });
  return d ? { x: d.c, z: d.r } : null;
}

/** The realm cells BEHIND the hit cell (same height), nearest first. Never the feet column. */
export function sweepLine3(feet: RealmCell, hit: RealmCell, length: number): RealmCell[] {
  const d = swingDir3(feet, hit);
  if (!d) return [];
  const out: RealmCell[] = [];
  for (let i = 1; i < length; i++) out.push({ x: hit.x + d.x * i, y: hit.y, z: hit.z + d.z * i });
  return out;
}
