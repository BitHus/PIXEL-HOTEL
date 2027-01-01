import { describe, expect, it } from 'vitest';
import { applyGains, emptyMeta, isFavourite, isNew, markSeen, newIds, NEW_MAX, nextSort, parseMeta, sortEntries, toggleFavourite, withoutFavourites } from './inventoryMeta3d.ts';
import type { InvEntry } from './inventoryModel3d.ts';

const e = (id: string, count: number, over: Partial<InvEntry> = {}): InvEntry => ({ id, kind: 'material', tab: 'blocks', name: id, rank: 'common', count, hotbar: null, bagSlot: null, ...over });

describe('new badges', () => {
  it('a first open on a device marks nothing new', () => {
    const m = applyGains(emptyMeta(), [e('dirt', 5)], true);
    expect(isNew(m, e('dirt', 5))).toBe(false);
  });
  it('only a kind never held before is new, until looked at; a bigger stack is not', () => {
    let m = applyGains(emptyMeta(), [e('dirt', 5)], true);
    m = applyGains(m, [e('dirt', 8), e('wood', 2)]);
    expect(isNew(m, e('dirt', 8))).toBe(false);
    expect(isNew(m, e('wood', 2))).toBe(true);
    // a refresh without a gain keeps the state
    m = applyGains(m, [e('dirt', 8), e('wood', 2)]);
    expect(isNew(m, e('dirt', 8))).toBe(false);
    expect(isNew(m, e('wood', 2))).toBe(true);
    m = markSeen(m, e('wood', 2));
    expect(isNew(applyGains(m, [e('dirt', 8), e('wood', 9)]), e('wood', 9))).toBe(false);
  });
  it('spending and gaining again shows no ribbon', () => {
    let m = applyGains(emptyMeta(), [e('dirt', 5)], true);
    m = applyGains(m, [e('dirt', 2)]);
    expect(isNew(m, e('dirt', 2))).toBe(false);
    m = applyGains(m, [e('dirt', 3)]);
    expect(isNew(m, e('dirt', 3))).toBe(false);
  });
  it('sorts a returned stack first, without a ribbon, after the original stack disappeared', () => {
    let m = applyGains(emptyMeta(), [e('dirt', 5)], true);
    const stone = e('stone', 2);
    m = applyGains(m, [stone]);
    const dirt = e('dirt', 1);
    m = applyGains(m, [stone, dirt]);
    expect(isNew(m, dirt)).toBe(false);
    expect(sortEntries([stone, dirt], 'newest', m)).toEqual([dirt, stone]);
  });
  it('a gain does not restamp on every refresh', () => {
    let m = applyGains(emptyMeta(), [e('a', 1)], true);
    m = applyGains(m, [e('a', 2)]);
    const s = m.stamp.a;
    m = applyGains(m, [e('a', 2)]);
    expect(m.stamp.a).toBe(s);
  });
});

describe('favourites', () => {
  it('toggles and is skipped by drop / trade pickers', () => {
    let m = emptyMeta();
    m = toggleFavourite(m, 'dirt');
    expect(isFavourite(m, 'dirt')).toBe(true);
    expect(withoutFavourites(['dirt', 'wood'], m)).toEqual(['wood']);
    m = toggleFavourite(m, 'dirt');
    expect(withoutFavourites(['dirt', 'wood'], m)).toEqual(['dirt', 'wood']);
  });
});

describe('HUD 27 DEC: few NEW words', () => {
  it('only the latest new kinds say so, the next ones never come up later once the bag was seen', () => {
    let m = applyGains(emptyMeta(), [e('dirt', 1)], true);
    const bag = ['dirt', 'a', 'b', 'c', 'd', 'e'].map((id) => e(id, 1));
    for (let i = 2; i <= bag.length; i++) m = applyGains(m, bag.slice(0, i));
    expect([...newIds(m, bag)]).toEqual(['e', 'd', 'c']);
    expect(newIds(m, bag).size).toBe(NEW_MAX);
    for (const x of bag) m = markSeen(m, x);
    expect(newIds(m, bag).size).toBe(0);
  });
});

describe('sort', () => {
  const list = [e('b', 2, { rank: 'rare', tab: 'seeds' }), e('a', 9, { rank: 'common' }), e('c', 5, { rank: 'legendary', tab: 'furniture' })];
  const none = { stamp: {} };
  it('bag keeps the order', () => expect(sortEntries(list, 'slot', none).map((x) => x.id)).toEqual(['b', 'a', 'c']));
  it('kind groups by tab', () => expect(sortEntries(list, 'kind', none).map((x) => x.id)).toEqual(['b', 'c', 'a']));
  it('rank puts the rarest first', () => expect(sortEntries(list, 'rank', none).map((x) => x.id)).toEqual(['c', 'b', 'a']));
  it('count puts the biggest first', () => expect(sortEntries(list, 'count', none).map((x) => x.id)).toEqual(['a', 'c', 'b']));
  it('newest by stamp', () => expect(sortEntries(list, 'newest', { stamp: { b: 3, c: 7 } }).map((x) => x.id)).toEqual(['c', 'b', 'a']));
  it('cycles through every mode', () => {
    let m = nextSort('slot');
    const seen = [m];
    for (let i = 0; i < 4; i++) seen.push((m = nextSort(m)));
    expect(new Set(seen).size).toBe(5);
  });
});

describe('storage shape', () => {
  it('reads junk as empty and keeps good values', () => {
    expect(parseMeta('{{')).toEqual(emptyMeta());
    expect(parseMeta(null)).toEqual(emptyMeta());
    const m = parseMeta(JSON.stringify({ seen: { a: 1, b: 'x' }, fav: ['a', 3], sort: 'rank', seq: 4 }));
    expect(m.seen).toEqual({ a: 1 });
    expect(m.fav).toEqual(['a']);
    expect(m.sort).toBe('rank');
    expect(parseMeta('{"sort":"nope"}').sort).toBe('kind');
    expect(parseMeta('{"sort":"slot"}').sort).toBe('kind'); // the old stored default
    expect(parseMeta('{"sort":"slot","picked":true}').sort).toBe('slot'); // the player's own choice stays
  });
});
