// Step BG8: packs bought with gems. The data, the odds shown on the card, openPack (odds over many rolls, duplicates
// become spares and never unlock twice, a refused buy changes nothing), selling spares, the ledger, the Book,
// migration 18 -> 19.
import { describe, expect, it } from 'vitest';
import { PACKS, RANK_WEIGHTS, SAVE_VERSION, START_GEMS } from './config.ts';
import { BLOCK_TYPES } from './blockTypes.ts';
import { CLOTHING, STARTER_WARDROBE } from './clothing.ts';
import { FURNITURE_TYPES } from './furniture.ts';
import { isValidIcon } from './icons.ts';
import { applyChange } from './ledger.ts';
import { MATERIAL_TYPES } from './materials.ts';
import { createNewPlayer } from './newPlayer.ts';
import { splice } from './splice.ts';
import { PACK_TYPES, copiesOwned, getPack, openPack, packItemOdds, packOdds, packPool, piecesMissing } from './packs.ts';
import { RANKS } from './ranks.ts';
import { readSave, toSaveText } from './save.ts';
import { seededRng } from './rng.ts';
import { seedFamily } from './seedFamily.ts';
import { ledgerGold, ledgerMaterials } from './testState.ts';
import { ownedClothing, wardrobeSpares } from './wardrobe.ts';
import type { GameState } from './gameState.ts';
import type { Rank, Rng } from './types.ts';

/** An rng that returns these numbers in turn (then the last one forever). */
const seq = (...v: number[]): Rng => {
  let i = 0;
  return () => v[Math.min(i++, v.length - 1)]!;
};

const withGems = (n: number): GameState => applyChange(createNewPlayer(undefined, 1), { reason: 'debug', gems: n - START_GEMS }, 1)!; // exactly n gems (a new player has START_GEMS)
const ledgerGems = (s: GameState): number => s.ledger.reduce((a, e) => a + (e.gemsDelta ?? 0), 0);

