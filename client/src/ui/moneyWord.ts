// THE MONEY WORD (FIXLIST TESTER 2 DEC EVENING #5): every player-facing text names the everyday money with ONE word, from here.
// It is the word the gem pill uses today ('Coins: open the catalog', infoPanel 'Coins: your everyday money'). The owner can flip the
// whole game to 'gems' by changing these two constants (Q87 said coins, the HUD icon is a gem: the owner decides).
export const MONEY_WORDS = 'coins';
export const MONEY_WORD = 'coin';

/** "coins" / "Coins" (capitalised on request). */
export function moneyWords(capital = false): string {
  return capital ? MONEY_WORDS.charAt(0).toUpperCase() + MONEY_WORDS.slice(1) : MONEY_WORDS;
}

/** "10 coins", "1 coin". */
export function moneyText(n: number): string {
  return `${n} ${n === 1 ? MONEY_WORD : MONEY_WORDS}`;
}
