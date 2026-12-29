import { describe, expect, it } from 'vitest';
import { addSeen } from './seen.ts';
import { cravings, weekIndexOf } from './cravings.ts';
import { farmBoxKey, farmBoxOf } from './farmOrders.ts';
import type { GameState } from './gameState.ts';
import { createNewPlayer } from './newPlayer.ts';
import { nameList, thisWeek } from './thisWeek.ts';
import { weighInTarget } from './weighIn.ts';

const T = Date.parse('2026-11-18T12:00:00Z'); // a week without a festival
const WEEK = 7 * 86_400_000;
const fresh = createNewPlayer(undefined, 0);
/** A tavern everybody talks about, with the lighthouse story told and a visitor on the way. */
const known: GameState = {
  ...fresh,
  player: { ...fresh.player, level: 10, seen: { ...fresh.player.seen, 'beach:storm': { count: 3, firstSeenAt: 0 } } },
  tavern: { ...fresh.tavern, renown: 50_000, notable: { id: 'marrow_finch', week: weekIndexOf(T), met: false } },
};
const ids = (s: GameState, at = T): string[] => thisWeek(s, at).map((t) => t.id);

describe('this week on the wall calendar', () => {
  it('gathers what each rule says for the same week', () => {
    const things = thisWeek(known, T);
    const by = (id: string) => things.find((t) => t.id === id)!;
    const c = cravings(weekIndexOf(T));
    expect(by('craving').items).toEqual([c.drink, c.dish]);
    expect(by('box').items).toEqual(Object.keys(farmBoxOf(weekIndexOf(T)).ask));
    expect(by('fish').items).toEqual([weighInTarget(weekIndexOf(T)).id]);
    expect(by('beach').items).toHaveLength(1);
    expect(by('visitor').visitor).toBe('marrow_finch');
    expect(things.every((t) => !t.done)).toBe(true);
  });

  it('a new tavern sees none of the things that are not open yet', () => {
    const staged: GameState = { ...fresh, player: { ...fresh.player, staged: true } };
    expect(ids(staged)).toEqual([]);
  });

  it('no amounts, no clock, no "left" or "missed", and no sentence twice', () => {
    for (let w = 0; w < 30; w++) {
      const words = thisWeek(known, T + w * WEEK).flatMap((t) => [t.title, t.line, t.where]).filter(Boolean);
      for (const s of words) expect(s).not.toMatch(/\d|left|missed|until|hour|day/i);
      expect(new Set(words).size).toBe(words.length);
    }
  });

  it('a box handed in is done this week and open again the next', () => {
    const done = { ...known, player: { ...known.player, seen: addSeen(known.player.seen, farmBoxKey(weekIndexOf(T)), 1, T) } };
    expect(thisWeek(done, T).find((t) => t.id === 'box')!.done).toBe(true);
    expect(thisWeek(done, T + WEEK).find((t) => t.id === 'box')!.done).toBe(false);
  });

  it('names the festival in its weeks', () => {
    expect(ids(known, Date.parse('2026-12-23T12:00:00Z'))[0]).toBe('festival');
  });

  it('only describes a decorated town while the festival is running, even in a partial week', () => {
    const start = Date.UTC(2026, 11, 15);
    const end = Date.UTC(2027, 0, 6);
    expect(ids(known, start - 1)).not.toContain('festival');
    expect(ids(known, start)).toContain('festival');
    expect(ids(known, end - 1)).toContain('festival');
    expect(ids(known, end)).not.toContain('festival');
    expect(ids(known, Date.UTC(2027, 0, 10))).not.toContain('festival');
  });

  it('reads a list like a sentence', () => {
    expect(nameList(['Turnip'])).toBe('Turnip');
    expect(nameList(['Turnip', 'Carrot', 'Barley'])).toBe('Turnip, carrot and barley');
  });
});
