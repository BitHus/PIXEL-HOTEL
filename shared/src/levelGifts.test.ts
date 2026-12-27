// LEVEL GIFTS (package B1): the data covers every level, a gift is taken once, an old save gets all it missed, the milestone respecs.
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { GUEST_RAMP_LEVELS, SAVE_VERSION, SKIP_GAMES_LEVEL, SKILL_RESPEC_FREE, SKILL_RESPEC_MAX } from './config.ts';
import { getClothing } from './clothing.ts';
import { RECIPES } from './crafting.ts';
import { getFurnitureType } from './furniture.ts';
import { GEAR_PIECES } from './gear.ts';
import type { GameState } from './gameState.ts';
import { claimLevelGifts, LEVEL_GIFTS, levelCard, levelGiftClaimId, levelGiftRows, pickLevelGift } from './levelGifts.ts';
import { LEVEL_TOTAL_XP, MAX_LEVEL } from './levels.ts';
import { DRINK_TYPES, FIXED_FOOD_TYPES, getMaterialType, isMaterialId } from './materials.ts';
import { createNewPlayer } from './newPlayer.ts';
import { claimQuest, dayInfo, questBoard } from './questBoard.ts';
import { isNewRecipe } from './recipeKnown.ts';
import { readSave, toSaveText } from './save.ts';
import { buySkill, respecCost, respecSkills, SKILL_NODES, skillsView } from './skills.ts';
import { STATION_RECIPES } from './stations.ts';
import { bestTitle } from './titles.ts';

const at = (level: number, base = createNewPlayer(undefined, 0)): GameState => ({ ...base, playerCreated: true, player: { ...base.player, level, xp: LEVEL_TOTAL_XP[level - 1]! } });
const count = (s: GameState, id: string): number => (isMaterialId(id) ? (s.player.materials[id] ?? 0) : s.items.filter((i) => i.typeId === id).length);
/** Every fixed gift and every choice (the first of the three) that waits. */
function takeAll(state: GameState): GameState {
  let s = claimLevelGifts(state, 1) ?? state;
  for (const r of levelCard(s).picks) s = pickLevelGift(s, r.level, r.pick![0]!, 1)!;
  return s;
}

describe('level gifts: data', () => {
  it('every level 2 to 100 has exactly one gift: things, a choice of three, something that opens, or a milestone that comes later', () => {
    expect(LEVEL_GIFTS.map((g) => g.level)).toEqual(Array.from({ length: MAX_LEVEL - 1 }, (_, i) => i + 2));
    for (const g of LEVEL_GIFTS) {
      expect([!!(g.materials || g.furniture || g.clothing), !!g.pick, !!g.opens, !!g.later].filter(Boolean).length, `level ${g.level}`).toBe(1);
      if (g.pick) expect(new Set(g.pick).size).toBe(3);
    }
  });
  it('every fifth level is a milestone, and no other', () => {
    for (const r of levelGiftRows(at(1))) expect(r.milestone, `level ${r.level}`).toBe(r.level % 5 === 0);
  });
  it('all things exist; nothing legendary but the mantle of level 100', () => {
    for (const g of LEVEL_GIFTS) {
      for (const [id, n] of Object.entries(g.materials ?? {})) {
        expect(isMaterialId(id), id).toBe(true);
        expect(n).toBeGreaterThan(0);
        expect(getMaterialType(id as never).rank).not.toBe('legendary');
      }
      for (const id of [...(g.furniture ?? []), ...(g.pick ?? [])]) expect(getFurnitureType(id).rank, id).not.toBe('legendary');
      for (const id of g.clothing ?? []) expect(getClothing(id)?.rank === 'legendary', id).toBe(g.level === MAX_LEVEL);
    }
    expect(LEVEL_GIFTS.flatMap((g) => (g.clothing ?? []).map((id) => [g.level, id]))).toEqual([[30, 'hearthkeeper_boots'], [55, 'hearthkeeper_shirt'], [80, 'hearthkeeper_hat'], [100, 'hearthkeeper_mantle']]);
  });
  it('every material you get has a use today: a block, a seed, or an ingredient of something you can make', () => {
    const used = new Set<string>([
      ...RECIPES.flatMap((r) => Object.keys(r.inputs)),
      ...[...FIXED_FOOD_TYPES, ...DRINK_TYPES].filter((d) => !isNewRecipe(d.id)).flatMap((d) => Object.keys(d.inputs)),
      ...STATION_RECIPES.flatMap((r) => Object.keys(r.inputs)),
      ...GEAR_PIECES.flatMap((g) => Object.keys(g.bars)),
    ]);
    for (const g of LEVEL_GIFTS) for (const id of Object.keys(g.materials ?? {})) expect(used.has(id) || ['block', 'seed'].includes(getMaterialType(id as never).group), `level ${g.level} ${id}`).toBe(true);
  });
  it('the notes on the card match the rules they name', () => {
    expect(LEVEL_GIFTS.filter((g) => /guest/.test(g.note ?? '')).map((g) => g.level)).toEqual([...GUEST_RAMP_LEVELS]);
    expect(LEVEL_GIFTS.filter((g) => /skills/.test(g.note ?? '')).map((g) => g.level)).toEqual([...new Set(SKILL_NODES.filter((n) => n.kind === 'capstone').map((n) => n.gate!.level))]);
  });
});

