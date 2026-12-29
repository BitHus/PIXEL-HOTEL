// Economy simulation (step 7; BG9; 9t C; S1). Since step S1 nobody sells loot to customers: gold comes from tavern guests
// (the 9t C table below, brewing- and seat-limited) and dungeon run gold (npm run simulate:dungeon). The old shop tables
// (customers at the till, 9d) are gone; the old shop's ceiling is only kept as a reference column. The trader comes in S2.
// Run: npm run simulate

import {
  BLOCK_BREAKS_CEILING_PER_HOUR,
  FOOD_TYPES,
  GUEST_BASE_INTERVAL_MS,
  GUEST_GROUP_WEIGHTS,
  GUEST_EAT_MAX_MS,
  GUEST_EAT_MIN_MS,
  GUEST_ORDER_AFTER_MAX_MS,
  GUEST_ORDER_AFTER_MIN_MS,
  DRINK_TYPES,
  STOVE_BATCH_MAX,
  TAP_CAP,
  TAP_SLOTS,
  POUR_MS,
  PREP_BONUS,
  BAR_SHARE_ASSUMED,
  BAR_GUESTS_ENABLED,
  RIPEN,
  RIPEN_AFTER_MIN,
  CASK_SLOTS,
  TASTE_AGED_CHANCE,
  TIER_DRINK_TYPES,
  dishesPerBatch,
  poursPerHour,
  tapLastsMin,
  cookMs,
  getMaterialType,
  type MaterialId,
  BLOCK_DROPS,
  BLOCK_TYPES,
  BALANCE_TARGETS,
  HOUSE_BONUS_ASSUMED,
  HOUSE_BONUS_BEST,
  XP_STAGES,
  XP_STAGE_NAMES,
  XP_HOUR_TARGET,
  xpBySource,
  biggestXpShare,
  mixedXpPerHour,
  hoursToLevel,
  LEVEL_TOTAL_XP,
  PACK_TYPES,
  RANK_NAMES,
  SEED_BACK_CHANCE,
  SEED_GROW_MS,
  STAGES,
  STAGE_NAMES,
  activities,
  bestCropGoldPerCellMinute,
  biggestShare,
  blockLineage,
  chains,
  boughtBlockGemReturn,
  walletBySource,
  walletWithMeasuredMine,
  walletGemsPerHour,
  walletBiggestShare,
  expectedDistinct,
  expectedSpares,
  focusedGems,
  gemsPerBoughtBlock,
  harvestYield,
  hoursToAfford,
  itemChances,
  lineGemsPerEvent,
  lineGemsPerHour,
  mixedBySource,
  mixedGemsPerHour,
  packGemReturn,
  packPeakSale,
  packSellValue,
  packsToComplete,
  questGemsBeforeMine,
  questGemsTotal,
  seedLineageGems,
  seedProductValue,
  seedRank,
  seedRatio,
  seededRng,
  CATALOG_PRICE_MULT,
  CROP_TYPES,
  SPLICE_RECIPES,
  firstHourGold,
  goldBySource,
  goldShares,
  guestGoldPerHour,
  guestStageCap,
  runGoldPerHour,
  tavernSetup,
  tavernTipGemsPerHour,
  TAVERN_ATTENTION_BY_STAGE,
  BALANCE_TARGETS as TARGETS,
} from '../shared/src/index.ts';

import { bestHarvestGemsPerCellMinute, cheapestSpliceCycle, spliceGemRows } from '../shared/src/balance.ts';
import { commissionWorstShare, cryptRound, runsPerHour } from '../shared/src/balance.ts';
import { LEARNING_MOMENTS, knownAfter } from '../shared/src/balance.ts';
import { RECIPE_PAGES, setRecipesOn } from '../shared/src/recipeKnown.ts';
import { allRecipes } from '../shared/src/spliceRule.ts';
import { caveVsDig, CAVE_GATE_MS, CAVE_GATE_SEEDS } from '../shared/src/dungeon/caveSim.ts';
import { isBasicTerrain } from '../shared/src/blockTypes.ts';
import { SPLICE_GEM_CAP, PLANTS_ROOM_CAP, BASIC_SEED_GUARANTEED, BASIC_SEED_EXTRA_CHANCE, GEM_DROP_MULT, GOLD_PRICE_GEMS, GOLD_BUY_ENABLED, DUNGEON_ROUND } from '../shared/src/config.ts';

const MINUTE = 60_000;
const pad = (s: string | number, n: number): string => String(s).padEnd(n);
const RUNS = 500;
void RUNS;
void MINUTE;

// ---------- BG9: the block world's gems, packs, seeds and splicing ----------
// Every number below is EXPECTED value worked out in closed form from the game's rules (shared/src/balance.ts); the activity
// rates (events per hour) are assumptions written in balance.ts, one place. ECON-1: gems are the one everyday money (guests and run money pay gems too); gold is the rare trade money.
const hr = (h: number): string => (h < 1 ? `${Math.round(h * 60)} min` : `${h.toFixed(1)} h`);
const f1 = (n: number): string => n.toFixed(1);

