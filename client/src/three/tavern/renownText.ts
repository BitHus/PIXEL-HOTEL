// K1 slice 4 THE RENOWN LADDER: the words of the Renown panel and the rank-up toast (pure, tested in renownText.test.ts). No rules: the numbers come from the GameAPI.
import { guestBaseForLevel, guestLimitOf, RENOWN_RANKS, unlockLines, type RenownView } from '@pixel-hotel/shared';

export function guestLimitLine(v: Pick<RenownView, 'guestBase' | 'renown'>, level: number): string {
  const cap = guestLimitOf(v);
  return 'Guest limit ' + cap + (guestBaseForLevel(level + 1) > guestBaseForLevel(level) ? ' at once. Level ' + (level + 1) + ' adds one.' : ' at once.');
}

export function levelToast(previous: number, level: number, points: number): string {
  const extra = guestBaseForLevel(level) - guestBaseForLevel(previous);
  return 'Level ' + level + '!' + (extra > 0 ? ' +' + extra + ' guest' + (extra === 1 ? '' : 's') : '') +
    (points > 0 ? (extra > 0 ? ', ' : ' ') + points + ' skill point' + (points === 1 ? '' : 's') : '');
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

/** How renown is earned (the panel's foot line). */
export const RENOWN_HOW = 'Every guest you serve gives renown: more for a varied menu, a cosy seat and a perfect pour. Renown is never lost.';
