// Pure looks of the 3D tavern: service tags, tap fill, bottle row.
import { describe, expect, it } from 'vitest';
import type { TavernView } from '@pixel-hotel/shared';
import { bottleDrinks, fillFrac, serviceTags, tapFill } from './tavernLooks.ts';

const view = (o: Partial<TavernView> = {}): Pick<TavernView, 'cooks' | 'taps' | 'stash' | 'lowStock' | 'lastLoaded'> => ({ cooks: [], taps: [], stash: [], lowStock: [], lastLoaded: {}, ...o });

describe('service tags', () => {
  it('a ready stove gets a tag with the dish and the count, a cooking one none', () => {
    const cooks = [{ stoveUid: 5, food: 'roasted_turnip' as const, qty: 3, bonus: 1, readyAt: 1000 }];
    expect(serviceTags(view({ cooks }), 500, false, [])).toEqual([]);
    expect(serviceTags(view({ cooks }), 1000, false, [])).toEqual([{ uid: 5, kind: 'stove', item: 'roasted_turnip', level: 'ready', frac: 1, count: 4 }]);
  });
  it('a low tap shows its drink and mugs left, a dry one the remembered drink', () => {
    const taps = [{ standUid: 7, slot: 0, drink: 'root_ale' as const, mugs: 2 }];
    const low = serviceTags(view({ taps, lowStock: [{ uid: 7, kind: 'tap', level: 'low' }] }), 0, false, []);
    expect(low[0]).toMatchObject({ kind: 'tap', item: 'root_ale', level: 'low', count: 2 });
    expect(low[0]!.frac).toBeCloseTo(2 / 12);
    const dry = serviceTags(view({ lowStock: [{ uid: 7, kind: 'tap', level: 'empty' }], lastLoaded: { 'tap:7:0': 'root_ale' } }), 0, false, []);
    expect(dry[0]).toMatchObject({ kind: 'tap', item: 'root_ale', level: 'empty', frac: 0, count: 0 });
  });
  it('names the dry tap even when the first tap remembers its current drink', () => {
    const tags = serviceTags(view({
      taps: [{ standUid: 7, slot: 0, drink: 'root_ale', mugs: 12 }],
      lastLoaded: { 'tap:7:0': 'root_ale', 'tap:7:1': 'carrot_cider' },
      lowStock: [{ uid: 7, kind: 'tap', level: 'empty' }],
    }), 0, false, []);
    expect(tags).toEqual([{ uid: 7, kind: 'tap', item: 'carrot_cider', level: 'empty', frac: 0, count: 0 }]);
  });
  it('skips occupied and never-used hatch slots to find the first remembered empty dish', () => {
    const tags = serviceTags(view({
      stash: [{ pieceUid: 9, slot: 0, dish: 'roasted_turnip', plates: 6 }],
      lastLoaded: { 'stash:9:0': 'roasted_turnip', 'stash:9:2': 'grilled_perch', 'stash:9:3': 'potato_stew' },
      lowStock: [{ uid: 9, kind: 'stash', level: 'empty' }],
    }), 0, true, [9]);
    expect(tags).toEqual([{ uid: 9, kind: 'hatch', item: 'grilled_perch', level: 'empty', frac: 0, count: 0 }]);
  });
  it('an empty hatch only tags while dishes wait in the bag', () => {
    expect(serviceTags(view(), 0, false, [9])).toEqual([]);
    expect(serviceTags(view(), 0, true, [9])).toEqual([{ uid: 9, kind: 'hatch', item: null, level: 'empty', frac: 0, count: 0 }]);
    const stash = [{ pieceUid: 9, slot: 0, dish: 'roasted_turnip' as const, plates: 4 }];
    expect(serviceTags(view({ stash }), 0, true, [9])).toEqual([]);
  });
  it('a hatch that ran dry is not tagged twice', () => {
    const t = serviceTags(view({ lowStock: [{ uid: 9, kind: 'stash', level: 'empty' }] }), 0, true, [9]);
    expect(t).toHaveLength(1);
  });
});

describe('tap fill and bottles', () => {
  it('fill is 0..1 of the cap and never over 1', () => {
    expect(fillFrac(0)).toBe(0);
    expect(fillFrac(6)).toBe(0.5);
    expect(fillFrac(20)).toBe(1);
    expect(tapFill([{ standUid: 1, slot: 1, drink: 'root_ale', mugs: 12 }], 1, 1)).toEqual({ frac: 1, drink: 'root_ale' });
    expect(tapFill([], 1, 0)).toEqual({ frac: 0, drink: null });
  });
  it('one bottle per drink that is on, capped by 3 per bar piece', () => {
    const rows = [{ id: 'root_ale', on: true }, { id: 'roasted_turnip', on: true }, { id: 'carrot_cider', on: false }, { id: 'beet_beer', on: true }] as never[];
    const isDrink = (id: string): boolean => id !== 'roasted_turnip';
    expect(bottleDrinks(rows, isDrink as never, 6)).toEqual(['root_ale', 'beet_beer']);
    expect(bottleDrinks(rows, isDrink as never, 0)).toEqual([]);
    expect(bottleDrinks(rows, isDrink as never, 1, 1)).toEqual(['root_ale']);
  });
});
