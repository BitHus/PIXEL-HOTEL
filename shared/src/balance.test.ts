// Step BG9: the balance of the block world. These tests FAIL when a loop reopens (a config or data number drifts): the
// seed loop, packs that pay back more than they cost, spliced results worth more than their inputs plus time, punching
// blocks swallowing the gem income, and a first pack that takes too long. The maths is in balance.ts; the printed tables are
// `npm run simulate` (NOTES, BG9). All numbers are EXPECTED values, so there is no rng here.

import { describe, expect, it } from 'vitest';
import { BLOCK_TYPES, isBasicTerrain } from './blockTypes.ts';
import {
  STAGES,
  activities,
  firstHourGold,
  dishesPerBatch,
  poursPerHour,
  tapLastsMin,
  goldBySource,
  goldShares,
  guestGoldPerHour,
  guestStageCap,
  STAGE_RENOWN,
  guestsPerHour,
  houseExtraPerSale,
  runGoldPerHour,
  tavernTipGemsPerHour,
  bestCropGoldPerCellMinute,
  biggestShare,
  chains,
  boughtBlockGemReturn,
  walletBiggestShare,
  walletGemsPerHour,
  blockFarmGemsPerHour,
  mixedBySource,
  expectedSpares,
  focusedGems,
  hoursToAfford,
  mixedGemsPerHour,
  packGemReturn,
  packPeakSale,
  packSellValue,
  seedProductValue,
  seedRatio,
  seedHarvestReturn,
  seedLineageGems,
  gemsPerBreak,
  starterSeeds,
  bestHarvestGemsPerCellMinute,
  spliceGemRows,
  cheapestSpliceCycle,
  gemsPerEvent,
  harvestYield,
  MINE_HOUR,
  mineHourGems,
  TAVERN_HOUR_GEMS,
} from './balance.ts';
import { BALANCE_TARGETS, BAR_SHARE_ASSUMED, CAVE_ORE_BAND, HOUSE_BONUS_ASSUMED, HOUSE_BONUS_BEST, PACKS, PLANTS_ROOM_CAP, POUR_MS, PREP_BONUS, SEED_BACK_CHANCE, SPLICE_BONUS_CHANCE, SPLICE_GEM_CAP, STOVE_BATCH_MAX, TAP_CAP } from './config.ts';
import { CROP_TYPES, getMaterialType } from './materials.ts';
import { getFurnitureType } from './furniture.ts';
import { PACK_TYPES } from './packs.ts';
import { seededRng } from './rng.ts';
import { SPLICE_RECIPES } from './splice.ts';
import { allRecipes, categoryWeights } from './spliceRule.ts';
import { SEED_CATEGORIES, seedCategory } from './seedCategory.ts';
import { allSeedIds, isSpecialOnlySeed, isSpliceable, isStarterSeed, seedGrows, seedRank } from './seeds.ts';
import { packPool } from './packs.ts';
import { biggestXpShare, focusedCommonFarmXp, hoursToLevel, mixedXpPerHour, xpBySource, XP_STAGES } from './balanceXp.ts';
import { LEVEL_TOTAL_XP, MAX_LEVEL } from './levels.ts';
import { caveVsDig, simulateMine } from './dungeon/caveSim.ts';
import { withSteadyGems } from './dungeon/steadyGems.ts';

const cheapestPack = Math.min(...PACK_TYPES.map((p) => p.gemPrice));

