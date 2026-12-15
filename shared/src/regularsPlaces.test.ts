// D10 REGULARS FROM THE PLACES (IDEAS B1) + REGULARS WHO KNOW EACH OTHER (IDEAS B4). Data shared/data/regulars.json, rules regulars.ts.
import { describe, expect, it } from 'vitest';
import { getFurnitureType } from './furniture.ts';
import type { GameState } from './gameState.ts';
import { countInInventory } from './inventory.ts';
import { getMaterialType } from './materials.ts';
import { REGULAR_FRIENDS, REGULAR_PLACES, REGULARS, friendLine, friendsOf, pickRegular, regularKey, regularOf, regularsOfPlace, regularWish } from './regulars.ts';
import { HEARTS_MAX, keepsakeGiven, tellStory } from './regularsStory.ts';
import { isKeepsake } from './keepsakeIds.ts';
import { readingMs } from './text.ts';
import { REGULAR_EVERY } from './config.ts';
import { withAle } from './tavernTest.ts';

const PLACE_WORD: Record<string, RegExp> = { mine: /\bmine\b/i, lake: /\blake\b/i, crypt: /\bcrypt\b/i, garden: /\bgarden\b/i };
const D10 = REGULARS.filter((r) => r.place);

describe('D10: one regular per place, their story sends you there', () => {
  it('four new regulars, one each for the mine, the lake, the crypt and the garden', () => {
    expect(D10).toHaveLength(4);
    for (const p of REGULAR_PLACES) expect(regularsOfPlace(p).map((r) => r.id), p).toHaveLength(1);
  });

  it('every story step of a place regular is short and readable; the place is named and the last step points there', () => {
    for (const r of D10) {
      const story = r.story!;
      expect(story).toHaveLength(HEARTS_MAX);
      expect(story.some((l) => PLACE_WORD[r.place!]!.test(l)), r.id).toBe(true);
      expect(PLACE_WORD[r.place!]!.test(story.at(-1)!), `${r.id} last step`).toBe(true);
      for (const l of [...story, ...r.lines.arrive, ...r.lines.fav, ...r.lines.plain]) {
        expect(l.length, l).toBeLessThanOrEqual(72);
        expect(readingMs(l), l).toBeLessThan(10_000);
      }
    }
  });

  it('their favourite and tastes are not on a new tavern menu: they come once you bring that place to the menu', () => {
    for (const r of D10) {
      for (const start of ['root_ale', 'roasted_turnip']) expect(regularWish(r, start), `${r.id} ${start}`).toBeNull();
    }
    for (let k = 1; k <= 40; k++) {
      const got = pickRegular(-k * REGULAR_EVERY, ['root_ale', 'roasted_turnip'], []);
      expect(got?.place, got?.id).toBeUndefined();
    }
    expect(getMaterialType('smoked_dace' as never).group).toBe('food');
    expect(pickRegular(-REGULAR_EVERY, ['smoked_dace'], [])?.id).toBe('nell_brackwater');
  });

  it('each leaves a small bound keepsake (decor on a surface, never sold, no value) through the ledger at the end of the story', () => {
    for (const r of D10) {
      const k = getFurnitureType(r.keepsake!);
      expect(k.onSurface, r.id).toBe(true);
      expect(k.inCatalog).toBe(false);
      expect(k.noDrop).toBe(true);
      expect(k.baseValue).toBe(0);
      expect(k.appeal).toBe(0);
      expect(isKeepsake(k.id)).toBe(true);
      let s: GameState = withAle();
      const before = s.player.wallet;
      s = { ...s, player: { ...s.player, seen: { ...s.player.seen, [regularKey(r.id)]: { count: 50, firstSeenAt: 0 } } } };
      const said: string[] = [];
      let got: string | null = null;
      for (let i = 0; i < HEARTS_MAX + 2; i++) {
        const t = tellStory(s, r, 10 + i);
        if (!t) break;
        said.push(t.text);
        got ??= t.keepsake;
        s = t.state;
      }
      expect(said).toEqual(r.story);
      expect(got).toBe(r.keepsake);
      expect(keepsakeGiven(s.player.seen, r)).toBe(true);
      expect(countInInventory(s.items, r.keepsake!)).toBe(1);
      expect(s.player.wallet).toEqual(before); // no gems, no gold
      expect(s.ledger.at(-1)).toMatchObject({ reason: 'keepsake' });
    }
  });
});

describe('B4: regulars who know each other', () => {
  it('pairs are real regulars, each line is said by one of the two, short; every place regular knows one of the first six', () => {
    expect(REGULAR_FRIENDS.length).toBeGreaterThan(0);
    for (const f of REGULAR_FRIENDS) {
      expect(regularOf(f.a), f.a).toBeDefined();
      expect(regularOf(f.b), f.b).toBeDefined();
      expect(f.a).not.toBe(f.b);
      expect(f.lines.length).toBeGreaterThan(0);
      for (const l of f.lines) {
        expect([f.a, f.b]).toContain(l.by);
        expect(l.text.length, l.text).toBeLessThanOrEqual(48);
      }
    }
    for (const r of D10) expect(friendsOf(r.id).some((id) => !regularOf(id)!.place), r.id).toBe(true);
  });

  it('friendsOf works both ways', () => {
    for (const f of REGULAR_FRIENDS) {
      expect(friendsOf(f.a)).toContain(f.b);
      expect(friendsOf(f.b)).toContain(f.a);
    }
  });

  it('friendLine: nothing without a friend inside; with one, a line of that pair, the same for the same n', () => {
    expect(friendLine('old_gorran', [], 0)).toBeNull();
    expect(friendLine('old_gorran', ['hob_wicket'], 0)).toBeNull();
    const pair = REGULAR_FRIENDS.find((f) => f.a === 'old_gorran')!;
    for (let n = 0; n < 6; n++) {
      const l = friendLine('old_gorran', ['hob_wicket', pair.b], n)!;
      expect(pair.lines).toContainEqual(l);
      expect(friendLine('old_gorran', ['hob_wicket', pair.b], n)).toEqual(l);
      expect(friendLine(pair.b, ['old_gorran'], n)).toEqual(l); // either side finds the same pair
    }
    const all = new Set(Array.from({ length: 4 }, (_, n) => friendLine('old_gorran', [pair.b], n)!.text));
    expect(all.size).toBe(pair.lines.length);
  });
});
