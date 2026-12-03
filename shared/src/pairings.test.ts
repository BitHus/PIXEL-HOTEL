import { describe, expect, it } from 'vitest';
import { DRINK_TYPES, FOOD_TYPES } from './materials.ts';
import { PAIRINGS, pairingAtTable, pairingOf } from './pairings.ts';

describe('pairings (GP3-10)', () => {
  it('every pair is a real drink and a real dish, no duplicates', () => {
    const keys = new Set<string>();
    for (const p of PAIRINGS) {
      expect(DRINK_TYPES.some((d) => d.id === p.drink)).toBe(true);
      expect(FOOD_TYPES.some((f) => f.id === p.dish)).toBe(true);
      keys.add(`${p.drink}+${p.dish}`);
    }
    expect(keys.size).toBe(PAIRINGS.length);
  });
  it('matches in either order, and only inside one group that is eating', () => {
    expect(pairingOf('roasted_turnip', 'root_ale')).toEqual({ drink: 'root_ale', dish: 'roasted_turnip' });
    expect(pairingOf('root_ale', 'carrot_soup')).toBeNull();
    const g = (id: number, groupId: number, item: string, phase: string) => ({ id, groupId, phase, order: { item } });
    const st = { tavern: { guests: [g(-1, -1, 'root_ale', 'eat'), g(-2, -1, '', 'order'), g(-3, -3, 'roasted_turnip', 'eat')] } } as never;
    expect(pairingAtTable(st, -2, 'roasted_turnip')?.drink).toBe('root_ale');
    expect(pairingAtTable(st, -3, 'roasted_turnip')).toBeNull();
  });
});