console.log('\n=== BG9 1. Gems per hour by source (focused hour in one activity; mixed hour = equal time in each open activity) ===');
console.log(`Crypt model: the LIVE round DUNGEON_ROUND = ${DUNGEON_ROUND} at every stage (` + STAGES.map((st) => `${st} round ${cryptRound(st)}, ${runsPerHour(st)} runs/h`).join(', ') + ').');
for (const stage of STAGES) {
  console.log(`\n-- ${STAGE_NAMES[stage]} --`);
  console.log(pad('activity / source', 26) + pad('events/h', 10) + pad('gems/event', 12) + pad('focused gems/h', 16) + 'mixed gems/h');
  const acts = activities(stage);
  for (const a of acts) {
    console.log(`${a.label}   => ${f1(focusedGems(a))} gems/h focused`);
    for (const l of a.lines) {
      console.log('  ' + pad(l.source + ' (' + l.note + ')', 24) + pad(l.perHour, 10) + pad(lineGemsPerEvent(l).toFixed(3), 12) + pad(f1(lineGemsPerHour(l)), 16) + f1(lineGemsPerHour(l, 1 / acts.length)));
    }
  }
  const total = mixedGemsPerHour(stage);
  const by = [...mixedBySource(stage)].sort((x, y) => y[1] - x[1]);
  console.log(`MIXED ${f1(total)} gems/h: ` + by.map(([s, g]) => `${s} ${f1(g)} (${Math.round((g / total) * 100)}%)`).join(', '));
  const big = biggestShare(stage);
  console.log(`Biggest single source: ${big.source} ${Math.round(big.share * 100)}% (target at most ${Math.round(BALANCE_TARGETS.maxSourceShare * 100)}%).`);
}
console.log(`\n=== ECON-1 The ONE wallet: gems per MIXED hour, every source (guests, crypt run money and drops, all gem drops x${GEM_DROP_MULT}) ===`);
for (const stage of STAGES) {
  const by = walletWithMeasuredMine(stage);
  console.log(`${STAGE_NAMES[stage]} with measured mine and other rates unchanged: ${f1([...by.values()].reduce((a, b) => a + b, 0))} gems/h including ${f1(by.get('mine') ?? 0)} from mining`);
}
console.log('Historical wallet benchmark below (38 / 40 rocks).');
console.log('Approved proposal (docs/PLAN-3D-ECONOMY.md): 466 / 570 / 785 gems; guests 40 / 37 / 37 %.');
for (const stage of STAGES) {
  const total = walletGemsPerHour(stage);
  const by = [...walletBySource(stage)].sort((x, y) => y[1] - x[1]);
  const big = walletBiggestShare(stage);
  console.log(`${pad(STAGE_NAMES[stage], 22)} ${f1(total)} gems/h: ` + by.map(([s, g]) => `${s} ${Math.round(g)} (${Math.round((g / total) * 100)}%)`).join(', ') + `  | biggest ${big.id} ${Math.round(big.share * 100)}% (target at most ${Math.round(BALANCE_TARGETS.maxWalletSourceShare * 100)}%)`);
}
console.log(`Gold (rare trade money): ${GOLD_PRICE_GEMS} gems per 1 gold, one way; buying is ${GOLD_BUY_ENABLED ? 'ON' : 'OFF'} (GOLD_BUY_ENABLED). At level 3 one gold is ${f1((GOLD_PRICE_GEMS / walletGemsPerHour('level3')) * 60)} min of mixed play.`);
console.log(`\nOne-off: the first-run quests pay ${f1(questGemsBeforeMine())} gems before the mine opens (level 3), ${f1(questGemsTotal())} in all. Book tiers: see BOOK_GEM_RANK.`);

console.log('\n=== BG9 2. Hours of MIXED play to afford each pack (ECON-1: the whole wallet income; the first-run quest gems count for the new player) ===');
console.log(pad('pack', 22) + pad('gems', 7) + pad('rolls', 7) + STAGES.map((s) => pad(STAGE_NAMES[s], 22)).join('') + 'target');
const TARGET_TEXT: Record<string, string> = {
  basic_seeds: `first pack: at most ${BALANCE_TARGETS.firstPackMaxMin} min`,
  random_blocks: `first pack: at most ${BALANCE_TARGETS.firstPackMaxMin} min`,
  rare_blocks: `at most ${BALANCE_TARGETS.rareMaterialPackMaxHours} h (new player)`,
  rare_seeds: `at most ${BALANCE_TARGETS.rareMaterialPackMaxHours} h (new player)`,
  common_clothes: `about ${BALANCE_TARGETS.commonClothesHours} h`,
  rare_clothes: `about ${BALANCE_TARGETS.rareClothesHours} h`,
};
for (const pack of PACK_TYPES) {
  console.log(pad(pack.name, 22) + pad(pack.gemPrice, 7) + pad(pack.rolls, 7) + STAGES.map((s) => pad(hr(hoursToAfford(pack.gemPrice, s)), 22)).join('') + (TARGET_TEXT[pack.id] ?? ''));
}

console.log('\n=== BG9 3. Packs: what is inside, what it sells for, how many duplicates ===');
console.log(pad('pack', 22) + pad('price', 7) + pad('sold (gold)', 13) + pad('peak sale', 11) + pad('price/piece', 13) + pad('dupes in 1 / 5 / 10 packs', 28) + pad('different in 10', 17) + 'gems back by playing it');
for (const pack of PACK_TYPES) {
  const peak = packPeakSale(pack);
  const pool = itemChances(pack).length;
  console.log(
    pad(pack.name, 22) + pad(pack.gemPrice, 7) + pad(f1(packSellValue(pack)), 13) + pad(peak.peak, 11) + pad(f1(peak.pricePerPiece), 13) +
      pad([1, 5, 10].map((n) => f1(expectedSpares(pack, n))).join(' / '), 28) + pad(`${f1(expectedDistinct(pack, 10))} of ${pool}`, 17) + packGemReturn(pack).toFixed(1),
  );
}
const complete = PACK_TYPES.filter((p) => p.pool === 'clothing').map((p) => `${p.name}: ${f1(packsToComplete(p, seededRng(3)))} packs for every piece it can give`);
console.log(complete.join('; ') + `. Spares stay in the bag (nothing is sold since 18 Nov).`);

console.log('\n=== BG9 4. Blocks and seeds: the punching loop ===');
console.log(pad('block', 14) + pad('rank', 11) + pad('hits', 6) + pad('breaks/blk', 12) + pad('gems/blk', 10) + pad('seeds/blk', 11) + pad('seed ratio', 12) + pad('gems/seed', 11) + 'gems per bought block (gold)');
for (const b of BLOCK_TYPES) {
  const l = blockLineage(b.rank);
  const ratio = seedRatio(b.id);
  const lineage = seedLineageGems(b.id);
  console.log(
    pad(b.id, 14) + pad(RANK_NAMES[b.rank], 11) + pad(b.hardness, 6) + pad(f1(l.breaks), 12) + pad(l.gems.toFixed(2), 10) + pad(l.seeds.toFixed(2), 11) + pad(ratio.toFixed(2) + (isBasicTerrain(b.id) ? ' basic' : ratio >= 1 ? ' LOOP' : ''), 12) +
      pad(Number.isFinite(lineage) ? f1(lineage) : 'unlimited', 11) + (b.inCatalog ? `${gemsPerBoughtBlock(b.id).toFixed(2)} gems for ${b.baseValue * CATALOG_PRICE_MULT} gems` : 'not sold'),
  );
}
console.log(`Seed ratio = seeds back from ONE planted seed (harvest yield x seeds per block + ${SEED_BACK_CHANCE}; BASIC terrain, K2: + ${BASIC_SEED_GUARANTEED} guaranteed + ${BASIC_SEED_EXTRA_CHANCE} extra instead, harvest only ${(BASIC_SEED_GUARANTEED + BASIC_SEED_EXTRA_CHANCE).toFixed(2)}, the gate is ${BALANCE_TARGETS.minBasicSeedReturn} to ${BALANCE_TARGETS.maxBasicSeedRatio}); non-basic at 1 or more would make seeds forever. Block-seed harvests (block splices too) pay no gems; LR1: a room break pays gems by BLOCK_DROPS (real amounts). BLOCK_DROPS: ` + (Object.entries(BLOCK_DROPS) as [string, (typeof BLOCK_DROPS)['common']][]).map(([k, v]) => `${k} block ${v.block} seed ${v.seed} gem ${v.gem} x ${v.gemMin}-${v.gemMax}`).join('; '));
const rate = BLOCK_BREAKS_CEILING_PER_HOUR;
console.log(`A bought block gives back at most ${(boughtBlockGemReturn() * 100).toFixed(1)}% of its gem price (target at most ${Math.round(BALANCE_TARGETS.maxBoughtBlockGemReturn * 100)}%).`);
console.log(`If blocks never ran out, ${rate} breaks/h would give ${f1(rate * 0.375)} gems/h on common blocks. They do run out: a bought dirt block (${2 * CATALOG_PRICE_MULT} gems) gives ${gemsPerBoughtBlock('dirt').toFixed(2)} gems back.`);