describe('level gifts: taking them', () => {
  it('level 40 opens the skip: the rule reads the level, the card ticks it off, nothing goes into the bag', () => {
    expect(LEVEL_GIFTS.filter((g) => g.opens).map((g) => g.level)).toEqual([SKIP_GAMES_LEVEL]);
    const s = claimLevelGifts(at(39), 1)!;
    expect(levelCard(s).nextMilestone).toMatchObject({ level: 40, state: 'ahead', milestone: true });
    const up = at(40, s);
    expect(levelCard(up).ready.map((r) => r.level)).toEqual([40]);
    const got = claimLevelGifts(up, 2)!;
    expect(got.items).toEqual(up.items);
    expect(got.player).toEqual(up.player);
    expect(levelCard(got).rows.find((r) => r.level === 40)!.state).toBe('taken');
  });
  it('level 1 has nothing to take; level 2 has its seeds and a prep table, once', () => {
    expect(claimLevelGifts(at(1), 1)).toBeNull();
    const s = at(2);
    const got = claimLevelGifts(s, 7)!;
    expect(count(got, 'carrot_seed') - count(s, 'carrot_seed')).toBe(3);
    expect(count(got, 'prep_table') - count(s, 'prep_table')).toBe(1);
    expect(got.ledger.at(-1)).toMatchObject({ reason: 'level_gift', note: 'level:2', goldDelta: 0, at: 7 });
    expect(got.player.wallet).toEqual(s.player.wallet);
    expect(claimLevelGifts(got, 8)).toBeNull();
  });
  it('a level 30 save takes all it missed in one go, the boots of level 30 too, choices apart', () => {
    const s = at(30);
    const got = claimLevelGifts(s, 1)!;
    const want: Record<string, number> = {};
    for (const g of LEVEL_GIFTS.filter((x) => x.level <= 30)) {
      for (const [id, n] of Object.entries(g.materials ?? {})) want[id] = (want[id] ?? 0) + n!;
      for (const id of g.furniture ?? []) want[id] = (want[id] ?? 0) + 1;
    }
    for (const [id, n] of Object.entries(want)) expect(count(got, id) - count(s, id), id).toBe(n);
    const card = levelCard(got);
    expect(card.ready).toEqual([]);
    expect(card.picks.map((r) => r.level)).toEqual([5, 10, 15, 25]);
    expect(card.rows.find((r) => r.level === 30)!.state).toBe('taken');
    expect(got.quests.claimed).toContain(levelGiftClaimId(30));
    expect(got.player.wardrobe.hearthkeeper_boots).toBe(1);
    expect(got.player.look).toEqual(s.player.look); // nothing is put on for you
    expect(got.items.filter((i) => s.items.some((o) => o.uid === i.uid))).toHaveLength(s.items.length); // nobody loses anything
  });
  it('a choice gives one of its three, once, and only when reached', () => {
    expect(pickLevelGift(at(4), 5, 'rug', 1)).toBeNull();
    expect(pickLevelGift(at(5), 5, 'candelabra', 1)).toBeNull();
    expect(pickLevelGift(at(5), 4, 'rug', 1)).toBeNull();
    const s = at(5);
    const got = pickLevelGift(s, 5, 'lamp', 1)!;
    expect(count(got, 'lamp')).toBe(count(s, 'lamp') + 1);
    expect(levelCard(got).rows.find((r) => r.level === 5)).toMatchObject({ state: 'taken', chosen: 'lamp' });
    expect(levelCard(s).rows.find((r) => r.level === 5)!.chosen).toBeUndefined();
    expect(pickLevelGift(got, 5, 'rug', 1)).toBeNull();
  });
  it('any order of levelling and taking gives every gift exactly once, never gems or gold', () => {
    fc.assert(
      fc.property(fc.uniqueArray(fc.integer({ min: 2, max: MAX_LEVEL }), { maxLength: 6 }), (stops) => {
        let s = at(1);
        const wallet = s.player.wallet;
        for (const l of [...stops, MAX_LEVEL].sort((a, b) => a - b)) s = takeAll(at(l, s));
        const taken = s.quests.claimed.filter((c) => c.startsWith('level:'));
        expect(new Set(taken).size).toBe(taken.length);
        expect(taken.length).toBe(LEVEL_GIFTS.filter((g) => !g.later).length);
        expect(s.ledger.filter((e) => e.reason === 'level_gift')).toHaveLength(taken.length);
        expect(s.player.wallet).toEqual(wallet);
      }),
      { numRuns: 25 },
    );
  });
  it('SAVE: taken gifts survive a save and load on the same version, and a quest claim after it keeps them', () => {
    const s = takeAll(at(30));
    const read = readSave(toSaveText(s, 1));
    expect(read).toMatchObject({ ok: true, version: SAVE_VERSION, migrated: false, dropped: 0 });
    if (!read.ok) return;
    expect(read.state.quests.claimed).toEqual(s.quests.claimed);
    expect(levelCard(read.state).ready).toEqual([]);
    const day = dayInfo(86_400_000 * 20_000, 0);
    const brews = { ...read.state, ledger: [...read.state.ledger, ...Array.from({ length: 400 }, (_, i) => ({ id: 9000 + i, at: day.startMs + 1, playerId: s.player.id, reason: 'brew' as const, goldDelta: 0, materials: { root_ale: 1 } as never }))] };
    const row = [...questBoard(brews, day).daily, ...questBoard(brews, day).achievements].find((r) => r.ready);
    expect(row).toBeDefined();
    const after = claimQuest(brews, row!.claimId, day, day.startMs + 2)!;
    expect(after.quests.claimed).toEqual(expect.arrayContaining(s.quests.claimed));
  });
});

