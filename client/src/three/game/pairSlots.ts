import { fitsArea, hotbarToBag, isSeedId, moveSlot, type SlotLayout, type SlotRef } from '@pixel-hotel/shared';

export type PairSlotStep = { from: SlotRef; to: SlotRef } | { evict: number };
const bar = (index: number): SlotRef => ({ area: 'hotbar', index });

/** Place a known pair side by side in either order. The caller checks discovery and counts.
 * A hidden parent can move out, but no visible stack gets sent into a hidden slot. */
export function pairSlots(layout: SlotLayout, a: string, b: string, visible: number, reserve: number): PairSlotStep[] | null {
  if (a === b || !isSeedId(a) || !isSeedId(b)) return null;
  if (!Number.isInteger(visible) || !Number.isInteger(reserve) || reserve < 0 || visible > layout.hotbar.length || visible < reserve + 2) return null;
  const slots = layout.hotbar.slice(0, visible);
  const parent = (id: string | null) => id === a || id === b;
  for (const id of [a, b]) {
    if ([...layout.hotbar, ...layout.bag.materials].filter(s => s === id).length !== 1) return null;
  }
  // Keep the most existing parents, then disturb the fewest other stacks. Prefer
  // early empty slots and, on a full bar, return stacks from the right as usual.
  const starts = Array.from({ length: visible - 1 }, (_, i) => {
    const pair = slots.slice(i, i + 2);
    return { i, kept: pair.filter(parent).length, occupied: pair.filter(Boolean).length };
  });
  starts.sort((x, y) => y.kept - x.kept || x.occupied - y.occupied || (x.occupied > x.kept ? y.i - x.i : x.i - y.i));
  const left = starts[0]!.i;
  const right = left + 1;
  const targets = slots[left] === b || slots[right] === a ? [right, left] : [left, right];
  const steps: PairSlotStep[] = [];
  let state = layout;
  function apply(step: PairSlotStep): boolean {
    const next = 'evict' in step ? hotbarToBag(state, step.evict) : moveSlot(state, step.from, step.to);
    if (!next) return false;
    state = next;
    steps.push(step);
    return true;
  }

  // Move visible parents first. Swapping one with a neighbour frees its old
  // position for that stack, even if the neighbour is furniture.
  const seeds = [a, b].map((id, i) => ({ id, to: bar(targets[i]!) }));
  seeds.sort((x, y) => Number(slots.includes(y.id)) - Number(slots.includes(x.id)));
  for (const { id, to } of seeds) {
    const at = state.hotbar.indexOf(id);
    if (at === to.index) continue;
    const from: SlotRef = at >= 0 ? bar(at) : { area: 'materials', index: state.bag.materials.indexOf(id) };
    const other = state.hotbar[to.index];
    if (other && at >= 0 && at < visible && state.hotbar.slice(0, visible).filter(s => !s).length < reserve) {
      // Free this parent's old slot for a tool instead of evicting an unrelated third stack later.
      if (!apply({ evict: to.index })) return null;
    } else if (other && (at < 0 || at >= visible)) {
      const empty = state.hotbar.slice(0, visible).flatMap((s, i) => !s && i !== left && i !== right ? [i] : []);
      if (empty.length > reserve) {
        if (!apply({ from: to, to: bar(empty[0]!) })) return null;
      } else if (at >= visible || !fitsArea('materials', other)) {
        // A bag seed cannot swap with furniture. Its bag tab is materials.
        if (!apply({ evict: to.index })) return null;
      }
    }
    if (!apply({ from, to })) return null;
  }
  // Tools occupy the last visible empty slots, regardless of which indices they use.
  let need = reserve - state.hotbar.slice(0, visible).filter(s => !s).length;
  for (let i = visible - 1; i >= 0 && need > 0; i--) {
    if (i === left || i === right || !state.hotbar[i]) continue;
    if (!apply({ evict: i })) return null;
    need--;
  }
  return steps;
}
