// PocketBarrel's everyday money is gems. Keep fees, prices, rewards and wallet help in the word used by the gem pill.
export const MONEY_WORDS = 'gems';
export const MONEY_WORD = 'gem';

/** "gems" / "Gems" (capitalised on request). */
export function moneyWords(capital = false): string {
  return capital ? MONEY_WORDS.charAt(0).toUpperCase() + MONEY_WORDS.slice(1) : MONEY_WORDS;
}

/** "10 gems", "1 gem". */
export function moneyText(n: number): string {
  return `${n} ${n === 1 ? MONEY_WORD : MONEY_WORDS}`;
}