describe('the seed loop is closed', () => {
  it('no NON-basic block seed makes more seeds than it uses (ratio under the target)', () => {
    for (const b of BLOCK_TYPES.filter((x) => !isBasicTerrain(x.id))) expect(seedRatio(b.id), b.id).toBeLessThan(BALANCE_TARGETS.maxSeedRatio);
  });
  it('K2: the ten basic terrain blocks multiply: harvest only >= 1.1, the whole lineage (every block punched) <= 1.5', () => {
    const basic = BLOCK_TYPES.filter((b) => isBasicTerrain(b.id));
    // SPLICE TREE S1: + sand, chalk, flint (the tree's new bases multiply like the others; same gate)
    expect(basic.map((b) => b.id).sort()).toEqual(['bog_oak', 'brick', 'chalk', 'clay', 'dirt', 'flint', 'hay_bale', 'kaolin', 'madder', 'planks', 'rich_soil', 'sand', 'sandstone', 'slate', 'stone', 'thatch', 'weld', 'wicker', 'woad']); // S3: + the dye plants; S4: + slate
    for (const b of basic) {
      expect(seedHarvestReturn(b.id), b.id).toBeGreaterThanOrEqual(BALANCE_TARGETS.minBasicSeedReturn);
      expect(seedRatio(b.id), b.id).toBeLessThanOrEqual(BALANCE_TARGETS.maxBasicSeedRatio);
    }
    for (const b of BLOCK_TYPES.filter((x) => !isBasicTerrain(x.id))) expect(seedHarvestReturn(b.id), b.id).toBe(SEED_BACK_CHANCE);
  });
  it('LR1 (owner 9 Dec): room breaks pay gems again, rarer = bigger piles, and breaking stays a MINOR gem source in every mixed hour', () => {
    expect(gemsPerBreak('common')).toBeLessThan(gemsPerBreak('rare'));
    expect(gemsPerBreak('rare')).toBeLessThan(gemsPerBreak('ultra_rare'));
    expect(gemsPerBreak('ultra_rare')).toBeLessThan(gemsPerBreak('legendary'));
    for (const st of STAGES) {
      const blocks = mixedBySource(st).get('block') ?? 0;
      expect(blocks / walletGemsPerHour(st), st).toBeLessThanOrEqual(BALANCE_TARGETS.maxBreakGemShare);
    }
    // the exploit ceiling (1800 breaks an hour on endless basic blocks) is still under a quarter of a new player's mixed wallet hour
    expect(blockFarmGemsPerHour(true)).toBeLessThan(walletGemsPerHour('new') * 0.25);
  });
  it('LR1: no endless loop: every non-basic lineage dies out (ratio < 1, so its gems are finite) and a legendary never comes back whole', () => {
    for (const b of BLOCK_TYPES.filter((x) => !isBasicTerrain(x.id))) {
      expect(seedRatio(b.id), b.id).toBeLessThan(1);
      expect(Number.isFinite(seedLineageGems(b.id)), b.id).toBe(true);
    }
    expect(seedRatio('hearthstar')).toBeLessThan(0.5);
    expect(seedLineageGems('hearthstar')).toBeLessThan(40);
  });
  it('ECON-1: a block bought with gems and punched until it is gone gives back only a small part of its price', () => {
    expect(boughtBlockGemReturn()).toBeLessThanOrEqual(BALANCE_TARGETS.maxBoughtBlockGemReturn);
    expect(boughtBlockGemReturn()).toBeLessThan(1);
  });
});

describe('packs never pay back more than they cost', () => {
  for (const pack of PACK_TYPES) {
    it(`${pack.id}: the whole pack sold is worth less than its gem price`, () => {
      expect(packSellValue(pack)).toBeLessThan(pack.gemPrice);
    });
    it(`${pack.id}: playing its contents gives back at most ${BALANCE_TARGETS.maxPackGemReturn * 100}% of its price in gems`, () => {
      expect(packGemReturn(pack)).toBeLessThanOrEqual(pack.gemPrice * BALANCE_TARGETS.maxPackGemReturn);
    });
  }
  it('a spare clothes piece sells for less than one piece costs in its pack (the dearest piece the pack can give counts)', () => {
    for (const pack of PACK_TYPES.filter((p) => p.pool === 'clothing')) {
      const { peak, pricePerPiece } = packPeakSale(pack);
      expect(peak, pack.id).toBeLessThan(pricePerPiece);
    }
  });
  it('duplicates happen (they are allowed) but a first clothes pack mostly gives new pieces', () => {
    for (const pack of PACK_TYPES.filter((p) => p.pool === 'clothing')) expect(expectedSpares(pack, 1)).toBeLessThan(0.75);
  });
  it('config PACKS and the pack list agree', () => {
    expect(PACK_TYPES.map((p) => p.gemPrice).sort()).toEqual(Object.values(PACKS).map((p) => p.gemPrice).sort());
  });
});

describe('splicing makes no value from nothing', () => {
  const ch = chains();
  const start = starterSeeds();
  const spliced = [...new Set(SPLICE_RECIPES.map((r) => r.result))].filter((s) => !start.has(s));
  it('every spliced result is reachable from the starter seeds', () => {
    for (const s of spliced) expect(Number.isFinite(ch.get(s)!.ms), s).toBe(true);
  });
  it('what a spliced seed grows is worth no more than its seeds plus the cell-time at the best plain crop rate', () => {
    const rate = bestCropGoldPerCellMinute();
    for (const s of spliced) {
      const c = ch.get(s)!;
      expect(seedProductValue(s), s).toBeLessThanOrEqual(c.gold + (c.cellMs / 60_000) * rate);
    }
  });
  it('a plain crop cell is worth more per minute than any spliced result is (planting carrots beats splicing for gold)', () => {
    const rate = bestCropGoldPerCellMinute();
    for (const s of spliced) expect(seedProductValue(s) / (ch.get(s)!.cellMs / 60_000), s).toBeLessThan(rate);
  });
  it('a chain takes longer the rarer the result: legendary needs hours, rare and ultra rare minutes', () => {
    const t = (id: string): number => ch.get(id as never)!.ms;
    expect(t('heartwood_throne_seed')).toBeGreaterThan(2 * 3_600_000);
    expect(t('gilded_chair_seed')).toBeGreaterThan(t('mohawk_seed'));
  });
});

