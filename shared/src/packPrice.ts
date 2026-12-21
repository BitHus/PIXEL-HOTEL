// CS6 PRICE LINE (docs/ROADMAP.md CS6): the one-line display of a pack's price on its card, the same for everyone.
// Display only: the number is the pack's gemPrice from config PACKS (no price logic, no faucet). Pure.

import type { PackType } from './packs.ts';

/** The pack the price line is shown on (the Common Seeds pack, the seed seller's pack). */
export const PRICE_LINE_PACK = 'basic_seeds';

/** "Same price for everyone today: 240 gems" on the Common Seeds pack card; null for every other pack.
 *  The client passes its money-word formatter (client/src/ui/moneyWord.ts moneyText) so the card says "coins" like the rest. */
export function samePriceLine(
  pack: Pick<PackType, 'id' | 'gemPrice'>,
  priceText: (n: number) => string = (n) => `${n} gems`,
): string | null {
  if (pack.id !== PRICE_LINE_PACK) return null;
  return `Same price for everyone today: ${priceText(pack.gemPrice)}`;
}
