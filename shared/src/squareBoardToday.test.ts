import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import boardData from '../data/squareBoard.json';
import { dailyCryptDay, dailyTwist } from './dungeon/dailyTwists.ts';
import { seamAt } from './dungeon/mineSeam.ts';
import { createNewPlayer } from './newPlayer.ts';
import { STAGE_IDS, unlocked, type StageId } from './staging.ts';
import { rumourLine, TODAY_LINE_IDS, todayFacts, townToday, townTodayFrom, type TodayFacts } from './squareBoardToday.ts';

const DAY = 86_400_000;
/** 9 Dec 2026 12:00 UTC (no festival needed: tests build their own facts where it matters). */
const AT = Date.UTC(2026, 11, 9, 12);

const facts = (over: Partial<TodayFacts> = {}): TodayFacts => ({
  atMs: AT,
  open: [],
  festivalLine: null,
  crypt: { name: 'Bat roost', line: 'Bats roost here today.' },
  seam: { day: 1, depth: 4, kind: 'iron' },
  finds: 3,
  craving: { drink: 'Root ale', dish: 'Roasted turnip' },
  trip: { place: 'mine', text: 'Iron sword: 3 of 5 bars' },
  extras: {},
  ...over,
});
const ids = (f: TodayFacts): string[] => townTodayFrom(f).lines.map((l) => l.id);

describe('square today board: staged lines', () => {
  it('a newcomer (nothing open) reads ONE line: the empty line, nothing else', () => {
    const b = townTodayFrom(facts());
    expect(b.lines).toEqual([]);
    expect(b.empty).toBe(boardData.empty);
  });
  it('a festival is everyone\'s today: shown even when nothing is open, with the empty line under it', () => {
    const b = townTodayFrom(facts({ festivalLine: 'Midwinter on the square.' }));
    expect(b.lines.map((l) => l.id)).toEqual(['festival']);
    expect(b.empty).toBe(boardData.empty);
  });
  it('each line waits for its own stage', () => {
    expect(ids(facts({ open: ['crypt'] }))).toEqual(['crypt', 'rumour']);
    expect(ids(facts({ open: ['mine'] }))).toEqual(['seam', 'trip', 'rumour']);
    expect(ids(facts({ open: ['land'] }))).toEqual(['finds', 'rumour']);
    expect(ids(facts({ open: ['cravings'] }))).toEqual(['craving', 'rumour']);
    expect(ids(facts({ open: ['lake', 'tailor', 'book'] }))).toEqual([]);
  });
  it('everything open: the lines come in the board order and the empty line is gone', () => {
    const b = townTodayFrom(facts({ open: [...STAGE_IDS], festivalLine: 'Fair day.', extras: { doorsOpen: 3, bigCatch: { have: 62, goal: 100 }, playersAround: 2 } }));
    expect(b.lines.map((l) => l.id)).toEqual([...TODAY_LINE_IDS]);
    expect(b.empty).toBeNull();
    for (const l of b.lines) expect(l.title.length).toBeGreaterThan(0);
  });
  it('texts read as sentences', () => {
    const b = townTodayFrom(facts({ open: ['crypt', 'mine', 'land', 'cravings'] }));
    const t = Object.fromEntries(b.lines.map((l) => [l.id, l.text]));
    expect(t.crypt).toBe('Bat roost. Bats roost here today.');
    expect(t.seam).toBe('An iron seam at depth 4');
    expect(t.finds).toBe('3 finds still in the ground today.');
    expect(t.craving).toBe('Guests crave Root ale and Roasted turnip.');
    expect(t.trip).toBe('Mine: Iron sword: 3 of 5 bars.');
  });
  it('a trip line only for an open place; no finds left = no finds line', () => {
    expect(ids(facts({ open: ['crypt'], trip: { place: 'mine', text: 'x' } }))).not.toContain('trip');
    expect(ids(facts({ open: ['land'], finds: 0 }))).toEqual([]);
    expect(ids(facts({ open: ['land'], finds: null }))).toEqual([]);
  });
});

describe('square today board: later lines (extras)', () => {
  it('absent, zero or bad numbers = no line; the catch needs the lake', () => {
    expect(ids(facts({ extras: { doorsOpen: 0, playersAround: -1 } }))).toEqual([]);
    expect(ids(facts({ extras: { doorsOpen: 2.5 } }))).toEqual([]);
    expect(ids(facts({ extras: { bigCatch: { have: 5, goal: 100 } } }))).toEqual([]);
    expect(ids(facts({ open: ['lake'], extras: { bigCatch: { have: 5, goal: 0 } } }))).toEqual([]);
    const b = townTodayFrom(facts({ open: ['lake'], extras: { doorsOpen: 1, bigCatch: { have: 140, goal: 100 }, playersAround: 1 } }));
    expect(b.lines.map((l) => l.text)).toEqual(['1 door is open in the Grand Hotel.', '100 of 100 fish landed today.', '1 player is on the square.']);
  });
  it('extras alone never hide the newcomer line (it is about your own things)', () => {
    expect(townTodayFrom(facts({ extras: { doorsOpen: 3 } })).empty).toBe(boardData.empty);
  });
});

describe('square today board: the rumour (RT7)', () => {
  it('none while nothing it talks about is open', () => {
    expect(rumourLine(facts())).toBeNull();
    expect(rumourLine(facts({ open: ['lake', 'book'] }))).toBeNull();
  });
  it('the same day gives the same rumour; every template fills all its gaps', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 40_000 }), fc.subarray(['crypt', 'mine', 'land', 'cravings'] as StageId[]), (d, open) => {
        const f = facts({ atMs: d * DAY + 1000, open });
        const a = rumourLine(f);
        expect(rumourLine({ ...f, atMs: d * DAY + DAY - 1 })).toBe(a);
        if (open.length === 0) expect(a).toBeNull();
        else expect(a).not.toMatch(/[{}]/);
      }),
    );
  });
  it('only talks about open things', () => {
    for (let d = 0; d < 60; d++) {
      const r = rumourLine(facts({ atMs: AT + d * DAY, open: ['cravings'] }))!;
      expect(r.includes('Root ale') || r.includes('Roasted turnip')).toBe(true);
    }
  });
});

describe('square today board: from a save', () => {
  it('a new player: no own lines; pure (the save is not changed) and the same moment gives the same board', () => {
    const s = createNewPlayer();
    const before = JSON.stringify(s);
    const b = townToday(s, AT, unlocked(s));
    expect(b.lines.filter((l) => l.id !== 'festival')).toEqual([]);
    expect(b.empty).toBe(boardData.empty);
    expect(JSON.stringify(s)).toBe(before);
    expect(townToday(s, AT, unlocked(s))).toEqual(b);
  });
  it('everything open: today\'s twist and seam are the shared ones of the day, the trip aims at a forge piece', () => {
    const s = createNewPlayer();
    const f = todayFacts(s, AT, [...STAGE_IDS]);
    expect(f.crypt?.name).toBe(dailyTwist(dailyCryptDay(AT)).name);
    expect(f.seam).toEqual(seamAt(AT));
    expect(f.trip?.place).toBe('mine');
    const b = townToday(s, AT, [...STAGE_IDS]);
    expect(b.lines.map((l) => l.id)).toEqual(expect.arrayContaining(['crypt', 'seam', 'craving', 'trip', 'rumour']));
    expect(b.empty).toBeNull();
  });
});