console.log('\n=== BG9 5. Seed -> plant -> harvest: crop value per cell (S1: no one buys crops until the S2 trader; they feed brewing and cooking) ===');
console.log(pad('crop', 10) + pad('seed gold', 11) + pad('grow', 8) + pad('yield', 7) + pad('sells', 7) + pad('gold/harvest', 14) + 'gold per cell-min');
/** The old loot shop (removed in step S1), kept only as a reference ceiling: one customer every 60 s * 100 / (100 + appeal). */
const CUSTOMERS_PER_HOUR = (appeal: number): number => 3600 / (60 * (100 / (100 + appeal)));
for (const crop of CROP_TYPES) {
  if (crop.seedPrice === null) continue;
  const grow = SEED_GROW_MS[crop.rank] / 60_000;
  const y = harvestYield(crop.rank);
  const gold = y * crop.baseValue - crop.seedPrice * (1 - SEED_BACK_CHANCE);
  const perMin = gold / grow;
  console.log(pad(crop.id, 10) + pad(crop.seedPrice, 11) + pad(grow + ' min', 8) + pad(f1(y), 7) + pad(crop.baseValue, 7) + pad(f1(gold), 14) + f1(perMin));
}

console.log('\n=== BG9 6. Splicing: time, cost and value of each result (fastest way from starter seeds) ===');
const ch = chains();
const rate1 = bestCropGoldPerCellMinute();
console.log(pad('result', 24) + pad('rank', 11) + pad('wall clock', 12) + pad('seed gold', 11) + pad('cell-min', 10) + pad('worth (gold)', 14) + `worth per cell-min (a plain crop cell makes ${f1(rate1)})`);
const results = [...new Set(SPLICE_RECIPES.map((x) => x.result))];
for (const id of results) {
  const c = ch.get(id)!;
  const worth = seedProductValue(id);
  console.log(pad(id, 24) + pad(RANK_NAMES[seedRank(id)], 11) + (c.cellMs === 0 ? pad('(starter)', 12) + pad(c.gold, 11) + pad('-', 10) + pad(worth, 14) + 'comes from a pack or a drop' : pad(hr(c.ms / 3_600_000), 12) + pad(c.gold, 11) + pad(f1(c.cellMs / 60_000), 10) + pad(worth, 14) + f1(worth / (c.cellMs / 60_000))));
}
console.log('Wall clock = branches planted in parallel in their own cells; a splice cell takes the longer seed time + SPLICE_BONUS_MS. Value per cell-min must stay under a plain crop cell, else a chain makes value from nothing.');
console.log('Time by result rank (fastest result of each rank):' + (['common', 'rare', 'ultra_rare', 'legendary'] as const).map((rk) => { const ids = results.filter((i) => seedRank(i) === rk); return ids.length ? ` ${RANK_NAMES[rk]} ${hr(Math.min(...ids.map((i) => ch.get(i)!.ms)) / 3_600_000)}-${hr(Math.max(...ids.map((i) => ch.get(i)!.ms)) / 3_600_000)}` : ''; }).join(';'));