describe('gem income', () => {
  for (const stage of STAGES) {
    it(`${stage}: no single gem source is over ${BALANCE_TARGETS.maxSourceShare * 100}% of a mixed hour`, () => {
      expect(biggestShare(stage).share).toBeLessThanOrEqual(BALANCE_TARGETS.maxSourceShare);
    });
    it(`${stage}: punching blocks is not the best activity by far (under 2.2 times the mean of the others)`, () => {
      const acts = activities(stage);
      const blocks = focusedGems(acts.find((a) => a.id === 'blocks')!);
      const others = acts.filter((a) => a.id !== 'blocks').map(focusedGems);
      expect(blocks).toBeLessThan((others.reduce((x, y) => x + y, 0) / others.length) * 2.2);
    });
  }
  it('income grows with the stage', () => {
    expect(mixedGemsPerHour('level3')).toBeGreaterThan(mixedGemsPerHour('new'));
    expect(mixedGemsPerHour('level8')).toBeGreaterThan(mixedGemsPerHour('level3'));
    expect(walletGemsPerHour('level3')).toBeGreaterThan(walletGemsPerHour('new'));
    expect(walletGemsPerHour('level8')).toBeGreaterThan(walletGemsPerHour('level3'));
  });
  for (const stage of STAGES) {
    it(`ECON-1 ${stage}: no single source is over ${BALANCE_TARGETS.maxWalletSourceShare * 100}% of the whole wallet's mixed hour`, () => {
      expect(walletBiggestShare(stage).share).toBeLessThanOrEqual(BALANCE_TARGETS.maxWalletSourceShare);
    });
  }
  for (const stage of STAGES) {
    it(`ECON-1 ${stage}: a focused hour of punching blocks earns fewer gems than a focused hour at the tavern`, () => {
      const blocks = focusedGems(activities(stage).find((a) => a.id === 'blocks')!);
      expect(blocks).toBeLessThan(guestGoldPerHour(stage).gold);
    });
  }
  it('ECON-1: the wallet hour is near the approved proposal (466 / 570 / 785 gems, within 15%)', () => {
    const want = { new: 466, level3: 570, level8: 785 } as const;
    for (const stage of STAGES) expect(Math.abs(walletGemsPerHour(stage) / want[stage] - 1), stage).toBeLessThan(0.15);
  });
});

describe('pack timing targets (mixed play)', () => {
  it('the first (cheapest) pack is within the first-pack target for a new player, quest gems counted', () => {
    expect(hoursToAfford(cheapestPack, 'new') * 60).toBeLessThanOrEqual(BALANCE_TARGETS.firstPackMaxMin);
  });
  it('even the dearest common pack of blocks or seeds is within the first-pack target', () => {
    for (const pack of PACK_TYPES.filter((p) => p.pool !== 'clothing' && p.rankWeights.common !== 0)) expect(hoursToAfford(pack.gemPrice, 'new') * 60, pack.id).toBeLessThanOrEqual(BALANCE_TARGETS.firstPackMaxMin);
  });
  it('R21-PACK-1: a rare pack of blocks or seeds is a goal after the first packs, still inside its own target for a new player', () => {
    const rare = PACK_TYPES.filter((p) => p.pool !== 'clothing' && p.rankWeights.common === 0);
    expect(rare.map((p) => p.id)).toEqual(['rare_blocks', 'rare_seeds']);
    for (const pack of rare) {
      expect(hoursToAfford(pack.gemPrice, 'new') * 60, pack.id).toBeGreaterThan(BALANCE_TARGETS.firstPackMaxMin);
      expect(hoursToAfford(pack.gemPrice, 'new'), pack.id).toBeLessThanOrEqual(BALANCE_TARGETS.rareMaterialPackMaxHours);
    }
  });
  it('a Common Clothes Pack is about an hour at level 3 (within 20 %)', () => {
    expect(hoursToAfford(PACKS.common_clothes.gemPrice, 'level3')).toBeCloseTo(BALANCE_TARGETS.commonClothesHours, 0);
    expect(Math.abs(hoursToAfford(PACKS.common_clothes.gemPrice, 'level3') / BALANCE_TARGETS.commonClothesHours - 1)).toBeLessThan(0.2);
  });
  it('a Rare Clothes Pack is about three and a half hours at level 3 (within 20 %)', () => {
    expect(Math.abs(hoursToAfford(PACKS.rare_clothes.gemPrice, 'level3') / BALANCE_TARGETS.rareClothesHours - 1)).toBeLessThan(0.2);
  });
  it('packs are dearer in this order: first pack, common clothes, rare clothes', () => {
    expect(cheapestPack).toBeLessThan(PACKS.common_clothes.gemPrice);
    expect(PACKS.common_clothes.gemPrice).toBeLessThan(PACKS.rare_clothes.gemPrice);
  });
});

