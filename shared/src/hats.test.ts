import { describe, expect, it } from 'vitest';
import { CLOTHING, HATS, SLOT_FIELD, hatCatalogPrice, lookAllowed } from './clothing.ts';
import { HATCHET_TREES, JESTER_CAP_CLAW_FINDS, LEAF_JERKIN_SPLICES, PAULDRONS_KINGS, SKULL_CAP_KILLS, VINE_WRAP_SPLICES, WOODSMAN_CAP_TREES, buyHat, earnedHats, grantEarnedHats, recordTreeFelled } from './hats.ts';
import { CLAW_PRIZES } from './claw.ts';
import { chop } from './woodcut.ts';
import { FELLED_KEY, addSeen, enemyKey, seenCount } from './seen.ts';
import { startMine } from './dungeon/bank.ts';
import { FISH_TYPES } from './fish.ts';
import { createNewPlayer } from './newPlayer.ts';
import { BOOK_REWARDS } from './book.ts';
import { PACK_TYPES, packOdds, packPool } from './packs.ts';
import { RANKS } from './ranks.ts';
import { clothingCount, ownedClothing, wardrobeSpares } from './wardrobe.ts';
import { giveBasicTools } from './toolNeed.ts';

const HAT_SOURCES = ['catalog', 'book', 'fish', 'loot', 'splice', 'boss', 'sunken', 'mine', 'tavern', 'beach', 'pack', 'tailor', 'woods', 'event', 'claw', 'forge', 'level'];
/** EI-R2: the pointed hat is a pack prize (the Rare Clothes pack; plan 5.7); MI-10 adds the woodsman's cap and the plumed beret
 *  (the rare row of both clothes packs). */
const PACK_HATS = ['pointed_hat', 'plumed_beret', 'candle_crown']; // MI-15: the candle crown joins the rare rows like the plumed beret

describe('hat data', () => {
  // MI-10: 14 -> 17 (woodsman's cap, plumed beret, peddler's hat at the tailor).
  it('has 31 unique hats with a rank, a source and an unlock hint, none free, only the PACK_HATS in packs', () => {
    expect(HATS.length).toBe(31); // SAVE 88: + the Reedbrim hat; SAVE 85: + the Tidewatch hat, Sellsword's helm, Feast beret and Market day kerchief; SAVE 81: + the Hearthkeeper's hat; MI-15: + the candle crown; M-E: + the glowcap helm; V6: + the lanternfish hood, candle-brim helm and warden's cowl
    expect(new Set(HATS.map((h) => h.id)).size).toBe(31);
    for (const h of HATS) {
      expect(h.free).toBe(false);
      expect(h.pack !== false).toBe(PACK_HATS.includes(h.id));
      expect(RANKS).toContain(h.rank);
      expect(HAT_SOURCES).toContain(h.source);
      expect(h.unlock && h.unlock.length > 0).toBe(true);
      expect(h.icon.shape).toBe('hat');
    }
    expect(SLOT_FIELD.hat).toBe('hat');
  });
  it('keeps hats out of the clothes pack pools (EI-R2: but the PACK_HATS)', () => {
    const ids = packPool('clothing').map((i) => i.id);
    for (const h of HATS) expect(ids.includes(h.id)).toBe(PACK_HATS.includes(h.id));
    // The splice outer pieces stay out; EI-R2 adds the scarf and the ruff as pack outers.
    for (const o of CLOTHING.filter((c) => c.slot === 'outer' && c.source === 'splice')) expect(ids).not.toContain(o.id);
    // EI-R1: hair and the tunic left the packs too (`pack: false`); EI-R2: tailor pieces are not pack prizes.
    expect(ids.length).toBe(CLOTHING.filter((c) => !c.free && c.pack !== false && c.slot !== 'hair' && c.id !== 'tunic').length);
    for (const p of PACK_TYPES.filter((x) => x.pool === 'clothing')) {
      for (const row of packOdds(p)) for (const it of row.items) expect(HATS.some((h) => h.id === it.id && !PACK_HATS.includes(h.id))).toBe(false);
    }
  });
  it('the Last Table cap is a wearable tavern deed outside the shop and packs', () => {
    const id = 'last_table_cap';
    const cap = HATS.find((h) => h.id === id);
    expect(cap).toMatchObject({ source: 'tavern', hides: 'front', rank: 'rare', free: false, pack: false });
    expect(cap?.unlock).toContain('freshly wiped seat');
    expect(cap?.tailor).not.toBe(true);
    expect(hatCatalogPrice(id)).toBeNull();
    const s = giveBasicTools(createNewPlayer(undefined, 0));
    const look = { ...s.look, hat: id };
    const owned = ownedClothing(s.player);
    expect(lookAllowed(look, owned)).toBe(false);
    expect(lookAllowed(look, [...owned, id])).toBe(true);
  });

  it('catalog hats cost baseValue * 3, others are not sold', () => {
    expect(hatCatalogPrice('straw_hat')).toBe(60);
    expect(hatCatalogPrice('feather_cap')).toBe(180);
    expect(hatCatalogPrice('gold_crown')).toBeNull();
    expect(hatCatalogPrice('short')).toBeNull();
  });
});