console.log('\n=== SG2. The general splice rule: every pair (special and general), chain cost and gems (the gate is balance.test.ts, group SG2) ===');
{
  const all = allRecipes();
  const gen = all.filter((x) => !x.special).length;
  const chs = chains();
  const rate = bestCropGoldPerCellMinute();
  const sold = new Map<string, number>(); // nothing is sold since 18 Nov: the 'sold back' column shows 0
  const rows = spliceGemRows().sort((p, q) => chs.get(p.seed)!.gold - chs.get(q.seed)!.gold || chs.get(p.seed)!.cellMs - chs.get(q.seed)!.cellMs);
  console.log(`${all.length} pairs make something (${all.length - gen} special, ${gen} by the general rule), ${rows.length} distinct non-starter results. A plain crop cell makes ${f1(rate)} gold per cell-min.`);
  const show = (label: string, list: typeof rows): void => {
    console.log(label);
    console.log(pad('result', 24) + pad('rank', 11) + pad('wall clock', 12) + pad('seed gold', 11) + pad('cell-min', 10) + pad('worth', 8) + pad('worth/cell-min', 16) + pad('sold back', 11) + pad('gems/harvest', 14) + 'gems per cell-min');
    for (const r of list) {
      const c = chs.get(r.seed)!;
      console.log(pad(r.seed, 24) + pad(RANK_NAMES[seedRank(r.seed)], 11) + pad(hr(c.ms / 3_600_000), 12) + pad(c.gold, 11) + pad(f1(c.cellMs / MINUTE), 10) + pad(seedProductValue(r.seed), 8) + pad(f1(seedProductValue(r.seed) / (c.cellMs / MINUTE)), 16) + pad(sold.get(r.seed) ?? 0, 11) + pad(r.gems.toFixed(2), 14) + r.perCellMin.toFixed(3));
    }
  };
  show('The 10 cheapest results (by starter-seed gold):', rows.slice(0, 10));
  show('The 10 most expensive results:', rows.slice(-10));
  const cap = bestHarvestGemsPerCellMinute();
  console.log(`Gem rate: the best plain harvest gives ${cap.toFixed(3)} gems per cell-min; the splice cap is x${SPLICE_GEM_CAP} = ${(cap * SPLICE_GEM_CAP).toFixed(3)}; the best splice chain gives ${Math.max(...rows.map((r) => r.perCellMin)).toFixed(3)}.`);
  const loops = cheapestSpliceCycle(4);
  console.log(`Cycles (depth 4): ${loops.length} seeds can be had back by a loop; the cheapest loop costs ${loops.length ? f1(Math.min(...loops.map((l) => l.cost))) : '-'} gold-equivalent (must stay above 0).`);
}
console.log('\n=== K1. The tavern kitchen: dishes per hour per stove and gold per dish through the menu ===');
const AVG_GROUP = GUEST_GROUP_WEIGHTS.reduce((sum, w, i) => sum + w * (i + 1), 0) / GUEST_GROUP_WEIGHTS.reduce((a, b) => a + b, 0);
const GUESTS_PER_HOUR = (appeal: number): number => (3_600_000 / (GUEST_BASE_INTERVAL_MS * (100 / (100 + appeal)))) * AVG_GROUP;
console.log(pad('dish', 16) + pad('rank', 11) + pad('cook', 8) + pad('crops/dish', 12) + pad('crop gold', 11) + pad('menu price', 12) + pad('gold/dish', 11) + pad('dishes/h/stove', 16) + pad('(visit every 10 min)', 21) + 'gold/h/stove');
for (const f of FOOD_TYPES) {
  const batch = STOVE_BATCH_MAX;
  const cropsPerDish = Object.values(f.inputs).reduce((a, n) => a + (n ?? 0), 0);
  const cropGold = Object.entries(f.inputs).reduce((a, [id, n]) => a + (n ?? 0) * getMaterialType(id as MaterialId).baseValue, 0);
  const perHourBusy = (batch * 3_600_000) / cookMs(f);
  // A player who looks in every 10 minutes: a batch takes max(cook time, the next visit).
  const perHourVisits = batch * (60 / Math.max(10, cookMs(f) / 60_000));
  console.log(
    pad(f.id, 16) + pad(RANK_NAMES[f.rank], 11) + pad(`${cookMs(f) / 1000} s`, 8) + pad(cropsPerDish, 12) + pad(cropGold, 11) + pad(f.baseValue, 12) + pad(f.baseValue - cropGold, 11) + pad(f1(perHourBusy), 16) + pad(f1(perHourVisits), 21) + f1(perHourVisits * (f.baseValue - cropGold)),
  );
}
console.log(`Crops are the real limit, not the stove: one stove can cook ${STOVE_BATCH_MAX} dishes every ${cookMs(FOOD_TYPES[0]!) / 1000} s, but a harvest of a common crop takes ${SEED_GROW_MS.common / 60_000} min. Guests ask for about ${GUESTS_PER_HOUR(0).toFixed(0)} items/h at appeal 0 and ${GUESTS_PER_HOUR(100).toFixed(0)}/h at appeal 100 (a group is ${AVG_GROUP.toFixed(2)} guests on average), so more than ${Math.ceil(GUESTS_PER_HOUR(100) / ((60 / 10) * STOVE_BATCH_MAX))} stove(s) visited every 10 min cannot sell their dishes through the menu alone.`);

console.log('\n=== 9t C. Tavern income per hour (guests by appeal, seats, menu prices, brewing and cooking output) next to the old shop ===');
// The old shop: one customer every 60 s * 100 / (100 + appeal), each buying one item of about SHOP_SALE gold (the figure the till line above uses).
const SHOP_SALE = 22;
const GOLD_PER_GEM_NOTE = 'gems: see BG9 1 (the tavern pays gold only; no new gem source)';
// A guest holds a seat: the pause before the order, the player's walk to the bar and the table (about SERVE_S), the meal, and the walk out.
const SERVE_S = 15;
const STAY_S = (GUEST_ORDER_AFTER_MIN_MS + GUEST_ORDER_AFTER_MAX_MS) / 2000 + SERVE_S + (GUEST_EAT_MIN_MS + GUEST_EAT_MAX_MS) / 2000 + 5;
const seatCap = (seats: number): number => (seats * 3600) / STAY_S;
const mugsPerHour = (d: (typeof DRINK_TYPES)[number], barrels: number): number => barrels * d.mugs * (60 / Math.max(10, d.minutes));
const cropCost = (inputs: Partial<Record<MaterialId, number>>): number => Object.entries(inputs).reduce((a, [id, n]) => a + (n ?? 0) * getMaterialType(id as MaterialId).baseValue, 0);
// Gold per mug at the default menu price (baseValue; the tip is a share of it) and the net after the crops that went into it.
console.log(pad('drink', 16) + pad('rank', 9) + pad('brew', 9) + pad('mugs', 6) + pad('price', 7) + pad('tip', 6) + pad('crop gold/mug', 15) + pad('net gold/mug', 14) + pad('mugs/h/barrel', 15) + 'net gold/h/barrel (visit every 10 min)');
for (const d of DRINK_TYPES) {
  const tip = d.baseValue * d.tip;
  const perMug = cropCost(d.inputs) / d.mugs;
  console.log(pad(d.id, 16) + pad(RANK_NAMES[d.rank], 9) + pad(`${d.minutes} min`, 9) + pad(d.mugs, 6) + pad(d.baseValue, 7) + pad(f1(tip), 6) + pad(f1(perMug), 15) + pad(f1(d.baseValue + tip - perMug), 14) + pad(f1(mugsPerHour(d, 1)), 15) + f1(mugsPerHour(d, 1) * (d.baseValue + tip - perMug)));
}
const avgMug = DRINK_TYPES.reduce((a, d) => a + d.baseValue + d.baseValue * d.tip, 0) / DRINK_TYPES.length;
const rootAle = DRINK_TYPES[0]!;
console.log(`\nA guest holds a seat about ${STAY_S.toFixed(0)} s (order pause, the carry, the meal, the walk out) so a seat serves at most ${seatCap(1).toFixed(0)} guests/h.`);
console.log('Gold per hour = the smallest of: guests who arrive, guests the seats hold, mugs the barrels brew (every drink on the menu at its baseValue; the glowcap tip is counted). "x old shop" = tavern gold / (shop customers/h * ' + SHOP_SALE + ' gold).');
console.log(pad('appeal', 8) + pad('guests/h', 10) + pad('seats', 7) + pad('barrels', 9) + pad('menu', 10) + pad('seat cap', 10) + pad('mug supply', 12) + pad('sold/h', 8) + pad('gold/h', 9) + pad('old shop', 10) + pad('x old shop', 12) + 'limit');
for (const appeal of [0, 30, 60, 100]) {
  for (const [seats, barrelsN, menu, price] of [[2, 1, 'root ale', rootAle.baseValue], [2, 1, 'mixed', avgMug], [6, 2, 'mixed', avgMug], [10, 4, 'mixed', avgMug]] as const) {
    const arrive = GUESTS_PER_HOUR(appeal);
    const cap = seatCap(seats);
    const mugAvg = menu === 'root ale' ? mugsPerHour(rootAle, barrelsN) : (DRINK_TYPES.reduce((a, d) => a + mugsPerHour(d, 1), 0) / DRINK_TYPES.length) * barrelsN;
    const sold = Math.min(arrive, cap, mugAvg);
    const limit = sold === mugAvg ? 'brewing' : sold === cap ? 'seats' : 'guests';
    const gold = sold * price;
    const shop = CUSTOMERS_PER_HOUR(appeal) * SHOP_SALE;
    console.log(pad(appeal, 8) + pad(f1(arrive), 10) + pad(seats, 7) + pad(barrelsN, 9) + pad(menu, 10) + pad(f1(cap), 10) + pad(f1(mugAvg), 12) + pad(f1(sold), 8) + pad(f1(gold), 9) + pad(f1(shop), 10) + pad(`${(gold / shop).toFixed(2)}x`, 12) + limit);
  }
}
// Dishes from the stove (K1) go on the same menu: one stove visited every 10 min makes up to STOVE_BATCH_MAX * 6 dishes/h; each is worth its baseValue.
const avgDish = FOOD_TYPES.reduce((a, f) => a + f.baseValue, 0) / FOOD_TYPES.length;
console.log(`\nOne stove visited every 10 min adds up to ${STOVE_BATCH_MAX * 6} dishes/h worth ${f1(avgDish)} gold each on average (${f1(STOVE_BATCH_MAX * 6 * avgDish)} gold/h if guests ordered them all; dishes are off the menu until the player switches them on).`);
console.log("REPORT (S3): the new start is tuned in section S3 below (7 mugs per 8-minute brew, an early dish, 3 seats); the old 0.5x to 2x of the old shop target is retired with the shop.");
console.log(GOLD_PER_GEM_NOTE + '.');

