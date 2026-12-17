import { expect, it } from 'vitest';
import { beaconPlan } from './beaconPlan.ts';

it('counts one block per position and shows only standard parts for missing slots', () => {
  const plan = beaconPlan(id => id === 'lantern_block' ? 99 : 0);
  expect(plan.filter(p => p.held)).toEqual([{ id: 'lantern_block', held: true }]);
  expect(plan.filter(p => !p.held).map(p => p.id)).toEqual(['sea_brick', 'shell_tile', 'glass', 'terracotta_edge']);
});

it('uses held alternatives without spending them and rechecks the bag on opening', () => {
  const held = new Set(['granite', 'tidestone', 'lantern_block', 'leaded_window', 'copper_plate']);
  const plan = () => beaconPlan(id => Number(held.has(id)));
  expect(plan().map(p => p.id)).toEqual([...held]);
  expect(plan().every(p => p.held)).toBe(true);
  held.delete('copper_plate');
  expect(plan().at(-1)).toEqual({ id: 'terracotta_edge', held: false });
  held.add('sea_brick');
  expect(plan()[0]).toEqual({ id: 'sea_brick', held: true });
});
