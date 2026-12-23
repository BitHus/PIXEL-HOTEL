import { expect, it } from 'vitest';
import type { SlotNeed } from '@pixel-hotel/shared';
import { slotNeedText } from './slotNeedText.ts';

const need = (n: Partial<SlotNeed>): SlotNeed => ({ kind: 'stash', uid: 1, slot: 0, item: 'roasted_turnip', state: 'make', have: 0, leftMs: 0, lacks: [], ...n });

it('says what to do in every state, and the place it is done', () => {
  expect(slotNeedText(need({ state: 'bag', have: 3 }))).toEqual({ line: '3 in your bag', label: 'Put out' });
  expect(slotNeedText(need({}))).toEqual({ line: 'Make it at the stove', label: 'Cook' });
  expect(slotNeedText(need({ kind: 'tap', item: 'root_ale' }))).toEqual({ line: 'Make it at the barrel', label: 'Brew' });
  expect(slotNeedText(need({ state: 'ready' })).label).toBe('Collect');
  expect(slotNeedText(need({ state: 'busy', leftMs: 61_000 })).line).toBe('Every stove is busy: 2 min');
  expect(slotNeedText(need({ state: 'busy' })).line).toBe('Empty the stove first');
});

it('names what is missing and goes to the garden when it can be planted now', () => {
  const n = need({ state: 'missing', lacks: [{ id: 'turnip', count: 2 }, { id: 'potato', count: 1 }] });
  expect(slotNeedText(n)).toEqual({ line: 'Need 2 \u00d7 turnip, 1 \u00d7 potato', label: 'Recipe' });
  expect(slotNeedText(n, true).label).toBe('Garden');
});

it('keeps the same words for a whole minute, so a press is never lost to a redraw', () => {
  const at = (leftMs: number) => slotNeedText(need({ state: 'making', leftMs })).line;
  expect(at(119_000)).toBe(at(61_000));
});