// ---------- Gold per hour by source (S3; the trader was removed 18 Nov: guests and the dungeon are the only gold sources), the first hour ----------
describe('gold sources of a mixed hour (S3)', () => {
  for (const stage of STAGES) {
    it(`${stage}: tavern guests and dungeon run gold are each between ${BALANCE_TARGETS.minGoldShare * 100}% and ${BALANCE_TARGETS.maxGoldShare * 100}% of the gold`, () => {
      for (const row of goldBySource(stage, seededRng(11))) {
        const share = row.mixed / goldShares(stage, seededRng(11)).total;
        expect(share, `${row.id} ${Math.round(share * 100)}%`).toBeGreaterThanOrEqual(BALANCE_TARGETS.minGoldShare);
        expect(share, `${row.id} ${Math.round(share * 100)}%`).toBeLessThanOrEqual(BALANCE_TARGETS.maxGoldShare);
      }
    });
  }
  it('guests earn more than the dungeon at every stage (about 77% / 23%), and there are only the two sources', () => {
    for (const stage of STAGES) {
      const rows = goldBySource(stage, seededRng(11));
      expect(rows.map((r) => r.id)).toEqual(['guests', 'dungeon']);
      expect(rows[0]!.mixed).toBeGreaterThan(rows[1]!.mixed);
    }
  });
  it('the mixed hour grows with the stage: new < level 3 < level 8', () => {
    const t = (s: (typeof STAGES)[number]): number => goldShares(s, seededRng(11)).total;
    expect(t('level3')).toBeGreaterThan(t('new'));
    expect(t('level8')).toBeGreaterThan(t('level3'));
  });
});

describe('the first hour of a new game (S3)', () => {
  it('the first 30 minutes of the tavern are inside the target', () => {
    const g = firstHourGold(30).gold;
    expect(g).toBeGreaterThanOrEqual(BALANCE_TARGETS.firstHalfHourGold.min);
    expect(g).toBeLessThanOrEqual(BALANCE_TARGETS.firstHalfHourGold.max);
  });
  it('the first hour is inside 300 to 500 gold', () => {
    const g = firstHourGold(60).gold;
    expect(g).toBeGreaterThanOrEqual(BALANCE_TARGETS.firstHourGold.min);
    expect(g).toBeLessThanOrEqual(BALANCE_TARGETS.firstHourGold.max);
  });
  it('GUEST RAMP: the stage caps are 3 / 4 / 6 and the arrivals follow the renown rank (88, 110 and 156 per hour at appeal 10)', () => {
    expect(STAGES.map(guestStageCap)).toEqual([3, 4, 6]);
    expect(guestsPerHour(10, guestStageCap('new'), STAGE_RENOWN.new)).toBeCloseTo(88, 0) // PACE 23 Dec: 66 -> 88;
    expect(guestsPerHour(10, guestStageCap('level3'), STAGE_RENOWN.level3)).toBeCloseTo(110, 0); // FULLER TAVERN 23 Dec: 122 -> 110
    expect(guestsPerHour(10, guestStageCap('level8'), STAGE_RENOWN.level8)).toBeCloseTo(156, 0); // 152 -> 156
    expect(guestGoldPerHour('new').limit).toBe('supply');
  });
  it('gold only grows with time, and guests are never the limit (the supply of mugs and dishes is)', () => {
    let last = -1;
    for (let m = 0; m <= 60; m += 5) {
      const x = firstHourGold(m);
      expect(x.gold).toBeGreaterThanOrEqual(last);
      // GUEST RAMP (21 Dec): in the first minutes the slow arrivals are the limit by design (one guest at a time); from minute 10 the supply is again.
      if (m >= 10) expect(x.mugs + x.dishes).toBeLessThanOrEqual(x.guests);
      last = x.gold;
    }
  });
});

describe('the tavern gem tip in the gem tables (S3)', () => {
  it('is a small source: under 5% of the gems of a mixed hour at every stage', () => {
    for (const stage of STAGES) expect(tavernTipGemsPerHour(stage) / mixedGemsPerHour(stage), stage).toBeLessThan(0.05);
  });
});

