import { describe, expect, it } from 'vitest';
import { DRINK_TYPES, FOOD_TYPES } from './materials.ts';
import { PAIRINGS, foundPairings, markPaired, pairingAtTable, pairingKey, pairingOf, recordPairing } from './pairings.ts';

describe('found pairings (GP3-10, Player.seen)', () => {
  it('key is pairing:<drink>+<dish> and found pairs come back in list order', () => {
    expect(pairingKey({ drink: 'root_ale', dish: 'roasted_turnip' })).toBe('pairing:root_ale+roasted_turnip');
    expect(foundPairings({})).toEqual([]);
    const first = PAIRINGS[0]!;
    const sixth = PAIRINGS[5]!;
    let seen = recordPairing({}, sixth, 100);
    seen = recordPairing(seen, first, 200);
    seen = recordPairing(seen, first, 300); // a second serve counts, lists once
    expect(foundPairings(seen)).toEqual([first, sixth].map((p) => ({ drink: p.drink, dish: p.dish })));
    expect(seen[pairingKey(first)]).toEqual({ count: 2, firstSeenAt: 200 });
  });
  it('never lists a pair that is not in Player.seen, and ignores other keys', () => {
    const seen = { 'errand:x': { count: 1, firstSeenAt: 1 }, 'enemy:slime': { count: 0, firstSeenAt: 1 }, 'pairing:root_ale+carrot_soup': { count: 1, firstSeenAt: 1 } };
    expect(foundPairings(seen)).toEqual([]); // root_ale + carrot_soup is not a pairing
  });
});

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
  it('keeps the mark on an order copy without adding anything to the save', () => {
    const order = { item: 'root_ale', price: 9, coins: 9 } as const;
    const copy = { ...markPaired(order) };
    expect(JSON.stringify(copy)).toBe(JSON.stringify(order));
    const guests = [{ id: -1, groupId: -1, phase: 'eat', order: copy }, { id: -2, groupId: -1 }];
    expect(pairingAtTable({ tavern: { guests } } as never, -2, 'potato_stew')).toBeNull();
  });
});
