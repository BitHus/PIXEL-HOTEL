// TP2: the words of the Book's Trophies tab (ui/bookTrophiesText.ts) + the shared trophyMissing read it unfolds to.
import { createNewPlayer, enemyKey, getTrophySet, trophyList, trophyMembers, trophyMissing, type TrophyRow } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import {
  TROPHY_REFUSED_TOAST,
  barrelStepLabel,
  trophyCount,
  trophyDate,
  trophyHeadLine,
  trophyMemberKind,
  trophyMemberLabel,
  trophyMetalWord,
  trophyPercent,
  trophyReadyToast,
  trophyStatus,
  trophyTakenToast,
} from './bookTrophiesText.ts';

const row = (over: Partial<TrophyRow>): TrophyRow => ({
  kind: 'set', id: 'fish', trophy: 'trophy_fish', name: 'Fish', trophyName: "The Old King's Catch", metal: 'gold', rank: 'legendary', hint: '', state: 'locked', found: 0, total: 12, ...over,
});

describe('bookTrophiesText', () => {
  it('row words: count, percent, metal word, status per state', () => {
    expect(trophyCount({ found: 9, total: 12 })).toBe('9 / 12');
    expect(trophyPercent({ found: 9, total: 12 })).toBe(75);
    expect(trophyPercent({ found: 0, total: 0 })).toBe(0);
    expect(trophyMetalWord('bronze')).toBe('Bronze');
    expect(trophyStatus({ state: 'ready' })).toBe('Ready');
    expect(trophyStatus({ state: 'later' })).toBe('Opens later');
    expect(trophyStatus({ state: 'locked' })).toBe('');
    expect(trophyStatus({ state: 'taken', earnedAt: Date.UTC(2026, 11, 4, 22) })).toBe('Earned 4 Dec 2026');
    expect(trophyDate(Date.UTC(2027, 0, 31))).toBe('31 Jan 2027');
  });

  it('header line counts taken sets of the open ones (later rows and barrels do not count)', () => {
    const rows = [row({ state: 'taken' }), row({ id: 'b', state: 'ready' }), row({ id: 'c', state: 'later' }), row({ kind: 'barrel', id: 'x', state: 'taken' })];
    expect(trophyHeadLine(rows)).toBe('1 of 2 trophies');
    expect(trophyHeadLine([row({ state: 'locked' })])).toBe('0 of 1 trophy');
  });

  it('barrel step labels: 5, 10, All', () => {
    expect(barrelStepLabel({ metal: 'bronze', total: 5 })).toBe('5');
    expect(barrelStepLabel({ metal: 'silver', total: 10 })).toBe('10');
    expect(barrelStepLabel({ metal: 'gold', total: 19 })).toBe('All');
  });

  it('toasts name the trophy and are short', () => {
    expect(trophyReadyToast('Harvest Sheaf')).toBe('Trophy ready: Harvest Sheaf. Take it in the Book.');
    expect(trophyTakenToast('Harvest Sheaf')).toBe('Trophy taken: Harvest Sheaf. It is in your bag.');
    expect(TROPHY_REFUSED_TOAST.split(' ').length).toBeLessThan(12);
  });

  it('member labels: ??? until the Book knows it; an enemy met (not beaten) shows its name', () => {
    const p = createNewPlayer(undefined, 0).player;
    const fish = trophyMembers(getTrophySet('fish')!)[0]!;
    expect(trophyMemberKind(fish)).toBe('material');
    expect(trophyMemberLabel(fish, p.seen)).toBe('???');
    expect(trophyMemberLabel(fish, { ...p.seen, [fish]: { count: 1, firstSeenAt: 1 } })).not.toBe('???');
    expect(trophyMemberKind('slime')).toBe('enemy');
    expect(trophyMemberLabel('slime', p.seen)).toBe('???');
    expect(trophyMemberLabel('slime', { ...p.seen, [enemyKey('slime')]: { count: 0, firstSeenAt: 1 } })).not.toBe('???');
    expect(trophyMemberKind('lantern:0')).toBe('other');
    expect(trophyMemberLabel('lantern:0', { 'lantern:0': { count: 1, firstSeenAt: 1 } })).toBe('???');
  });

  it('trophyMissing = members minus found, and agrees with the row count', () => {
    const s = createNewPlayer(undefined, 0);
    const fish = getTrophySet('fish')!;
    const first = trophyMembers(fish)[0]!;
    const one = { ...s, player: { ...s.player, seen: { ...s.player.seen, [first]: { count: 1, firstSeenAt: 1 } } } };
    const missing = trophyMissing(one, fish);
    expect(missing).not.toContain(first);
    const r = trophyList(one).find((x) => x.id === 'fish')!;
    expect(missing.length).toBe(r.total - r.found);
  });
});