describe('wearing and buying hats', () => {
  const state = giveBasicTools(createNewPlayer(undefined, 0));
  it('a locked hat is not wearable, an owned one is', () => {
    const owned = ownedClothing(state.player);
    expect(lookAllowed({ ...state.look, hat: 'straw_hat' }, owned)).toBe(false);
    expect(lookAllowed({ ...state.look, hat: 'straw_hat' }, [...owned, 'straw_hat'])).toBe(true);
    expect(lookAllowed({ ...state.look }, ownedClothing(state.player))).toBe(true);
    // EI-R1: a top or bottoms needs a wardrobe copy; with none the look only fits in the bound underclothes ('').
    expect(lookAllowed({ ...state.look }, [])).toBe(false);
    expect(lookAllowed({ ...state.look, top: '', bottoms: '' }, [])).toBe(true);
    expect(lookAllowed({ ...state.look, hat: 'nonsense' }, ['nonsense'])).toBe(false);
  });
  it('buys a catalog hat as a counted copy (AU-6: a second buy is a spare)', () => {
    const rich = { ...state, player: { ...state.player, wallet: { ...state.player.wallet, gems: 100 } } };
    const bought = buyHat(rich, 'wool_cap', 1)!;
    expect(bought.player.wallet.gems).toBe(40);
    expect(clothingCount(bought.player, 'wool_cap')).toBe(1);
    expect(buyHat(bought, 'wool_cap', 2)).toBeNull(); // 40 < 60: not enough coins
    const second = buyHat({ ...bought, player: { ...bought.player, wallet: { ...bought.player.wallet, gems: 60 } } }, 'wool_cap', 2)!;
    expect(second.player.wallet.gems).toBe(0);
    expect(clothingCount(second.player, 'wool_cap')).toBe(2);
    expect(wardrobeSpares(second.player).wool_cap).toBe(1);
    expect(second.ledger.filter((l) => l.reason === 'catalog' && l.note === 'hat wool_cap')).toHaveLength(2);
    expect(buyHat(rich, 'feather_cap', 1)).toBeNull(); // 180 > 100 gold
    expect(buyHat(rich, 'gold_crown', 1)).toBeNull(); // not sold
  });
  it('the Book hands out the tavern keeper hat at 25% and the gold crown at 100%', () => {
    expect(BOOK_REWARDS.furniture[0]!.hat).toBe('tavern_keeper_hat');
    expect(BOOK_REWARDS.enemies[3]!.hat).toBe('gold_crown');
  });
});

describe('event hats', () => {
  const base = giveBasicTools(createNewPlayer(undefined, 0));
  const withSeen = (f: (m: typeof base.player.seen) => typeof base.player.seen) => ({ ...base, player: { ...base.player, seen: f(base.player.seen) } });

  it('a new player has earned none', () => {
    expect(earnedHats(base.player)).toEqual([]);
    expect(grantEarnedHats(base, 1)).toBe(base);
  });
  it('a rare fish earns the fisher hat, a common fish does not', () => {
    const common = FISH_TYPES.find((f) => f.rank === 'common')!;
    const rare = FISH_TYPES.find((f) => f.rank === 'rare')!;
    expect(earnedHats(withSeen((m) => addSeen(m, common.id, 1, 1)).player)).toEqual([]);
    const was = withSeen((m) => addSeen(m, rare.id, 1, 1));
    const got = grantEarnedHats(was, 5);
    expect(clothingCount(got.player, 'fisher_hat')).toBe(1);
    // EI-R1: through the ledger (reason 'deed'), a Book find, no xp.
    expect(got.ledger.at(-1)).toMatchObject({ reason: 'deed', clothing: { fisher_hat: 1 }, at: 5 });
    expect(got.player.seen.fisher_hat).toBeDefined();
    expect(got.player.xp).toBe(was.player.xp);
    // Granting twice does not make a spare.
    expect(grantEarnedHats(got, 6)).toBe(got);
    // Earned ONCE per account: traded away (the copy left), it does not come back.
    const gone = { ...got, player: { ...got.player, wardrobe: { ...got.player.wardrobe, fisher_hat: 0 } } };
    expect(grantEarnedHats(gone, 7)).toBe(gone);
  });
  it('skeleton kills, the Bone King and the sunken crown', () => {
    expect(earnedHats(withSeen((m) => addSeen(m, enemyKey('skeleton'), SKULL_CAP_KILLS - 1, 1)).player)).toEqual([]);
    expect(earnedHats(withSeen((m) => addSeen(m, enemyKey('skeleton'), SKULL_CAP_KILLS, 1)).player)).toEqual(['skull_cap']);
    expect(earnedHats(withSeen((m) => addSeen(m, enemyKey('bone_king'), 1, 1)).player)).toEqual(['knight_helm']);
    expect(earnedHats(withSeen((m) => addSeen(m, 'sunken_crown', 1, 1)).player)).toEqual(['sunken_crown_hat']);
  });
  it('the 10th mine visit unlocks the miner lamp cap', () => {
    const s = { ...base, player: { ...base.player, level: 8, mineVisits: 8 } };
    const ninth = startMine(giveBasicTools(s, 'pickaxe'), 1)!;
    expect(clothingCount(ninth.state.player, 'miner_lamp_cap')).toBe(0);
    const tenth = startMine(ninth.state, 2)!;
    expect(tenth.state.player.mineVisits).toBe(10);
    expect(clothingCount(tenth.state.player, 'miner_lamp_cap')).toBe(1);
  });
  it('a splice seed grows the flower crown, and harvesting unlocks it', () => {
    expect(HATS.find((h) => h.id === 'flower_crown')!.source).toBe('splice');
  });
});

