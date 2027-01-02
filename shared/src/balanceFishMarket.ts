// THE FISHMONGER'S MONEY (owner 29 Dec 2026: 'you buy bait, you fish, you buy new bait and you have a profit'): what a cast brings per bait and per
// rod, on the real tables. Exact sums over ranks, kinds and lengths; only the landing chance comes from the bot of fishingSim.ts. Printed by
// tools/simulate-economy.ts, held by balanceFishMarket.test.ts. Drops at the catch and the sale count together (balance.ts gemsPerEvent).
import { FISH_REEL, FISH_REEL_FULL, FISH_REEL_START, FISH_BITE_MS, RANK_WEIGHTS } from './config.ts';
import { FISH_MODEL_CAST_MS, meanBiteWaitMs } from './balancePond.ts';
import { castLean, catchesOfRank } from './fishing.ts';
import { DROWNED_STAR_CHANCE, MERROW_SCALE_CHANCE } from './config/fishFinds.ts';
import { fishWear, getFishTrade } from './fishTrade.ts';
import { baitMult, baitPool, baitPull } from './fishBait.ts';
import { fishPrice, fishSizeOf, SHOP_BAITS } from './fishMarket.ts';
import { botWinRate, FISH_BOTS } from './fishingSim.ts';
import type { CatchType } from './fish.ts';
import { ownedRod } from './gear.ts';
import { RANKS } from './ranks.ts';
import type { GearId, Rank } from './types.ts';

/** The chance of every length of a kind, cm by cm (the closed form of fishing.ts rollCm). */
export function lengthOdds(f: CatchType, lean = 0): { cm: number; p: number }[] {
  const lo = f.minCm ?? 10;
  const n = (f.maxCm ?? 30) - lo + 1;
  return Array.from({ length: n }, (_, i) => ({ cm: lo + i, p: ((i + 1) / n) ** (1 + lean) - (i / n) ** (1 + lean) }));
}
/** What a caught fish of this kind sells for on average. */
export const meanPrice = (f: CatchType, lean = 0): number => (f.kind === 'fish' ? lengthOdds(f, lean).reduce((a, x) => a + x.p * fishPrice(f.id, fishSizeOf(f, x.cm)), 0) : 0);

const poolMean = (pool: readonly CatchType[], lean: number): number => {
  const w = pool.reduce((a, c) => a + c.weight, 0);
  return w > 0 ? pool.reduce((a, c) => a + c.weight * meanPrice(c, lean), 0) / w : 0;
};
/** The sale of one catch of a rank without bait, things (worth nothing at the counter) included. */
export const meanSaleOfRank = (rank: Rank): number => poolMean(catchesOfRank(rank), 0);

/** What the fishmonger pays for the Drowned Star. */
export const STAR_PAYS = -getFishTrade('star_sale')!.gems;

export interface BaitIncome {
  bait: string;
  cost: number;
  /** Average sale of one cast, a fish that got away counted as nothing. */
  sale: number;
  /** The part of the casts that bring in less than the bait cost. */
  lossShare: number;
  /** The best one cast can bring. */
  best: number;
  /** Average sale minus the bait. */
  profit: number;
  /** Merrow scales a cast brings on average. */
  scales: number;
  /** What the Drowned Star is worth a cast when you sell it. */
  star: number;
}

