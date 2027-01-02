// TP1 TROPHIES (docs/PLAN-TROPHIES-4DEC.md 10): the 12 tests of the spec plus the money / pool guards.
import { describe, expect, it } from 'vitest';
import { BEACH_OFFERS } from './beach.ts';
import trophyData from '../data/trophies.json';
import { bookEntries, bookTotal, newEntries, sourceOf } from './book.ts';
import { carnivalPool } from './carnivalPrizes.ts';
import { CLAW_PRIZES } from './claw.ts';
import { CLOTHING } from './clothing.ts';
import { commissionPool } from './commissions.ts';
import { CLAW_ENABLED, DUNGEON_ROUND, EARNED_PET_IDS, MINE_GEAR_ENABLED, REALM_GEN, TIDY_ENABLED, TRAY_MAX, TROPHIES_ENABLED, TROPHY_BARREL_STEPS } from './config.ts';
import { RECIPES } from './crafting.ts';
import { LOOT_TABLES } from './dungeon/loot.ts';
import { MINE_GEAR, mineGearCost } from './mineGear.ts';
import { FISH_TYPES, FUNNY_FISH } from './fish.ts';
import { FURNITURE_TYPES, getFurnitureType } from './furniture.ts';
import type { GameState } from './gameState.ts';
import { isGoldPiece } from './goldFurni.ts';
import { isRuggedPiece } from './hats.ts';
import { applyChange } from './ledger.ts';
import { DRINK_TYPES, FOOD_TYPES } from './materials.ts';
import { createNewPlayer } from './newPlayer.ts';
import { packPool } from './packs.ts';
import { RANKS } from './ranks.ts';
import { enemyKey } from './seen.ts';
import { lineBlocked } from './trade.ts';
import { tavernAppeal } from './appeal.ts';
import {
  SHOWPIECES,
  TROPHY_BARRELS,
  barrelState,
  claimTrophy,
  getTrophySet,
  isTrophy,
  trophiesEnabledOf,
  trophyExcluded,
  trophyList,
  trophyMembers,
  trophyProgress,
  trophyReadyCount,
  showpieceFeats,
  showpieceState,
  trophySets,
  trophyState,
  type TrophyFlags,
  type TrophySet,
} from './trophies.ts';
import type { MaterialId } from './types.ts';

const ON: TrophyFlags = { claw: true, life: true, sky: true };
const set = (id: string): TrophySet => getTrophySet(id)!;
const fresh = (): GameState => createNewPlayer(undefined, 0);

/** A state where every member of a set is found (the same facts the rules read; no items). */
function fill(state: GameState, s: TrophySet, skip = 0): GameState {
  const members = trophyMembers(s).slice(skip);
  const p = state.player;
  const seen = { ...p.seen };
  let splicesFound = [...(p.splicesFound ?? [])];
  const wardrobe = { ...p.wardrobe };
  const realm = { ...state.realm, landmarks: { ...(state.realm.landmarks ?? {}) }, lanternHunt: [...(state.realm.lanternHunt ?? [])] };
  for (const id of members) {
    if (s.rule.kind === 'enemy') seen[enemyKey(id)] = { count: 1, firstSeenAt: 1 };
    else if (s.rule.kind === 'splice' && s.rule.part === 'recipes') splicesFound = [...splicesFound, id];
    else if (s.rule.kind === 'clothing') wardrobe[id] = (wardrobe[id] ?? 0) + 1;
    else if (s.rule.kind === 'landmark') realm.landmarks[id] = 1;
    else if (s.rule.kind === 'lantern') realm.lanternHunt.push(Number(id.split(':')[1]));
    else seen[id] = { count: 1, firstSeenAt: 1 };
  }
  return { ...state, realm, player: { ...p, seen, splicesFound, wardrobe } };
}
/** Marks n set trophies as taken (their seen mark), in data order. */
function takeN(state: GameState, n: number, sets: readonly TrophySet[] = trophySets()): GameState {
  const seen = { ...state.player.seen };
  for (const s of sets.slice(0, n)) seen[s.trophy] = { count: 1, firstSeenAt: 5 };
  return { ...state, player: { ...state.player, seen } };
}

