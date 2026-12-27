// GP3-5 TOOL SWEEPS (config/sweep.ts; NOTES TOOL SWEEPS): the PURE target-list rule. The forged pickaxe sets a tier; the tier sets how many
// hits a block needs (toolHardness). OWNER 3 Dec: one block per swing for every tier (SWEEP_ENABLED false, sweepLength always 1); the line
// helpers below stay for the kill switch. How long the line of one swing would be (sweepLength): the line starts at the hit cell and runs AWAY from
// the avatar along the dominant axis of the swing (rooms: columns / rows; realm: x / z at the hit cell's height). Which of those cells really
// take a hit is the job of the hit rules (sweepHit.ts, realm/sweepHit.ts): a line stops at the first cell that is not a plain block.
import { AXE_TIER_OF_AXE, AXE_TREE_HITS, HOE_ENABLED, HOE_ROW, SWEEP_ENABLED, SWEEP_HIT_FACTOR, SWEEP_LINE, SWEEP_TIER_OF_PICKAXE, type SweepTier } from './config/sweep.ts';
import { ownedAxe, ownedHoe, ownedPickaxe, type AxeType, type PickaxeType } from './gear.ts';
import { ironSwings } from './nextPick.ts';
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

/** Workshop text of a pickaxe (owner 3 Dec: one block per swing, a better pickaxe is faster). */
export function pickaxeEffect(p: PickaxeType): string {
  const tier = SWEEP_TIER_OF_PICKAXE[p.id] ?? 'hand';
  const less = Math.round((1 - SWEEP_HIT_FACTOR[tier]) * 100);
  const blocks = less > 0 ? `Stone and metal blocks break in ${less}% fewer hits. ` : ''; // WG10: the pickaxe is the stone + metal tool
  return `${blocks}In the mine iron ore takes ${ironSwings(p)} swings.${p.minesMithril ? ' Mines mithril.' : ''}`;
}

/** Workshop text of an axe: the swings a tree takes (hand = AXE_TREE_HITS.hand). */
export function axeEffect(a: AxeType): string {
  const swings = Math.ceil(AXE_TREE_HITS[AXE_TIER_OF_AXE[a.id] ?? 'hand'] / Math.max(1, a.hitsPerSwing));
  const less = Math.round((1 - SWEEP_HIT_FACTOR[AXE_TIER_OF_AXE[a.id] ?? 'hand']) * 100);
  return `Trees fall in ${swings} swings (${AXE_TREE_HITS.hand} by hand). Wood blocks break in ${less}% fewer hits.`; // WG10: the axe is the wood tool
}

// ---------- GP3-5 part 2: axe tiers and the wide hoe ----------

/** The tier of the player's forged axe ('hand' = none). */
export function axeTierOf(gear: readonly GearId[]): SweepTier {
  const a = ownedAxe(gear);
  return (a && AXE_TIER_OF_AXE[a.id]) || 'hand';
}

/** Hits a tree needs with this player's axe (the swing's hitsPerSwing counts on top). Never below 1. */
export function treeHitsNeeded(gear: readonly GearId[], base: number): number {
  const f = AXE_TREE_HITS[axeTierOf(gear)] / AXE_TREE_HITS.hand;
  return Math.max(1, Math.round(base * f));
}

/** Cells one hoe tap plants (1 without the wide hoe or when `on` is off). */
export function hoeRowLength(gear: readonly GearId[], on = true): number {
  return on && HOE_ENABLED && ownedHoe(gear) ? HOE_ROW : 1;
}

/** The row cells BESIDE the hit cell, across the swing direction (rooms), nearest first: +1, -1, +2, -2 ... (length 3 = one each side). */
export function rowLine2(from: GridCell, hit: GridCell, length: number): GridCell[] {
  const d = swingDir2(from, hit);
  if (!d) return [];
  const out: GridCell[] = [];
  for (let i = 1; out.length < length - 1; i++) {
    out.push({ c: hit.c + d.r * i, r: hit.r + d.c * i });
    if (out.length < length - 1) out.push({ c: hit.c - d.r * i, r: hit.r - d.c * i });
  }
  return out;
}

/** The realm row cells beside the hit cell (same height), across the swing. None when the hit is in the feet column. */
export function rowLine3(feet: RealmCell, hit: RealmCell, length: number): RealmCell[] {
  return rowLine2({ c: feet.x, r: feet.z }, { c: hit.x, r: hit.z }, length).map((p) => ({ x: p.c, y: hit.y, z: p.r }));
}
