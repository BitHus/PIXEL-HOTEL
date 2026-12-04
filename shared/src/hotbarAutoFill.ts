// I2c HOTBAR AUTO-FILL (ROADMAP I2c): the first seed or block you own goes from the bag into a free hotbar slot by itself, ONCE
// (the caller remembers the flag on the device). Pure: no clock, no rng. Never touches a slot that holds something, never fires when
// the hotbar already has a seed or block (then the job is done: `done`), and never moves furniture.
import { isBlockId } from './blockTypes.ts';
import { isSeedId } from './materials.ts';
import type { Inventory } from './api.ts';

export interface HotbarAutoFill {
  /** The material to move: its bag slot and its hotbar target. */
  from: { area: 'materials'; index: number };
  slot: number;
}

export interface HotbarAutoFillResult {
  /** True when the one-time job is over (moved, or the hotbar already holds a seed or block): the caller stores the flag. */
  done: boolean;
  move: HotbarAutoFill | null;
}

/** What to do now. `move` null + done false = nothing yet (no seed/block in the bag, or no free slot): ask again after the next change. */
export function hotbarAutoFill(inv: Pick<Inventory, 'hotbar' | 'materials' | 'bag'>): HotbarAutoFillResult {
  if (inv.hotbar.some((id) => id !== null && (isSeedId(id) || isBlockId(id)))) return { done: true, move: null };
  const slot = inv.hotbar.indexOf(null);
  if (slot < 0) return { done: false, move: null };
  const index = inv.bag.materials.findIndex((id) => id !== null && (isSeedId(id) || isBlockId(id)) && (inv.materials[id as keyof Inventory['materials']] ?? 0) > 0);
  if (index < 0) return { done: false, move: null };
  return { done: true, move: { from: { area: 'materials', index }, slot } };
}

/**
 * LF9 / I2c: true while the hotbar should show NO empty slots (only the Bag button and the punch toggle): every slot is empty and the bag
 * holds nothing placeable yet (no seed or block with a count, no unplaced furniture). The first placeable thing brings the slots back.
 */
export function hotbarBare(inv: Pick<Inventory, 'hotbar' | 'materials' | 'furniture'>): boolean {
  if (inv.hotbar.some((id) => id !== null)) return false;
  if (inv.furniture.length > 0) return false;
  return !Object.entries(inv.materials).some(([id, n]) => (n ?? 0) > 0 && (isSeedId(id) || isBlockId(id)));
}
