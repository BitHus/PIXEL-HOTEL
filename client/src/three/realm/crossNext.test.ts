import { expect, it } from 'vitest';
import { crossNext } from './crossNext.ts';

const bricks = { from: 'splice', item: 'brick', qty: 2 } as const;

it('offers the two bridge posts from a clay and stone harvest even without a bonus seed', () => {
  expect(crossNext([bricks], new Set())).toEqual({ item: 'brick', text: '2 bricks for posts' });
  expect(crossNext([{ ...bricks, item: 'brick_seed', qty: 1 }, bricks], new Set())?.item).toBe('brick');
});

it('skips other sources, seed-only pickups, single bonuses and previous offers', () => {
  expect(crossNext([], new Set())).toBeNull();
  expect(crossNext([{ ...bricks, from: 'block_break' }, { ...bricks, from: 'harvest' }, { ...bricks, from: 'drop' },
    { ...bricks, qty: 1 }, { ...bricks, item: 'brick_seed' }], new Set())).toBeNull();
  expect(crossNext([bricks], new Set(['brick']))).toBeNull();
  expect(crossNext([bricks, { ...bricks, item: 'clay', qty: 4 }], new Set(['brick']))?.text).toBe('4 clay blocks');
  expect(crossNext([{ ...bricks, item: 'mossy_stone' }], new Set())?.text).toBe('2 mossy stones');
});

it('adds separate pickups from the same cross material in this tick and counts merged piles once', () => {
  expect(crossNext([bricks, { ...bricks, qty: 3 }, { ...bricks, from: 'block_break' }, { ...bricks, item: 'clay' }], new Set())?.text)
    .toBe('5 bricks for posts');
  expect(crossNext([{ ...bricks, qty: 4 }], new Set())?.text).toBe('4 bricks for posts');
});