describe('the pack data', () => {
  it('has the six packs with a price, rolls, a pool and a valid icon (the four old ids still there)', () => {
    expect(PACK_TYPES.map((p) => p.id)).toEqual(['random_blocks', 'rare_blocks', 'basic_seeds', 'rare_seeds', 'common_clothes', 'rare_clothes']);
    expect(PACK_TYPES.slice(0, 4).map((p) => p.name)).toEqual(['Common Blocks pack', 'Rare Blocks pack', 'Common Seeds pack', 'Rare Seeds pack']);
    for (const p of PACK_TYPES) {
      expect(p.gemPrice).toBe(PACKS[p.id].gemPrice);
      expect(p.gemPrice).toBeGreaterThan(0);
      expect(p.rolls).toBeGreaterThan(0);
      expect(isValidIcon(p.icon)).toBe(true);
      expect(packPool(p.pool).length).toBeGreaterThan(0);
    }
    expect(getPack('nope')).toBeUndefined();
  });

  it('the clothes pools hold only hidden pieces, every piece has a rank and a value, and no id clashes with an item', () => {
    for (const c of CLOTHING) {
      expect(RANKS).toContain(c.rank);
      expect(c.baseValue).toBeGreaterThan(0);
      expect(isValidIcon(c.icon)).toBe(true);
    }
    const pool = packPool('clothing');
    // EI-R1: hair (3D draws none) and the tunic (everyone holds one) are out; 10 visible pieces until EI-R2 adds new ones.
    expect(pool.length).toBeGreaterThanOrEqual(10);
    for (const i of pool) expect(CLOTHING.find((c) => c.id === i.id)!.free).toBe(false);
    for (const i of pool) expect(CLOTHING.find((c) => c.id === i.id)!.slot).not.toBe('hair');
    const ids = new Set([...MATERIAL_TYPES.map((m) => m.id as string), ...FURNITURE_TYPES.map((f) => f.id)]);
    for (const c of CLOTHING) expect(ids.has(c.id)).toBe(false);
    expect(new Set(CLOTHING.map((c) => c.id)).size).toBe(CLOTHING.length);
  });

  it('the pools have something for every rank the packs can roll (nothing falls through by accident)', () => {
    for (const rank of RANKS) expect(packPool('clothing').some((i) => i.rank === rank)).toBe(true);
    // Keep the common and legendary lists stable. The wider rare and ultra pools split their existing rank odds.
    expect(packPool('blocks').map(i => i.id)).toEqual([
      'dirt', 'clay', 'thatch', 'glass', 'planks', 'lantern_block', 'stone', 'brick', 'mossy_stone', 'cinder_block',
      'marble', 'frost_brick', 'quartz', 'hearthstar', 'moonwell', 'plank_stairs', 'oak_stairs', 'plank_fence', 'stone_slab', 'window_pane',
      'roof_tiles', 'cobblestone', 'half_timber', 'birch_planks', 'oak_log', 'hedge_block', 'snow_block',
      'leaded_window', 'star_lantern', 'firefly_hedge',
      // SPLICE TREE S1 (docs/PLAN-SPLICE-TREE.md 2.8): the new bases and the three work agents; worked blocks only by splicing
      'sand', 'chalk', 'flint', 'mortar', 'grit', 'lichen',
      // SPLICE TREE S2: the two new bases and the three new work agents
      'kaolin', 'bog_oak', 'glaze', 'whetstone', 'rock_salt',
      // SPLICE TREE S3: the three FOUND pigments (the mixed ones and the dyed blocks only by splicing)
      'madder', 'weld', 'woad',
      // SPLICE TREE S4: the new base slate and the three form agents (the shaped blocks only by splicing)
      'slate', 'tread', 'ledge', 'stake',
    ]);
  });
  it('PACK 17 DEC: glowshroom, aurora glass and the song block are splice only (out of the pack, each still has a splice road)', () => {
    const pool = packPool('blocks').map((i) => i.id);
    expect(pool).toHaveLength(48); // 30 + the splice tree's 3 bases and 3 agents (S1) + 2 bases and 3 agents (S2) + 3 found pigments (S3) + slate and 3 form agents (S4)
    for (const id of ['glowshroom', 'aurora_glass', 'song_block']) {
      expect(pool).not.toContain(id);
      const block = BLOCK_TYPES.find((b) => b.id === id)!;
      expect(block.inPack).toBe(false);
      expect(block.spliceOnly).toBe(true);
    }
    expect(splice('cinder_block_seed', 'honeybloom_seed')).toBe('quartz_seed');
    expect(splice('toadstool_seed', 'glowcap_spore')).toBe('glowshroom_seed');
    expect(splice('star_lantern_seed', 'frost_brick_seed')).toBe('aurora_glass_seed');
    expect(splice('glass_seed', 'stone_seed')).toBe('song_block_seed');
    // Their parents come from splices or breaks too, never only from these three.
    expect(splice('oak_log_seed', 'mossy_stone_seed')).toBe('toadstool_seed');
    expect(splice('snow_block_seed', 'lantern_block_seed')).toBe('star_lantern_seed');
  });
  it('splits the original rank chances equally across the expanded block choices without adding their seeds', () => {
    const pack = getPack('random_blocks')!;
    expect(pack).toMatchObject({ gemPrice: 320, rolls: 5, rankWeights: { common: 1, rare: 1, ultra_rare: 1, legendary: 0.4 } });
    const rows = packOdds(pack);
    expect(rows.map(r => [r.rank, r.items.length])).toEqual([['common', 36], ['rare', 8], ['ultra_rare', 2], ['legendary', 2]]);
    const seeds = new Set(packPool('seeds').map(s => s.id));
    for (const row of rows) {
      const chance = packItemOdds(row, pack.rolls);
      expect(chance.perRoll * row.items.length).toBeCloseTo(row.percent, 8);
      expect(chance.perPack).toBeCloseTo(100 * (1 - (1 - row.percent / 100 / row.items.length) ** 5), 8);
      for (const item of row.items) {
        const block = BLOCK_TYPES.find(b => b.id === item.id)!;
        if (block.inPack) {
          expect(block.spliceOnly).toBe(true);
          expect(seeds.has(block.seedId!)).toBe(false);
        }
      }
    }
  });
  it('LR1: the Common Blocks pack (id random_blocks) rolls a legendary block 0.2% a roll (Hearthstar or Moonwell, half each), about 1 pack in 100; the cores never', () => {
    const p = PACK_TYPES.find((x) => x.id === 'random_blocks')!;
    const leg = packOdds(p).find((r) => r.rank === 'legendary')!;
    expect(leg.percent).toBeCloseTo(0.2, 2);
    expect(leg.items.map((i) => i.id).sort()).toEqual(['hearthstar', 'moonwell']);
    expect(1 - (1 - leg.percent / 100) ** p.rolls).toBeCloseTo(0.01, 3);
    expect(packPool('blocks').some((i) => ['sunstone', 'starcore', 'tidestone'].includes(i.id))).toBe(false);
    expect(packPool('seeds').some((i) => i.rank === 'legendary')).toBe(false);
  });
});