/** One cast at the pond with this bait (null = none) and rod, for a player who lands `win` of each rank. */
export function baitIncome(bait: string | null, gear: readonly GearId[], win: Record<Rank, number>, worn: readonly string[] = []): BaitIncome {
  const wear = fishWear(worn);
  const shop = SHOP_BAITS.find((b) => b.id === bait);
  const pull = baitPull(shop?.id);
  const rod = ownedRod(gear);
  const own = Object.fromEntries(RANKS.map((r) => [r, (rod?.rankMultiplier[r] ?? 1) * (r === 'common' ? 1 : 1 + (wear.rankOddsPct ?? 0) / 100)])) as Record<Rank, number>;
  const mult = baitMult(own, pull);
  const odds = RANKS.map((r) => [r, RANK_WEIGHTS[r] * (mult[r] ?? 1)] as const);
  const lean = castLean(gear, wear, pull ?? undefined);
  const total = odds.reduce((a, [, w]) => a + w, 0);
  const cost = shop?.price ?? 0;
  let sale = 0;
  let low = 0;
  let landed = 0;
  let scales = 0;
  let best = 0;
  for (const [rank, w] of odds) {
    const pool = shop ? baitPool('any').filter((c) => c.rank === rank) : catchesOfRank(rank);
    const kinds = pool.reduce((a, c) => a + c.weight, 0);
    low += (w / total) * (1 - win[rank]);
    landed += (w / total) * win[rank];
    scales += (w / total) * win[rank] * MERROW_SCALE_CHANCE[rank];
    for (const c of pool) for (const l of lengthOdds(c, lean)) {
      const p = (w / total) * (c.weight / kinds) * l.p * win[rank];
      const g = c.kind === 'fish' ? fishPrice(c.id, fishSizeOf(c, l.cm)) : 0;
      sale += p * g;
      if (g < cost) low += p;
      best = Math.max(best, g);
    }
  }
  return { bait: shop?.name ?? 'No bait', cost, sale, lossShare: cost > 0 ? low : 0, best, profit: sale - cost, scales, star: landed * DROWNED_STAR_CHANCE * STAR_PAYS };
}

export const FISH_MARKET_RODS: readonly { name: string; gear: GearId[] }[] = [
  { name: 'Fishing rod', gear: ['basic_rod'] },
  { name: 'Copper-reel rod', gear: ['copper_reel_rod'] },
  { name: 'Mithril rod', gear: ['mithril_rod'] },
  { name: 'Merrow rod', gear: ['merrow_rod'] },
  { name: 'Drowned star rod', gear: ['star_rod'] },
];
/** How often the average player of fishingSim.ts lands each rank with this gear. */
export const landRates = (gear: readonly GearId[], n = 120): Record<Rank, number> =>
  Object.fromEntries(RANKS.map((r) => [r, botWinRate(r, FISH_BOTS.average, gear, undefined, n)])) as Record<Rank, number>;

/** Casts an hour of a player who does nothing but fish, `overheadMs` spent between two casts (card, looking, aiming). */
export function castsPerHour(overheadMs = 10_000): number {
  const reel = RANKS.reduce((a, r) => a + RANK_WEIGHTS[r] * (((FISH_REEL_FULL - FISH_REEL_START) / FISH_REEL[r].gain) * 1400 + FISH_BITE_MS[r] / 2), 0) / 100;
  return 3_600_000 / (FISH_MODEL_CAST_MS + meanBiteWaitMs('lake') + reel + overheadMs);
}

/** The table for the simulation: per rod, per bait. */
export function fishMarketReport(): string[] {
  const perHour = castsPerHour();
  const out = [`=== THE FISHMONGER: one cast per bait (average player, a lost fish = 0; ${perHour.toFixed(0)} casts an hour of nothing but fishing) ===`,
    'rod               bait              cost  sale  profit  casts under cost  best  profit/h  scales/h  star/h (sold)'];
  for (const rod of FISH_MARKET_RODS) {
    const win = landRates(rod.gear);
    for (const b of [null, ...SHOP_BAITS.map((x) => x.id)]) {
      const r = baitIncome(b, rod.gear, win);
      out.push(`${rod.name.padEnd(18)}${r.bait.padEnd(18)}${String(r.cost).padEnd(6)}${r.sale.toFixed(1).padEnd(6)}${r.profit.toFixed(1).padEnd(8)}${`${Math.round(r.lossShare * 100)}%`.padEnd(18)}${String(r.best).padEnd(6)}${(r.profit * perHour).toFixed(0).padEnd(10)}${(r.scales * perHour).toFixed(1).padEnd(10)}${(r.star * perHour).toFixed(0)}`);
    }
  }
  return out;
}
