import { expect, it } from 'vitest';
import { getPack, jewelBook, packPool, worksGrids } from '@pixel-hotel/shared';
import { bookPageOf } from './bookPage.ts';

it('finds the page of a block, a seed, a jewel and a worked block', () => {
  expect(bookPageOf('dirt')).toEqual({ tab: 'blocks', key: 'dirt' });
  expect(bookPageOf('dirt_seed')).toEqual({ tab: 'food', key: 'dirt_seed' });
  const jewel = jewelBook({})[0]!.id;
  expect(bookPageOf(jewel)).toEqual({ tab: 'jewels', key: `jewel:${jewel}` });
  const works = worksGrids({}).flatMap((g) => g.rows.flatMap((r) => r.cells)).filter((c) => c !== null).map((c) => bookPageOf(c.id));
  expect(works.every((p) => p !== null)).toBe(true);
  expect(works.some((p) => p?.tab === 'works')).toBe(true);
});

it('has no page for clothes', () => {
  for (const i of packPool(getPack('common_clothes')!.pool)) expect(bookPageOf(i.id)).toBeNull();
});
