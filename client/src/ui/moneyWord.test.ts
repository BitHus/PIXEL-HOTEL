import { expect, it } from 'vitest';
import { MONEY_WORD, MONEY_WORDS, moneyText, moneyWords, refusedBuyText } from './moneyWord.ts';

it('uses the owner-approved everyday currency word, matching the gem pill', () => {
  expect([MONEY_WORD, MONEY_WORDS, moneyWords(), moneyWords(true)]).toEqual(['gem', 'gems', 'gems', 'Gems']);
  expect([moneyText(1), moneyText(10)]).toEqual(['1 gem', '10 gems']);
});

it('AUDIT 27 DEC: a refused buy only says "not enough" when it is', () => {
  expect(refusedBuyText(5, 10)).toBe('Not enough gems.');
  expect(refusedBuyText(10, 10)).toBe('That is not for sale now.');
});
