import { createNewPlayer, meetRegular, noteRequestServed, regularOf, regularRows, requestDue, type GuestPhase } from '@pixel-hotel/shared';
import { describe, expect, it, vi } from 'vitest';
import { jointShortfall, nightPlan, requestedFinds, tonightRows } from './tonight.ts';

const monday = Date.UTC(2026, 11, 21);
const visit = { count: 1, firstSeenAt: 1 };
const second = { ...visit, count: 2 };
const seen = { 'regular:hob_wicket': second, 'regular:tam_rook': second };

describe('Choosing a regular from the night card', () => {
  const hob = 'hob_wicket';
  const first = { 'regular:hob_wicket': visit, 'regular:tam_rook': second };
  const done = { ended: 'done' as const, regulars: [hob] };
  it('links the visitor to his next request without running it or changing his visit count', () => {
    const run = vi.fn();
    const before = structuredClone(first);
    const prepare = vi.fn(() => ({ label: 'Recipe', run }));
    expect(nightPlan(done, monday, first, [], prepare, [])).toEqual({id:hob, label:'Plan for Hob'});
    expect(prepare).toHaveBeenCalledWith('potato_stew');
    expect(run).not.toHaveBeenCalled();
    expect(first).toEqual(before);
  });
  it('omits an early close, a missing recipe, a stocked request, or a guest who never visited', () => {
    const prep = () => ({label:'Recipe',run:vi.fn()});
    for (const ended of ['left','closed'] as const) {
      expect(nightPlan({...done,ended}, monday, first, [], prep, [])).toBeUndefined();
    }
    expect(nightPlan(done, monday, first, [], () => undefined, [])).toBeUndefined();
    expect(nightPlan(done, monday, first, ['potato_stew'], prep, [])).toBeUndefined();
    expect(nightPlan(done, monday, {}, [], prep, [])).toBeUndefined();
    expect(nightPlan({...done,regulars:[]}, monday, first, [], prep, [])).toBeUndefined();
    expect(nightPlan(done, monday, seen, [], prep, [{regular:hob,phase:'order'}])).toBeUndefined();
  });
});

describe('Planning for the real arrival at the table', () => {
  for (const id of ['hob_wicket', 'tam_rook']) {
    it.each([false, true])('%s served on visit two: ' + id, served => {
      const regular = regularOf(id)!;
      let state = createNewPlayer(undefined, 0);
      const plan = (phase?: GuestPhase) => {
        const memory = state.player.seen;
        const prepare = vi.fn();
        const { today } = tonightRows(monday, memory, regularRows(memory, []), [], prepare, phase ? [{ regular: id, phase }] : []);
        expect(prepare.mock.calls).toEqual(today.map(t => [t.item]));
        return today[0];
      };
      expect(plan()).toBeUndefined();
      expect(plan('enter')).toBeUndefined();
      state = meetRegular(state, id, 1000).state;
      for (let count = 1; count <= 3; count++) {
        const before = structuredClone(state.player.seen);
        const arriving = meetRegular(state, id, (count + 1) * 1000).state;
        const due = requestDue(arriving.player.seen, regular);
        const absent = plan();
        expect(absent?.row.request).toBe(due);
        expect(absent?.item).toBe(due ?? regular.favourite);
        expect(absent?.row.timing).toBe(due ? 'Next visit' : null);
        expect(plan('leave')?.item).toBe(absent?.item);
        expect(state.player.seen).toEqual(before);
        state = arriving;
        for (const phase of ['enter', 'settle', 'order'] as const) {
          expect(plan(phase)?.row).toMatchObject({ request: due, timing: due ? 'Request' : null });
        }
        if (count === 1) {
          if (served) state = { ...state, player: { ...state.player, seen: noteRequestServed(state.player.seen, id, 2500) } };
          const later = regular.asks![served ? 1 : 0];
          expect(plan()?.row).toMatchObject({ request: null, later });
          expect(plan()?.item).toBe(regular.favourite);
          if (served) expect(plan('eat')?.row).toMatchObject({ request: null, later });
        }
        if (count === 3) expect(due).toBe(regular.asks![served ? 1 : 0]);
      }
    });
  }
});