describe('showpieces', () => {
  const done = (state: GameState): GameState => ({ ...state, player: { ...state.player, level: 40, mineDeepest: 10, splicesFound: Array.from({ length: 25 }, (_, i) => `a${i}+b`), seen: { ...state.player.seen,
    'crypttier:5': { count: 1, firstSeenAt: 1 }, 'served:root_ale': { count: 1000, firstSeenAt: 1 }, turnip: { count: 300, firstSeenAt: 1 }, wheat: { count: 200, firstSeenAt: 1 },
    coal: { count: 400, firstSeenAt: 1 }, 'enemy:slime': { count: 400, firstSeenAt: 1 }, 'felled:tree': { count: 200, firstSeenAt: 1 }, gold_bar: { count: 40, firstSeenAt: 1 }, 'elder:slime': { count: 25, firstSeenAt: 1 }, 'enemy:bone_king': { count: 10, firstSeenAt: 1 },
    berry: { count: 60, firstSeenAt: 1 }, brown_cap: { count: 40, firstSeenAt: 1 }, starcore: { count: 1, firstSeenAt: 1 }, hearthstar: { count: 1, firstSeenAt: 1 }, moonwell: { count: 1, firstSeenAt: 1 }, old_king_barbel: { count: 1, firstSeenAt: 1 }, [FISH_TYPES[0]!.id]: { count: 150, firstSeenAt: 1 } } } });

  it('a new player has none; every feat counts what the save already keeps', () => {
    for (const s of SHOWPIECES) {
      expect(showpieceState(fresh(), s), s.id).toBe('locked');
      for (const f of showpieceFeats(fresh(), s)) expect(f.have, `${s.id} ${f.label}`).toBeLessThan(f.need);
      for (const f of showpieceFeats(done(fresh()), s)) expect(f.have, `${s.id} ${f.label}`).toBe(f.need);
    }
  });
  it('a goal is named for what it counts (28 Dec)', () => {
    const feats = (id: string) => SHOWPIECES.find((s) => s.id === id)!.feats.map((f) => f.label);
    expect(feats('fire_dragon')).toContain('Serve orders');
    expect(feats('pet_star_ray')).toEqual(['Collect a Starcore', 'Collect a Hearthstar', 'Collect a Moonwell']);
  });
  it('each is taken once, through the ledger, without gems, gold or xp; one feat short = not yet', () => {
    const s = done(fresh());
    for (const p of SHOWPIECES) {
      const got = claimTrophy(s, p.id, 9)!;
      expect(got.items.filter((i) => i.typeId === p.prize).length + (got.player.materials[p.prize as MaterialId] ?? 0), p.id).toBe(1);
      expect([got.player.wallet, got.player.xp]).toEqual([s.player.wallet, s.player.xp]);
      expect(got.ledger.at(-1)).toMatchObject({ reason: 'trophy' });
      expect(showpieceState(got, p)).toBe('taken');
      expect(claimTrophy(got, p.id, 10)).toBeNull();
    }
    expect(claimTrophy({ ...s, player: { ...s.player, mineDeepest: 9 } }, 'stone_dragon', 9)).toBeNull();
    const without = (key: string): GameState => { const { [key]: _gone, ...seen } = s.player.seen; return { ...s, player: { ...s.player, seen } }; };
    for (const [id, key] of [['fire_dragon', 'gold_bar'], ['pet_fox', 'felled:tree'], ['pet_star_ray', 'moonwell'], ['pet_sky_serpent', 'old_king_barbel']] as const) expect(claimTrophy(without(key), id, 9), id).toBeNull();
  });
  it('no pool, pack, recipe, stall or carnival gives one, and none can be traded', () => {
    const pools = JSON.stringify([RECIPES, LOOT_TABLES, CLAW_PRIZES, BEACH_OFFERS, RANKS.map((r) => (['pet', 'furniture', 'clothing'] as const).map((k) => carnivalPool(k, r))), commissionPool(100)]);
    for (const p of SHOWPIECES) {
      expect(pools.includes(p.prize), p.id).toBe(false);
      expect(sourceOf(p.prize)).toBe('Trophies');
      expect(lineBlocked((EARNED_PET_IDS.includes(p.prize) ? { kind: 'material', id: p.prize, qty: 1 } : { kind: 'furniture', typeId: p.prize, qty: 1 }) as never), p.id).toBe('untradeable');
    }
    expect(bookEntries('materials').some((e) => EARNED_PET_IDS.includes(e.id))).toBe(false);
  });
});

