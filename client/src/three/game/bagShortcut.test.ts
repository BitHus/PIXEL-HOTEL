import { expect, it } from 'vitest';
import { besideTools } from './inventory3d.ts';

it('keeps the last gap for the newly tapped bag item when the old axe becomes a spare shortcut', () => {
  const axe = { id: 'starter_axe', kind: 'tool' } as const;
  const rod = { id: 'starter_rod', kind: 'tool' } as const;
  const stacks = [axe, rod];
  expect(besideTools([null], stacks, [axe.id], rod)).toEqual([]);
  expect(besideTools([null, null], stacks, [axe.id], rod)).toEqual([axe]);
  expect(besideTools([null], stacks, [axe.id], undefined)).toEqual([axe]);
  expect(besideTools([rod, null], stacks, [axe.id], rod)).toEqual([axe]);
  expect(besideTools([null, null], stacks, [rod.id, axe.id], rod)).toEqual([axe]);
  expect(besideTools([null, null, axe], stacks, [axe.id], rod, 2)).toEqual([]);
});
