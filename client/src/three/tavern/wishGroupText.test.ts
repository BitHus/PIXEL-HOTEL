import { describe, expect, it } from 'vitest';
import type { WishGroupView, WishNeedView } from '@pixel-hotel/shared';
import { groupLine, needCount, needHint } from './wishGroupText.ts';

const need = (o: Partial<WishNeedView>): WishNeedView => ({ kind: 'piece', label: 'Barrel', have: 0, want: 1, ok: false, icon: 'barrel', bag: null, buy: 'barrel', ...o });
const view = (o: Partial<WishGroupView>): WishGroupView => ({ id: 'pond_crew', name: 'The pond crew', note: '', here: false, coming: false, served: 0, size: 3, needs: [], ready: false, tableFree: true, renown: 30, ...o });

describe('wish group card words', () => {
  it('a missing piece names its price and its stall; one in the bag says so; a done one says nothing', () => {
    expect(needHint(view({}), need({}))).toMatch(/^\d+ gems at .+\.$/);
    expect(needHint(view({}), need({ bag: 'rain_barrel' }))).toBe('Rain barrel is in your bag.');
    expect(needHint(view({}), need({ bag: 'barrel' }))).toBe('In your bag.');
    expect(needHint(view({}), need({ ok: true }))).toBeNull();
    expect(needCount(need({}))).toBe('Missing');
    const close = need({ kind: 'seats', have: 3, want: 3, crowded: true, bag: 'chair', buy: 'chair' });
    expect(needHint(view({}), close)).toContain('Spread the chairs');
    expect(needHint(view({}), { ...close, bag: null, buy: 'long_table' })).toMatch(/^Long table: \d+ gems at/);
    expect(needCount(close)).toBe('Too close');
  });
  it('drink goes on a tap, food on the counter, and food in the bag is named', () => {
    const wish = need({ kind: 'wish', want: 3, bag: null, buy: null, inBag: 0 });
    expect(needHint(view({ id: 'mill_hands' }), wish)).toBe('Brew it and fill a tap.');
    expect(needHint(view({}), wish)).toBe('Any kind will do. Cook it and put it on the food counter.');
    expect(needHint(view({}), { ...wish, inBag: 2 })).toBe('2 in your bag. Put them on the food counter.');
    expect(needCount(wish)).toBe('0 of 3');
  });
  it('the line: not ready, no free table, ready, inside', () => {
    expect(groupLine(view({}))).toContain('The note stays');
    expect(groupLine(view({ ready: true, tableFree: false }))).toContain('as soon as a table is free');
    expect(groupLine(view({ coming: true }))).toContain('something is missing');
    expect(groupLine(view({ ready: true }))).toContain('All set');
    expect(groupLine(view({ here: true, served: 2 }))).toContain('2 of 3 served');
  });
});
