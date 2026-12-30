import { isNewKitchenItem } from './recipeKnown.ts';
import { describe, expect, it } from 'vitest';
import type { SeedId } from './types.ts';
import { SPLICE_RECIPES } from './splice.ts';
import { isFamilyBlock, isFamilySeed } from './blockFamilies.ts';
import { poolResultSeeds } from './spliceRule.ts';
import { BUG_TYPES, isBugId } from './bugTypes.ts';
import { BOOK_REWARD_STEPS, EARNED_PET_IDS, GEM_DROP_MULT, RARE_DROP_CHANCE } from './config.ts';
import { BOOK_REWARDS, BOOK_TABS, bookEntries, bookFoundFirst, bookProgress, bookRewards, bookTotal, claimBookReward, isBookKeepsake, newEntries, openBook, sourceOf } from './book.ts';
import { STARTER_WARDROBE, getClothing } from './clothing.ts';
import { craft,getRecipe } from './crafting.ts';
import { buyCatalog } from './economy.ts';
import { getFurnitureType } from './furniture.ts';
import type { GameState } from './gameState.ts';
import { applyChange } from './ledger.ts';
import { MATERIAL_TYPES } from './materials.ts';
import { createNewPlayer } from './newPlayer.ts';
import { seededRng } from './rng.ts';
import { addSeen, enemyKey, isSeen, ownedFinds, seenCount } from './seen.ts';
import { finishRun, startRun } from './dungeon/bank.ts';
import { step } from './dungeon/step.ts';
import { testRun } from './dungeon/testRun.ts';
import { makeEnemy } from './dungeon/generate.ts';
import { FURNITURE_TYPES } from './furniture.ts';
import { isGoldPiece } from './goldFurni.ts';
import { isTrophy } from './trophyIds.ts';
import { isKeepsake } from './keepsakeIds.ts';
import { isFishTrophy } from './fishTrophyTypes.ts';
import { CATCH_TYPES } from './fish.ts';
import { clothingCount } from './wardrobe.ts';
import { isWildFindId } from './wildFindTypes.ts';
import { isJewelBlock } from './jewels.ts';

const fresh = (): GameState => createNewPlayer(undefined, 1000);

