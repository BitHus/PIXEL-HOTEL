import { describe, expect, it } from 'vitest';
import { nightGoals } from './nightGoals.ts';

describe('nightGoals', () => {
  it('lists served, perfect and different items sold in order, even without sales data', () => {
    expect(nightGoals({ served: 4, perfect: 1 })).toEqual([
      { label: expect.any(String), count: 4, target: 5 },
      { label: expect.any(String), count: 1, target: 2 },
      { label: expect.any(String), count: 0, target: 3 },
    ]);
  });

  it('counts each item once and skips zero or negative quantities', () => {
    const goals = nightGoals({ served: 5, perfect: 2, sold: { ale: 4, soup: 1, pie: 0, cider: -1 } });
    expect(goals.map((goal) => goal.count)).toEqual([5, 2, 2]);
  });

  it('keeps actual counts above the targets', () => {
    const goals = nightGoals({ served: 9, perfect: 3, sold: { ale: 4, soup: 2, pie: 2, cider: 1 } });
    expect(goals.map(({ count, target }) => [count, target])).toEqual([[9, 5], [3, 2], [4, 3]]);
  });
});