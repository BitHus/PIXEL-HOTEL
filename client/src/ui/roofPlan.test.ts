import { expect, it } from 'vitest';
import { ROOF_WIDTHS, roofPlan } from './roofPlan.ts';

it('plans two equal slopes rising one cell at a time to a shared ridge', () => {
  expect(ROOF_WIDTHS).toEqual([2, 4, 6, 8]);
  for (const width of ROOF_WIDTHS) {
    const side = Array.from({ length: width / 2 }, (_, i) => i);
    const plan = roofPlan(width, 1, 0);
    expect(plan.profile).toEqual([...side, ...side.reverse()]);
    expect(plan.needed).toBe(width);
    expect(plan.missing).toBe(width);
  }
});

it('counts an eight by eight roof over a six by six cabin with one block of overhang on each edge', () => {
  expect(roofPlan(8, 8, 15)).toMatchObject({ needed: 64, held: 15, missing: 49 });
  expect(roofPlan(8, 8, 64).missing).toBe(0);
  expect(roofPlan(8, 8, 91)).toMatchObject({ needed: 64, held: 91, missing: 0 });
  expect(roofPlan(6, 7, 26)).toMatchObject({ needed: 42, missing: 16 });
});
