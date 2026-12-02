import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import data from '../data/riddleTags.json';
import { RIDDLE_EVERY, RIDDLE_MAX_CLUES, RIDDLE_MIN_OFFERS, RIDDLE_TIP_RATE, REGULAR_EVERY } from './config.ts';
import { MATERIAL_TYPES } from './materials.ts';
import {
  answerRiddle,
  canRiddle,
  fitsClues,
  isRiddleGuest,
  makeRiddle,
  riddleClues,
  riddleOpen,
  riddleTagsOf,
  riddleText,
  riddleTip,
  type RiddleClue,
} from './riddle.ts';
import { isServable } from './tavern.ts';

const SERVABLE = MATERIAL_TYPES.filter((m) => isServable(m.id)).map((m) => m.id as string);

/** The clue pool riddleClues searches (the wish's tags, then tags only the others have). */
function pool(answer: string, others: readonly string[]): RiddleClue[] {
  const mine = riddleTagsOf(answer);
  const seen = new Set(others.flatMap((o) => [...riddleTagsOf(o)]));
  return [...data.order.filter((t) => mine.has(t)).map((tag) => ({ tag })), ...data.order.filter((t) => !mine.has(t) && seen.has(t)).map((tag) => ({ tag, not: true }))];
}

function combos<T>(list: readonly T[], k: number): T[][] {
  if (k === 0) return [[]];
  const out: T[][] = [];
  list.forEach((x, i) => {
    for (const rest of combos(list.slice(i + 1), k - 1)) out.push([x, ...rest]);
  });
  return out;
}

describe('riddle tags (2.13)', () => {
  it('every drink and dish has a kind, a temperature and a taste; every tag has words', () => {
    expect(SERVABLE.length).toBeGreaterThan(40);
    for (const id of SERVABLE) {
      const t = riddleTagsOf(id);
      expect(t.has('drink') !== t.has('dish'), id).toBe(true);
      expect(t.has('warm') !== t.has('cold'), id).toBe(true);
      expect(['sweet', 'savoury', 'bitter', 'fresh', 'sharp'].some((x) => t.has(x)), id).toBe(true);
    }
    for (const tag of data.order) {
      const w = (data.words as Record<string, { yes: string[]; no: string[] }>)[tag]!;
      expect(w.yes.length, tag).toBeGreaterThan(0);
      expect(w.no.length, tag).toBeGreaterThan(0);
    }
  });

  it('derived tags: crops, aged tiers, bowls, fish, free-slot dishes', () => {
    expect([...riddleTagsOf('root_ale')].sort()).toEqual(['bitter', 'cold', 'drink', 'ground']);
    expect(riddleTagsOf('root_ale_aged').has('aged')).toBe(true);
    expect(riddleTagsOf('root_ale').has('aged')).toBe(false);
    expect(riddleTagsOf('carrot_soup').has('spoon')).toBe(true);
    expect(riddleTagsOf('carrot_soup').has('orange')).toBe(true);
    expect(riddleTagsOf('grilled_perch').has('lake')).toBe(true);
    expect(riddleTagsOf('glowcap_tonic').has('glowing')).toBe(true);
    expect([...riddleTagsOf('root_pot_carrot')].sort()).toEqual(['dish', 'ground', 'orange', 'savoury', 'spoon', 'warm']);
  });
});