describe('R21-PACK-1: the rare blocks and rare seeds packs', () => {
  const pct = (id: string) => Object.fromEntries(packOdds(getPack(id)!).map((r) => [r.rank, Number(r.percent.toFixed(2))]));
  it('cost three times the common pack, 3 rolls, and never roll a common thing', () => {
    expect(PACKS.rare_blocks).toEqual({ gemPrice: 960, rolls: 3 });
    expect(PACKS.rare_seeds).toEqual({ gemPrice: 720, rolls: 3 });
    expect(PACKS.rare_blocks.gemPrice).toBe(3 * PACKS.random_blocks.gemPrice);
    expect(PACKS.rare_seeds.gemPrice).toBe(3 * PACKS.basic_seeds.gemPrice);
    expect(pct('rare_blocks')).toEqual({ rare: 74.2, ultra_rare: 25, legendary: 0.8 });
    expect(pct('rare_seeds')).toEqual({ rare: 75, ultra_rare: 25 });
    for (const id of ['rare_blocks', 'rare_seeds']) for (let n = 0; n < 50; n++) for (const f of openPack(withGems(2000), id, seededRng(n), 2)!.finds) expect(f.rank).not.toBe('common');
  });
  it('a legendary block costs MORE gems on average than in the common pack (the rare pack does not inflate them)', () => {
    const gemsPer = (id: string) => {
      const p = getPack(id)!;
      return p.gemPrice / (p.rolls * (packOdds(p).find((r) => r.rank === 'legendary')!.percent / 100));
    };
    expect(gemsPer('rare_blocks')).toBeGreaterThan(gemsPer('random_blocks'));
  });
  it('a save that opened the old packs keeps its counts and counts a new pack next to them, without a new save version', () => {
    const old = openPack(openPack(withGems(5000), 'random_blocks', seededRng(1), 2)!.state, 'basic_seeds', seededRng(1), 3)!.state;
    const r = readSave(toSaveText(old, 5));
    if (!r.ok) throw new Error('load');
    const next = openPack(r.state, 'rare_blocks', seededRng(2), 6)!.state;
    expect(next.player.packsOpened).toEqual({ random_blocks: 1, basic_seeds: 1, rare_blocks: 1 });
    const again = readSave(toSaveText(next, 7));
    expect(again.ok && again.state.player.packsOpened).toEqual({ random_blocks: 1, basic_seeds: 1, rare_blocks: 1 });
  });
});

