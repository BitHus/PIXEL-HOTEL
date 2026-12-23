import { describe, expect, it } from 'vitest';
import { pantryList, shortLine } from './pantryList.ts';

describe('pantryList', () => {
  it('names what can be cooked and brewed now with the batch size', () => {
    const p = pantryList({ turnip: 9, potato: 2 });
    expect(p.cook.find((c) => c.id === 'roasted_turnip')?.dishes).toBe(4);
    expect(p.cook.every((c) => c.dishes > 0)).toBe(true);
    expect(p.short).toBeNull();
  });
  it('shows ingredients only, most first', () => {
    const p = pantryList({ potato: 2, turnip: 9, wood: 50, root_ale: 3 });
    expect(p.store.map((s) => s.id)).toEqual(['turnip', 'potato']);
  });
  it('an empty bag names the closest dish and what it lacks', () => {
    const p = pantryList({});
    expect(p.cook).toEqual([]);
    expect(p.brew).toEqual([]);
    expect(shortLine(p.short!)).toMatch(/^[A-Z].* needs \d+ more [a-z ]+\.$/);
  });
});
