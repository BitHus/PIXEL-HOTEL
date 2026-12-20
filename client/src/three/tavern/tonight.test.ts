import { regularRows } from '@pixel-hotel/shared';
import { describe, expect, it, vi } from 'vitest';
import { tonightRows } from './tonight.ts';

const monday = Date.UTC(2026, 11, 21);
const visit = { count: 1, firstSeenAt: 1 };
const seen = { 'regular:hob_wicket': visit, 'regular:tam_rook': visit };

describe('Tonight in the Regulars fold', () => {
  it('only offers favourites for met guests, and hides the group until the first meeting', () => {
    const prepare = vi.fn();
    expect(tonightRows(monday, {}, regularRows({}, []), prepare)).toEqual({ today: [], others: [] });
    expect(prepare).not.toHaveBeenCalled();
    const { today, others } = tonightRows(monday, seen, regularRows(seen, []), prepare);
    expect(today.map(t => t.item)).toEqual(['root_ale', 'grilled_perch']);
    expect(prepare.mock.calls).toEqual([['root_ale'], ['grilled_perch']]);
    expect(others).toEqual([]);
  });

  it('honours the menu family including aged ale, leaving the other favourite actionable', () => {
    const action = { label: 'Recipe', run: vi.fn() };
    const prepare = vi.fn(() => action);
    const { today } = tonightRows(monday, seen, regularRows(seen, ['root_ale_aged']), prepare);
    expect(today[0]?.row.favOnMenu).toBe(true);
    expect(today[0]?.action).toBeUndefined();
    expect(today[1]?.action).toBe(action);
    expect(prepare.mock.calls).toEqual([['grilled_perch']]);
    expect(action.run).not.toHaveBeenCalled();
  });

  it('keeps other evenings separate when the UTC weekday turns over', () => {
    const rows = regularRows(seen, []);
    expect(tonightRows(monday - 1, seen, rows).today).toEqual([]);
    const { today, others } = tonightRows(Date.UTC(2026, 11, 23), seen, rows);
    expect(today.map(t => t.row.id)).toEqual(['tam_rook']);
    expect(others.map(r => r.id)).toEqual(['hob_wicket']);
  });
});