describe('TP1 trophies: data', () => {
  it('1. counts per set from the real data (a content change must touch this on purpose)', () => {
    const counts = Object.fromEntries(trophySets().map((s) => [s.id, trophyMembers(s).length]));
    expect(counts).toEqual({
      fish: 12, // the funny twelve (SAVE 91) have their own pages: old sets never move
      flotsam: 10, // MI-12: + cork float, rusty key, message bottle, sea-glass heart
      land_fish: 18, // WA4: the fish that bite only in their place / weather / hour; MI-12: + 8 (midday, dusk, dawn, meadow, rain, rock, desert, the Northlight char)
      crops: 19, // MI-8: + barley, cabbage, parsnip, butter squash, hedge plum, emberroot
      ores: 8, // silver, gold and cobalt ore (24 Dec) stay out: old sets never move
      // Spec table said 11 / 33: pinewarm_cider (+ its 3 tiers) is a Midwinter-only drink, so rule S1 leaves it out.
      brews: 14, // MI-8: + barley bitter, harvest porter, plum wine, emberroot toddy
      cellar: 42, // MI-8: + the 3 cask tiers of the 4 new drinks
      dishes: 75, // MI-15: + 6 winter dishes; MI-12b: + 8 shore supper dishes; MI-8: + 6 field dishes; MI-2: + 10 fish dishes
      blocks: 80, // BV1: + granite. Coast: + shell_tile, rope_post, sea_brick. Orchard: + limewash, grape_trellis, terracotta_edge; Waterside: + dock_planks, pale_gravel, landing_stairs; D16: + plank_fence, stone_slab, window_pane; D7: + toy_door, kick_ball, campfire_block; LR1: + sunstone, starcore, tidestone, hearthstar, moonwell; MORE BLOCKS 10 DEC: + 24
      forester: 4,
      dyes: 8,
      enemies: 5,
      spoils: 21,
      carpenter: 113, // RB4: + jewel_plinth (carpentry); MI-15: + 4 Hearth Supper workshop pieces; MI-13: + 19 pressed blooms; MI-11: + 8 Garden and Barn workshop pieces; MI-14: + hand drum, lute stand, whistle rack, stage curtain, applause bell; MI-7: + 12 Fisher's Rest pieces; MI-5: + 12 lodge pieces; MI-1: + rocking_chair, folding_screen, warming_pan, box_bed; C5: + best_catch_plaque (crafted); RT2: + shard_lantern, shard_reliquary, shard_obelisk (crypt shards)
      market: 88, // THE TAVERN LOOP: + food counter (Hoop & Stave); MI-15: + log basket, spice rack, herb swag, cheese board; MI-11: + wheelbarrow, rain barrel, crop crates, hay cart; MI-14: + stage boards, song stand, footlights; MI-1: + the 7 stall bedchamber pieces; TW0: + the 8 market decor pieces (catalog furniture); C5: + curio_shelf
      claw: 28, // MI-9: + 12 second-shelf prizes (rule 8: a Claw trophy already earned stays)
      splice_recipes: 78, // MI-14: + the hurdy-gurdy; MI-8: + parsnip, butter squash, hedge plum, emberroot; MI-6: + the greenleaf wings; MI-3: + the bouquet; MI-1: + the Starcanopy bed; LR1: + the 5 road recipes; MORE BLOCKS 10 DEC: + 17 block recipes
      splice_seeds: 49,
      hats: 23, // M-E the glowcap helm; MI-15 the candle crown; Nella adds the Sailor cap; EI-A3 the jester cap
      wardrobe: 44, // M-E the padded mine coat; MI-15 the ember shawl; MI-16 the mason's apron + herald's sash; D24 adds the Last Table waistcoat; EI-A3 the pauldrons (the Midwinter fur mantle stays out, rule S1)
      landmarks: 7,
      lanterns: 5,
    });
    expect(trophyMembers(set('fish')).length + trophyMembers(set('land_fish')).length).toBe(FISH_TYPES.length - FUNNY_FISH.length);
    expect(trophySets()).toHaveLength(22);
  });

  it('2. rule S1: no event, carnival, retired, gold or trophy member; no id in two sets; no hair', () => {
    const owner = new Map<string, string>();
    for (const s of trophySets()) {
      for (const id of trophyMembers(s)) {
        if (s.rule.kind !== 'enemy' && s.rule.kind !== 'lantern' && !(s.rule.kind === 'splice' && s.rule.part === 'recipes')) {
          expect(trophyExcluded(id), `${s.id}/${id}`).toBe(false);
          expect(isGoldPiece(id) || isTrophy(id), `${s.id}/${id}`).toBe(false);
          expect(sourceOf(id), `${s.id}/${id}`).not.toMatch(/Midwinter|arnival|Retired/);
        }
        expect(owner.get(id), `${id} in ${owner.get(id)} and ${s.id}`).toBeUndefined();
        owner.set(id, s.id);
      }
    }
    const hair = CLOTHING.filter((c) => c.slot === 'hair').map((c) => c.id);
    for (const h of hair) expect(owner.has(h), h).toBe(false);
  });

  it('3. every trophy is a bound, free, appeal-0 piece for both rooms; each belongs to exactly one set, barrel or showpiece', () => {
    const ids = [...trophySets().map((s) => s.trophy), ...TROPHY_BARRELS.map((b) => b.trophy), 'stone_dragon', 'frog_butler', 'fire_dragon'];
    expect(ids).toHaveLength(28);
    expect(new Set(ids).size).toBe(28);
    const rows = FURNITURE_TYPES.filter((f) => isTrophy(f.id)).map((f) => f.id);
    expect(rows.sort()).toEqual([...ids].sort());
    for (const id of ids) {
      const t = getFurnitureType(id);
      expect({ inCatalog: t.inCatalog, noDrop: t.noDrop, appeal: t.appeal, baseValue: t.baseValue, placeIn: t.placeIn }, id).toEqual({ inCatalog: false, noDrop: true, appeal: 0, baseValue: 0, placeIn: 'both' });
    }
    const rankOf = { bronze: 'rare', silver: 'ultra_rare', gold: 'legendary' } as const;
    for (const s of trophySets()) expect(getFurnitureType(s.trophy).rank, s.id).toBe(rankOf[s.metal]);
    expect(TROPHY_BARRELS.map((b) => b.need)).toEqual([...TROPHY_BARREL_STEPS, 'all']);
  });
});

