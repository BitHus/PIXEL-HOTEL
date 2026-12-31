import { describe, expect, it } from 'vitest';
import { isFind, isFirstFind, tellOnce } from './firstFind.ts';

describe('the first find', () => {
  it('is for things from the world, not for dishes, drinks, tickets or furniture', () => {
    for (const id of ['copper_ore', 'wheat', 'dirt_seed', 'mudfin', 'wicker']) expect(isFind(id), id).toBe(true);
    for (const id of ['bread', 'root_ale', 'carnival_ticket', 'table', 'nonsense']) expect(isFind(id), id).toBe(false);
  });
  it('speaks once per kind, and only for a thing that is new', () => {
    expect(tellOnce('test_id')).toBe(true);
    expect(tellOnce('test_id')).toBe(false);
    expect(isFirstFind(undefined, 50_000)).toBe(true);
    expect(isFirstFind({ firstSeenAt: 49_000 }, 50_000)).toBe(true);
    expect(isFirstFind({ firstSeenAt: 1_000 }, 50_000)).toBe(false);
  });
});
