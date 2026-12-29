// K1 slices 5 + 6 (3D): the words of the commission board and the cravings chalkboard. Pure text from what the GameAPI returned
// (shared/src/commissions.ts, cravings.ts); no rules here.
import { getMaterialType, rankInfo, seasonalAlternative, type CommissionBoard, type CommissionCard, type CommissionRefusal, type MaterialId, type RecipeKnower, type WeekCravings } from '@pixel-hotel/shared';
import { moneyWords } from '../../ui/moneyWord.ts';

const nameOf = (id: string): string => getMaterialType(id as MaterialId).name;

export const BOARD_HOW = 'Requests stay until you fill them. A filled request is replaced the next day. Hand-ins come from your bag, never from the taps or the food counter.';

/** "The board opens at renown rank 1 (Known door)." */
export function boardClosedText(fromRank: number): string {
  return `The board opens at renown rank ${fromRank} (${rankInfo(fromRank)?.name ?? ''}). Serve guests to earn renown.`;
}

/** "Today: 11 of 25 gems paid, 2 hand-ins left." */
export function boardDayLine(b: Pick<CommissionBoard, 'cap' | 'paidToday' | 'handInsLeft'>): string {
  return `Today: ${b.paidToday} of ${b.cap} ${moneyWords()} paid, ${b.handInsLeft} hand-in${b.handInsLeft === 1 ? '' : 's'} left.`;
}

/** "2 x Root ale" */
export function cardTitle(c: Pick<CommissionCard, 'item' | 'qty'>): string {
  return `${c.qty} x ${nameOf(c.item)}`;
}

/** "Pays 22 gems + 16 renown" */
export function cardPay(c: Pick<CommissionCard, 'gems' | 'renown'>): string {
  return `Pays ${c.gems} ${moneyWords()} + ${c.renown} renown`;
}

/** The line under a card: what you hold, or why it waits. */
export function cardState(c: Pick<CommissionCard, 'have' | 'qty' | 'filled' | 'refusal'>): string {
  if (c.filled) return 'Done. A new request comes tomorrow.';
  return refusalText(c.refusal) ?? `In your bag: ${c.have} of ${c.qty}. Ready to hand in.`;
}

/** Why a hand-in waits (null = it can go). */
export function refusalText(r: CommissionRefusal | null, have?: number, qty?: number): string | null {
  switch (r) {
    case null:
      return null;
    case 'short':
      return have !== undefined && qty !== undefined ? `In your bag: ${have} of ${qty}.` : 'Not enough in your bag yet.';
    case 'day_cap':
      return 'This one pays more than what is left for today. Hand it in tomorrow.';
    case 'day_limit':
      return 'Three hand-ins today: come back tomorrow.';
    case 'filled':
      return 'Done. A new request comes tomorrow.';
    case 'closed':
      return 'The board is not open yet.';
    case 'none':
      return 'No request here.';
  }
}

/** The toast after a hand-in. */
export function handInToast(gems: number, renown: number, tickets = 0): string {
  // L14b: with the carnival on, the hand-in also names its carnival tickets (a bag item).
  const fair = tickets > 0 ? `, +${tickets} carnival ticket${tickets === 1 ? '' : 's'}` : '';
  return gems > 0 ? `Commission done: +${gems} ${moneyWords()}, +${renown} renown${fair}.` : 'Nothing could be handed in yet.';
}

/** The chalkboard's week label: "This week", "Next week", "In 2 weeks". */
export function weekLabel(i: number): string {
  return i === 0 ? 'This week' : i === 1 ? 'Next week' : `In ${i} weeks`;
}

/** One chalkboard row: "Carrot cider + Potato stew". */
export function cravingLine(w: Pick<WeekCravings, 'drink' | 'dish'>): string {
  return `${nameOf(w.drink)} + ${nameOf(w.dish)}`;
}

export function weeklyCravingLine(w: WeekCravings, who: RecipeKnower): string {
  if (w.taste) return nameOf(w.drink) + ' + something ' + w.taste;
  const alternative = seasonalAlternative(w, who);
  return cravingLine(w) + (alternative ? ' or ' + nameOf(alternative) : '');
}

/** GP3-10 found pairings: "Pairings found: Root ale + Roasted turnip, ..." or, with none yet, "Pairings: 14 of 14 to find". Never names an unfound pair. */
export function pairingsLine(found: readonly { drink: string; dish: string }[], total: number): string {
  const left = total - found.length;
  if (found.length === 0) return `Pairings: ${total} of ${total} to find`;
  const list = found.map((p) => `${nameOf(p.drink)} + ${nameOf(p.dish)}`).join(', ');
  return left > 0 ? `Pairings found: ${list} (${left} to find)` : `Pairings found: ${list}`;
}

/** The chalkboard's line under its title. */
export function cravingHow(open: boolean, fromRank: number): string {
  return open
    ? 'Guests crave these: a craved drink or dish pays 15% more and is ordered more often.'
    : `Cravings pay from renown rank ${fromRank} (${rankInfo(fromRank)?.name ?? ''}). Plan ahead: here is what is coming.`;
}
