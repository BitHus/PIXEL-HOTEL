import { expect, it } from 'vitest';
import type { GemSpot } from './gems3d.ts';
import { PAID_GEM_LIE_S, paidGems } from './paidGems.ts';

it('paid money lies as money gems of the full amount after the blow, then leaves for the player', () => {
  const paid = paidGems();
  const at = (t: number): GemSpot[] => {
    const out: GemSpot[] = [];
    paid.spots(t, out, () => 2);
    return out;
  };
  paid.add(3, 4, 17);
  expect(at(1)).toEqual([]);
  const lying = at(2.1);
  expect(lying.reduce((n, g) => n + g.value, 0)).toBe(17);
  expect(new Set(lying.map((g) => g.id)).size).toBe(lying.length);
  for (const g of lying) expect(Math.hypot(g.x - 3, g.z - 4)).toBeLessThan(2);
  expect(at(2 + PAID_GEM_LIE_S)).toEqual([]);
});
