import { describe, expect, it } from 'vitest';
import { hotbarToBag, moveSlot, type SlotLayout } from '@pixel-hotel/shared';
import { pairSlots } from './pairSlots.ts';

const a = 'dirt_seed', b = 'turnip_seed';
function layout(...hotbar: (string | null)[]): SlotLayout {
  return { hotbar, bag: { materials: [a, b].filter(id => !hotbar.includes(id)), furniture: [] } };
}
const all = (l: SlotLayout) => [...l.hotbar, ...l.bag.furniture, ...l.bag.materials].filter(Boolean).sort();

function pin(input: SlotLayout, reserve = 0, visible = 5) {
  const before = structuredClone(input);
  const steps = pairSlots(input, a, b, visible, reserve);
  expect(input).toEqual(before);
  expect(steps).not.toBeNull();
  let state = input;
  for (const step of steps!) {
    const next = 'evict' in step ? hotbarToBag(state, step.evict) : moveSlot(state, step.from, step.to);
    if (!next) throw Error('Invalid slot move');
    expect(all(next)).toEqual(all(input));
    state = next;
  }
  const shown = state.hotbar.slice(0, visible);
  expect(shown).toContain(a);
  expect(shown).toContain(b);
  expect(Math.abs(shown.indexOf(a) - shown.indexOf(b))).toBe(1);
  expect(shown.filter(id => id === null).length).toBeGreaterThanOrEqual(reserve);
  return { ...state, steps: steps! };
}

describe('pinning both parent stacks', () => {
  it('keeps already adjacent seeds in either order and uses the free neighbour of a visible parent', () => {
    for (const pair of [[a, b], [b, a]]) expect(pin(layout('stone', ...pair, null, null, 'chair'), 2).steps).toEqual([]);
    const result = pin(layout('stone', null, b, 'chair', null, 'table'));
    expect(result.hotbar).toEqual(['stone', a, b, 'chair', null, 'table']);
    expect(result.steps).toHaveLength(1);
  });

  it('brings a hidden parent into view without pushing a visible stack into its old slot', () => {
    const result = pin(layout('stone', 'planks', 'chair', 'table', a, b));
    expect(result.hotbar).toEqual(['stone', 'planks', 'chair', b, a, null]);
    expect(result.bag.furniture).toEqual(['table']);
  });

  it('swaps materials directly but returns furniture to its own tab, growing a full tab', () => {
    const input = layout('stone', 'planks', 'dock_planks', 'pale_gravel', 'chair', 'oak_stairs');
    input.bag.furniture = ['table'];
    const result = pin(input);
    expect(result.hotbar).toEqual(['stone', 'planks', 'dock_planks', a, b, 'oak_stairs']);
    expect(result.bag.materials).toContain('pale_gravel');
    expect(result.bag.furniture).toEqual(['table', 'chair']);
    expect(result.steps.filter(s => 'evict' in s)).toEqual([{ evict: 4 }]);
  });

  it('uses scattered empty slots to retain all the other stacks on the bar', () => {
    const result = pin(layout(null, 'chair', null, 'table', null, 'stone'), 1);
    expect(result.hotbar).toEqual(expect.arrayContaining(['chair', 'table', 'stone']));
    expect(result.steps.some(s => 'evict' in s)).toBe(false);
  });

  it('moves an already visible second parent by swapping with a neighbour', () => {
    const result = pin(layout(a, 'chair', 'table', 'stone', b, 'planks'));
    expect(result.steps).toHaveLength(1);
    expect(result.hotbar[5]).toBe('planks');
  });

  it('leaves room for a shortcut and the bucket on a full phone bar', () => {
    const result = pin(layout('stone', 'chair', 'table', 'planks', 'dock_planks', 'oak_stairs'), 2);
    expect(result.hotbar[0]).toBe('stone');
    expect(result.hotbar[5]).toBe('oak_stairs');
  });

  it('rejects invalid, absent or duplicated seeds and impossible tool reservations', () => {
    const input = layout(a, 'stone', null, null, null, null);
    expect(pairSlots(input, a, a, 5, 0)).toBeNull();
    expect(pairSlots(input, a, 'stone', 5, 0)).toBeNull();
    expect(pairSlots(input, a, 'planks_seed', 5, 0)).toBeNull();
    expect(pairSlots(input, a, b, 3, 2)).toBeNull();
    input.bag.materials.push(a);
    expect(pairSlots(input, a, b, 5, 0)).toBeNull();
  });
});
