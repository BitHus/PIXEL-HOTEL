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

/** A bag stack on its way to a hotbar slot (furniture or a seed / block). */
export interface HotbarNewMove {
  from: { area: 'furniture' | 'materials'; index: number };
  slot: number;
}

export interface HotbarNewFillResult {
  move: HotbarNewMove | null;
  /** The ids this device has seen in the bag or hotbar (the caller stores them). */
  seen: string[];
}

/** The placeable bag stacks in slot order (furniture not placed, seeds and blocks with a count), as [id, bag slot]. */
function placeableBagStacks(inv: Pick<Inventory, 'furniture' | 'materials' | 'bag'>): [string, HotbarNewMove['from']][] {
  const out: [string, HotbarNewMove['from']][] = [];
  inv.bag.furniture.forEach((id, index) => {
    if (id !== null && inv.furniture.some((f) => f.typeId === id && f.roomId === null)) out.push([id, { area: 'furniture', index }]);
  });
  inv.bag.materials.forEach((id, index) => {
    if (id !== null && (isSeedId(id) || isBlockId(id)) && (inv.materials[id as keyof Inventory['materials']] ?? 0) > 0) out.push([id, { area: 'materials', index }]);
  });
  return out;
}

/**
 * HOTBAR NEW ITEMS (owner 5 Dec): a placeable thing that is NEW in the bag (its id was never seen on this device) goes into a free hotbar
 * slot by itself, at the moment it arrives. Pure. `seen` null = the first time on this device: everything owned now counts as seen and
 * nothing moves (an old bag never jumps around). `reserve` = free slots to keep (the held tools sit in the last empty slots). With no
 * slot to spare the new ids are marked seen anyway, so a thing never jumps in later when a slot happens to free up; a thing the player
 * moved back to the bag is seen, so it stays there. One move per call: the caller applies it and asks again.
 */
export function hotbarNewFill(inv: Pick<Inventory, 'hotbar' | 'furniture' | 'materials' | 'bag'>, seen: readonly string[] | null, reserve = 0): HotbarNewFillResult {
  const stacks = placeableBagStacks(inv);
  const onBar = inv.hotbar.filter((id): id is string => id !== null);
  if (seen === null) return { move: null, seen: [...new Set([...onBar, ...stacks.map(([id]) => id)])] };
  const known = new Set<string>([...seen, ...onBar]);
  const fresh = stacks.filter(([id]) => !known.has(id));
  const free = inv.hotbar.flatMap((id, i) => (id === null ? [i] : []));
  const first = fresh[0];
  if (first && free.length > Math.max(0, reserve)) {
    known.add(first[0]);
    return { move: { from: first[1], slot: free[0]! }, seen: [...known] };
  }
  for (const [id] of fresh) known.add(id);
  return { move: null, seen: [...known] };
}

/**
 * HOTBAR ON USE (owner 5 Dec): the free hotbar slot a bag stack takes when the player uses it from the bag (Place / Hold), or null: it is
 * on the hotbar already, it is not in the bag, or no slot can be spared (`reserve` as in hotbarNewFill). Pure.
 */
export function hotbarUseMove(inv: Pick<Inventory, 'hotbar' | 'bag'>, id: string, reserve = 0): HotbarNewMove | null {
  if (inv.hotbar.includes(id)) return null;
  const free = inv.hotbar.flatMap((x, i) => (x === null ? [i] : []));
  if (free.length <= Math.max(0, reserve)) return null;
  for (const area of ['furniture', 'materials'] as const) {
    const index = inv.bag[area].indexOf(id);
    if (index >= 0) return { from: { area, index }, slot: free[0]! };
  }
  return null;
}