describe('TP1 trophies: state and claim', () => {
  it('4. empty = locked, all but one = locked, full = ready, claimed = taken, the set growing after = still taken', () => {
    const s = set('fish');
    expect(trophyState(fresh(), s)).toBe('locked');
    expect(trophyState(fill(fresh(), s, 1), s)).toBe('locked');
    const full = fill(fresh(), s);
    expect(trophyState(full, s)).toBe('ready');
    const taken = claimTrophy(full, 'fish', 100)!;
    expect(trophyState(taken, s)).toBe('taken');
    // The set grows by one member (same as one member no longer found): still taken, the count shows the gap again.
    const { [trophyMembers(s)[0]!]: _gone, ...rest } = taken.player.seen;
    const grown = { ...taken, player: { ...taken.player, seen: rest } };
    expect(trophyState(grown, s)).toBe('taken');
    expect(trophyProgress(grown, s).found).toBe(trophyProgress(grown, s).total - 1);
    for (const s2 of trophySets()) expect(['locked', 'later'], s2.id).toContain(trophyState(fresh(), s2, ON));
  });

  it('5. claimTrophy: null when locked / taken / later / unknown; one ledger entry, no money, twice = one item', () => {
    expect(claimTrophy(fresh(), 'fish', 1)).toBeNull();
    expect(claimTrophy(fresh(), 'nope', 1)).toBeNull();
    const marks = fill(fresh(), set('landmarks'));
    expect(trophyState(marks, set('landmarks'), { claw: true, life: false, sky: false })).toBe('later');
    expect(claimTrophy(marks, 'landmarks', 1, { claw: true, life: false, sky: false })).toBeNull();
    expect(claimTrophy(marks, 'landmarks', 1, ON)).not.toBeNull();
    const full = fill(fresh(), set('fish'));
    const once = claimTrophy(full, 'fish', 50)!;
    const entry = once.ledger[once.ledger.length - 1]!;
    expect(entry.reason).toBe('trophy');
    expect(entry.goldDelta).toBe(0);
    expect(entry.gemsDelta ?? 0).toBe(0);
    expect(entry.furnitureUids).toHaveLength(1);
    expect(entry.materials).toBeUndefined();
    expect(once.player.wallet).toEqual(full.player.wallet);
    expect(once.player.xp).toBe(full.player.xp); // NO_XP_REASONS: no Book-entry xp
    expect(once.player.level).toBe(full.player.level);
    expect(once.player.seen.trophy_fish?.firstSeenAt).toBe(50);
    expect(claimTrophy(once, 'fish', 60)).toBeNull();
    expect(claimTrophy(once, 'trophy_fish', 60)).toBeNull();
    expect(once.items.filter((i) => i.typeId === 'trophy_fish')).toHaveLength(1);
    // A trophy is bound: trade refuses it.
    expect(lineBlocked({ kind: 'furniture', uid: entry.furnitureUids![0]!, typeId: 'trophy_fish' })).toBe('untradeable');
  });

  it('6. borrowed items (trade, drop, shelf) never advance a set', () => {
    const s = set('fish');
    const mats = Object.fromEntries(trophyMembers(s).map((id) => [id, 1])) as Partial<Record<MaterialId, number>>;
    for (const reason of ['trade', 'drop', 'shelf'] as const) {
      const next = applyChange(fresh(), { reason, materials: mats }, 1)!;
      expect(trophyProgress(next, s).found, reason).toBe(0);
      expect(trophyState(next, s), reason).toBe('locked');
    }
    const caught = applyChange(fresh(), { reason: 'fish', materials: mats }, 1)!;
    expect(trophyState(caught, s)).toBe('ready');
  });

  it('7. the enemies set needs a defeat (count >= 1); met-only (count 0) is not enough', () => {
    const s = set('enemies');
    const full = fill(fresh(), s);
    expect(trophyState(full, s)).toBe(s.open ? 'ready' : 'later');
    const met = { ...full, player: { ...full.player, seen: { ...full.player.seen, [enemyKey('slime')]: { count: 0, firstSeenAt: 1 } } } };
    expect(trophyProgress(met, s).found).toBe(4);
    expect(trophyState(met, s)).not.toBe('ready');
  });

  it('8. wardrobe and hats: free pieces count from a new save', () => {
    const w = set('wardrobe');
    const free = CLOTHING.filter((c) => ['top', 'bottoms', 'outer'].includes(c.slot) && (c.free || c.starter) && !isRuggedPiece(c.id)).length; // SAVE 85: the rugged outfits stand apart
    expect(free).toBeGreaterThan(0);
    expect(trophyProgress(fresh(), w).found).toBe(free);
    expect(trophyState(fill(fresh(), w), w)).toBe('ready');
    expect(trophyProgress(fresh(), set('hats')).found).toBe(0);
  });

  it.each(['last_table_cap', 'sailor_cap'])('includes %s for new collectors and preserves a claimed hats trophy', (id) => {
    const hats = set('hats');
    const complete = fill(fresh(), hats);
    expect(trophyState(complete, hats)).toBe('ready');
    const old = { ...complete, player: { ...complete.player, wardrobe: { ...complete.player.wardrobe, [id]: 0 } } };
    expect(trophyProgress(old, hats)).toEqual({ found: 22, total: 23 }); // MI-15: + the candle crown; M-E: + the glowcap helm
    expect(trophyState(old, hats)).toBe('locked');
    expect(trophyState(takeN(old, 1, [hats]), hats)).toBe('taken');
  });

  it('includes the waistcoat for new collectors and preserves a claimed wardrobe trophy', () => {
    const wardrobe = set('wardrobe');
    const complete = fill(fresh(), wardrobe);
    expect(trophyState(complete, wardrobe)).toBe('ready');
    const old = { ...complete, player: { ...complete.player, wardrobe: { ...complete.player.wardrobe, last_table_waistcoat: 0 } } };
    expect(trophyProgress(old, wardrobe)).toEqual({ found: 43, total: 44 }); // MI-15: + the ember shawl; MI-16: + apron, sash; M-E: + the padded mine coat
    expect(trophyState(old, wardrobe)).toBe('locked');
    expect(trophyState(takeN(old, 1, [wardrobe]), wardrobe)).toBe('taken');
  });

  it('9. barrels: 4 = locked, 5 = bronze, 10 = silver, all OPEN sets = golden; closed sets never block it; barrels never count themselves', () => {
    const [bronze, silver, gold] = TROPHY_BARRELS as [typeof TROPHY_BARRELS[0], typeof TROPHY_BARRELS[0], typeof TROPHY_BARRELS[0]];
    expect(barrelState(takeN(fresh(), 4), bronze)).toBe('locked');
    expect(barrelState(takeN(fresh(), 5), bronze)).toBe('ready');
    expect(barrelState(takeN(fresh(), 9), silver)).toBe('locked');
    expect(barrelState(takeN(fresh(), 10), silver)).toBe('ready');
    // Close two sets by their flag: the golden one needs only the open ones.
    const flags: TrophyFlags = { claw: true, life: false, sky: false };
    const openSets = trophySets().filter((s) => s.open && (s.flag === undefined || flags[s.flag]));
    expect(openSets.length).toBeLessThan(22);
    const allOpen = takeN(fresh(), openSets.length, openSets);
    expect(barrelState(allOpen, gold, flags)).toBe('ready');
    expect(barrelState(takeN(fresh(), openSets.length - 1, openSets), gold, flags)).toBe('locked');
    // Barrels taken do not count as set trophies.
    const fiveBarrelState = takeN(fresh(), 4);
    const withBarrels = { ...fiveBarrelState, player: { ...fiveBarrelState.player, seen: { ...fiveBarrelState.player.seen, [silver.trophy]: { count: 1, firstSeenAt: 1 }, [gold.trophy]: { count: 1, firstSeenAt: 1 } } } };
    expect(barrelState(withBarrels, bronze)).toBe('locked');
    // Claiming a barrel works like a set.
    const five = takeN(fresh(), 5);
    const next = claimTrophy(five, bronze.trophy, 9)!;
    expect(next.items.some((i) => i.typeId === bronze.trophy)).toBe(true);
    expect(claimTrophy(next, bronze.trophy, 9)).toBeNull();
  });

  it('10. Book hygiene: the Furniture tab, the Book total and New! never include a trophy', () => {
    expect(bookEntries('furniture')).toHaveLength(368); // THE AQUARIUMS: + 4 (shown, not counted). THE CALM MINE: + bug_jar (shown, not counted). THE COLOUR SETS: + 36 (shown, not counted). THE ITEM SETS: + 8 of the Old Bakehouse and 24 of the rack sets and 8 of the Velvet Parlour (shown, not counted). LEVEL REWARDS: + great hearth (level 75). BIG CASKS: + cellar cask. KITCHEN CHAIN: + hand mill, pressed wheat. THE TAVERN LOOP: + food counter. RB4: + jewel plinth. MI-15: + 8 Hearth Supper pieces. MI-9: + 12 claw prizes; MI-13: + 19 pressed blooms + 8 wild curios. South Beach adds Beacon in a Bottle. MI-11: + 12 Garden and Barn pieces.
    expect(bookEntries('furniture').filter(e => e.id === 'beacon_bottle')).toHaveLength(1);
    expect(bookEntries('furniture').some((e) => isTrophy(e.id))).toBe(false);
    const full = fill(fresh(), set('fish'));
    const before = bookTotal(full.player.seen, full.player.splicesFound);
    const after = claimTrophy(full, 'fish', 77)!;
    expect(bookTotal(after.player.seen, after.player.splicesFound)).toEqual(before);
    expect(newEntries(after.player.seen, 76).some((k) => isTrophy(k))).toBe(false);
    expect(sourceOf('trophy_fish')).toBe('Trophies');
  });

  it('11. an old save with every fish seen shows fish READY on load; nothing is granted or written', () => {
    const old = fill(fresh(), set('fish'));
    const ledger = old.ledger.length;
    const items = old.items.length;
    const rows = trophyList(old);
    expect(rows.find((r) => r.id === 'fish')?.state).toBe('ready');
    expect(rows[0]!.id).toBe('fish'); // ready first
    expect(trophyReadyCount(old)).toBe(1);
    expect(old.ledger).toHaveLength(ledger);
    expect(old.items).toHaveLength(items);
    expect(old.player.seen.trophy_fish).toBeUndefined();
  });

  it('13. RETIRED sets (Lanterns, owner 18 Dec; Landmarks, owner 2 Jan): hidden and never asked by the golden barrel; earned or complete stays', () => {
    const lanterns = set('lanterns');
    expect(lanterns.retired).toBe(true);
    expect(trophySets().filter((s) => s.retired === true).map((s) => s.id)).toEqual(['landmarks', 'lanterns']);
    for (const id of ['landmarks', 'lanterns']) expect(trophyList(claimTrophy(fill(fresh(), set(id)), id, 3, ON)!, ON).find((r) => r.id === id)?.state, id).toBe('taken');
    // Not started / half done: hidden, never open, nothing to claim.
    const half = fill(fresh(), lanterns, 2);
    expect(trophyState(half, lanterns, ON)).toBe('later');
    expect(trophyList(half, ON).some((r) => r.id === 'lanterns')).toBe(false);
    expect(claimTrophy(half, 'lanterns', 1, ON)).toBeNull();
    // Already complete before it retired: shown as ready and takeable once.
    const full = fill(fresh(), lanterns);
    expect(trophyList(full, ON).find((r) => r.id === 'lanterns')?.state).toBe('ready');
    const took = claimTrophy(full, 'lanterns', 3, ON)!;
    expect(took.items.some((i) => i.typeId === 'trophy_lanterns')).toBe(true);
    // Taken: stays listed as taken and counts for the 5 / 10 barrels.
    expect(trophyList(took, ON).find((r) => r.id === 'lanterns')?.state).toBe('taken');
    expect(trophyList(fresh(), ON).some((r) => r.id === 'lanterns')).toBe(false);
    // The golden barrel: every other open set taken is enough (the retired one is not asked); its row total leaves it out.
    const gold = TROPHY_BARRELS.find((b) => b.need === 'all')!;
    const others = trophySets().filter((s) => s.open && s.retired !== true);
    expect(barrelState(takeN(fresh(), others.length, others), gold, ON)).toBe('ready');
    expect(trophyList(fresh(), ON).find((r) => r.id === gold.trophy)?.total).toBe(others.length);
  });
});

