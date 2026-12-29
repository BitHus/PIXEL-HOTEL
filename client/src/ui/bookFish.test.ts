import { bookEntries, createNewPlayer, FISH_PAGES } from '@pixel-hotel/shared';
import { expect, it } from 'vitest';
import { bookCardFacts } from './bookCardText.ts';

it('the Fish tab knows every fish of the pages, with its size range (bookFish.ts reads both)', () => {
  const entries = bookEntries('fish');
  for (const id of FISH_PAGES.flatMap((p) => p.fish)) expect(entries.find((e) => e.id === id)?.cm, id).toBeDefined();
});
it('the facts the big view leaves out or replaces still have these names', () => {
  const p = { ...createNewPlayer(undefined, 0).player, seen: { mudfin: { count: 1, firstSeenAt: 5 } } };
  const labels = bookCardFacts(p, bookEntries('fish').find((e) => e.id === 'mudfin')!).map((f) => f.label);
  expect(labels).toEqual(expect.arrayContaining(['Best', 'Size', 'Next stamp', 'Where']));
});
