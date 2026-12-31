import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { getClothing } from './clothing.ts';
import { ERRANDS, handInErrand } from './errands.ts';
import type { GameState } from './gameState.ts';
import { applyChange } from './ledger.ts';
import { blockedWords } from './net/chatFilter.ts';
import { createNewPlayer } from './newPlayer.ts';
import { STAGE_IDS, unlocked } from './staging.ts';
import { TOWN_TALK_LINES, fillTownTalk, townTalkCandidates, townTalkFacts, townTalkLine, type TownTalkFacts } from './townTalk.ts';
import { TROPHY_IDS } from './trophyIds.ts';

const DAY = 86_400_000;
const T0 = 200 * DAY + 3_600_000;
const fresh = (): GameState => createNewPlayer(undefined, T0 - 1);

/** A save that has done a lot: rank 3, fish, a rare hat, a trophy, two errands, everything open (old-save style). */
function seasoned(): GameState {
  let s = fresh();
  const rare = ['feather_cap', 'tavern_keeper_hat', 'fisher_hat'].find((id) => getClothing(id)) ?? null;
  s = { ...s, tavern: { ...s.tavern, renown: 1600 }, look: { ...s.look, ...(rare ? { hat: rare } : {}) } };
  s = { ...s, player: { ...s.player, fishRecords: { mudfin: { cm: 14.2, g: 40, at: T0 }, lantern_carp: { cm: 41.6, g: 900, at: T0 } } } };
  s = { ...s, player: { ...s.player, seen: { ...s.player.seen, [TROPHY_IDS[0]!]: { count: 1, firstSeenAt: T0 } } } };
  s = applyChange(s, { reason: 'debug', materials: { wood: 10, cloth: 5, turnip: 5, potato: 5 } }, T0)!;
  s = handInErrand(s, 'errand_pell', T0)!.state;
  s = handInErrand(s, 'errand_wren', T0 + 1000)!.state;
  return s;
}

const LOCKED_WORDS = /\b(crypt|mine|cellar|park|pond|fish|anglers?|trophy|workshop|claw|forge|ore|dungeon|skills?|cravings?|caught)\b/i;

describe('TK1 town talk data', () => {
  it('unique ids, known slots and needs, short plain lines, no pressure, no money, no bad words', () => {
    const facts = Object.keys(townTalkFacts(seasoned(), T0));
    expect(new Set(TOWN_TALK_LINES.map((l) => l.id)).size).toBe(TOWN_TALK_LINES.length);
    expect(TOWN_TALK_LINES.length).toBeGreaterThanOrEqual(25);
    for (const l of TOWN_TALK_LINES) {
      for (const k of l.needs) expect(facts, `${l.id} need ${k}`).toContain(k);
      for (const m of l.text.matchAll(/\{(\w+)\}/g)) {
        expect(facts, `${l.id} slot ${m[1]}`).toContain(m[1]);
        // A slot that can be empty must be a need of the line (name and tavern are always there).
        if (m[1] !== 'name' && m[1] !== 'tavern') expect(l.needs, `${l.id} uses {${m[1]}}`).toContain(m[1]);
      }
      expect(l.text.length).toBeLessThanOrEqual(70);
      expect(blockedWords(l.text), l.text).toEqual([]);
      for (const bad of ['hurry', 'last chance', 'today only', 'sale', 'deal', 'gem', 'gold', 'coin', 'price', 'buy', 'pay', 'cheap', 'inn'])
        expect(l.text.toLowerCase().includes(bad) && new RegExp(`\\b${bad}\\b`, 'i').test(l.text), `${l.id}: ${bad}`).toBe(false);
    }
  });
});

describe('TK1 facts from the save', () => {
  it('a new staged save: name, tavern and newcomer only; nothing locked shows', () => {
    const s = fresh();
    const f = townTalkFacts(s, T0, unlocked(s));
    expect(f.name).toBe(s.player.name);
    expect(f.tavern).toBe(s.player.innName);
    expect(f.newcomer).toBe(true);
    expect(f.rank).toBeNull();
    expect(f.catch).toBeNull();
    expect(f.trophy).toBeNull();
    expect(f.craving).toBeNull();
    expect(f.helped).toBeNull();
    expect(f.errands).toBe(0);
    // Every line it can say, filled, never names a locked place or feature.
    for (const l of townTalkCandidates(f)) expect(fillTownTalk(l.text, f), l.id).not.toMatch(LOCKED_WORDS);
  });

  it('a seasoned save (all open) knows the rank, the catch, the rare hat, the trophy and the errands', () => {
    const s = seasoned();
    const f = townTalkFacts(s, T0, STAGE_IDS);
    expect(f.newcomer).toBe(false);
    expect(f.rank).toBe('a busy house');
    expect(f.catch).toBe('lantern carp');
    expect(f.cm).toBe(42);
    expect(f.trophy).toBeTruthy();
    expect(f.helped).toBe('Wren');
    expect(f.errands).toBe(2);
    expect(f.drink).toBe('root ale');
    if (s.look.hat) expect(f.rareWear).toBe(true);
    expect(f.craving).toBeTruthy();
  });

  it('the same seasoned save while staged: the park, trophies and cravings stay unknown until open', () => {
    const s = seasoned();
    const f = townTalkFacts(s, T0, []);
    expect(f.catch).toBeNull();
    expect(f.cm).toBeNull();
    expect(f.trophy).toBeNull();
    expect(f.craving).toBeNull();
    expect(f.rank).toBe('a busy house');
  });
});

describe('TK1 the pick', () => {
  const f = (): TownTalkFacts => townTalkFacts(seasoned(), T0, STAGE_IDS);

  it('pure: the same seed gives the same line; every slot filled', () => {
    const a = townTalkLine(f(), 12345);
    expect(townTalkLine(f(), 12345)).toEqual(a);
    fc.assert(
      fc.property(fc.integer(), (seed) => {
        const l = townTalkLine(f(), seed);
        expect(l.text).not.toMatch(/[{}]/);
        expect(l.text).not.toMatch(/\b(null|undefined)\b/);
      }),
    );
  });

  it('never the same line twice in a row', () => {
    fc.assert(
      fc.property(fc.array(fc.integer(), { minLength: 2, maxLength: 40 }), (seeds) => {
        let last: string | null = null;
        for (const s of seeds) {
          const l = townTalkLine(f(), s, last);
          expect(l.id).not.toBe(last);
          last = l.id;
        }
      }),
    );
  });

  it('over many taps a seasoned save hears about its rank, catch, wear, trophy and errands', () => {
    const ids = new Set<string>();
    for (let s = 0; s < 400; s++) ids.add(townTalkLine(f(), s).id);
    const needs = new Set([...ids].flatMap((id) => TOWN_TALK_LINES.find((l) => l.id === id)!.needs));
    for (const k of ['rank', 'catch', 'wear', 'trophy', 'helped', 'errands', 'drink', 'craving'] as const) expect(needs, k).toContain(k);
  });

  it('the errand people are real askers', () => {
    expect(ERRANDS.some((e) => e.name.startsWith('Wren'))).toBe(true);
  });
});

describe('an old save with lengths only', () => {
  it('talks about the heaviest catch, also when a smaller one came later', () => {
    const s = seasoned();
    const f = townTalkFacts({ ...s, player: { ...s.player, biggest: { stripe_pike: 85 } } }, T0, STAGE_IDS);
    expect([f.catch, f.cm]).toEqual(['stripe pike', 85]);
  });
});
