// The bag layout (step 5): where each inventory stack sits. There are three slot areas: the
// hotbar (HOTBAR_SLOTS furniture slots), the bag's Furniture tab and the bag's Materials tab
// (BAG_SLOTS each). A slot holds a type id; the count comes from the inventory itself
// (furniture items with roomId null, player.materials). Every type the player has sits in
// exactly one slot: in the hotbar or in the bag, never both. A hotbar slot empties when its stack
// is gone (BAG 10 DEC; it used to keep a dimmed ghost). Pure functions.

import { BAG_SLOTS, HOTBAR_SLOTS } from './config.ts';
import { FURNITURE_TYPES } from './furniture.ts';
import { toolBarId, toolBarIds, toolBarSlot } from './equipped.ts';
import { furnitureStacks, materialStacks } from './inventory.ts';
import { isBlockId } from './blockTypes.ts';
import { MATERIAL_TYPES, isMaterialId, isSeedId } from './materials.ts';
import type { FurnitureItem, GearId, HandSlot, MaterialId } from './types.ts';

export type BagTab = 'furniture' | 'materials';
export type SlotArea = 'hotbar' | BagTab;

export interface SlotRef {
  area: SlotArea;
  index: number;
}

export interface BagLayout {
  furniture: (string | null)[];
  materials: (string | null)[];
}

export interface SlotLayout {
  /** HOTBAR_SLOTS furniture type ids (null = empty slot). */
  hotbar: (string | null)[];
  bag: BagLayout;
}

export function emptyBag(): BagLayout {
  return { furniture: Array(BAG_SLOTS).fill(null), materials: Array(BAG_SLOTS).fill(null) };
}

const isFurnitureType = (id: string): boolean => FURNITURE_TYPES.some((t) => t.id === id);

/** What may sit in a slot area: the hotbar takes furniture, seeds (step 9b: planting) and tools (SAVE 72: 'tool:<slot>'), the
 *  Furniture tab furniture, the Materials tab every stackable good (materials, seeds, crops, food). */
export function fitsArea(area: SlotArea, id: string): boolean {
  if (area === 'hotbar') return isFurnitureType(id) || hotbarMaterial(id) || toolBarSlot(id) !== null;
  if (area === 'furniture') return isFurnitureType(id);
  return isMaterialId(id);
}

/** Seeds and blocks (step BG5) are the materials that may sit in the hotbar: they are used from there. */
function hotbarMaterial(id: string): boolean {
  return isSeedId(id) || isBlockId(id);
}

/** Pads to BAG_SLOTS with empty slots, and drops empty slots at the end beyond BAG_SLOTS. */
function fit(slots: (string | null)[]): (string | null)[] {
  const out = [...slots];
  while (out.length < BAG_SLOTS) out.push(null);
  while (out.length > BAG_SLOTS && out[out.length - 1] === null) out.pop();
  return out;
}

/** Keeps the present types not in `taken` (once each), then puts missing ones in the first free slots. */
function arrangeTab(slots: readonly (string | null)[], present: readonly string[], taken: ReadonlySet<string>): (string | null)[] {
  const want = new Set(present);
  const seen = new Set<string>();
  const out = slots.map((id) => {
    if (id === null || !want.has(id) || taken.has(id) || seen.has(id)) return null;
    seen.add(id);
    return id;
  });
  for (const id of present) {
    if (seen.has(id) || taken.has(id)) continue;
    const free = out.indexOf(null);
    if (free >= 0) out[free] = id;
    else out.push(id);
    seen.add(id);
  }
  return fit(out);
}

/**
 * Makes a layout match the inventory: every present type in exactly one slot, types that are
 * gone leave the bag (a hotbar slot keeps its type), new types go in the first free bag slot.
 * `furnitureIds` and `materialIds` are the types with a count above 0, in the order new ones
 * are added; `toolIds` = the hotbar ids of the tools owned (they have no bag slot: the bag's Tools tab lists them by itself).
 */
export function arrangeSlots(layout: SlotLayout, furnitureIds: readonly string[], materialIds: readonly string[], toolIds: readonly string[] = []): SlotLayout {
  const seen = new Set<string>();
  // BAG 10 DEC (owner: "I don't like that you see what you last had"): the hotbar holds only what the player PUT there and still has.
  // Nothing jumps in by itself any more, and a stack that is used up or placed leaves its slot (no dimmed ghost of the last one).
  const have = new Set([...furnitureIds, ...materialIds, ...toolIds]);
  const hotbar = Array.from({ length: HOTBAR_SLOTS }, (_, i) => {
    const id = layout.hotbar[i] ?? null;
    if (id === null || !fitsArea('hotbar', id) || seen.has(id) || !have.has(id)) return null;
    seen.add(id);
    return id;
  });
  return {
    hotbar,
    bag: {
      furniture: arrangeTab(layout.bag.furniture, furnitureIds, seen),
      materials: arrangeTab(layout.bag.materials, materialIds, seen),
    },
  };
}