console.log('\n=== LEARNING RECIPES. The tavern hour (level 3 setup) with only the recipes learned so far (recipes.ts; lowest and highest of the page choices) ===');
setRecipesOn(true);
const fullMenu = guestGoldPerHour('level3').gold;
for (const m of LEARNING_MOMENTS) {
  const golds = [0, 1, 2].map((pick) => guestGoldPerHour('level3', 0, 0, undefined, undefined, 1, 0, { recipes: knownAfter(m, pick) }).gold);
  console.log(`${pad(`${m.min} min`, 9)}${pad(`${knownAfter(m).length} recipes`, 13)}${f1(Math.min(...golds))} to ${f1(Math.max(...golds))} gems/h (all ${RECIPE_PAGES.length} recipes: ${f1(fullMenu)})`);
}
setRecipesOn();
console.log(`Switch off (now): ${STAGES.map((s) => `${s} ${f1(guestGoldPerHour(s).gold)}`).join(', ')}; the first hour ${f1(firstHourGold(60).gold)}.`);
setRecipesOn(true);
console.log(`Switch on, everything learned: ${STAGES.map((s) => `${s} ${f1(guestGoldPerHour(s).gold)}`).join(', ')}.`);
setRecipesOn();

console.log('\n=== S2. The trader is gone (owner 18 Nov): nothing is sold for gold. Gold comes from tavern guests (drinks, dishes, tips) and dungeon run gold; crops, ore, fish, wood and spare clothes stay in the bag (player trading comes later). ===');

console.log('\n=== S3. Gold per hour by SOURCE (tavern guests and dungeon run gold) and gems per hour by source ===');
for (const stage of STAGES) {
  const t = tavernSetup(stage);
  const g = goldShares(stage, seededRng(11));
  console.log(`\n-- ${STAGE_NAMES[stage]}: tavern ${t.seats} seats (guest limit ${guestStageCap(stage)}), ${t.barrels} barrel(s), ${t.dishesPerHour} dishes/h, appeal ${t.appeal}; the player is at the bar ${Math.round(TAVERN_ATTENTION_BY_STAGE[stage] * 100)}% of a mixed hour --`);
  console.log(pad('gold source', 50) + pad('focused gold/h', 16) + pad('mixed gold/h', 14) + 'share of the mixed hour (target ' + TARGETS.minGoldShare * 100 + '% to ' + TARGETS.maxGoldShare * 100 + '%)');
  for (const r of goldBySource(stage, seededRng(11))) console.log(pad(r.label, 50) + pad(f1(r.focused), 16) + pad(f1(r.mixed), 14) + `${Math.round((r.mixed / g.total) * 100)}%`);
  console.log(pad('MIXED HOUR TOTAL', 50) + pad('', 16) + f1(g.total) + `   (guests limited by ${guestGoldPerHour(stage).limit}; run gold counts the keys: ${f1(runGoldPerHour(stage, seededRng(11)))}/h focused after them)`);
  const gems = mixedBySource(stage);
  const gt = mixedGemsPerHour(stage);
  console.log(`  gems per hour by source (mixed, ${f1(gt)} in all): ` + [...gems].sort((x, y) => y[1] - x[1]).map(([k, v]) => `${k} ${f1(v)} (${Math.round((v / gt) * 100)}%)`).join(', ') + `; the tavern tip alone is ${tavernTipGemsPerHour(stage).toFixed(2)}/h`);
}
console.log('\n=== S3. The first hour of a new game (the player visits the barrel every 10 min; first visit at minute 2; an early dish batch of 2 every 20 min) ===');
console.log(pad('minutes', 9) + pad('guests came', 13) + pad('mugs', 7) + pad('dishes', 8) + 'tavern gold');
for (const m of [5, 10, 20, 30, 45, 60]) {
  const x = firstHourGold(m);
  console.log(pad(m, 9) + pad(f1(x.guests), 13) + pad(x.mugs, 7) + pad(x.dishes, 8) + f1(x.gold));
}
console.log(`Target: first 30 min ${TARGETS.firstHalfHourGold.min} to ${TARGETS.firstHalfHourGold.max} gold, first hour ${TARGETS.firstHourGold.min} to ${TARGETS.firstHourGold.max} gold (plus 100 start gold and a few dozen from the first dungeon run).`);