describe('the seen list (Player.seen, step 9e)', () => {
  it('a new player has seen what they start with', () => {
    const s = fresh();
    // EI-R1: the start clothes are real copies, given through the ledger, so they are in the Book too (no clothes tab: no reward moves).
    // EI-R2: only the picked top and bottoms (the default look's).
    expect(Object.keys(s.player.seen).sort()).toEqual(['bar', 'bench', 'brewing_barrel', 'cellar_cask', 'chair', 'cloth', 'register', 'rug', 'serving_hatch', 'stove', 'table', 'tap_stand', 'wood', s.look.top, s.look.bottoms].sort());
    expect(s.player.seen.wood).toEqual({ count: 4, firstSeenAt: 1000 });
    expect(s.player.seen.bar).toEqual({ count: 4, firstSeenAt: 1000 }); // MODULAR BAR: four bar pieces (SAVE 92; the player adds more)
    expect(s.player.bookRewards).toEqual([]);
  });

  it('every gain through the ledger counts, with the total and the first time', () => {
    let s = fresh();
    s = applyChange(s, { reason: 'debug', materials: { bone: 3 } }, 2000)!;
    s = applyChange(s, { reason: 'debug', materials: { bone: 2, wood: -1 } }, 3000)!;
    expect(s.player.seen.bone).toEqual({ count: 5, firstSeenAt: 2000 });
    // Using things up never lowers the count.
    expect(seenCount(s.player.seen, 'wood')).toBe(4);
    s = applyChange(s, { reason: 'debug', gold: 500 }, 3500)!;
    const bought = buyCatalog(s, 'bar_stool', 4000)!;
    expect(bought.player.seen.bar_stool).toEqual({ count: 1, firstSeenAt: 4000 });
  });

  it('crafting counts what is made', () => {
    let s = applyChange(fresh(), { reason: 'debug', materials: { bone: 10, rusty_buckle: 2 } }, 2000)!;
    s = craft(getRecipe('bone_chair'), s, 5000)!;
    expect(s.player.seen.bone_chair).toEqual({ count: 1, firstSeenAt: 5000 });
    // Things that only come back (step S1: goods taken off a stall by the old-save migration) are no new finds.
    const before = seenCount(s.player.seen, 'wood');
    s = applyChange(s, { reason: 'shop_closed', materials: { wood: 1 } }, 6000)!;
    expect(seenCount(s.player.seen, 'wood')).toBe(before);
  });

  it('a run: banked loot counts, food brought back does not, kills and enemies met do (also after death)', () => {
    let s = applyChange(fresh(), { reason: 'debug', materials: { roasted_turnip: 2 } }, 1500)!;
    expect(seenCount(s.player.seen, 'roasted_turnip')).toBe(2);
    const started = startRun(s, 5, 2000, 1, ['roasted_turnip', 'roasted_turnip'])!;
    s = started.state;
    // A slime right next to the player, killed with one strong hit; another one far away, never met.
    let run = testRun({ at: { x: 80, y: 80 }, enemies: [{ ...makeEnemy(1, 'slime', 1, 100, 80), hp: 1 }] });
    run = { ...run, player: { ...run.player, food: ['roasted_turnip', 'roasted_turnip'] } };
    const rng = seededRng(3);
    run = step(run, [{ t: 'click_enemy', id: 1 }], 100, rng);
    for (let k = 0; k < 20 && run.enemies.length > 0; k++) run = step(run, [{ t: 'click_enemy', id: 1 }], 400, rng);
    expect(run.enemies).toHaveLength(0);
    expect(run.kills).toEqual({ slime: 1 });
    expect(run.met).toEqual(['slime']);
    run = { ...run, status: 'dead', banked: { slots: [{ kind: 'material', id: 'slime_gel', qty: 2 }], gold: 0, gems: 0 } };
    const done = finishRun(s, run, 9000)!;
    expect(done.player.seen[enemyKey('slime')]).toEqual({ count: 1, firstSeenAt: 9000 });
    expect(done.player.seen.slime_gel).toEqual({ count: 2, firstSeenAt: 9000 });
    expect(seenCount(done.player.seen, 'roasted_turnip')).toBe(2);
    expect(isSeen(done.player.seen, enemyKey('bat'))).toBe(false);
  });

  it('an enemy that notices the player is met, without a kill', () => {
    let run = testRun({ at: { x: 80, y: 80 }, enemies: [makeEnemy(1, 'bat', 1, 140, 80)] });
    run = step(run, [], 100, seededRng(1));
    expect(run.met).toEqual(['bat']);
    expect(run.kills).toEqual({});
    const s = fresh();
    const done = finishRun(s, { ...run, status: 'left' }, 5000)!;
    expect(done.player.seen[enemyKey('bat')]).toEqual({ count: 0, firstSeenAt: 5000 });
  });

  it('a mimic counts as its own enemy type', () => {
    let run = testRun({ at: { x: 80, y: 80 }, enemies: [{ ...makeEnemy(1001, 'skeleton', 1, 100, 80, true), hp: 1 }] });
    const rng = seededRng(4);
    for (let k = 0; k < 20 && run.enemies.length > 0; k++) run = step(run, [{ t: 'click_enemy', id: 1001 }], 400, rng);
    expect(run.kills).toEqual({ mimic: 1 });
    expect(run.events.length).toBeGreaterThanOrEqual(0);
  });

  it('ownedFinds counts materials and furniture', () => {
    const s = fresh();
    expect(ownedFinds(s)).toEqual({ wood: 4, cloth: 2, bar: 4, table: 1, chair: 1, bench: 1, rug: 1, brewing_barrel: 1, stove: 1, register: 1, tap_stand: 1, serving_hatch: 1, cellar_cask: 1 });
  });

  it('addSeen keeps the first time', () => {
    const a = addSeen({}, 'bone', 0, 5);
    expect(a.bone).toEqual({ count: 0, firstSeenAt: 5 });
    expect(addSeen(a, 'bone', 3, 9).bone).toEqual({ count: 3, firstSeenAt: 5 });
  });
});