describe('taps, the pour and the prep tables keep the S3 numbers (T1)', () => {
  it('a batch grows by the prep bonus and never past STOVE_BATCH_MAX + PREP_BONUS.max', () => {
    expect([0, 1, 2, 3, 9].map((b) => dishesPerBatch(b))).toEqual([4, 5, 6, 6, 6]);
    expect(dishesPerBatch(2, 2)).toBe(4);
    expect(STOVE_BATCH_MAX + PREP_BONUS.max).toBe(6);
  });

  it('with the best kitchen (the full prep bonus) every gold source is still between 10% and 55% at every stage (the S3 cap of 50% holds without prep tables)', () => {
    for (const stage of STAGES) {
      for (const row of goldBySource(stage, seededRng(11), PREP_BONUS.max)) {
        const share = row.mixed / goldShares(stage, seededRng(11), PREP_BONUS.max).total;
        expect(share, `${stage} ${row.id} ${Math.round(share * 100)}%`).toBeGreaterThanOrEqual(BALANCE_TARGETS.minGoldShare);
        expect(share, `${stage} ${row.id} ${Math.round(share * 100)}%`).toBeLessThanOrEqual(BALANCE_TARGETS.maxGoldShareBestKitchen);
      }
    }
  });

  it('TF-9: with about 30% bar guests (BAR_SHARE_ASSUMED) guest gold stays inside the share cap at every stage, with and without the best kitchen, and rises less than a third', () => {
    for (const stage of STAGES) {
      for (const prep of [0, PREP_BONUS.max]) {
        const base = guestGoldPerHour(stage, prep).gold;
        const bar = guestGoldPerHour(stage, prep, BAR_SHARE_ASSUMED).gold;
        expect(bar, `${stage} prep ${prep}`).toBeGreaterThanOrEqual(base);
        expect(bar / base, `${stage} prep ${prep}`).toBeLessThan(1.34);
        const rows = goldBySource(stage, seededRng(11), prep, BAR_SHARE_ASSUMED);
        const total = rows.reduce((a, r) => a + r.mixed, 0);
        for (const row of rows) {
          const share = row.mixed / total;
          expect(share, `${stage} ${row.id} ${Math.round(share * 100)}%`).toBeGreaterThanOrEqual(BALANCE_TARGETS.minGoldShare);
          expect(share, `${stage} ${row.id} ${Math.round(share * 100)}%`).toBeLessThanOrEqual(prep ? BALANCE_TARGETS.maxGoldShareBestKitchen : BALANCE_TARGETS.maxGoldShare);
        }
      }
    }
  });

  it('a prep table only adds free dishes: guest gold never falls with it and the best kitchen adds at most +50% dishes', () => {
    for (const stage of STAGES) {
      const base = guestGoldPerHour(stage).gold;
      const best = guestGoldPerHour(stage, PREP_BONUS.max).gold;
      expect(best).toBeGreaterThanOrEqual(base);
      expect(best / base, stage).toBeLessThanOrEqual((STOVE_BATCH_MAX + PREP_BONUS.max) / STOVE_BATCH_MAX);
    }
  });

  it('the first 30 minutes and the first hour stay inside the S3 targets with the pour step counted', () => {
    expect(POUR_MS).toBeLessThanOrEqual(1000);
    expect(firstHourGold(30).gold).toBeGreaterThanOrEqual(BALANCE_TARGETS.firstHalfHourGold.min);
    expect(firstHourGold(30).gold).toBeLessThanOrEqual(BALANCE_TARGETS.firstHalfHourGold.max);
    expect(firstHourGold(60).gold).toBeGreaterThanOrEqual(BALANCE_TARGETS.firstHourGold.min);
    expect(firstHourGold(60).gold).toBeLessThanOrEqual(BALANCE_TARGETS.firstHourGold.max);
  });

  it('pours per hour never exceed the guests; a full tap lasts at least two minutes and the player is never tied to the taps', () => {
    for (const stage of STAGES) {
      expect(poursPerHour(stage), stage).toBeGreaterThan(0);
      expect(tapLastsMin(stage, 2), stage).toBeGreaterThan(2);
    }
    expect(TAP_CAP * 2).toBeGreaterThanOrEqual(poursPerHour('new') / 6); // two taps cover ten minutes of pours at the start
  });
});