describe('packOdds (the card)', () => {
  it('adds up to 100 percent and lists every possible thing', () => {
    for (const p of PACK_TYPES) {
      const odds = packOdds(p);
      expect(odds.reduce((a, r) => a + r.percent, 0)).toBeCloseTo(100, 6);
      expect(odds.flatMap((r) => r.items).length).toBeGreaterThan(0);
      for (const r of odds) for (const i of r.items) expect(i.rank).toBe(r.rank);
    }
  });

  it('is RANK_WEIGHTS times the pack multiplier', () => {
    const rare = Object.fromEntries(packOdds(getPack('rare_clothes')!).map((r) => [r.rank, r.percent]));
    expect(rare.common).toBeUndefined();
    const m = getPack('rare_clothes')!.rankWeights;
    const total = RANK_WEIGHTS.rare * m.rare! + RANK_WEIGHTS.ultra_rare * m.ultra_rare! + RANK_WEIGHTS.legendary * m.legendary!;
    expect(rare.rare).toBeCloseTo(((RANK_WEIGHTS.rare * m.rare!) / total) * 100, 6);
    expect(rare.legendary).toBeCloseTo(((RANK_WEIGHTS.legendary * m.legendary!) / total) * 100, 6);
    const c = getPack('common_clothes')!.rankWeights;
    const common = Object.fromEntries(packOdds(getPack('common_clothes')!).map((r) => [r.rank, r.percent]));
    expect(common.common).toBeCloseTo((RANK_WEIGHTS.common * c.common!) / (RANK_WEIGHTS.common * c.common! + RANK_WEIGHTS.rare * c.rare!) * 100, 6);
  });

  it('passes the chance of a rank with no item on to the next lower rank, like openPack does', () => {
    // The blocks pack asks for legendary (weight 0 there), the seeds pack never rolls above rare.
    const seeds = packOdds(getPack('basic_seeds')!);
    expect(seeds.map((r) => r.rank)).toEqual(['common', 'rare']);
  });
});

describe('openPack: the odds over many packs', () => {
  it.each(PACK_TYPES.map((p) => p.id))('%s: the rank of every find matches the card', (id) => {
    const pack = getPack(id)!;
    const base = withGems(1_000_000);
    const rng = seededRng(1234);
    const n = 3000;
    const count: Record<Rank, number> = { common: 0, rare: 0, ultra_rare: 0, legendary: 0 };
    for (let i = 0; i < n; i++) for (const f of openPack(base, id, rng, 2)!.finds) count[f.rank]++;
    const rolls = n * pack.rolls;
    for (const row of packOdds(pack)) expect(count[row.rank] / rolls).toBeCloseTo(row.percent / 100, 1);
    for (const r of RANKS) if (!packOdds(pack).some((row) => row.rank === r)) expect(count[r]).toBe(0);
  });

  it('a fixed rng gives a fixed result: the lowest roll is the first common item', () => {
    const r = openPack(withGems(2000), 'common_clothes', seq(0, 0), 2)!;
    expect(r.finds).toHaveLength(PACKS.common_clothes.rolls);
    for (const f of r.finds) expect(f).toMatchObject({ id: 'hoodie', rank: 'common', kind: 'clothing' });
  });

  it('a block pack gives blocks and a seeds pack gives seeds, stacked in materials', () => {
    const sum = (s: GameState): number => Object.values(s.player.materials).reduce((a, n) => a + (n ?? 0), 0);
    const before = withGems(2000);
    const blocks = openPack(before, 'random_blocks', seededRng(5), 2)!;
    expect(blocks.finds.every((f) => f.kind === 'material' && BLOCK_TYPES.some((b) => b.id === f.id))).toBe(true);
    expect(sum(blocks.state) - sum(before)).toBe(PACKS.random_blocks.rolls);
    const seeds = openPack(withGems(2000), 'basic_seeds', seededRng(6), 2)!;
    expect(seeds.finds.every((f) => seedFamily(f.id) === 'block')).toBe(true);
  });

  it('the seeds pack (id basic_seeds, owner 9 Dec) is the Common Seeds pack: only block seeds, never a food seed, no splice-only seed', () => {
    const pack = getPack('basic_seeds')!;
    expect(pack.name).toBe('Common Seeds pack');
    const pool = packPool(pack.pool);
    expect(pool.length).toBeGreaterThan(0);
    for (const i of pool) expect(seedFamily(i.id), i.id).toBe('block');
    for (const b of BLOCK_TYPES) if (b.seedId) expect(pool.some((i) => i.id === b.seedId), b.seedId).toBe(!b.spliceOnly && b.inSeedPack !== false);
    for (const row of packOdds(pack)) for (const i of row.items) expect(seedFamily(i.id), i.id).toBe('block');
    expect(PACKS.basic_seeds).toEqual({ gemPrice: 240, rolls: 5 });
    expect(pack.rankWeights).toEqual({ common: 1, rare: 0.5, ultra_rare: 0, legendary: 0 });
    const many = openPack(withGems(1_000_000), 'basic_seeds', seededRng(77), 2)!;
    for (const f of many.finds) expect(seedFamily(f.id), f.id).toBe('block');
  });
});

