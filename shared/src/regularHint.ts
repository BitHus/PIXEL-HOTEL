// IDEAS B8 A REGULAR POINTS (coder 19 Dec B): on a busy night a regular who knows you and was already served (eating) names the order
// that has waited most (the lowest patience left among the orders that already called out). Only a hint: the regular does no work, no
// money, no renown, no rng, no counter. Each regular hints once per visit (Guest.hinted), each waiting guest is named once (Guest.pointedAt);
// both are runtime guest fields (guests are runtime state, no SAVE bump).
import data from '../data/regularRemarks.json';
import { REGULAR_HINT_MIN_VISITS, REGULAR_HINT_MIN_WAITING } from './config.ts';
import { getMaterialType } from './materials.ts';
import { fillPiece } from './regularRemark.ts';
import { riddleOpen } from './riddle.ts';
import type { Guest } from './tavern.ts';

const LINES = (data as unknown as { busy: string[] }).busy;

type HintGuest = Pick<Guest, 'id' | 'phase' | 'order' | 'warned' | 'patienceMs' | 'regular' | 'seated' | 'kind2' | 'hinted' | 'pointedAt'>;

/** The busy line for an order item (the visit count picks the line, so it never repeats within one regular's run of visits). */
export function busyLine(itemName: string, visits: number): string {
  const line = LINES[Math.abs(Math.floor(visits)) % LINES.length] ?? '';
  return fillPiece(line.replace(/\{item\}/g, '{piece}'), itemName);
}

/**
 * The hint to give now, or null: the first seated, eating regular (lowest id first, stable) with at least REGULAR_HINT_MIN_VISITS visits
 * who has not hinted this visit, when at least REGULAR_HINT_MIN_WAITING table guests wait on an order; the target = the waiting guest
 * that called out with the least patience left, never named before and never an unguessed riddle (its item is still a secret).
 */
export function busyHint(guests: readonly HintGuest[], visitsOf: (regularId: string) => number): { fromId: number; targetId: number; text: string } | null {
  const waiting = guests.filter((g) => g.phase === 'order' && g.order && g.kind2 !== 'bar');
  if (waiting.length < REGULAR_HINT_MIN_WAITING) return null;
  const target = waiting
    .filter((g) => g.warned && g.pointedAt !== true && !g.regular && !riddleOpen(g.order))
    .sort((a, b) => a.patienceMs - b.patienceMs || a.id - b.id)[0];
  if (!target?.order) return null;
  const from = guests
    .filter((g) => g.regular && g.phase === 'eat' && g.seated && g.hinted !== true && visitsOf(g.regular) >= REGULAR_HINT_MIN_VISITS)
    .sort((a, b) => a.id - b.id)[0];
  if (!from?.regular) return null;
  return { fromId: from.id, targetId: target.id, text: busyLine(getMaterialType(target.order.item).name, visitsOf(from.regular)) };
}