describe('the card', () => {
  it('shows xp inside the level, the next milestone, and the title of the level', () => {
    expect(levelCard(at(1))).toMatchObject({ level: 1, title: null, ready: [], picks: [], nextMilestone: { level: 5 } });
    expect(levelCard(at(34))).toMatchObject({ xp: { have: 0 }, title: 'Trusted Host', nextMilestone: { level: 35 } });
    expect(levelCard(at(100))).toMatchObject({ xp: null, title: 'Legend of the Hearth', nextMilestone: null });
    expect([24, 25, 50, 75, 100].map((l) => bestTitle(at(l))?.id ?? null)).toEqual([null, 'trusted_host', 'master_host', 'keeper_of_the_hearth', 'legend_of_the_hearth']);
  });
});

describe('the skill reset: never above 500 gems, one more free per 20 levels', () => {
  const spent = (level: number, respecs: number): GameState => {
    const s = at(level);
    return buySkill({ ...s, player: { ...s.player, wallet: { ...s.player.wallet, gems: 5000 }, skills: { ranks: {}, respecs, tree: 2 } } }, 'quick_feet')!;
  };
  const used = [20, 40, 60, 80, 100].map((l) => `respec:${l}`);
  it('the price stops at 500 from level 20 on', () => {
    const price = (level: number): number => respecCost({ level, skills: { ranks: {}, respecs: SKILL_RESPEC_FREE, tree: 2 } }, used);
    expect([10, 20, 30, 50, 100].map(price)).toEqual([250, SKILL_RESPEC_MAX, 500, 500, 500]);
  });
  it('a player who already paid for respecs still gets every milestone one; then it costs 500', () => {
    let s = spent(45, 9);
    expect(skillsView(s.player, { claimed: s.quests.claimed })).toMatchObject({ respecFree: 2, respecCost: 0 });
    for (const left of [1, 0]) {
      s = respecSkills(s, 1)!;
      expect(s.player.wallet.gems).toBe(5000);
      expect(skillsView(s.player, { claimed: s.quests.claimed }).respecFree).toBe(left);
      s = buySkill(s, 'quick_feet')!;
    }
    s = respecSkills(s, 1)!;
    expect(s.player.wallet.gems).toBe(4500);
    expect(s.ledger.at(-1)).toMatchObject({ reason: 'respec', gemsDelta: -500 });
  });
  it('the first three go first and the milestone one is kept', () => {
    const s = respecSkills(spent(20, 0), 1)!;
    expect(s.player.skills!.respecs).toBe(1);
    expect(skillsView(s.player, { claimed: s.quests.claimed }).respecFree).toBe(3);
  });
});