/** arrangeSlots for the inventory of a game: its furniture items and materials. */
export function arrangeForInventory(
  layout: SlotLayout,
  items: readonly FurnitureItem[],
  materials: Partial<Record<MaterialId, number>>,
  gear: readonly GearId[] = [],
): SlotLayout {
  return arrangeSlots(
    layout,
    furnitureStacks(items).map((s) => s.typeId),
    materialStacks(materials).map((s) => s.id),
    toolBarIds(gear),
  );
}

function area(layout: SlotLayout, a: SlotArea): (string | null)[] {
  return a === 'hotbar' ? layout.hotbar : layout.bag[a];
}

function copy(layout: SlotLayout): SlotLayout {
  return { hotbar: [...layout.hotbar], bag: { furniture: [...layout.bag.furniture], materials: [...layout.bag.materials] } };
}

/** Furniture moves between the hotbar and the Furniture tab, seeds between the hotbar and the
 *  Materials tab; other materials stay in their tab. (moveSlot checks the ids with fitsArea.) */
export function canMoveBetween(from: SlotArea, to: SlotArea): boolean {
  return from === to || from === 'hotbar' || to === 'hotbar';
}

/**
 * Moves the stack in `from` to `to`; if `to` holds another stack, the two swap. Null when the
 * move is not allowed (a slot out of range, an empty source, or materials to or from the hotbar).
 */
export function moveSlot(layout: SlotLayout, from: SlotRef, to: SlotRef): SlotLayout | null {
  if (!canMoveBetween(from.area, to.area)) return null;
  const next = copy(layout);
  const a = area(next, from.area);
  const b = area(next, to.area);
  if (!Number.isInteger(from.index) || !Number.isInteger(to.index)) return null;
  if (from.index < 0 || from.index >= a.length || to.index < 0 || to.index >= b.length) return null;
  const moving = a[from.index] ?? null;
  if (moving === null) return null;
  const other = b[to.index] ?? null;
  if (!fitsArea(to.area, moving) || (other !== null && !fitsArea(from.area, other))) return null;
  a[from.index] = other;
  b[to.index] = moving;
  return next;
}

/** Moves a hotbar slot's stack to the first free slot of its bag tab (Furniture, or Materials for
 *  seeds; the tab grows if full). A tool just leaves the hotbar: it is never lost, the Tools tab shows it. */
export function hotbarToBag(layout: SlotLayout, index: number): SlotLayout | null {
  const id = layout.hotbar[index];
  if (id === undefined || id === null) return null;
  const next = copy(layout);
  next.hotbar[index] = null;
  if (toolBarSlot(id) !== null) return next;
  const tab = next.bag[hotbarMaterial(id) ? 'materials' : 'furniture'];
  const free = tab.indexOf(null);
  if (free >= 0) tab[free] = id;
  else tab.push(id);
  return next;
}

/**
 * SAVE 72: puts the tool of `slot` on the hotbar. Without `index`: the first free slot, else the last one. A stack that stood there goes
 * back to the bag; a tool already on the hotbar moves (the two slots swap). Null = no such slot. The caller checks that it is owned.
 */
export function toolToHotbar(layout: SlotLayout, slot: HandSlot, index?: number): SlotLayout | null {
  const id = toolBarId(slot);
  if (toolBarSlot(id) === null) return null;
  const at = layout.hotbar.indexOf(id);
  if (index === undefined && at >= 0) return layout;
  const free = layout.hotbar.indexOf(null);
  const to = index ?? (free >= 0 ? free : layout.hotbar.length - 1);
  if (!Number.isInteger(to) || to < 0 || to >= layout.hotbar.length) return null;
  if (at >= 0) return moveSlot(layout, { area: 'hotbar', index: at }, { area: 'hotbar', index: to });
  const next = hotbarToBag(layout, to) ?? copy(layout);
  next.hotbar[to] = id;
  return next;
}

const TYPE_ORDER: Record<BagTab, readonly string[]> = {
  furniture: FURNITURE_TYPES.map((t) => t.id),
  materials: MATERIAL_TYPES.map((m) => m.id),
};

/** Sort: the tab's stacks in catalog order (furniture.json / materials.json), packed to the front. */
export function sortBag(layout: SlotLayout, tab: BagTab): SlotLayout {
  const order = TYPE_ORDER[tab];
  const rank = (id: string): number => {
    const k = order.indexOf(id);
    return k < 0 ? order.length : k;
  };
  const ids = [...new Set(layout.bag[tab].filter((id): id is string => id !== null))];
  ids.sort((x, y) => rank(x) - rank(y) || (x < y ? -1 : x > y ? 1 : 0));
  const next = copy(layout);
  next.bag[tab] = fit(ids);
  return next;
}

/** Stack: equal items merge into one slot and the gaps close up; the order stays as it is. */
export function stackBag(layout: SlotLayout, tab: BagTab): SlotLayout {
  const ids = [...new Set(layout.bag[tab].filter((id): id is string => id !== null))];
  const next = copy(layout);
  next.bag[tab] = fit(ids);
  return next;
}