describe('riddle clues', () => {
  it('a small menu: the fewest clues that leave only the wish', () => {
    const menu = ['root_ale', 'roasted_turnip', 'sweetmead'];
    expect(riddleClues('roasted_turnip', menu)).toEqual([{ tag: 'dish' }]);
    expect(riddleClues('sweetmead', menu)).toEqual([{ tag: 'sweet' }]); // drink (the ale too) and warm (the turnip too) do not single it out
    expect(riddleClues('root_ale', ['root_ale', 'root_ale_aged', 'roasted_turnip'])).toEqual([{ tag: 'drink' }, { tag: 'aged', not: true }]);
    const ale = riddleClues('root_ale', menu)!;
    expect(ale).toHaveLength(1);
    expect(fitsClues('root_ale', ale)).toBe(true);
  });

  it('things with the same tags are never riddled (ambiguous)', () => {
    expect(riddleClues('root_pot_turnip', ['root_pot_turnip', 'root_pot_potato', 'root_ale'])).toBeNull();
    expect(makeRiddle(-8, 'root_pot_turnip' as never, ['root_pot_turnip', 'root_pot_potato', 'root_ale', 'sweetmead'], 0)).toBeNull();
  });

  it('property: a riddle fits its wish and nothing else on the menu, uses at most RIDDLE_MAX_CLUES and no smaller set works', () => {
    fc.assert(
      fc.property(fc.uniqueArray(fc.constantFrom(...SERVABLE), { minLength: 2, maxLength: 9 }), fc.nat(), (menu, k) => {
        const answer = menu[k % menu.length]!;
        const others = menu.filter((m) => m !== answer);
        const clues = riddleClues(answer, menu);
        if (!clues) return;
        expect(clues.length).toBeLessThanOrEqual(RIDDLE_MAX_CLUES);
        expect(clues.some((c) => !c.not)).toBe(true);
        expect(fitsClues(answer, clues)).toBe(true);
        for (const o of others) expect(fitsClues(o, clues), `${o} vs ${answer}`).toBe(false);
        for (let n = 1; n < clues.length; n++) {
          for (const c of combos(pool(answer, others), n)) {
            const unique = c.some((x) => !x.not) && others.every((o) => !fitsClues(o, c));
            expect(unique, `${answer}: ${JSON.stringify(c)} is smaller`).toBe(false);
          }
        }
      }),
      { numRuns: 150 },
    );
  });

  it('property: when the wish has its own tag set on a small menu a riddle exists', () => {
    fc.assert(
      fc.property(fc.uniqueArray(fc.constantFrom(...SERVABLE), { minLength: 1, maxLength: 3 }), (menu) => {
        const answer = menu[0]!;
        const key = (id: string): string => [...riddleTagsOf(id)].sort().join();
        if (menu.slice(1).some((o) => key(o) === key(answer))) return;
        // With at most 2 others one yes-tag + one no-tag per other always separates them, so 3 clues are enough.
        expect(riddleClues(answer, menu)).not.toBeNull();
      }),
      { numRuns: 200 },
    );
  });

  it('canRiddle: at least RIDDLE_MIN_OFFERS different tag sets', () => {
    expect(RIDDLE_MIN_OFFERS).toBe(3);
    expect(canRiddle(['root_ale', 'roasted_turnip'])).toBe(false);
    expect(canRiddle(['root_ale', 'roasted_turnip', 'sweetmead'])).toBe(true);
    expect(canRiddle(['root_pot_turnip', 'root_pot_potato', 'root_ale'])).toBe(false);
    expect(makeRiddle(-8, 'root_ale' as never, ['root_ale', 'roasted_turnip'], 0)).toBeNull();
    expect(makeRiddle(-8, 'sweetmead' as never, ['root_ale', 'roasted_turnip'], 0)).toBeNull(); // not on the menu
  });
});

describe('who asks a riddle and what they say', () => {
  it('about 1 guest in RIDDLE_EVERY, by id, also among the regulars ids (independent rule)', () => {
    expect(RIDDLE_EVERY).toBe(8);
    const ids = Array.from({ length: 8000 }, (_, i) => -(i + 1));
    const rate = ids.filter(isRiddleGuest).length / ids.length;
    expect(rate).toBeGreaterThan(0.1);
    expect(rate).toBeLessThan(0.15);
    const regs = ids.filter((id) => Math.abs(id) % REGULAR_EVERY === 0);
    const regRate = regs.filter(isRiddleGuest).length / regs.length;
    expect(regRate).toBeGreaterThan(0.08);
    expect(regRate).toBeLessThan(0.17);
    expect(isRiddleGuest(-77)).toBe(isRiddleGuest(-77));
  });

  it('the sentence: a start, one phrase per clue, a full stop; same guest same words', () => {
    const clues: RiddleClue[] = [{ tag: 'warm' }, { tag: 'ground' }, { tag: 'sweet', not: true }];
    for (let id = -1; id > -60; id--) {
      const t = riddleText(clues, id);
      expect(t).toMatch(/^[A-Z].*\.$/);
      expect(t.split(', ')).toHaveLength(3);
      expect(t.length).toBeLessThanOrEqual(110);
      expect(riddleText(clues, id)).toBe(t);
    }
    const r = makeRiddle(-5, 'roasted_turnip' as never, ['root_ale', 'roasted_turnip', 'sweetmead'], 2)!;
    expect(r).toMatchObject({ answer: 'roasted_turnip', seat: 2 });
    expect(r.text.length).toBeGreaterThan(10);
  });

  it('tip and answer: +25% on a hit (at least 1), nothing on a miss', () => {
    expect(RIDDLE_TIP_RATE).toBe(0.25);
    expect(riddleTip(9)).toBe(2);
    expect(riddleTip(2)).toBe(1);
    expect(riddleTip(40)).toBe(10);
    expect(riddleTip(0)).toBe(0);
    const clues: RiddleClue[] = [{ tag: 'dish' }];
    expect(answerRiddle({ clues }, 'roasted_turnip', 14)).toEqual({ hit: true, tipExtra: 4 });
    expect(answerRiddle({ clues }, 'root_ale', 9)).toEqual({ hit: false, tipExtra: 0 });
  });

  it('riddleOpen: only an order with a riddle and no guess yet', () => {
    expect(riddleOpen(null)).toBe(false);
    expect(riddleOpen({})).toBe(false);
    const r = makeRiddle(-5, 'roasted_turnip' as never, ['root_ale', 'roasted_turnip', 'sweetmead'], 0)!;
    expect(riddleOpen({ riddle: r })).toBe(true);
    expect(riddleOpen({ riddle: { ...r, guess: 'root_ale' as never } })).toBe(false);
  });
});
