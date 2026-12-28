import { expect, it } from 'vitest';
import { STASH_CAP, type StashCard } from '@pixel-hotel/shared';
import { counterBatch, counterShort } from './counterShort.ts';

const card = (slot: number, dish: string | null = null, plates = 0): StashCard => ({ pieceUid: 8, slot, dish, plates, cap: STASH_CAP }) as StashCard;

it('counts the dish on the counter and the slot that ran dry of it, less the bag and the stove', () => {
  const cards = [card(0, 'potato_stew', 4), card(1), card(2, 'carrot_soup', 1)];
  const memo = { 'stash:8:1': 'potato_stew' } as const;
  expect(counterShort('potato_stew', cards, memo, 0, [])).toBe(2 + STASH_CAP);
  expect(counterShort('potato_stew', cards, memo, 3, [{ stoveUid: 1, food: 'potato_stew', qty: 2, bonus: 1, readyAt: 9 }, { stoveUid: 2, food: 'carrot_soup', qty: 5, readyAt: 9 }])).toBe(2);
  expect(counterShort('potato_stew', cards, memo, 50, [])).toBe(0);
});

it('asks nothing for a dish the counter never held', () => {
  expect(counterShort('roasted_turnip', [card(0), card(1)], {}, 0, [])).toBe(0);
  expect(counterShort('roasted_turnip', [card(0)], { 'stash:8:0': 'potato_stew' }, 0, [])).toBe(0);
  expect(counterShort('roasted_turnip', [], {}, 0, [])).toBe(0);
});

it('cooks two for a shortage of three with one free dish, within the crops', () => {
  expect(counterBatch(3, 1, 5)).toBe(2);
  expect(counterBatch(6, 0, 4)).toBe(4);
  expect(counterBatch(1, 3, 5)).toBe(1);
  expect(counterBatch(0, 0, 5)).toBe(0);
  expect(counterBatch(3, 0, 0)).toBe(0);
});