it('shows the chance of at least one named seed across all five rolls', () => {
  const pack = getPack('basic_seeds')!;
  const rows = packOdds(pack);
  expect(rows.flatMap(r => r.items).some(i => i.id === 'granite_seed')).toBe(false);
  expect(packPool('blocks').some(i => i.id === 'granite')).toBe(false);
  const clay = rows.find(row => row.items.some(i => i.id === 'clay_seed'))!;
  const odds = packItemOdds(clay, pack.rolls);
  expect(odds.perRoll * clay.items.length).toBeCloseTo(clay.percent);
  expect(odds.perPack).toBeCloseTo((1 - (1 - odds.perRoll / 100) ** 5) * 100);
  expect(odds.perPack).toBeLessThan(5 * odds.perRoll);
});

describe('openPack: the buy', () => {
  it('takes the gems and gives the items, all in the ledger', () => {
    const start = withGems(2000);
    const r = openPack(start, 'random_blocks', seededRng(9), 5)!;
    expect(r.state.player.wallet.gems).toBe(2000 - PACKS.random_blocks.gemPrice);
    expect(ledgerGems(r.state)).toBe(r.state.player.wallet.gems);
    expect(ledgerGems(r.state)).toBe(r.state.player.wallet.gems);
    const entry = r.state.ledger[r.state.ledger.length - 1]!;
    expect(entry).toMatchObject({ reason: 'pack', gemsDelta: -PACKS.random_blocks.gemPrice, goldDelta: 0 });
    // The materials in the ledger are the wallet's materials; the pack's share is the finds.
    expect(ledgerMaterials(r.state)).toEqual(r.state.player.materials);
    const given = Object.values(entry.materials ?? {}).reduce((a, n) => a + (n ?? 0), 0);
    expect(given).toBe(PACKS.random_blocks.rolls);
    expect(r.gains.reduce((a, g) => a + g.count, 0)).toBe(PACKS.random_blocks.rolls);
    expect(r.state.player.packsOpened).toEqual({ random_blocks: 1 });
  });

  it('refuses without changing anything: too few gems, an unknown pack', () => {
    const poor = withGems(PACKS.common_clothes.gemPrice - 1);
    const snapshot = JSON.stringify(poor);
    expect(openPack(poor, 'common_clothes', seededRng(1), 2)).toBeNull();
    expect(openPack(poor, 'no_such_pack', seededRng(1), 2)).toBeNull();
    expect(JSON.stringify(poor)).toBe(snapshot);
    expect(openPack(createNewPlayer(undefined, 1), 'random_blocks', seededRng(1), 2)).toBeNull();
  });

  it('exactly enough gems works and leaves 0', () => {
    const r = openPack(withGems(PACKS.basic_seeds.gemPrice), 'basic_seeds', seededRng(1), 2)!;
    expect(r.state.player.wallet.gems).toBe(0);
  });
});