console.log('\n=== T1. Taps, the pour step and prep tables ===');
console.log(`A tap holds ${TAP_CAP} mugs of one drink, a stand has ${TAP_SLOTS} taps, a pour takes ${POUR_MS} ms. The start ale (7 mugs) is loaded on the first tap, the barrel is idle.`);
console.log(pad('stage', 9) + pad('pours/h', 10) + pad('mugs per tap', 14) + pad('a full tap lasts (min)', 24) + 'two taps last (min)');
for (const stage of STAGES) {
  console.log(pad(stage, 9) + pad(f1(poursPerHour(stage)), 10) + pad(TAP_CAP, 14) + pad(f1(tapLastsMin(stage, 1)), 24) + f1(tapLastsMin(stage, 2)));
}
console.log('Dishes per batch with prep tables (a prep table in the kitchen zone, next to the stove, +' + PREP_BONUS.perTable + ' each, at most +' + PREP_BONUS.max + '):');
console.log(pad('prep tables', 13) + pad('dishes / batch of 4', 22) + pad('x dishes', 10) + 'guest gold/h new / level 3 / level 8');
for (const n of [0, 1, 2, 3]) {
  const b = Math.min(n, PREP_BONUS.max);
  console.log(pad(n, 13) + pad(dishesPerBatch(b), 22) + pad((dishesPerBatch(b) / STOVE_BATCH_MAX).toFixed(2), 10) + STAGES.map((st) => f1(guestGoldPerHour(st, b).gold)).join(' / '));
}
// TF-9: bar guests (BAR_SHARE_ASSUMED of the guests stand at the bar: a shorter stay, drinks only, a speed tip). Pass --bar-share=0.4 to try another share.
const barArg = process.argv.find((a) => a.startsWith('--bar-share='));
const barShare = barArg ? Number(barArg.split('=')[1]) : BAR_SHARE_ASSUMED;
console.log(`
TF-9 BAR GUESTS (${Math.round(barShare * 100)}% of guests at the bar, flag BAR_GUESTS_ENABLED=${BAR_GUESTS_ENABLED}): guest gold/h new / level 3 / level 8 = ` + STAGES.map((st) => `${f1(guestGoldPerHour(st, 0, 0).gold)} -> ${f1(guestGoldPerHour(st, 0, barShare).gold)}`).join(' / ') + '; guest share of the mixed hour (best kitchen) ' + STAGES.map((st) => { const r = goldBySource(st, seededRng(11), PREP_BONUS.max, barShare); const t = r.reduce((a, x) => a + x.mixed, 0); return `${st} ${Math.round((r[0]!.mixed / t) * 100)}%`; }).join(', ') + ` (cap ${Math.round(BALANCE_TARGETS.maxGoldShareBestKitchen * 100)}%).`);
// K1 slices 1 + 2: the house bonus (menu variety + seat comfort, capped at a fifth of the price). Typical raw = HOUSE_BONUS_ASSUMED, best = HOUSE_BONUS_BEST.
console.log(`K1 HOUSE BONUS (variety + seat, typical raw ${STAGES.map((st) => HOUSE_BONUS_ASSUMED[st]).join(' / ')}, best ${HOUSE_BONUS_BEST}): focused guest gems/h none -> typical -> best = ` + STAGES.map((st) => `${f1(guestGoldPerHour(st, 0, 0, 0).gold)} -> ${f1(guestGoldPerHour(st).gold)} -> ${f1(guestGoldPerHour(st, 0, 0, HOUSE_BONUS_BEST).gold)}`).join(' / ') + '; wallet guest share typical / best ' + STAGES.map((st) => `${Math.round(walletBiggestShare(st).share * 1000) / 10}% / ${Math.round(walletBiggestShare(st, HOUSE_BONUS_BEST).share * 1000) / 10}%`).join(', ') + ` (gate ${BALANCE_TARGETS.maxWalletSourceShare * 100}%).`);
// K1 slices 5 + 6: cravings (a third of sales craved, +15%) are inside the guest numbers above; the commission board's worst case = the whole day cap in one mixed hour.
console.log('K1 COMMISSIONS worst case (day cap in one mixed hour, as guest money; typical / best house bonus): ' + STAGES.map((st) => { const a = commissionWorstShare(st); const b = commissionWorstShare(st, HOUSE_BONUS_BEST); return st + ' cap ' + a.cap + ': ' + Math.round(a.share * 1000) / 10 + '% / ' + Math.round(b.share * 1000) / 10 + '%'; }).join(', ') + ' (gate ' + BALANCE_TARGETS.maxWalletSourceShare * 100 + '%).');
console.log('Gold shares with the best kitchen (mixed hour, guests / dungeon): ' + STAGES.map((st) => { const r = goldBySource(st, seededRng(11), PREP_BONUS.max); const t = r.reduce((a, x) => a + x.mixed, 0); return `${st} ` + r.map((x) => `${Math.round((x.mixed / t) * 100)}%`).join('/'); }).join(', ') + ` (cap ${Math.round(BALANCE_TARGETS.maxGoldShareBestKitchen * 100)}% with prep tables, ${Math.round(BALANCE_TARGETS.maxGoldShare * 100)}% without).`);

console.log('\n=== K2. Ripening: gold per mug fresh / aged / vintage (RIPEN ' + RIPEN.map((r) => r.tier + ' x' + r.valueMult).join(', ') + '), the wait, the casks ===');
console.log(pad('drink', 16) + pad('fresh', 8) + pad('aged', 8) + pad('vintage', 9) + pad('aged x', 8) + pad('vint. x', 9) + pad('aged after', 12) + pad('vintage after', 15) + 'gold/h of a cask slot (mugs sit in it): aged / vintage, over fresh brewed and sold at once');
for (const d of DRINK_TYPES) {
  const gold = (id: string): number => { const x = TIER_DRINK_TYPES.find((y) => y.id === id) ?? d; return x.baseValue * (1 + x.tip); };
  const f = d.baseValue * (1 + d.tip);
  const a = gold(d.id + '_aged');
  const v = gold(d.id + '_vintage');
  const m = RIPEN_AFTER_MIN[d.rank];
  // Per hour a cask slot holds one brew of mugs: gold gained over fresh per slot-hour while it ripens to that tier.
  console.log(pad(d.id, 16) + pad(f1(f), 8) + pad(f1(a), 8) + pad(f1(v), 9) + pad('x' + (a / f).toFixed(2), 8) + pad('x' + (v / f).toFixed(2), 9) + pad(m.aged + ' min', 12) + pad(m.vintage + ' min', 15) + f1(((a - f) * d.mugs * 60) / m.aged) + ' / ' + f1(((v - f) * d.mugs * 60) / m.vintage));
}
console.log(`A keg rack has ${CASK_SLOTS} slots; ${Math.round(TASTE_AGED_CHANCE * 100)}% of guests have a taste for aged drinks (they take an aged one when a tap has it; the rest pick any drink). Targets: aged x1.4 to x1.7, vintage x2.5 to x3 of fresh (both met above: the ripening price comes with the wait).`);
console.log('NOTE for balance: if EVERY mug of a barrel were aged the drink gold would rise by x1.6 (x3 vintage); the S3/T1 tables above assume fresh mugs. A rack ties up mugs for 30 min to 8 h, so it is a way to trade waiting for gold, not a free source; guests order about 150 items per hour at appeal 10, a barrel makes about 52 root ale mugs per hour.');

