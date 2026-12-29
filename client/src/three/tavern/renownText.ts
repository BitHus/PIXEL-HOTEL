// K1 slice 4 THE RENOWN LADDER: the words of the Renown panel and the rank-up toast (pure, tested in renownText.test.ts). No rules: the numbers come from the GameAPI.
import { PARTY_GOAL_RENOWN, PARTY_HOLD_MS, PARTY_MIN_SEATS, SIGNATURE_GOAL_RENOWN, SIGNATURE_MIN_SERVED, stageStep } from '@pixel-hotel/shared';
import { getMaterialType, isMaterialId, type RenownStep, GUEST_RAMP_ENABLED, GUEST_RAMP_LEVELS, guestBaseForLevel, guestLimitOf, RENOWN_RANKS, unlockLines, type RenownView } from '@pixel-hotel/shared';
import { recipeName } from '../../ui/recipeBookModel.ts';

/** GUEST RAMP: the toast when the first guests are served and the limit goes from one to two (shown once, when nobody is walking in). */
export const RAMP_START_TOAST = 'Next goal: two more chairs at your table. See Try next.';

/** The levels that add a guest between two levels (ramp: GUEST_RAMP_LEVELS; off: every level up to the cap). */
const levelGuests = (previous: number, level: number, on: boolean): number =>
  on ? GUEST_RAMP_LEVELS.filter((l) => l > previous && l <= level).length : guestBaseForLevel(level) - guestBaseForLevel(previous);

/**
 * The Renown panel's guest line, e.g. "Guest limit 3 at once. Next: rank Warm stop or level 4 adds one." When the seats are the
 * limit it says so ("Every seat is taken: ..."): buying a table only helps then. seats = the tavern's guest seats (absent = unknown);
 * learning = the first guests are still coming one at a time (firstGuestsPatient).
 */
export function guestLimitLine(v: Pick<RenownView, 'guestBase' | 'renown'>, level: number, seats?: number, learning = false, on = GUEST_RAMP_ENABLED): string {
  const cap = guestLimitOf(v, on);
  if (!on) return 'Guest limit ' + cap + (guestBaseForLevel(level + 1) > guestBaseForLevel(level) ? ' at once. Level ' + (level + 1) + ' adds one.' : ' at once.');
  if (seats !== undefined && seats < cap) return `Guest limit ${seats} at once. Every seat is taken: add a table or stools for more guests.`;
  if (learning) return `Guest limit ${cap} at once. Serve your first guests and more may sit at once.`;
  const rank = RENOWN_RANKS.find((k) => k.renown > v.renown && ((k.seats ?? 0) + (k.guestStep ?? 0)) > 0);
  const lv = GUEST_RAMP_LEVELS.find((l) => l > level);
  const next = [rank ? `rank ${rank.name}` : '', lv !== undefined ? `level ${lv}` : ''].filter(Boolean).join(' or ');
  return `Guest limit ${cap} at once.` + (next ? ` Next: ${next} adds one.` : '');
}

/** The level-up toast, e.g. "Level 4! One more guest at a time, 1 skill point". */
export function levelToast(previous: number, level: number, points: number, on = GUEST_RAMP_ENABLED): string {
  const extra = levelGuests(previous, level, on);
  const guests = extra <= 0 ? '' : on ? (extra === 1 ? ' One more guest at a time' : ` ${extra} more guests at a time`) : ' +' + extra + ' guest' + (extra === 1 ? '' : 's');
  return 'Level ' + level + '!' + guests + (points > 0 ? (extra > 0 ? ', ' : ' ') + points + ' skill point' + (points === 1 ? '' : 's') : '');
}

/** The head line, e.g. "Rank 2: Warm stop" (before rank 1: "New tavern"). */
export function renownTitle(v: Pick<RenownView, 'rank' | 'name'>): string {
  return v.rank > 0 ? `Rank ${v.rank}: ${v.name}` : v.name;
}

/** The line under the bar, e.g. "1,050 / 1,500 renown" or "12,400 renown: the top rank". */
export function renownBarLine(v: Pick<RenownView, 'renown' | 'next'>): string {
  const n = (x: number): string => x.toLocaleString('en-US');
  return v.next === null ? `${n(v.renown)} renown: the top rank` : `${n(v.renown)} / ${n(v.next)} renown`;
}

/** The rank-up toast, e.g. "Renown rank 3: Busy house! Guest limit 9, Gift: Regulars' tally board." */
export function rankUpText(rank: number, guestMaxBase: number): string {
  const k = RENOWN_RANKS.find((r) => r.rank === rank);
  if (!k) return '';
  const lines = unlockLines(rank, guestMaxBase);
  return `Renown rank ${rank}: ${k.name}!${lines.length > 0 ? ` ${lines.join(', ')}.` : ''}`;
}

/** LEARNING RECIPES: what the next step gives, e.g. "Next at 240: a page of your choice." */
export function nextStepLine(next: Pick<RenownStep, 'renown' | 'make'> | null): string {
  if (!next) return '';
  const gift = next.make === 'choose' ? 'a page of your choice' : next.make === 'house' ? 'your own dish gets a page' : `the ${isMaterialId(next.make) ? getMaterialType(next.make).name : recipeName(next.make)} recipe`;
  return `Next at ${next.renown.toLocaleString('en-US')}: ${gift}.`;
}

/** How renown is earned (the panel's foot line). */
export const RENOWN_HOW = 'Every guest you serve gives renown: more for a varied menu, a cosy seat and a perfect pour. Renown is never lost.';

/** One suggestion in the gap between rank two and the claw. Existing achievements still count. */
export function tavernGoalLine(renown: number, signature?: string, partyDone = false): string | null {
  if (renown >= stageStep('claw').renown || renown < stageStep('bench').renown) return null;
  if (renown >= PARTY_GOAL_RENOWN) return partyDone
    ? 'Full House earned! Try to fill every seat again.'
    : `Keep all seats filled for ${PARTY_HOLD_MS / 1000} seconds to start a party. You need at least ${PARTY_MIN_SEATS} seats.`;
  if (renown >= stageStep('wishGroup').renown) return 'Watch for a note at your door. Set a table for the group before you invite them in.';
  if (renown >= stageStep('showcase').renown) return 'Place a curio shelf and display a favourite find.';
  if (renown >= SIGNATURE_GOAL_RENOWN) return signature
    ? `Try serving your house special, ${signature}.`
    : `Serve the same dish ${SIGNATURE_MIN_SERVED} times to make it your house special.`;
  return 'Try ingredients on the Workshop bench to discover a hidden recipe.';
}