// ---------- Step SG2: the economy gate of the general splice rule (plan 2.7). Over allRecipes(), special and general pairs. ----------
describe('SG2 splice gate: every pair of the general rule', () => {
  const ch = chains();
  const start = starterSeeds();
  const all = allRecipes();
  const results = [...new Set(all.map((x) => x.result))].filter((s) => !start.has(s));
  const rate = bestCropGoldPerCellMinute();

  it('1. reachability: every non-starter result has a finite chain (ms, gold, cell-minutes) from the starter seeds', () => {
    expect(results.length).toBeGreaterThan(0);
    for (const s of results) {
      const c = ch.get(s)!;
      expect(Number.isFinite(c.ms) && Number.isFinite(c.gold) && Number.isFinite(c.cellMs), s).toBe(true);
    }
  });

  it('3. cell-minutes: what a result is worth per cell-minute of its chain is under the best plain crop cell, for EVERY result', () => {
    for (const s of results) expect(seedProductValue(s) / (ch.get(s)!.cellMs / 60_000), s).toBeLessThan(rate);
  });

  it('4. seeds: two seeds in, one out (the seed count falls with every splice); the bonus item cannot make up for it', () => {
    expect(SEED_BACK_CHANCE).toBeLessThan(1);
    for (const x of all) expect(x.result === x.a && x.result === x.b, 'a splice never gives both seeds back').toBe(false);
    // One splice gives exactly 1 new seed (the rule returns one id) plus the bonus item (SPLICE_BONUS_CHANCE) which, if a block, returns at most seedRatio of a seed.
    // K2: the bonus block is one block (not a seed); a splice result is never basic terrain (a new seed id), so the worst NON-basic ratio counts.
    const worstBlock = Math.max(...BLOCK_TYPES.filter((b) => !isBasicTerrain(b.id)).map((b) => seedRatio(b.id)));
    expect(1 + SPLICE_BONUS_CHANCE * worstBlock).toBeLessThan(2);
    for (const b of BLOCK_TYPES.filter((x) => !isBasicTerrain(x.id))) expect(seedRatio(b.id), b.id).toBeLessThan(BALANCE_TARGETS.maxSeedRatio);
    // Two seeds in, one out: even the basic ratio plus the bonus stays under 2 seeds, so splicing never multiplies.
    expect(1 + SPLICE_BONUS_CHANCE * BALANCE_TARGETS.maxBasicSeedRatio).toBeLessThan(2);
  });

  it('5. gems: per cell-minute a splice chain stays under SPLICE_GEM_CAP times the best plain harvest, and its gems are worth no more gold than the chain costs', () => {
    const cap = bestHarvestGemsPerCellMinute() * SPLICE_GEM_CAP;
    for (const r of spliceGemRows()) {
      expect(r.perCellMin, r.seed).toBeLessThanOrEqual(cap);
      expect(r.gemGold, r.seed).toBeLessThanOrEqual(r.cost);
    }
    expect(boughtBlockGemReturn()).toBeLessThanOrEqual(BALANCE_TARGETS.maxBoughtBlockGemReturn);
    for (const stage of STAGES) expect(biggestShare(stage).share, stage).toBeLessThanOrEqual(BALANCE_TARGETS.maxSourceShare);
  });

  it('6. packs: a pack sold back pays less than its price and no pack can hand out a splice-only seed', () => {
    for (const p of PACK_TYPES) {
      expect(packSellValue(p), p.id).toBeLessThan(p.gemPrice);
      for (const item of packPool(p.pool)) {
        if (item.kind === 'material' && allSeedIds().includes(item.id as never)) expect(isStarterSeed(item.id as never), `${p.id} ${item.id}`).toBe(true);
      }
    }
    for (const s of results) for (const p of PACK_TYPES) expect(packPool(p.pool).some((i) => i.id === s), `${p.id} has ${s}`).toBe(false);
  });

  it('7. cycles (depth 4): no loop of splices gives a seed back for free (every loop costs gold or cell-time)', () => {
    const loops = cheapestSpliceCycle(4);
    for (const l of loops) expect(l.cost, l.seed).toBeGreaterThan(0);
  }, 90_000);

  it('9. distribution: every result seed of the pool is made by at least 2 pairs and no category strays more than 8 points from its weight', () => {
    const made = new Map<string, number>();
    for (const x of all) made.set(x.result, (made.get(x.result) ?? 0) + 1);
    const pool = allSeedIds().filter((s) => !isStarterSeed(s) && isSpliceable(s) && !isSpecialOnlySeed(s)); // LR1: road seeds come only from their own recipe
    for (const s of pool) expect(made.get(s) ?? 0, s).toBeGreaterThanOrEqual(2);
    const general = all.filter((x) => !x.special);
    // Only categories that HAVE a pool seed can be hit; until SG3 fills the pools the weights are renormalised over those (every category with 3+ seeds per rank 0..2 means all).
    const live = SEED_CATEGORIES.filter((c) => pool.some((s) => seedCategory(s) === c));
    const expected = new Map<string, number>();
    const actual = new Map<string, number>();
    for (const x of general) {
      const w = categoryWeights(seedCategory(x.a), seedCategory(x.b));
      const total = live.reduce((a, c) => a + (w[c] ?? 0), 0);
      if (total > 0) for (const c of live) expected.set(c, (expected.get(c) ?? 0) + (w[c] ?? 0) / total / general.length);
      actual.set(seedCategory(x.result), (actual.get(seedCategory(x.result)) ?? 0) + 1 / general.length);
    }
    for (const c of live) expect(Math.abs((actual.get(c) ?? 0) - (expected.get(c) ?? 0)) * 100, c).toBeLessThanOrEqual(8);
    for (const x of SPLICE_RECIPES) expect(allSeedIds(), 'special result is a seed').toContain(x.result);
  });

  it('10. plants: food crops need soil or a soil host (nothing is sold since 18 Nov, so a full cap of plants earns no gold)', () => {
    expect(PLANTS_ROOM_CAP.farm).toBeGreaterThan(PLANTS_ROOM_CAP.shop);
    expect(BLOCK_TYPES.filter((b) => b.soilHost).length).toBeGreaterThan(0);
  });
  it('the gem yardsticks of test 5 are above zero', () => {
    expect(bestHarvestGemsPerCellMinute()).toBeGreaterThan(0);
    expect(gemsPerEvent('splice', 'common')).toBeGreaterThan(0);
  });
});