describe('Finds to show', () => {
  it.each([
    ['fenna_dibble', 'turnip', 'Your garden'],
    ['nell_brackwater', 'cork_float', 'South Beach'],
    ['brannoc_flint', 'mithril_ore', 'Mine'],
    ['odo_lantry', 'crypt_shard', "Clear today's crypt"],
  ] as const)('shows a source and distinguishes the last item for %s', (id, item, source) => {
    const key = 'world_ask:' + id + ':' + item;
    const memory = { ['regular:' + id]: second, [key]: visit };
    const rows = regularRows(memory, []);
    const hint = (count: number) => requestedFinds(memory, rows, { [item]: count })[0]?.hint;
    expect(hint(0)).toBe(source);
    expect(hint(2)).toBe('');
    expect(hint(1)).toBe('Keep one to show');
    expect(hint(0)).toBe(source);
    expect(requestedFinds({ ...memory, [key]: { ...visit, count: 0 } }, rows, { [item]: 1 })).toEqual([]);
  });
  const key = 'world_ask:fenna_dibble:turnip';
  const pending = { 'regular:fenna_dibble': { ...visit, count: 3 }, [key]: visit };

  it('keeps the reminder alongside a food request until thanks, even outside her evenings', () => {
    const rows = regularRows(pending, []);
    expect(tonightRows(monday, pending, rows, []).others[0]?.request).toBe('carrot_soup');
    expect(requestedFinds(pending, rows, {})).toMatchObject([{ id: 'fenna_dibble', item: 'turnip', ready: false }]);
    const bag = Object.freeze({ turnip: 1 });
    expect(requestedFinds(pending, rows, bag)).toMatchObject([{ item: 'turnip', ready: true }]);
    expect(requestedFinds({ ...pending, [key]: { ...visit, count: 0 } }, rows, bag)).toEqual([]);
    expect(bag.turnip).toBe(1);
  });

  it('shows Bring again when the last carrots go into Fenna’s soup, even with the soup on the menu', () => {
    const thursday = Date.UTC(2026, 11, 24);
    const asks = { 'regular:fenna_dibble': { ...visit, count: 3 }, 'world_ask:fenna_dibble:carrot': visit };
    const rows = regularRows(asks, []);
    expect(tonightRows(thursday, asks, rows, []).today[0]?.row.request).toBe('carrot_soup');
    expect(requestedFinds(asks, rows, { carrot: 2, potato: 1 })).toMatchObject([{ item: 'carrot', ready: true }]);

    // After using both carrots and stocking the hatch, neither request has been answered yet.
    const menu = ['carrot_soup'];
    const stocked = regularRows(asks, menu);
    expect(requestedFinds(asks, stocked, { carrot: 0 })).toMatchObject([{ item: 'carrot', ready: false }]);
    expect(tonightRows(thursday, asks, stocked, menu).today[0]?.row).toMatchObject({ request: 'carrot_soup', onMenu: true });
  });

  it('does not reveal unmet guests or render a stale item identifier', () => {
    expect(requestedFinds(pending, regularRows({}, []), {})).toEqual([]);
    const stale = { 'world_ask:fenna_dibble:missing_crop': visit };
    expect(requestedFinds(stale, regularRows(pending, []), {})).toEqual([]);
  });
});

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
  const returning = { 'regular:hob_wicket': visit, 'regular:tam_rook': visit };

  it('updates the shared shortfall for Hob and Tam without spending, reserving or starting either recipe', () => {
    const run = vi.fn();
    const { today } = tonightRows(monday, returning, regularRows(returning, []), [], () => ({ label: 'Recipe', run }));
    const bag = Object.freeze({ turnip: 2, potato: 2 });
    expect(jointShortfall(today, bag)).toBe('For both recipes, add 1 Potato + 1 Turnip.');
    expect(jointShortfall(today, { turnip: 3, potato: 2 })).toBe('For both recipes, add 1 Potato.');
    expect(jointShortfall(today, { turnip: 2, potato: 3 })).toBe('For both recipes, add 1 Turnip.');
    expect(jointShortfall(today, { turnip: 3, potato: 3 })).toBe('');
    expect(jointShortfall(today, { turnip: 1, potato: 2 })).toBe('');
    expect(jointShortfall(today, { ...bag, root_ale: 1 })).toBe('');
    expect(run).not.toHaveBeenCalled();
  });

  it('only mentions seeds in the bag for crops still short across both recipes', () => {
    const run = vi.fn();
    const { today } = tonightRows(monday, returning, regularRows(returning, []), [], () => ({ label: 'Recipe', run }));
    const crops = { potato: 2, turnip: 2 };
    const bag = Object.freeze({ ...crops, turnip_seed: 3, potato_seed: 1 });
    const line = 'For both recipes, add 1 Potato + 1 Turnip.';
    expect(jointShortfall(today, { ...crops, carrot_seed: 4, potato_seed: 0 })).toBe(line);
    expect(jointShortfall(today, { ...bag, potato_seed: 0 })).toBe(line + ' Turnip seeds in bag.');
    expect(jointShortfall(today, { ...bag, turnip_seed: 0 })).toBe(line + ' Potato seeds in bag.');
    expect(jointShortfall(today, bag)).toBe(line + ' Seeds for both in bag.');
    expect(jointShortfall(today, { ...bag, turnip: 3 })).toBe('For both recipes, add 1 Potato. Potato seeds in bag.');
    expect(jointShortfall(today, { ...bag, turnip: 3, potato_seed: 0 })).toBe('For both recipes, add 1 Potato.');
    expect(jointShortfall(today, { ...bag, turnip: 3, potato: 3 })).toBe('');
    expect(jointShortfall(today, { ...bag, turnip: 1 })).toBe('');
    expect(jointShortfall(today, { ...bag, root_ale: 1 })).toBe('');
    expect(run).not.toHaveBeenCalled();
  });

  it('only compares two distinct requests needing new batches, even if a skill saved all the crops', () => {
    const bag = { turnip: 2, potato: 2 };
    const recipe = { label: 'Recipe', run: vi.fn() };
    const { today } = tonightRows(monday, returning, regularRows(returning, []), [], () => recipe);
    const [hob, tam] = today;
    expect(jointShortfall([hob!, hob!], bag)).toBe('');
    expect(jointShortfall([...today, tam!], bag)).toBe('');
    expect(jointShortfall([{ ...hob!, action: undefined }, tam!], bag)).toBe('');
    for (const label of ['Check stove', 'Check barrel', 'Collect', 'Put on menu', 'To hatch', 'To taps']) {
      expect(jointShortfall([{ ...hob!, action: { ...recipe, label } }, tam!], bag)).toBe('');
    }
    const mixed = { ...returning, 'regular:tam_rook': second };
    const one = tonightRows(monday, mixed, regularRows(mixed, []), [], () => recipe);
    expect(jointShortfall(one.today, bag)).toBe('');
  });

  it('puts a request first and keeps two guests distinct when they want the same drink', () => {
    const mixed = { ...returning, 'regular:hob_wicket': second };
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
      const progress = { 'regular:hob_wicket': { ...visit, count: 2 * count + 1 }, 'regular_req:hob_wicket': { ...visit, count } };
      return tonightRows(monday, progress, regularRows(progress, []), []).today[0];
    };
    expect(next(1)?.item).toBe('carrot_cider');
    expect(next(3)?.row.request).toBeNull();
    expect(next(3)?.item).toBe('root_ale');
  });
});