describe('the Book (step 9e)', () => {
  it('has seven tabs; every material, fish and furniture type is in exactly one', () => {
    expect(BOOK_TABS).toEqual(['materials', 'blocks', 'furniture', 'food', 'fish', 'enemies', 'splice']);
    const keys = BOOK_TABS.flatMap((t) => bookEntries(t).map((e) => e.key));
    expect(new Set(keys).size).toBe(keys.length);
    for (const b of BUG_TYPES) expect(keys).not.toContain(b.id); // THE CALM MINE: their own page, Insects (percentages do not move)
    for (const m of MATERIAL_TYPES.filter((x) => !isBugId(x.id) && !isFamilyBlock(x.id) && !isFamilySeed(x.id) && !isWildFindId(x.id) && !isJewelBlock(x.id) && x.id !== 'world_lock' && !EARNED_PET_IDS.includes(x.id) && !isNewKitchenItem(x.id))) expect(keys).toContain(m.id); // RB3: jewels (RB7: and the Sevenfold) have their own page // SPLICE TREE S1: its blocks wait for their own tab (S2); BIG-LAND-4: the wild finds are in the Land tab
    for (const m of MATERIAL_TYPES.filter((x) => isNewKitchenItem(x.id))) expect(keys).not.toContain(m.id); // SAVE 74: the recipe book has them (percentages do not move)
    for (const id of EARNED_PET_IDS) expect(keys).not.toContain(id); // SHOWPIECES: in the Trophies tab (percentages do not move)
    expect(keys).not.toContain('world_lock'); // OWN WORLDS: a tool for keeping a world, no collectible (percentages do not move)
    for (const m of MATERIAL_TYPES.filter((x) => isWildFindId(x.id))) expect(keys).not.toContain(m.id);
    for (const m of MATERIAL_TYPES.filter((x) => isFamilyBlock(x.id) || isFamilySeed(x.id))) expect(keys).not.toContain(m.id);
    for (const f of FURNITURE_TYPES.filter((x) => !['round_table', 'counter', 'counter_ext'].includes(x.id) && !isGoldPiece(x.id) && !isTrophy(x.id) && !isKeepsake(x.id) && !isFishTrophy(x.id))) expect(keys).toContain(f.id); // the retired round table, the old bar pieces, the gold pieces (money), the trophies (TP1) and the regulars' keepsakes (RG2) and the wall trophies (the Fish Book counts them) are not in the Book
    expect(bookEntries('food').every((e) => ['seed', 'crop', 'food', 'drink'].includes(MATERIAL_TYPES.find((m) => m.id === e.id)!.group))).toBe(true);
    expect(bookEntries('enemies').map((e) => e.id)).toEqual(['slime', 'bat', 'skeleton', 'mimic', 'bone_king']);
    for (const e of bookEntries('enemies')) expect(e.drops).toHaveLength(4);
  });

  it.each(['rope_stool', 'buoy_lamp'])('keeps crafting alongside the weekly beach source for %s', id => {
    expect(getRecipe(id).station).toBe('carpentry');
    expect(sourceOf(id)).toBe("Crafted, South Beach · Nella's weekly trade after the beacon swap");
  });

  it('says where things come from, and nothing is "Unknown"', () => {
    expect(sourceOf('slime_gel')).toBe('Drops from: Urnling');
    expect(sourceOf('kings_heart')).toBe("Drops from: Bone King, Makes: King's heart bell jar"); // RF: a rare find names its piece
    expect(sourceOf('chair')).toBe('Catalog');
    expect(sourceOf('beacon_bottle')).toBe('South Beach · Trade with Nella after lighting the tower');
    expect(sourceOf('bone_chair')).toBe('Crypt chests, Crafted');
    expect(sourceOf('slime_jar')).toBe('Crafted');
    expect(sourceOf('turnip')).toBe('Farm');
    expect(sourceOf('turnip_seed')).toBe('Catalog');
    expect(sourceOf('glowcap_spore')).toBe('Crypt chests, Splicing');
    expect(sourceOf('potato_stew')).toBe('Cooked');
    expect(sourceOf('renown_tally_board')).toBe('Tavern renown');
    expect(sourceOf('iron_ore')).toBe('Mine');
    expect(sourceOf('iron_bar')).toBe('Forge');
    expect(sourceOf('counter')).toBe('Your tavern, Retired (old saves)');
    expect(sourceOf('bar')).toContain('Your tavern');
    for (const tab of BOOK_TABS) for (const e of bookEntries(tab)) expect(e.source, e.id).not.toBe('Unknown');
    expect(getFurnitureType('slime_jar').rank).toBe('rare');
  });

  it('counts found per tab and in total', () => {
    const s = fresh();
    expect(bookProgress(s.player.seen, 'materials')).toEqual({ found: 2, total: bookEntries('materials').filter((e) => !isBookKeepsake(e.id)).length }); // EF16: keepsakes are shown, not counted
    expect(bookProgress(s.player.seen, 'furniture').found).toBe(11); // SAVE 92: + the cask in the cellar; 3e: + the serving hatch; 22 Dec: the bench and rug by the hearth, no bar stool
    expect(bookProgress(s.player.seen, 'enemies').found).toBe(0);
    const total = bookTotal(s.player.seen);
    expect(total.found).toBe(13);
    expect(total.percent).toBe(Math.floor(1300 / total.total)); // 13 found (was 1000: equal only while the Book had under 550 entries)
    let seen = s.player.seen;
    for (const tab of BOOK_TABS) for (const e of bookEntries(tab)) seen = addSeen(seen, e.kind === 'spliceSeed' ? e.id : e.key, 1, 5);
    expect(bookTotal(seen, bookEntries('splice').map((e) => e.key)).percent).toBe(100);
  });

  it('marks what is new since the Book was last opened', () => {
    let s = fresh(); // opened at 1000, start items seen at 1000
    expect(newEntries(s.player.seen, s.player.bookOpenedAt)).toEqual([]);
    s = applyChange(s, { reason: 'debug', materials: { bone: 1, wood: 1 } }, 2000)!;
    expect(newEntries(s.player.seen, s.player.bookOpenedAt)).toEqual(['bone']);
    s = openBook(s, 3000);
    expect(newEntries(s.player.seen, s.player.bookOpenedAt)).toEqual([]);
  });

  it('rewards: 25, 50, 75 and 100% of a tab give gems once (ECON-1, were gold), through the ledger; the hat slot is ready for later', () => {
    for (const tab of BOOK_TABS) {
      expect(BOOK_REWARDS[tab].map((r) => r.percent)).toEqual([...BOOK_REWARD_STEPS]);
      for (const r of BOOK_REWARDS[tab]) {
        expect(r.gems).toBeGreaterThan(0);
        if (r.hat !== null) expect(getClothing(r.hat)?.slot).toBe('hat');
      }
    }
    expect(BOOK_TABS.flatMap((t) => BOOK_REWARDS[t]).filter((r) => r.hat !== null).map((r) => r.hat)).toEqual(['tavern_keeper_hat', 'gold_crown']);
    let s = fresh();
    expect(bookRewards(s.player, 'enemies').map((r) => r.state)).toEqual(['locked', 'locked', 'locked', 'locked']);
    expect(claimBookReward(s, 'enemies', 25, 5000, () => 0.9999)).toBeNull();
    // 2 of 5 enemies met = 40%: the 25% reward is ready, 50% is not.
    s = { ...s, player: { ...s.player, seen: addSeen(addSeen(s.player.seen, enemyKey('slime'), 1, 4000), enemyKey('bat'), 0, 4000) } };
    expect(bookRewards(s.player, 'enemies').map((r) => r.state)).toEqual(['ready', 'locked', 'locked', 'locked']);
    const gems = s.player.wallet.gems;
    const paid = claimBookReward(s, 'enemies', 25, 5000, () => 0.9999)!;
    const got = BOOK_REWARDS.enemies[0]!.gems + 3 * GEM_DROP_MULT; // the fixed reward + the rolled Book gems (max 3, x4)
    expect(paid.player.wallet.gems).toBe(gems + got);
    expect(paid.ledger[paid.ledger.length - 1]).toMatchObject({ reason: 'book_reward', gemsDelta: got, goldDelta: 0 });
    expect(bookRewards(paid.player, 'enemies')[0]!.state).toBe('taken');
    expect(claimBookReward(paid, 'enemies', 25, 6000, () => 0.9999)).toBeNull();
    expect(claimBookReward(paid, 'enemies', 50, 6000, () => 0.9999)).toBeNull();
    expect(RARE_DROP_CHANCE).toBe(0.1);
  });

  it('a reward with a hat unlocks it and still pays gems (step 9g-1)', () => {
    const s = fresh();
    const full = { ...s, player: { ...s.player, seen: bookEntries('furniture').reduce((m, e) => addSeen(m, e.key, 0, 4000), s.player.seen) } };
    const got = claimBookReward(full, 'furniture', 25, 5000, () => 0.9999)!;
    expect(clothingCount(got.player, 'tavern_keeper_hat')).toBe(1);
    expect(got.player.wallet.gems).toBeGreaterThan(full.player.wallet.gems);
  });

  it('has a Fish tab with every fish and fished-up thing (step 9f), grey until caught, with the size range', () => {
    const fish = bookEntries('fish');
    expect(fish).toHaveLength(52); // 30 Dec: + the funny twelve; // 18 + the 10 WA4 place / weather / night fish + MI-12 (8 fish, 4 things)
    expect(fish.map((e) => e.id)).toEqual(CATCH_TYPES.map((c) => c.id));
    expect(fish.every((e) => e.source === 'Fishing' || e.source.startsWith('Fishing: '))).toBe(true);
    expect(fish.find((e) => e.id === 'dune_goby')?.source).toBe('Fishing: sandy water only');
    expect(fish.find((e) => e.id === 'drizzle_darter')?.source).toBe('Fishing: in drizzle or rain only');
    expect(fish.find((e) => e.id === 'glowgill')?.source).toBe('Fishing: at night only');
    expect(fish.find((e) => e.id === 'mudfin')?.cm).toEqual({ min: 8, max: 18 });
    expect(fish.find((e) => e.id === 'pearl')?.cm).toBeUndefined();
    expect(fish.find((e) => e.id === 'old_king_barbel')?.rank).toBe('legendary');
    expect(bookProgress(fresh().player.seen, 'fish')).toEqual({ found: 0, total: 40 });
    const s = applyChange(fresh(), { reason: 'fish', materials: { mudfin: 1, pearl: 1 } }, 5)!;
    expect(bookProgress(s.player.seen, 'fish')).toEqual({ found: 2, total: 40 });
    expect(BOOK_REWARDS.fish.map((r) => r.percent)).toEqual([25, 50, 75, 100]);
  });

  it('the trees give wood, resin, amber and golden acorn: under Materials, from Woodcutting', () => {
    const mats = bookEntries('materials').map((e) => e.id);
    for (const id of ['wood', 'resin', 'amber', 'golden_acorn']) expect(mats).toContain(id);
    expect(sourceOf('resin')).toBe('Woodcutting');
    expect(sourceOf('golden_acorn')).toBe('Woodcutting, Makes: Golden oak'); // RF
    expect(sourceOf('wood')).toBe('Crypt chests, Woodcutting');
    expect(sourceOf('mudfin')).toBe('Fishing');
    expect(sourceOf('fish_tank')).toBe('Crafted');
    expect(sourceOf('grilled_perch')).toBe('Cooked');
  });
});

