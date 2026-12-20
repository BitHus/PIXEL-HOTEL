import { regularRows } from '@pixel-hotel/shared';
import { describe, expect, it, vi } from 'vitest';
import { tonightRows } from './tonight.ts';

const monday = Date.UTC(2026, 11, 21);
const visit = { count: 1, firstSeenAt: 1 };
const seen = { 'regular:hob_wicket': visit, 'regular:tam_rook': visit };

describe('Tonight in the Regulars fold', () => {
  it('only offers favourites for met guests, and hides the group until the first meeting', () => {
    const prepare = vi.fn();
    expect(tonightRows(monday, {}, regularRows({}, []), [], prepare)).toEqual({ today: [], others: [] });
    expect(prepare).not.toHaveBeenCalled();
    const { today, others } = tonightRows(monday, seen, regularRows(seen, []), [], prepare);
    expect(today.map(t => t.item)).toEqual(['root_ale', 'grilled_perch']);
    expect(prepare.mock.calls).toEqual([['root_ale'], ['grilled_perch']]);
    expect(others).toEqual([]);
  });

  it('honours the menu family including aged ale, leaving the other favourite actionable', () => {
    const action = { label: 'Recipe', run: vi.fn() };
    const prepare = vi.fn(() => action);
    const menu = ['root_ale_aged'];
    const { today } = tonightRows(monday, seen, regularRows(seen, menu), menu, prepare);
    expect(today[0]?.row.favOnMenu).toBe(true);
    expect(today[0]?.action).toBeUndefined();
    expect(today[1]?.action).toBe(action);
    expect(prepare.mock.calls).toEqual([['grilled_perch']]);
    expect(action.run).not.toHaveBeenCalled();
  });

  it('keeps other evenings separate when the UTC weekday turns over', () => {
    const rows = regularRows(seen, []);
    expect(tonightRows(monday - 1, seen, rows, []).today).toEqual([]);
    const { today, others } = tonightRows(Date.UTC(2026, 11, 23), seen, rows, []);
    expect(today.map(t => t.row.id)).toEqual(['tam_rook']);
    expect(others.map(r => r.id)).toEqual(['hob_wicket']);
  });
});

describe('Request evenings', () => {
  const second = { ...visit, count: 2 };
  const returning = { 'regular:hob_wicket': second, 'regular:tam_rook': second };

  it('puts a request first and keeps two guests distinct when they want the same drink', () => {
    const mixed = { ...returning, 'regular:hob_wicket': { ...visit, count: 3 } };
    const menu = ['root_ale_aged'];
    const prepare = vi.fn();
    const { today } = tonightRows(monday, mixed, regularRows(mixed, menu), menu, prepare);
    expect(today.map(t => [t.row.id, t.row.request, t.row.onMenu])).toEqual([
      ['tam_rook', 'root_ale', false],
      ['hob_wicket', null, true],
    ]);
    expect(prepare.mock.calls).toEqual([['root_ale']]);
  });

  it('switches the same two rows to their requests, even if both favourites are available', () => {
    const prepare = vi.fn();
    const menu = ['root_ale_aged', 'grilled_perch'];
    const { today, others } = tonightRows(monday, returning, regularRows(returning, menu), menu, prepare);
    expect(today.map(t => [t.row.id, t.item])).toEqual([['hob_wicket', 'potato_stew'], ['tam_rook', 'root_ale']]);
    expect(prepare.mock.calls).toEqual([['potato_stew'], ['root_ale']]);
    expect(others).toEqual([]);
  });

  it('skips preparation for the exact dish, and gives no shortcut for another evening', () => {
    const prepare = vi.fn();
    const menu = ['root_ale'];
    const { today, others } = tonightRows(Date.UTC(2026, 11, 23), returning, regularRows(returning, menu), menu, prepare);
    expect(today[0]?.row).toMatchObject({ id: 'tam_rook', request: 'root_ale', onMenu: true });
    expect(others[0]).toMatchObject({ id: 'hob_wicket', request: 'potato_stew', onMenu: false });
    expect(prepare).not.toHaveBeenCalled();
  });

  it('advances to the next request, then returns to the favourite after the last one', () => {
    const next = (count: number) => {
      const progress = { 'regular:hob_wicket': second, 'regular_req:hob_wicket': { ...visit, count } };
      return tonightRows(monday, progress, regularRows(progress, []), []).today[0];
    };
    expect(next(1)?.item).toBe('carrot_cider');
    expect(next(3)?.row.request).toBeNull();
    expect(next(3)?.item).toBe('root_ale');
  });
});
