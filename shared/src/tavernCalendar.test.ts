import { describe, expect, it } from 'vitest';
import { CALENDAR_WEEKS, FOLD_BUCKET_MS, MIDWINTER_ENABLED } from './config.ts';
import { cravings, weekIndexOf, weekStartMs } from './cravings.ts';
import type { GameState } from './gameState.ts';
import { calendarWall, dayLabel, festivalLine, festivals, weeklyRoundUp, weekFestivals, type Festival } from './tavernCalendar.ts';
import type { LedgerEntry } from './types.ts';

const at = (iso: string): number => Date.parse(iso);
const DAY = 86_400_000;

describe('tavern calendar wall (D-TR7)', () => {
  it('shows CALENDAR_WEEKS weeks from this Monday with the weekly cravings', () => {
    const t = at('2026-12-03T12:00:00Z');
    const wall = calendarWall(t);
    expect(wall).toHaveLength(CALENDAR_WEEKS);
    expect(wall[0]!.startMs).toBe(at('2026-11-30T00:00:00Z'));
    wall.forEach((w, i) => {
      expect(w.drink).toBe(cravings(weekIndexOf(t) + i).drink);
      expect(w.dish).toBe(cravings(weekIndexOf(t) + i).dish);
    });
  });

  it('Midwinter Lights shows from Tue 15 Dec, all week, until Tue 5 Jan', () => {
    if (!MIDWINTER_ENABLED) return;
    const wall = calendarWall(at('2026-12-10T00:00:00Z'), 5);
    expect(wall[0]!.festivals).toEqual([]); // 7 - 13 Dec
    expect(wall[1]!.festivals).toEqual([{ id: 'midwinter', name: 'Midwinter Lights', when: 'from Tue 15 Dec' }]);
    expect(wall[2]!.festivals[0]!.when).toBe('all week');
    expect(wall[3]!.festivals[0]!.when).toBe('all week');
    expect(wall[4]!.festivals[0]!.when).toBe('until Tue 5 Jan');
    expect(festivals().some((f) => f.id === 'midwinter')).toBe(true);
    // January is weather: no date to watch on the wall.
    expect(calendarWall(at('2027-01-11T00:00:00Z'), 3).flatMap((w) => w.festivals)).toEqual([]);
  });

  it('a short festival inside one week names its days', () => {
    const mon = weekStartMs(weekIndexOf(at('2026-12-03T00:00:00Z')));
    const fair: Festival = { id: 'fair', name: 'Fair', onDay: (d) => d >= mon + 2 * DAY && d <= mon + 3 * DAY };
    const one: Festival = { id: 'one', name: 'One', onDay: (d) => d === mon + DAY };
    expect(weekFestivals(mon, [fair, one])).toEqual([
      { id: 'fair', name: 'Fair', when: `${dayLabel(mon + 2 * DAY)} to ${dayLabel(mon + 3 * DAY)}` },
      { id: 'one', name: 'One', when: `on ${dayLabel(mon + DAY)}` },
    ]);
    expect(dayLabel(mon)).toBe('Mon 30 Nov');
    expect(festivalLine({ name: 'Midwinter Lights', when: 'all week' })).toBe('Midwinter Lights all week');
  });
});

describe('weekly round-up (EE6)', () => {
  const t = at('2026-12-08T09:00:00Z'); // Tuesday; last week = 30 Nov - 6 Dec
  const entry = (id: number, when: number, reason: LedgerEntry['reason'], gems = 0): LedgerEntry => ({ id, at: when, playerId: 1, reason, goldDelta: 0, ...(gems ? { gemsDelta: gems } : {}) });
  const base = (ledger: LedgerEntry[], foldedHours?: Record<string, Record<string, { n: number; made: number }>>): Pick<GameState, 'ledger' | 'quests'> => ({ ledger, quests: { claimed: [], ...(foldedHours ? { foldedHours } : {}) } });

  it('counts last week\'s paid tables and their coins, nothing else', () => {
    const ledger = [
      entry(1, at('2026-11-29T23:00:00Z'), 'tavern', 50), // the week before
      entry(2, at('2026-12-01T10:00:00Z'), 'tavern', 12),
      entry(3, at('2026-12-06T23:59:00Z'), 'tavern', 8),
      entry(4, at('2026-12-03T10:00:00Z'), 'brew'),
      entry(5, at('2026-12-07T01:00:00Z'), 'tavern', 30), // this week
    ];
    const hour = Math.floor(at('2026-12-02T05:00:00Z') / FOLD_BUCKET_MS);
    const r = weeklyRoundUp(base(ledger, { [hour]: { tavern: { n: 3, made: 0 } } }), t);
    expect(r.tablesPaid).toBe(5);
    expect(r.coins).toBe(20);
    expect(r.week).toBe(weekIndexOf(t) - 1);
    expect(r.thisCravings).toEqual(cravings(weekIndexOf(t)));
    expect(r.line).toMatch(/^Last week: 5 tables paid, 20 gems\. This week guests crave .+ \+ .+\.$/);
  });

  it('a quiet week says so', () => {
    expect(weeklyRoundUp(base([]), t).line).toMatch(/^A quiet week last week\. This week guests crave/);
    expect(weeklyRoundUp(base([entry(1, at('2026-12-02T10:00:00Z'), 'tavern', 0)]), t).line).toMatch(/^Last week: 1 table paid\. /);
  });
});