// SK-2 (docs/PLAN-SKILLTREE.md 2.1, 2.2): xp per hour by source and the hours to each level (levels.json, cap 100).
console.log('\n=== XP. Xp per hour by source (focused / mixed) and the level pace ===');
console.log(pad('stage', 22) + xpBySource('new').map((r) => pad(r.id, 14)).join('') + pad('mixed xp/h', 12) + pad('target', 8) + 'biggest share');
for (const s of XP_STAGES) {
  const rows = xpBySource(s);
  const big = biggestXpShare(s);
  console.log(pad(XP_STAGE_NAMES[s], 22) + rows.map((r) => pad(`${f1(r.focused)}/${f1(r.mixed)}`, 14)).join('') + pad(f1(mixedXpPerHour(s)), 12) + pad(XP_HOUR_TARGET[s], 8) + `${big.id} ${Math.round(big.share * 100)}% (cap ${Math.round(BALANCE_TARGETS.maxSourceShare * 100)}%)`);
}
console.log('Hours of mixed play to a level: ' + [2, 3, 5, 8, 12, 15, 20, 25, 30, 40, 50, 60, 75, 100].map((l) => `${l}: ${hoursToLevel(l, LEVEL_TOTAL_XP).toFixed(1)} h`).join(', '));

// MINE CAVES slice 3: the cave floors against the old dig mine (seeded greedy bot, bare pickaxe; full table: npx tsx tools/simulate-mine-caves.ts).
{
  const c = caveVsDig();
  console.log(`\n=== MINE CAVES. Focused mine hour, bot (${CAVE_GATE_SEEDS.length} seeds x ${CAVE_GATE_MS / 60_000} min), cave vs old dig at steady 60% ore drop chance (layout gate only) ===`);
  console.log(`cave: ore ${f1(c.cave.orePerHour)}/h, gem drops ${f1(c.cave.gemDropsPerHour)}/h, rocks ${f1(c.cave.rocksPerHour)}/h, xp ${f1(c.cave.xpPerHour)}/h, depths ${f1(c.cave.depthsPerHour)}/h`);
  console.log(`old dig: ore ${f1(c.dig.orePerHour)}/h, gem drops ${f1(c.dig.gemDropsPerHour)}/h, rocks ${f1(c.dig.rocksPerHour)}/h, xp ${f1(c.dig.xpPerHour)}/h, depths ${f1(c.dig.depthsPerHour)}/h`);
  console.log(`cave / dig: ore x${c.ore.toFixed(2)}, gem drops x${c.gemDrops.toFixed(2)}, xp x${c.xp.toFixed(2)} (gate: ore and gem drops within +-15%)`);
}

