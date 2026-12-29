import { expect, it } from 'vitest';
import { explorePlaces, firstMix } from './explorePlaces.ts';
import type { StageView } from './staging.ts';
import { tryNext, type TryNextFacts } from './tryNext.ts';

const view = (open: StageView['open'], used: StageView['open'] = []): StageView => ({ staged: true, open, next: null, used });
const none = { roomSeen: true, canGoOnline: false };

it('offers only open places never used, the pillars before the room and online', () => {
  expect(explorePlaces(view([]), { roomSeen: false, canGoOnline: true })).toEqual(['hotel', 'online']);
  expect(explorePlaces(view(['mine', 'crypt', 'lake', 'land'], ['lake']), { roomSeen: false, canGoOnline: false })).toEqual(['crypt', 'mine', 'hotel']);
  expect(explorePlaces(view(['lake'], ['lake']), none)).toEqual([]);
  expect(explorePlaces({ staged: false, open: ['lake'], next: null }, { roomSeen: false, canGoOnline: true })).toEqual([]);
});

it('mixing seeds comes first, once two kinds of block seeds are there and until the first mix', () => {
  expect(firstMix({ dirt_seed: 1, stone_seed: 2 }, [])).toBe(true);
  expect(firstMix({ dirt_seed: 3, stone_seed: 0, turnip_seed: 4 }, [])).toBe(false);
  expect(firstMix({ dirt_seed: 1, song_block_seed: 1 }, [])).toBe(false);
  expect(firstMix({ song_block_seed: 1, dirt_seed: 1, stone_seed: 1 }, undefined)).toBe(true);
  expect(firstMix({ dirt_seed: 1, stone_seed: 2 }, ['dirt+stone'])).toBe(false);
  expect(explorePlaces(view(['land', 'lake']), { ...none, canMix: true })).toEqual(['splice', 'lake']);
  expect(explorePlaces(view([]), { ...none, canMix: true })).toEqual([]);
});

it('the beach is offered until it was seen', () => {
  expect(explorePlaces(view([]), { ...none, beachSeen: false })).toEqual(['beach']);
  expect(explorePlaces(view([]), { ...none, beachSeen: true })).toEqual([]);
  expect(explorePlaces(view([]), none)).toEqual([]);
});

const busy: TryNextFacts = {
  now: 10, commissions: null, brews: [{ readyAt: 0 }], cooks: [{ readyAt: 0 }], farm: { ripe: 2, growing: 0 }, quests: [], book: [], gear: [], open: [],
};

it('a new place always gets one of the three rows, after the work that waits', () => {
  const g = tryNext({ ...busy, explore: ['crypt', 'mine'] });
  expect(g.map((x) => x.loop)).toEqual(['brew', 'cook', 'explore']);
  expect(g[2]).toMatchObject({ go: 'explore', place: 'crypt', title: 'Fight in the crypt' });
  expect(tryNext(busy).map((x) => x.loop)).toEqual(['brew', 'cook', 'plant']);
});

it('more places fill only rows that would stay empty', () => {
  const g = tryNext({ ...busy, cooks: [], farm: null, explore: ['lake', 'hotel', 'online'] });
  expect(g.map((x) => x.place ?? x.loop)).toEqual(['brew', 'lake', 'hotel']);
  expect(tryNext({ ...busy, explore: ['lake'] }, 1).map((x) => x.loop)).toEqual(['brew']);
});
