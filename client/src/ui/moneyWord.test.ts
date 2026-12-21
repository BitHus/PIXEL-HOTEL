import { expect, it } from 'vitest';
import { MONEY_WORD, MONEY_WORDS, moneyText, moneyWords } from './moneyWord.ts';

it('uses the owner-approved everyday currency word, matching the gem pill', () => {
  expect([MONEY_WORD, MONEY_WORDS, moneyWords(), moneyWords(true)]).toEqual(['gem', 'gems', 'gems', 'Gems']);
  expect([moneyText(1), moneyText(10)]).toEqual(['1 gem', '10 gems']);
});