describe('MI-10 + EI-A3 deeds (18 Dec): woodsman, greenfinger, crypt knight, claw', () => {
  const base = giveBasicTools(createNewPlayer(undefined, 0));
  const seenWith = (id: string, n: number) => ({ ...base.player, seen: addSeen(base.player.seen, id, n, 1) });
  it('trees felled earn the woodsman cap (15) and the hatchet (50)', () => {
    expect(earnedHats(seenWith(FELLED_KEY, WOODSMAN_CAP_TREES - 1))).toEqual([]);
    expect(earnedHats(seenWith(FELLED_KEY, WOODSMAN_CAP_TREES))).toEqual(['woodsman_cap']);
    expect(earnedHats(seenWith(FELLED_KEY, HATCHET_TREES))).toEqual(['woodsman_cap', 'hatchet']);
  });
  it('a felled tree is counted and the 15th hands out the cap once (ledger deed)', () => {
    let s = { ...base, player: seenWith(FELLED_KEY, WOODSMAN_CAP_TREES - 1) };
    s = recordTreeFelled(s, 9);
    expect(seenCount(s.player.seen, FELLED_KEY)).toBe(WOODSMAN_CAP_TREES);
    expect(clothingCount(s.player, 'woodsman_cap')).toBe(1);
    expect(s.ledger.at(-1)).toMatchObject({ reason: 'deed', clothing: { woodsman_cap: 1 } });
    expect(clothingCount(recordTreeFelled(s, 10).player, 'woodsman_cap')).toBe(1);
  });
  it('the lakeside chop counts a felled tree', () => {
    let s = base;
    let at = 1000;
    for (let i = 0; i < 20 && seenCount(s.player.seen, FELLED_KEY) === 0; i++, at += 1000) s = chop(giveBasicTools(s, 'axe'), 0, at, () => 0.5)!.state;
    expect(seenCount(s.player.seen, FELLED_KEY)).toBe(1);
  });
  it('splice recipes found earn the leaf jerkin (10) and the vine wrap (25)', () => {
    const keys = (k: number) => Array.from({ length: k }, (_, i) => `a${i}+b${i}`);
    expect(earnedHats({ ...base.player, splicesFound: keys(LEAF_JERKIN_SPLICES - 1) })).toEqual([]);
    expect(earnedHats({ ...base.player, splicesFound: keys(LEAF_JERKIN_SPLICES) })).toEqual(['leaf_jerkin']);
    expect(earnedHats({ ...base.player, splicesFound: keys(VINE_WRAP_SPLICES) })).toEqual(['leaf_jerkin', 'vine_wrap']);
  });
  it('the second Bone King earns the pauldrons (1 = helm, 3 = torch)', () => {
    expect(earnedHats(seenWith(enemyKey('bone_king'), PAULDRONS_KINGS))).toEqual(['knight_helm', 'pauldrons']);
  });
  it('12 different claw prizes earn the jester cap; copies of one prize do not', () => {
    expect(earnedHats(seenWith(CLAW_PRIZES[0]!.id, 40))).toEqual([]);
    let seen = base.player.seen;
    for (const p of CLAW_PRIZES.slice(0, JESTER_CAP_CLAW_FINDS)) seen = addSeen(seen, p.id, 1, 1);
    expect(earnedHats({ ...base.player, seen })).toEqual(['jester_cap']);
  });
});