// 12. S3 reachability: every member of an open set has a real source in the shipped game; a set that fails must be `open: false`.
const LIVE = ['Mine', 'Woodcutting', 'Fishing', 'Forge', 'Catalog', 'Punching blocks', 'Felling trees', 'Splicing', 'Farm', 'Crypt chests', 'Your tavern', 'Tavern renown', 'Notable guests', "Today's crypt"];
function obtainable(id: string, path: readonly string[] = []): boolean {
  if (path.includes(id) || path.length > 6) return false;
  const next = [...path, id];
  const src = sourceOf(id);
  if (src === 'Unknown' || trophyExcluded(id)) return false;
  if (LIVE.some((s) => src.includes(s))) return true;
  if (CLAW_ENABLED && src.includes('Tavern claw')) return true;
  if (src.includes('Drops from:') && (DUNGEON_ROUND === 2 || src.includes('Urnling'))) return true;
  const all = (inputs: Readonly<Record<string, number | undefined>>) => Object.keys(inputs).every((k) => obtainable(k, next));
  if (src.includes('Cooked')) return FOOD_TYPES.some((f) => f.id === id && all(f.inputs));
  if (src.includes('Brewed')) return DRINK_TYPES.some((d) => d.id === id && all(d.inputs));
  if (src.includes('Ripened in a cask')) return obtainable(id.replace(/_(aged|vintage|reserve)$/, ''), next);
  if (src.includes('Crafted') || src.includes('Workshop dye tub')) return RECIPES.some((r) => r.makes === id && all(r.inputs));
  return false;
}
function clothingObtainable(id: string): boolean {
  const c = CLOTHING.find((x) => x.id === id)!;
  // EI-R2: every non-free piece without `pack: false` is a pack prize (the pointed hat too); tailor pieces are sold on the square.
  if (c.free || c.starter || c.pack !== false || c.source === 'tailor') return true;
  if (c.source === 'beach') {
    return BEACH_OFFERS.some(o => o.kind === 'clothing' && o.result === id && Object.keys(o.cost).every(key => obtainable(key)));
  }
  if (c.source === 'tavern') return (id === 'last_table_cap' && TIDY_ENABLED) || (id === 'last_table_waistcoat' && TRAY_MAX >= 2);
  if (sourceOf(id).includes('Splicing')) return true;
  // M-E: forge-made mine gear: reachable while the switch is on and every bar and find it uses is.
  if (c.source === 'forge') return MINE_GEAR_ENABLED && MINE_GEAR.some((g) => g.id === id && Object.keys(mineGearCost(g)).every((k) => obtainable(k)));
  const round2 = DUNGEON_ROUND === 2;
  return c.source === 'catalog' || c.source === 'book' || c.source === 'fish' || c.source === 'sunken' || c.source === 'mine' || c.source === 'splice' || c.source === 'woods' || (c.source === 'claw' && CLAW_ENABLED) || ((c.source === 'loot' || c.source === 'boss') && round2);
}
function unreachable(s: TrophySet): string[] {
  const r = s.rule;
  return trophyMembers(s).filter((id) => {
    if (r.kind === 'enemy') return !(DUNGEON_ROUND === 2 || id === 'slime');
    if (r.kind === 'landmark' || r.kind === 'lantern') return REALM_GEN !== 2;
    if (r.kind === 'clothing') return !clothingObtainable(id);
    if (r.kind === 'splice' && r.part === 'recipes') {
      const e = bookEntries('splice').find((x) => x.key === id)!;
      return !(obtainable(e.recipe!.a) && obtainable(e.recipe!.b));
    }
    if (r.kind === 'claw') return !CLAW_ENABLED;
    return !obtainable(id);
  });
}