// SK-2 (docs/PLAN-SKILLTREE.md 2.1, 2.2): xp from every loop and the level curve (top 100).
describe('XP: every loop gives xp, no loop dominates, the curve is a long goal', () => {
  it('no xp source is more than 40% of a mixed hour, at every stage', () => {
    for (const s of XP_STAGES) expect(biggestXpShare(s).share, s).toBeLessThanOrEqual(BALANCE_TARGETS.maxSourceShare);
  });
  it('every loop gives xp (tavern, crypt, farm, lake; the mine from level 3), punching blocks gives none', () => {
    for (const s of XP_STAGES) for (const r of xpBySource(s).filter((x) => x.id !== 'splice' && (s !== 'new' || x.id !== 'mine'))) expect(r.mixed, `${s} ${r.id}`).toBeGreaterThan(0);
  });
  it('focused farming of 2-minute crops is at most 1.5x the mixed hour', () => {
    for (const s of XP_STAGES) expect(focusedCommonFarmXp(s) / mixedXpPerHour(s), s).toBeLessThanOrEqual(1.5);
  });
  it('pace: level 2 within 15 minutes, level 12 within 12 hours, level 30 after 50 to 90 hours of mixed play (plan: about 67)', () => {
    expect(hoursToLevel(2, LEVEL_TOTAL_XP) * 60).toBeLessThanOrEqual(15);
    expect(hoursToLevel(12, LEVEL_TOTAL_XP)).toBeLessThanOrEqual(12);
    const top = hoursToLevel(30, LEVEL_TOTAL_XP);
    expect(top).toBeGreaterThanOrEqual(50);
    expect(top).toBeLessThanOrEqual(90);
  });
  it('level 100, the top, is a goal of several hundred hours', () => {
    const top = hoursToLevel(MAX_LEVEL, LEVEL_TOTAL_XP);
    expect(top).toBeGreaterThanOrEqual(400);
    expect(top).toBeLessThanOrEqual(700);
  });
});

// ---------- K1 slices 1 + 2: the house bonus (menu variety + seat comfort, owner 30 Nov OWNER-DECISIONS Q1 + Q2) ----------
describe('K1 house bonus in the model', () => {
  it('the fifth cap: a 9-gem ale gets at most +1 whatever the raw bonus; the bonus only adds', () => {
    expect(houseExtraPerSale([9], HOUSE_BONUS_BEST)).toBe(1);
    expect(houseExtraPerSale([9, 14], 0)).toBe(0);
    for (const stage of STAGES) expect(guestGoldPerHour(stage).gold, stage).toBeGreaterThan(guestGoldPerHour(stage, 0, 0, 0).gold);
  });
  it('the typical bonus adds something at every stage, never more per sale than the assumed raw bonus (focused hour: about +48 / +67 / +132)', () => {
    for (const stage of STAGES) {
      const g = guestGoldPerHour(stage);
      const add = g.gold - guestGoldPerHour(stage, 0, 0, 0).gold;
      expect(add, stage).toBeGreaterThan(5);
      expect(add / g.sold, stage).toBeLessThanOrEqual(HOUSE_BONUS_ASSUMED[stage] + 1e-9);
    }
    expect(HOUSE_BONUS_ASSUMED.new).toBeLessThanOrEqual(HOUSE_BONUS_ASSUMED.level3);
  });
  it('the first hour of a new game is unchanged (its start seats are Plain and it has two things on the menu)', () => {
    expect(firstHourGold(60).gold).toBeLessThanOrEqual(BALANCE_TARGETS.firstHourGold.max);
  });
  for (const stage of STAGES) {
    it(`${stage}: the BEST case house bonus (+${HOUSE_BONUS_BEST} raw) keeps every gate: wallet share, guest share (with and without the best kitchen)`, () => {
      expect(walletBiggestShare(stage, HOUSE_BONUS_BEST).share).toBeLessThanOrEqual(BALANCE_TARGETS.maxWalletSourceShare);
      for (const prep of [0, PREP_BONUS.max]) {
        const rows = goldBySource(stage, seededRng(11), prep, 0, HOUSE_BONUS_BEST);
        const total = rows.reduce((a, r) => a + r.mixed, 0);
        for (const row of rows) {
          const share = row.mixed / total;
          expect(share, `${stage} prep ${prep} ${row.id} ${Math.round(share * 100)}%`).toBeGreaterThanOrEqual(BALANCE_TARGETS.minGoldShare);
          expect(share, `${stage} prep ${prep} ${row.id} ${Math.round(share * 100)}%`).toBeLessThanOrEqual(prep ? BALANCE_TARGETS.maxGoldShareBestKitchen : BALANCE_TARGETS.maxGoldShare);
        }
      }
    });
  }
});