// EC3 + EC4 (ECONOMY block): the 3D loops and every faucet added since ECON-1, worst cases next to the gate limits (balanceFaucets.ts; gates in balanceFaucets.test.ts).
{
  const F = await import('../shared/src/balanceFaucets.ts');
  const { realmStartYield } = await import('../shared/src/balanceRealm.ts');
  const { fishPerHour } = await import('../shared/src/balancePond.ts');
  const pct = (x: number): string => `${Math.round(x * 1000) / 10}%`;
  console.log('\n=== EC3/EC4. Faucets of the 3D game: typical, worst case and the gate (OK / OVER) ===');
  const ok = (v: number, max: number): string => (v <= max ? 'OK' : 'OVER');
  console.log(pad('stage', 9) + pad('wallet/h', 10) + pad('ceiling', 9) + pad('worst hour', 12) + pad('limit', 8) + pad('regular worst', 15) + pad('night extra', 13) + pad('commission/day', 16) + pad('crypt model->r2', 16) + 'crypt r2 share');
  for (const s of STAGES) {
    const w = F.worstHour(s);
    const c = F.cryptRound2Mixed(s);
    const n = F.nightGuestGems(s);
    const lim = F.gemsHourCeiling(s) * F.WORST_HOUR_MULT;
    console.log(
      pad(s, 9) + pad(f1(walletGemsPerHour(s)), 10) + pad(f1(F.gemsHourCeiling(s)), 9) + pad(`${f1(w.total)} ${ok(w.total, lim)}`, 12) + pad(f1(lim), 8) + pad(pct(F.regularsWorstShare(s)), 15) +
        pad(`${f1(n.extra)} (${n.limit})`, 13) + pad(pct(F.commissionDayShare(s)), 16) + pad(`${f1(c.round1)} -> ${f1(c.round2)}`, 16) + pct(F.cryptRound2Share(s)),
    );
    console.log('  worst hour parts: ' + Object.entries(w.parts).map(([k, v]) => `${k} ${f1(v)}`).join(', '));
  }
  const claw = F.clawPileValue(true);
  console.log(`Claw: a day's pile = ${F.clawPileValue(false).prizes} prizes worth ${F.clawPileValue(false).mean} (special ${claw.prizes} worth ${claw.mean}) in item value, decor only, never gems; tries/day at most ${F.clawTriesPerDayMax()} (the pile is the limit); gate ${pct(F.DAILY_FAUCET_SHARE_MAX)} of one mixed hour = ${STAGES.map((s) => f1(walletGemsPerHour(s) * F.DAILY_FAUCET_SHARE_MAX)).join(' / ')}.`);
  console.log(`On the house: at most ${F.treatRenownPerNight()} renown a night (${f1(F.nightsPerHourMax())} nights/h max), never gems. Night arrivals x${F.nightArrivalMult().toFixed(2)} over back-to-back nights; no extra money while the supply is the limit.`);
  const rd = F.realmDigRate();
  const ry = realmStartYield(1);
  const pc = F.realmPlantCapHarvestGems();
  console.log(`Realm: digging the whole start land = ${ry.cells} cells in ${f1(rd.minutes)} min, ${rd.gemsPerHour} gems, ${Math.round(ry.itemValue)} item value (${Math.round(rd.itemValuePerHour)}/h; items only, nothing sells; NOTE for trading EC7). Plant cap ceiling: ${pc.harvestsPerHour} harvests/h = ${Math.round(pc.gemsPerHour)} gems/h at ${pc.punchesPerSecond} punch/s, but every harvest costs more seed than it pays: ` + F.harvestGemsPerSeedCost().map((r) => `${r.crop} ${r.gems.toFixed(2)}/${r.seedCost.toFixed(1)}`).join(', ') + '.');
  console.log(`Pond (realm W6) ${f1(fishPerHour('pond'))} fish/h vs lake ${f1(fishPerHour('lake'))} fish/h (gate: pond under lake).`);
  const sinks = F.oneOffSinks();
  console.log(`Sinks (one-off): catalog ${sinks.catalog} + styles ${sinks.styles} + rooms ${sinks.rooms} + cellar ${sinks.cellar} = ${sinks.total} gems; repeatable: ${PACK_TYPES.length} packs, keys, fees.`);
  console.log(pad('stage', 9) + pad('income/h', 10) + pad('hours in stage', 16) + pad('income in stage', 17) + `sink hours (gate >= ${F.SINK_HOURS_MIN})`);
  for (const s of STAGES) {
    const x = F.faucetSink(s);
    console.log(pad(s, 9) + pad(f1(x.perHour), 10) + pad(f1(x.stageHours), 16) + pad(f1(x.stageIncome), 17) + f1(x.sinkHours));
  }
  console.log(`Income to level 12: ${f1(F.incomeToLevel12())} of ${sinks.total} one-off sink gems. Not modelled yet (EC4 left): the peddler (3.33, not built), trade bots for the EC8 price brake.`);
}
// FV20 FARM GATES (docs/PLAN-FARM-REVIVAL-4DEC.md): the farm payoff rows on the OWNER OPEN placeholders of config/farmCare.ts (every slice is off).
{
  const B = await import('../shared/src/balanceFarm.ts');
  const C = await import('../shared/src/config.ts');
  const f2 = (x: number): string => x.toFixed(2);
  console.log('\n=== FARM (FV20). Farm payoffs: items, quality, renown, never more gems per hour (flags: water ' + C.WATERING_ENABLED + ', quality ' + C.QUALITY_ENABLED + ', giants ' + C.GIANT_ENABLED + ', orders ' + C.FARM_ORDER_ENABLED + ') ===');
  const w = B.waterGainRows();
  console.log(`waterGain (x${C.WATER_GROW_MULT} per stage, 2 waterings): items per cell-hour x${f2(Math.max(...w.map((r) => r.water)))} (gate ${C.WATER_VALUE_GAIN_MAX}), with a companion x${f2(Math.max(...w.map((r) => r.care)))} (gate ${C.FARM_CARE_GAIN_MAX}).`);
  const t = B.waterGemsCeiling('turnip_seed', C.REALM_PLANT_CAP);
  const tg = B.waterGemsCeiling('turnip_seed', C.REALM_PLANT_CAP, true);
  console.log(`Turnip plant cap ${C.REALM_PLANT_CAP}, worst-case harvest gems/h: plain ${Math.round(t.plain)}, best watering ${Math.round(t.best)} (watered harvests pay ${C.WATER_HARVEST_GEMS ? 'gems' : 'no gems'}); if they paid gems: ${Math.round(tg.best)} (+${Math.round((tg.best / tg.plain - 1) * 100)}%, ${tg.bestX} cells watered).`);
  const q = B.qualityValue();
  const qp = B.qualityValue({ silver: 1, gold: 2 });
  console.log(`qualityValue: silver ${q.silver} / gold ${q.gold} a harvest, ${f2(q.renownPerHarvest)} renown a harvest, 0 harvest gems, sale lift ${q.saleLift}; the plan's +1 / +2 house bonus would lift ${qp.lifted} menu items by up to ${qp.saleLift} gems a sale.`);
  console.log('giantYield: ' + B.giantYield().map((g) => `${g.seed} ${g.giantItems} vs ${g.plainItems} items (x${f2(g.ratio)}, gate ${C.GIANT_YIELD_GAIN_MAX})`).join(', ') + ', 0 gems on top of the nine plants.');
  const o = B.farmOrderValue(1);
  console.log(`farmOrderValue: ${o.gemsPerDay} gems a day (commission cap ${o.commissionCap}), crops in ${o.cropValueIn} value vs seeds out ${o.seedValueOut}, ${o.renownPerWeek} renown a week.`);
}
// SURPRISE LADDER V1 (vault 03 Ontwerp/Verrassingsladder.md section 7): containers per hour per source, value per hour, hours to the first top piece.
{
  const S = await import('../shared/src/balanceSurprise.ts');
  const C = await import('../shared/src/config/surprise.ts');
  const f1s = (x: number): string => (Number.isFinite(x) ? x.toFixed(1) : 'never');
  console.log('\n=== SURPRISE LADDER (V1; enabled ' + C.SURPRISES_ENABLED + '; 0 gems, 0 gold; gates: <= ' + C.SURPRISE_GATES.maxPerMixedHour + ' a mixed hour, value <= ' + C.SURPRISE_GATES.maxValueShare * 100 + '% of the gem-hour, <= ' + C.SURPRISE_GATES.maxPerFocusedHour + ' a focused hour) ===');
  console.log('Value of one container bronze / silver / gold / diamond (guide ' + C.SURPRISE_TIERS.map((t) => C.SURPRISE_VALUE_GUIDE[t]).join(' / ') + '): ' + (['tavern', 'fish', 'mine', 'crypt', 'farm', 'realm'] as const).map((m) => m + ' ' + C.SURPRISE_TIERS.map((t) => Math.round(S.containerValue(m, t))).join('/')).join(', '));
  for (const st of ['new', 'level3', 'level8'] as const) {
    const h = S.surpriseMixedHour(st);
    const fin = S.finiteDayValue(st);
    console.log(`${st}: mixed hour ${h.containers.toFixed(2)} containers, value ${Math.round(h.value)} (${(h.valueShare * 100).toFixed(1)}% of ${Math.round(h.gemHour)} gems/h); buried chests ${fin.minutes.toFixed(1)} min a day`);
    console.log('  per source (focused / mixed per hour, value each): ' + S.sourceRows(st).map((r) => `${r.id} ${r.focused.toFixed(2)} / ${r.mixed.toFixed(2)}, ${Math.round(r.value)}`).join('; '));
    console.log('  focused hours to the first gold top piece: ' + [...S.hoursToTopPiece(st)].map(([m, x]) => `${m} ${f1s(x)}`).join(', '));
  }
  console.log('Splice milestone chests, lifetime (finite, not a daily source): ' + S.SPLICE_LIFETIME_COUNTS.map((n) => { const x = S.spliceLifetime(n); return `${n} splices = ${x.chests} chests (${x.silver} silver, ${x.gold} gold), value ${Math.round(x.value)}`; }).join('; '));
  const bad = S.surpriseGateFailures();
  console.log(bad.length ? 'GATES OVER: ' + bad.join('; ') : 'All ladder gates hold.');
}
// THE FISHMONGER (29 Dec): what a cast brings per rod and bait.
{
  const { fishMarketReport } = await import('../shared/src/balanceFishMarket.ts');
  console.log('\n' + fishMarketReport().join('\n'));
}