describe('gems from a Book reward (step BG4)', () => {
  it('pays gems by the tier on top of the fixed reward, through the ledger', () => {
    let s = createNewPlayer(undefined, 0);
    s = { ...s, player: { ...s.player, seen: addSeen(addSeen(s.player.seen, enemyKey('slime'), 1, 4000), enemyKey('bat'), 0, 4000) } };
    const paid = claimBookReward(s, 'enemies', 25, 5000, () => 0)!;
    const got = BOOK_REWARDS.enemies[0]!.gems + 2 * GEM_DROP_MULT;
    expect(paid.player.wallet.gems).toBe(s.player.wallet.gems + got);
    expect(paid.ledger[paid.ledger.length - 1]).toMatchObject({ reason: 'book_reward', gemsDelta: got });
  });
});

describe('the Splice tab (SG6)', () => {
  it('has every special recipe and one card per pool result seed, with unique keys', () => {
    const e = bookEntries('splice');
    const recipes = e.filter((x) => x.kind === 'recipe');
    const seeds = e.filter((x) => x.kind === 'spliceSeed');
    expect(recipes).toHaveLength(SPLICE_RECIPES.length);
    expect(seeds.length).toBeGreaterThan(0);
    expect(new Set(e.map((x) => x.key)).size).toBe(e.length);
    const poolIds = new Set(poolResultSeeds());
    for (const s of seeds) expect(poolIds.has(s.id as SeedId), s.id).toBe(true);
    for (const r of SPLICE_RECIPES) expect(seeds.some((s) => s.id === r.result)).toBe(false);
  });

  it('counts a recipe by its pair and a pool seed by owning it; rewards work on this tab', () => {
    let s = fresh();
    expect(bookProgress(s.player.seen, 'splice', []).found).toBe(0);
    const first = bookEntries('splice').find((x) => x.kind === 'spliceSeed')!;
    s = { ...s, player: { ...s.player, seen: addSeen(s.player.seen, first.id, 1, 5), splicesFound: [bookEntries('splice')[0]!.key] } };
    expect(bookProgress(s.player.seen, 'splice', s.player.splicesFound).found).toBe(2);
  });

  it('a claimed splice reward stays claimed when the tab grows or progress is lost', () => {
    let s = fresh();
    const all = bookEntries('splice');
    s = { ...s, player: { ...s.player, splicesFound: all.filter((x) => x.kind === 'recipe').map((x) => x.key), seen: all.filter((x) => x.kind === 'spliceSeed').reduce((m, x) => addSeen(m, x.id, 1, 5), s.player.seen) } };
    expect(bookRewards(s.player, 'splice').map((r) => r.state)).toEqual(['ready', 'ready', 'ready', 'ready']);
    const paid = claimBookReward(s, 'splice', 25, 5000, () => 0.9999)!;
    const later = { ...paid.player, seen: {}, splicesFound: [] };
    expect(bookRewards(later, 'splice')[0]!.state).toBe('taken');
    expect(claimBookReward({ ...paid, player: later }, 'splice', 25, 6000, () => 0.9999)).toBeNull();
  });
});

describe('found entries first (FIXLIST tester 3 Dec evening #9)', () => {
  it('lists the found entries of a tab first, both groups in data order', () => {
    const food = bookEntries('food');
    const a = food[food.length - 1]!;
    const b = food[Math.floor(food.length / 2)]!;
    const seen = { [a.key]: { count: 1, firstSeenAt: 1 }, [b.key]: { count: 2, firstSeenAt: 2 } } as unknown as import('./types.ts').SeenMap;
    const out = bookFoundFirst(food, seen);
    expect(out.length).toBe(food.length);
    expect(out.slice(0, 2).map((e) => e.key)).toEqual([b.key, a.key]);
    expect(out.slice(2).map((e) => e.key)).toEqual(food.filter((e) => e !== a && e !== b).map((e) => e.key));
  });

  it('the Splice tab: a spliced recipe counts as found', () => {
    const sp = bookEntries('splice');
    const r = sp.find((e) => e.kind === 'recipe')!;
    expect(bookFoundFirst(sp, {}, [r.key])[0]!.key).toBe(r.key);
  });
});