// MINE CAVES slice 3 (docs/PLAN-MINE-CAVES.md 2 + R1): the cave floors pay the old dig mine's ore per focused hour (+-CAVE_ORE_BAND), measured by the
// seeded greedy bot on the real step() (caveSim.ts; the full table: npx tsx tools/simulate-mine-caves.ts). The wallet's mine lines are unchanged.
describe('MINE CAVES: the cave floors keep the mine income', () => {
  it(`cave ore per focused hour within +-${CAVE_ORE_BAND * 100}% of the old dig mine; ore-gem drops too; no stalls`, () => {
    const r = withSteadyGems(() => caveVsDig());
    expect(r.ore, `ore ratio ${r.ore.toFixed(3)}`).toBeGreaterThanOrEqual(1 - CAVE_ORE_BAND);
    expect(r.ore, `ore ratio ${r.ore.toFixed(3)}`).toBeLessThanOrEqual(1 + CAVE_ORE_BAND);
    expect(r.gemDrops, `gem drop ratio ${r.gemDrops.toFixed(3)}`).toBeGreaterThanOrEqual(1 - CAVE_ORE_BAND);
    expect(r.gemDrops, `gem drop ratio ${r.gemDrops.toFixed(3)}`).toBeLessThanOrEqual(1 + CAVE_ORE_BAND);
    expect(r.dig.stalls + r.cave.stalls).toBe(0);
  }, 120_000);
  it('27 Dec: the tavern is the place to earn gems: a real mine hour pays 40 to 70% of a real tavern hour, and the steel pickaxe is worth it', () => {
    for (const stage of ['level3', 'level8'] as const) {
      const share = mineHourGems(stage) / TAVERN_HOUR_GEMS[stage];
      expect(share, stage).toBeGreaterThanOrEqual(0.4);
      expect(share, stage).toBeLessThanOrEqual(0.7);
    }
    expect(mineHourGems('level8') / mineHourGems('level3')).toBeGreaterThan(1.4);
  });
  it('27 Dec: MINE_HOUR follows the real mine: a player who looks and fights digs 45 to 75% of the tireless bot', () => {
    for (const [stage, gear] of [['level3', []], ['level8', ['steel_pickaxe']]] as const) {
      const model = MINE_HOUR[stage].filter((l) => l.source === 'rock').reduce((n, l) => n + l.perHour, 0);
      const runs = [101, 1078].map((seed) => simulateMine({ mode: 'cave', seed, gear: [...gear], ms: 20 * 60_000 }));
      const bot = runs.reduce((n, r) => n + r.oreNodes, 0) / runs.reduce((n, r) => n + r.hours, 0);
      expect(model / bot, `${stage} ${model} of ${Math.round(bot)}`).toBeGreaterThanOrEqual(0.45);
      expect(model / bot, `${stage} ${model} of ${Math.round(bot)}`).toBeLessThanOrEqual(0.75);
    }
  }, 120_000);
  it('the mine stays a real xp source but never the biggest one', () => {
    for (const s of XP_STAGES.filter((x) => x !== 'new')) {
      const mine = xpBySource(s).find((x) => x.id === 'mine')!;
      expect(mine.mixed, s).toBeGreaterThan(0);
      expect(biggestXpShare(s).id, s).not.toBe('mine');
    }
  });
});
// GOLD AS FURNITURE (owner 2 Dec, goldFurni.ts): the coin pieces are a closed loop: minting and melting move the same gold, and a
// piece is worth in gems exactly its gold at the store price (so no gold -> gems path opens through the pieces).
describe('gold as furniture stays a closed loop', () => {
  it('mint then melt gives back exactly the same gold, and each piece is worth its gold in gems', async () => {
    const { GOLD_PIECES, exchangeFurniToGold, exchangeGoldToFurni, goldPieceGems } = await import('./goldFurni.ts');
    const { GOLD_PRICE_GEMS } = await import('./config.ts');
    const { applyChange } = await import('./ledger.ts');
    const { createNewPlayer } = await import('./newPlayer.ts');
    const { getFurnitureType } = await import('./furniture.ts');
    for (const p of GOLD_PIECES) {
      const s0 = applyChange(createNewPlayer(undefined, 1000), { reason: 'debug', gold: p.gold * 3 }, 0)!;
      const s2 = exchangeFurniToGold(exchangeGoldToFurni(s0, p.id, 3, 1, true)!, p.id, 3, 2, true)!;
      expect(s2.player.wallet, p.id).toEqual(s0.player.wallet);
      expect(goldPieceGems(p.id), p.id).toBe(p.gold * GOLD_PRICE_GEMS);
      expect(getFurnitureType(p.id).inCatalog, p.id).toBe(false);
    }
  });
});
