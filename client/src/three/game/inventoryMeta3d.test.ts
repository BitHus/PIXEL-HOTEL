import { describe, expect, it } from 'vitest';
import { applyGains, emptyMeta, isFavourite, isNew, markSeen, nextSort, parseMeta, sortEntries, toggleFavourite, withoutFavourites } from './inventoryMeta3d.ts';
import type { InvEntry } from './inventoryModel3d.ts';

const e = (id: string, count: number, over: Partial<InvEntry> = {}): InvEntry => ({ id, kind: 'material', tab: 'blocks', name: id, rank: 'common', count, hotbar: null, bagSlot: null, ...over });

describe('new badges', () => {
  it('a first open on a device marks nothing new', () => {
    const m = applyGains(emptyMeta(), [e('dirt', 5)], true);
    expect(isNew(m, e('dirt', 5))).toBe(false);
  });
  it('a new item and a bigger stack are new until looked at', () => {
    let m = applyGains(emptyMeta(), [e('dirt', 5)], true);
    m = applyGains(m, [e('dirt', 8), e('wood', 2)]);
    expect(isNew(m, e('dirt', 8))).toBe(true);
    expect(isNew(m, e('wood', 2))).toBe(true);
    m = markSeen(m, e('dirt', 8));
    expect(isNew(m, e('dirt', 8))).toBe(false);
    expect(isNew(m, e('wood', 2))).toBe(true);
    // a refresh without a gain keeps the state
    m = applyGains(m, [e('dirt', 8), e('wood', 2)]);
    expect(isNew(m, e('dirt', 8))).toBe(false);
    expect(isNew(m, e('wood', 2))).toBe(true);
  });
  it('spending lowers the mark so gaining again shows new', () => {
    let m = applyGains(emptyMeta(), [e('dirt', 5)], true);
    m = applyGains(m, [e('dirt', 2)]);
    expect(isNew(m, e('dirt', 2))).toBe(false);
    m = applyGains(m, [e('dirt', 3)]);
    expect(isNew(m, e('dirt', 3))).toBe(true);
  });
  it('marks a smaller stack NEW and sorts it first after the original stack disappeared', () => {
    let m = applyGains(emptyMeta(), [e('dirt', 5)], true);
    const stone = e('stone', 2);
    m = applyGains(m, [stone]);
    const dirt = e('dirt', 1);
    m = applyGains(m, [stone, dirt]);
    expect(isNew(m, dirt)).toBe(true);
    expect(sortEntries([stone, dirt], 'newest', m)).toEqual([dirt, stone]);
    expect(isNew(markSeen(m, dirt), dirt)).toBe(false);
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

describe('sort', () => {
  const list = [e('b', 2, { rank: 'rare', tab: 'seeds' }), e('a', 9, { rank: 'common' }), e('c', 5, { rank: 'legendary', tab: 'furniture' })];
  const none = { stamp: {} };
  it('bag keeps the order', () => expect(sortEntries(list, 'slot', none).map((x) => x.id)).toEqual(['b', 'a', 'c']));
  it('kind groups by tab', () => expect(sortEntries(list, 'kind', none).map((x) => x.id)).toEqual(['a', 'b', 'c']));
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
    expect(parseMeta('{"sort":"nope"}').sort).toBe('slot');
  });
});
