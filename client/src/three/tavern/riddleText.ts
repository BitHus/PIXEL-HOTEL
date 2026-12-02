// 2.13 RIDDLE ORDERS + GP2 THE WHOLE ROUND: the words the 3D tavern shows (pure, tested). Numbers come from shared config.
import { RIDDLE_TIP_RATE, WHOLE_ROUND_RENOWN, getMaterialType } from '@pixel-hotel/shared';

/** The line under the riddle in the guess sheet. */
export const RIDDLE_HOW = `Pick what fits. A right guess tips ${Math.round(RIDDLE_TIP_RATE * 100)}% more; a wrong one is still paid in full.`;

/** The guest's words as a quote. */
export function riddleQuote(text: string): string {
  return `"${text}"`;
}

/** The toast after a guess. */
export function guessLine(item: string, hit: boolean, tip: number): string {
  const name = getMaterialType(item as never).name;
  return hit ? `Right! ${name} it is${tip > 0 ? ` (+${tip} tip)` : ''}.` : `Not quite, but they will take the ${name.charAt(0).toLowerCase()}${name.slice(1)}.`;
}

/** The toast of a whole round (members = guests in it; tip = the group tip in total, 0 = renown only). */
export function wholeRoundLine(members: number, tip: number): string {
  const renown = members * WHOLE_ROUND_RENOWN;
  return `A whole round! The table raises a toast (+${renown} renown${tip > 0 ? `, +${tip} tip` : ''}).`;
}

/** The orders strip chip's hover title for a riddle. */
export function riddleChipTitle(text: string): string {
  return `A riddle: ${text} Tap to guess.`;
}
