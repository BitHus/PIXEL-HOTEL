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

/**
 * BAG 10 DEC (owner: "you see what you last had"; tap in the bag = onto the hotbar): the hotbar holds only what the player PUT there.
 * Where a stack goes when the player taps it in the bag. Pure. Already on the hotbar = its own slot (`move` false). Otherwise the first
 * free slot, keeping the last `reserve` free slots for the held tools (the realm bucket, the watering can); a full bar REPLACES the
 * selected slot (`selected`, when it holds an item), else the LAST slot (slot 1 stays). `evict` = the stack that goes back to the bag.
 */
export interface HotbarPut {
  /** The item sits in a hidden slot: move it from here. */
  from?: number;
  slot: number;
  move: boolean;
  evict: string | null;
}

export function hotbarPutSlot(hotbar: readonly (string | null)[], id: string, selected: number | null, reserve = 0, visible = hotbar.length): HotbarPut | null {
  if (hotbar.length === 0) return null;
  const at = hotbar.indexOf(id);
  if (at >= 0 && at < visible) return { slot: at, move: false, evict: null };
  // A narrow phone hides the last slot: put things only where the player can see them (tester B1, 10 Dec).
  if (visible < hotbar.length) {
    const seen = hotbarPutSlot(hotbar.slice(0, visible), id, selected, reserve);
    return seen && at >= 0 ? { ...seen, from: at } : seen;
  }
  const free = hotbar.flatMap((x, i) => (x === null ? [i] : []));
  if (free.length > Math.max(0, reserve)) return { slot: free[0]!, move: true, evict: null };
  const filled = (i: number | null): i is number => i !== null && i >= 0 && i < hotbar.length && hotbar[i] !== null;
  const last = hotbar.length - 1 - [...hotbar].reverse().findIndex((x) => x !== null);
  const slot = filled(selected) ? selected : filled(last) ? last : null;
  // Every slot is free but kept for a tool: the first free one (the tool moves on).
  if (slot === null) return { slot: free[0]!, move: true, evict: null };
  return { slot, move: true, evict: hotbar[slot]! };
}
