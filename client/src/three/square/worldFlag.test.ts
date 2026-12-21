import { describe, expect, it } from 'vitest';
import { honouredSearch } from '../../api/pageQuery.ts';
import { ROADS } from './ringPlan.ts';
import { bigWorldOf } from './worldFlag.ts';
import { townRoad } from '@pixel-hotel/shared';

describe('W0 dev word ?world=big', () => {
  it('only the exact word big turns it on', () => {
    expect(bigWorldOf('big')).toBe(true);
    for (const q of [null, '', '1', 'BIG', 'small']) expect(bigWorldOf(q)).toBe(false);
  });

  it('is a trial word: a public host never reads it', () => {
    expect(honouredSearch('?world=big', false)).toBe('');
    expect(honouredSearch('?world=big', true)).toBe('?world=big');
  });

  it('the outer ring draws the very roads the big world walks (one source: stalls.json town.roads)', () => {
    for (const id of ['south', 'west', 'east']) expect(ROADS.find((r) => r.id === id)?.pts).toEqual(townRoad(id)?.pts);
  });
});