describe('TP1 trophies: 12. S3 reachability writes each set\'s open flag', () => {
  for (const s of trophyData.sets) {
    it(`${s.id}: open ${s.open}`, () => {
      const missing = unreachable(s as TrophySet);
      expect(s.open, `${s.id} unreachable: ${missing.join(', ')}`).toBe(missing.length === 0);
    });
  }
});

describe('TP1 trophies: guards', () => {
  it('no money and no pool ever offers a trophy (catalog, packs, commissions, carnival, claw, loot)', () => {
    expect(FURNITURE_TYPES.filter((f) => isTrophy(f.id) && f.inCatalog)).toEqual([]);
    for (const pool of ['blocks', 'seeds', 'clothing'] as const) expect(packPool(pool).some((p) => isTrophy(p.id)), pool).toBe(false);
    for (let lvl = 1; lvl <= 30; lvl++) expect(commissionPool(lvl).some((c) => isTrophy(c.id)), `level ${lvl}`).toBe(false);
    for (const r of RANKS) expect(carnivalPool('furniture', r).some(isTrophy), r).toBe(false);
    expect(CLAW_PRIZES.some((p) => isTrophy(p.id))).toBe(false);
    expect(LOOT_TABLES.some((t) => t.drops.some((d) => isTrophy(d.item)))).toBe(false);
  });

  it('tavern appeal is the same with every trophy placed in the tavern (appeal 0)', () => {
    const s = fresh();
    const tavern = s.rooms.find((r) => r.kind === 'shop')!;
    const placed = [...s.items, ...FURNITURE_TYPES.filter((f) => isTrophy(f.id)).map((f, i) => ({ uid: 90000 + i, typeId: f.id, ownerId: s.player.id, roomId: tavern.id, x: 0, y: 0, facing: 'down' as const, onItemUid: null }))];
    expect(tavernAppeal(tavern, placed)).toBe(tavernAppeal(tavern, s.items));
  });

  it('the kill switch: on (owner 9 Dec), ?trophies=0 turns it off for the page', () => {
    expect(TROPHIES_ENABLED).toBe(true);
    expect(trophiesEnabledOf(null)).toBe(true);
    expect(trophiesEnabledOf(null, false)).toBe(false);
    expect(trophiesEnabledOf('0')).toBe(false);
    expect(trophiesEnabledOf('1')).toBe(true);
    expect(trophiesEnabledOf('0', true)).toBe(false);
  });
});