describe('duplicates: every copy counts (EI-R1 wardrobe)', () => {
  it('each roll is one more wardrobe copy (also inside one pack); spares = the copies past the first', () => {
    const r = openPack(withGems(2000), 'common_clothes', seq(0, 0), 2)!;
    const p = r.state.player;
    expect(p.wardrobe.hoodie).toBe(PACKS.common_clothes.rolls);
    expect(wardrobeSpares(p).hoodie).toBe(PACKS.common_clothes.rolls - 1);
    expect(r.finds.map((f) => [f.isNew, f.copies])).toEqual([[true, 1], [false, 2], [false, 3]]);
    expect(copiesOwned(p, 'hoodie')).toBe(PACKS.common_clothes.rolls);
    expect(copiesOwned(p, 'apron')).toBe(0);
    expect(copiesOwned(p, 'tunic')).toBe(1); // the start copy
  });

  it('a second pack adds its copies to the same count', () => {
    const once = openPack(withGems(4000), 'common_clothes', seq(0, 0), 2)!.state;
    const again = openPack(once, 'common_clothes', seq(0, 0), 3)!.state;
    expect(ownedClothing(again.player).filter((id) => id === 'hoodie')).toHaveLength(1);
    expect(again.player.wardrobe.hoodie).toBe(2 * PACKS.common_clothes.rolls);
    expect(again.player.packsOpened.common_clothes).toBe(2);
  });

  it('the popup list says what came: the clothing id with its count and rank', () => {
    const r = openPack(withGems(2000), 'common_clothes', seq(0, 0), 2)!;
    expect(r.gains).toEqual([{ itemId: 'hoodie', count: PACKS.common_clothes.rolls, rank: 'common' }]);
  });

  it('piecesMissing counts what the pack can still give', () => {
    const fresh = createNewPlayer(undefined, 1).player;
    const pack = getPack('common_clothes')!;
    const total = packOdds(pack).flatMap((r) => r.items).length;
    expect(piecesMissing(ownedClothing(fresh), pack)).toEqual({ missing: total, total });
    const got = openPack(withGems(2000), 'common_clothes', seq(0, 0), 2)!.state.player;
    expect(piecesMissing(ownedClothing(got), pack).missing).toBe(total - 1);
    expect(piecesMissing(ownedClothing(got), getPack('random_blocks')!)).toEqual({ missing: 0, total: 0 });
  });
});

describe('the Book', () => {
  it('counts every pack find as found, clothes too (spares add to the count)', () => {
    const r = openPack(withGems(2000), 'common_clothes', seq(0, 0), 7)!;
    expect(r.state.player.seen.hoodie).toEqual({ count: PACKS.common_clothes.rolls, firstSeenAt: 7 });
    const b = openPack(withGems(2000), 'random_blocks', seededRng(3), 8)!;
    for (const f of b.finds) expect(b.state.player.seen[f.id]?.count).toBeGreaterThan(0);
    const s = openPack(withGems(2000), 'basic_seeds', seededRng(4), 9)!;
    for (const f of s.finds) expect(s.state.player.seen[f.id]?.count).toBeGreaterThan(0);
  });
});

describe('migration 18 -> 19', () => {
  it('gives an old save no spares and no opened packs', () => {
    expect(SAVE_VERSION).toBeGreaterThanOrEqual(19);
    const now = createNewPlayer(undefined, 1);
    const { wardrobe: _w, packsOpened: _b, ...rest } = now.player;
    const oldPlayer = { ...rest, unlockedClothing: [] };
    const r = readSave(JSON.stringify({ version: 18, savedAt: 9, state: { ...now, player: oldPlayer } }));
    expect(r).toMatchObject({ ok: true, migrated: true });
    if (r.ok) expect(r.state.player).toMatchObject({ wardrobe: Object.fromEntries(STARTER_WARDROBE.map((id) => [id, 1])), packsOpened: {} });
  });

  it('a current save keeps its spares and its counter', () => {
    const s = openPack(withGems(2000), 'common_clothes', seq(0, 0), 2)!.state;
    const r = readSave(toSaveText(s, 5));
    if (!r.ok) throw new Error('load');
    expect(r.state.player.wardrobe).toEqual(s.player.wardrobe);
    expect(r.state.player.packsOpened).toEqual({ common_clothes: 1 });
  });
});
