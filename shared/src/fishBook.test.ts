import { describe, expect, it } from 'vitest';
import { FISH_TYPES } from './fish.ts';
import { bestFish, FISH_PAGES, fishHint, fishPageFull, fishPageOf, newlyFullPages, pageFilledBy } from './fishBook.ts';
import { createNewPlayer } from './newPlayer.ts';
import type { SeenMap } from './types.ts';

const seenOf = (ids: readonly string[], at = 5): SeenMap => Object.fromEntries(ids.map((id) => [id, { count: 1, firstSeenAt: at }]));
const page = FISH_PAGES[0]!;

describe('the fish book', () => {
  it('has every species on exactly one page of six', () => {
    expect(FISH_PAGES.flatMap((p) => p.fish).sort()).toEqual(FISH_TYPES.map((f) => f.id).sort());
    expect(FISH_PAGES.map((p) => p.fish.length)).toEqual([6, 6, 6, 6, 6, 6, 6]);
    expect(fishPageOf('old_boot')).toBe(-1);
  });
  it('a page is full with all six, and its moment comes once: a later look finds nothing new', () => {
    expect(fishPageFull(page, seenOf(page.fish.slice(1)))).toBe(false);
    const seen = { ...seenOf(page.fish), [page.fish[2]!]: { count: 1, firstSeenAt: 90 } };
    expect(newlyFullPages(seen, 50)).toEqual([0]);
    expect(newlyFullPages(seen, 90)).toEqual([]);
    expect(newlyFullPages(seenOf(page.fish.slice(1), 90), 50)).toEqual([]);
  });
  it('names the page the sixth catch fills, whether or not the Book already holds it', () => {
    const last = page.fish[5]!;
    expect(pageFilledBy(seenOf(page.fish.slice(0, 5)), last)?.id).toBe(page.id);
    expect(pageFilledBy(seenOf(page.fish), last)?.id).toBe(page.id);
    expect(pageFilledBy(seenOf(page.fish.slice(0, 4)), last)).toBeNull();
    expect(pageFilledBy({}, 'old_boot')).toBeNull();
  });
  it('reads the record, or the size of an older save, and where it lies in the range', () => {
    expect(bestFish({}, 'lantern_carp')).toBeNull();
    expect(bestFish({ biggest: { lantern_carp: 45 } }, 'lantern_carp')).toEqual({ cm: 45, at: 0.5 });
    expect(bestFish({ biggest: { lantern_carp: 45 }, fishRecords: { lantern_carp: { cm: 60, g: 1, at: 1 } } }, 'lantern_carp')).toEqual({ cm: 60, at: 1 });
  });
  it('has a hint for every species that never gives its name', () => {
    const p = createNewPlayer(undefined, 0).player;
    for (const f of FISH_TYPES) {
      const hint = fishHint(f.id, p);
      expect(hint, f.id).not.toContain('Nobody');
      expect(hint.toLowerCase(), f.id).not.toContain(f.name.toLowerCase());
    }
  });
});
