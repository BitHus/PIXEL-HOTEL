// EC3 ANTI-INFLATION GATES (docs/ROADMAP.md ECONOMY block EC3 + EC4): the EXPECTED and WORST-CASE money of every faucet added since ECON-1
// (regulars G4, On the house 2.27, the tavern claw F1, the commission board, the tavern night, crypt round 2 at every stage, cave gems,
// realm drops, gem stacks EC14, gold as furniture EC6), a faucet / sink ratio per stage and a gems-per-hour ceiling. Pure maths on the
// real rules and data (no rng except the seeded run-gold expectation of balance.ts); balanceFaucets.test.ts holds the gates and
// tools/simulate-economy.ts prints faucetReport(). The gate limits below are TEST limits (not game numbers): a failing gate means a
// game number must change (owner decision), never the limit.

import {
  activities,
  focusedGems,
  gemsPerEvent,
  guestGoldPerHour,
  lineRunGoldPerEvent,
  STAGE_LEVEL,
  STAGES,
  TAVERN_ATTENTION_BY_STAGE,
  walletBySource,
  walletGemsPerHour,
  guestShareWithReserve,
  harvestYield,
  type Stage,
} from './balance.ts';
import { hoursToLevel } from './balanceXp.ts';
import { realmStartYield } from './balanceRealm.ts';
import { SWEEP_HIT_FACTOR, type SweepTier } from './config/sweep.ts';
import { sweepLength } from './sweep.ts';
import type { ToolKit } from './toolClass.ts'; // WG10
import { CLAW_PRIZES } from './claw.ts';
import { carnivalTicketsForCommission, carnivalTicketsForErrand, carnivalTicketsForQuest } from './carnival.ts';
import { carnivalTickets, carnivalTokens, carnivalWinScore, drawCarnivalPrize, finishCarnivalGame, startCarnivalGame } from './carnivalGames.ts';
import { CARNIVAL_BOOTHS } from './carnivalGrounds.ts';
import { carnivalOdds } from './carnivalPrizes.ts';
import { QUEST_DATA } from './questBoard.ts';
import { CHEER_RING, ERRAND_TICKET_HANDINS_MAX, PARTY_REST_MS, SHOP_TICK_MS } from './config.ts';
import { noteCheer } from './houseCheer.ts';
import { liveCrumbs, wipeCrumbs } from './tableTidy.ts';
import { renameSignature } from './signature.ts';
import { recordServed } from './seen.ts';
import { refillTaps, runTavern, serveAll, tidy as clearTables, withAle } from './tavernTest.ts';
import { FOOD_TYPES } from './materials.ts';
import { applyChange } from './ledger.ts';
import type { GameState } from './gameState.ts';
import { createNewPlayer } from './newPlayer.ts';
import { buyMidwinterStall, earnMidwinterTickets, MIDWINTER_TICKET, midwinterStallTotal } from './events/midwinterTickets.ts';
import { MIDWINTER as MIDWINTER_EVENT } from './events/midwinter.ts';
import { MIDWINTER_START_MS } from './config/events.ts';
import { stepPacked } from './packedHouse.ts';
import type { Guest } from './tavern.ts';
import { commissionDayCap, commissionPool, handInAll, refreshBoard } from './commissions.ts';
import { ERRANDS, handInErrand } from './errands.ts';
import { RENOWN_RANKS } from './renown.ts';
import {
  BLOCK_HIT_COOLDOWN_MS,
  CELLAR_UPGRADE_COST,
  CLAW_FREE_PER_DAY,
  CLAW_PILE_MIX,
  CLAW_SPECIAL_LEGENDARY,
  CLAW_TOKENS_COMMISSION,
  CLAW_TOKENS_NIGHT,
  COMMISSION_HANDINS_PER_DAY,
  DUNGEON_KEY_COST,
  FARM_UPGRADE_COST,
  HOUSE_BONUS_ASSUMED,
  HOUSE_BONUS_BEST,
  HOUSE_ROUND_NIGHT_CAP,
  HOUSE_ROUND_RENOWN,
  NIGHT_ARRIVAL_MULT,
  NIGHT_MS,
  NIGHT_REST_MS,
  REALM_PLANT_CAP,
  REGULAR_EVERY,
  REGULAR_FAV_GEMS,
  ROOM_UPGRADE_COST,
  SEED_BACK_CHANCE,
  SEED_GROW_MS,
  SONG_TIP,
  SONG_TIP_GAP_MS,
} from './config.ts';
import { catalogPrice, catalogTypes } from './economy.ts';
import { getFurnitureType } from './furniture.ts';
import { LEVEL_TOTAL_XP } from './levels.ts';
import { CROP_TYPES } from './materials.ts';
import { getBlockType } from './blockTypes.ts';
import { harvestPlant } from './farm.ts';
import { PACK_TYPES } from './packs.ts';
import { seededRng } from './rng.ts';
import { stylePrice, STYLE_TYPES } from './styles.ts';
import type { MaterialId, Rank, SeedId } from './types.ts';
import { applyCompanions, COMPANION_PAIRS, roomNeighbourKeys } from './farmCompanions.ts';
import type { Plant } from './room.ts';
import { seedGrowMs } from './seeds.ts';

// ---------- The gate limits (test limits, not game numbers) ----------

/** The approved ECON-1 wallet hour (docs/PLAN-3D-ECONOMY.md BALANCE PROPOSAL 1): 466 / 570 / 785 gems. */
export const APPROVED_WALLET_HOUR: Record<Stage, number> = { new: 466, level3: 570, level8: 785 };
/** The gems-per-hour CEILING of a typical mixed hour: the approved hour + 15% (the drift balance.test already allows). */
export const GEMS_HOUR_CEILING_MULT = 1.15;
/** The WORST hour (every capped faucet at its cap inside one hour, best house bonus, a favourite regular on every sale, back-to-back nights, a full reserve cellar) stays under this times the ceiling. */
export const WORST_HOUR_MULT = 1.5;
/** One faucet with a DAILY cap (commissions, the claw pile) pays at most this share of ONE mixed hour per day. */
export const DAILY_FAUCET_SHARE_MAX = 0.5;
/** On the house: the renown of a whole night of treats is at most this many served guests' base renown. */
export const TREAT_RENOWN_GUESTS_MAX = 1;
/** The one-off gem sinks (catalog once, room upgrades, cellar, styles) absorb at least this many hours of mixed income at every stage. */
export const SINK_HOURS_MIN = 10;

/** The ceiling of a stage. */
export function gemsHourCeiling(stage: Stage): number {
  return APPROVED_WALLET_HOUR[stage] * GEMS_HOUR_CEILING_MULT;
}

// ---------- G4 regulars: their part rides the HOUSE BONUS and its cap ----------

/** Share of guests who can be regulars: a single guest whose id is a multiple of REGULAR_EVERY (an upper bound: all guests counted). */
export const REGULAR_SHARE_MAX = 1 / REGULAR_EVERY;

/** The guests' wallet share when EVERY sale pays the best house bonus AND a favourite regular's part (the worst case). */
export function regularsWorstShare(stage: Stage): number {
  const by = walletBySource(stage, undefined, HOUSE_BONUS_BEST + REGULAR_FAV_GEMS);
  const total = [...by.values()].reduce((a, b) => a + b, 0);
  return (by.get('guests') ?? 0) / total;
}

/** Extra gems per FOCUSED tavern hour a favourite regular on every sale adds over the best house bonus alone (worst case). */
export function regularsWorstExtraPerHour(stage: Stage): number {
  return guestGoldPerHour(stage, 0, 0, HOUSE_BONUS_BEST + REGULAR_FAV_GEMS).gold - guestGoldPerHour(stage, 0, 0, HOUSE_BONUS_BEST).gold;
}

// ---------- 2.27 On the house: renown only ----------

/** The most renown one night of treats can give (HOUSE_ROUND_NIGHT_CAP x HOUSE_ROUND_RENOWN); never gems or gold (onTheHouse.test). */
export function treatRenownPerNight(): number {
  return HOUSE_ROUND_NIGHT_CAP * HOUSE_ROUND_RENOWN;
}

/** Nights per hour at most (a night every NIGHT_REST_MS while the player stays in the tavern). */
export function nightsPerHourMax(): number {
  return 3_600_000 / NIGHT_REST_MS;
}

// ---------- K1 slice 3: the tavern night ----------

/** The arrival multiplier of an hour of back-to-back nights (NIGHT_MS of every NIGHT_REST_MS at NIGHT_ARRIVAL_MULT). */
export function nightArrivalMult(): number {
  const share = Math.min(1, NIGHT_MS / NIGHT_REST_MS);
  return 1 + share * (NIGHT_ARRIVAL_MULT - 1);
}

/** Focused guest gems per hour without and with back-to-back nights (the extra is only there when the guests, not the supply, were the limit). */
export function nightGuestGems(stage: Stage): { plain: number; nights: number; extra: number; limit: string } {
  const plain = guestGoldPerHour(stage);
  const nights = guestGoldPerHour(stage, 0, 0, HOUSE_BONUS_ASSUMED[stage], undefined, nightArrivalMult());
  return { plain: plain.gold, nights: nights.gold, extra: nights.gold - plain.gold, limit: nights.limit };
}

// ---------- F1 the tavern claw: a finite DAILY pile of decor ----------

const valueOf = (id: string): number => getFurnitureType(id).baseValue;
const meanValueOfRank = (rank: Rank): number => {
  const ids = CLAW_PRIZES.filter((p) => p.rank === rank).map((p) => p.id);
  return ids.length ? ids.reduce((a, id) => a + valueOf(id), 0) / ids.length : 0;
};
const maxValueOfRank = (rank: Rank): number => Math.max(0, ...CLAW_PRIZES.filter((p) => p.rank === rank).map((p) => valueOf(p.id)));

/** The value (baseValue, gem units) of a whole day's pile: mean and max, plain and special. The pile never refills within a day. */
export function clawPileValue(special: boolean): { mean: number; max: number; prizes: number } {
  const mix: [Rank, number][] = [
    ['common', CLAW_PILE_MIX.common],
    ['rare', CLAW_PILE_MIX.rare],
    ['ultra_rare', CLAW_PILE_MIX.ultra_rare],
    ['legendary', CLAW_PILE_MIX.legendary + (special ? CLAW_SPECIAL_LEGENDARY : 0)],
  ];
  return {
    mean: mix.reduce((a, [r, n]) => a + n * meanValueOfRank(r), 0),
    max: mix.reduce((a, [r, n]) => a + n * maxValueOfRank(r), 0),
    prizes: mix.reduce((a, [, n]) => a + n, 0),
  };
}

/** Tries a day at most: the free ones + tokens earned in a day (back-to-back nights all day + every commission hand-in). */
export function clawTriesPerDayMax(): number {
  return CLAW_FREE_PER_DAY + Math.floor(24 * nightsPerHourMax()) * CLAW_TOKENS_NIGHT + COMMISSION_HANDINS_PER_DAY * CLAW_TOKENS_COMMISSION;
}

// ---------- K1 slice 5: commissions ----------

/** The commission day cap as a share of one mixed hour. */
export function commissionDayShare(stage: Stage): number {
  return commissionDayCap(STAGE_LEVEL[stage]) / walletGemsPerHour(stage);
}

// ---------- Crypt round 2 at EVERY stage (DUNGEON_ROUND = 2 is live; since 2 Dec balance.ts cryptRound models the live round at every stage,
// so round1 (= the modelled crypt) equals round2 while DUNGEON_ROUND is 2; the check stays as a guard if the round or the model changes) ----------

/** Runs per focused hour of round 2 (balance.ts runsPerHour at round 2). */
const ROUND2_RUNS_PER_HOUR = 4;

/** The crypt's mixed wallet gems: round1 = the MODELLED crypt (balance.ts, the live round), round2 = ROUND 2 rules (the level 8 lines) at this stage. */
export function cryptRound2Mixed(stage: Stage): { round1: number; round2: number } {
  const rng = seededRng(11);
  const acts = activities(stage);
  const r2 = activities('level8').find((a) => a.id === 'crypt')!;
  const gems = focusedGems(r2);
  const run = r2.lines.reduce((s, l) => s + l.perHour * lineRunGoldPerEvent(l, rng), 0) - ROUND2_RUNS_PER_HOUR * DUNGEON_KEY_COST;
  return { round1: walletBySource(stage).get('crypt') ?? 0, round2: (gems + run) / acts.length };
}

/** The wallet's biggest share when the crypt plays round 2 at this stage. */
export function cryptRound2Share(stage: Stage): number {
  const by = walletBySource(stage);
  const c = cryptRound2Mixed(stage);
  by.set('crypt', c.round2);
  const total = [...by.values()].reduce((a, b) => a + b, 0);
  return Math.max(...by.values()) / total;
}

// ---------- Realm drops ----------

/** Realm terrain gems (0 in B1) and the item value of digging the start land per hour of punching. */
export function realmDigRate(seed = 1, tier: SweepTier = 'hand', sweepOn = true): { gemsPerHour: number; itemValuePerHour: number; itemsPerHour: number; minutes: number } {
  const y = realmStartYield(seed, undefined, undefined, tier, sweepOn);
  const items = Object.values(y.items).reduce((a, n) => a + n, 0);
  return { gemsPerHour: (y.gems * 60) / y.minutes, itemValuePerHour: (y.itemValue * 60) / y.minutes, itemsPerHour: (items * 60) / y.minutes, minutes: y.minutes };
}

/**
 * GP3-5 TOOL SWEEPS: the most a tier can speed up digging = the taps it saves (a line of sweepLength blocks per swing, toolHardness hits per
 * block). The gate: items per hour with the tool <= the hand rate x this; items per block never change (no faucet).
 */
export function sweepTapSaving(tier: SweepTier): number {
  return sweepLength(tier) / SWEEP_HIT_FACTOR[tier];
}

// ---------- WG10 tools + block families (own block) ----------

/** WG10: how much faster a whole tool KIT (the best tool per block family) digs out the start land than the hand: hand minutes / kit minutes. Items per block never change. */
export function kitTapSaving(kit: ToolKit, seed = 1): number {
  return realmStartYield(seed).minutes / realmStartYield(seed, undefined, undefined, kit).minutes;
}

/** The harvest gems a FULL realm plant cap of the fastest crop could pay per hour if every plant were punched the moment it ripened (a ceiling, play-limited in fact). */
export function realmPlantCapHarvestGems(): { harvestsPerHour: number; gemsPerHour: number; punchesPerSecond: number } {
  const harvestsPerHour = REALM_PLANT_CAP * (3_600_000 / SEED_GROW_MS.common);
  return { harvestsPerHour, gemsPerHour: harvestsPerHour * gemsPerEvent('harvest', 'common'), punchesPerSecond: harvestsPerHour / 3600 };
}

/**
 * W-B8 BASIC TERRAIN FARM: ONE basic terrain block seed on a full plant cap, every plant punched the moment it ripens and replanted at once
 * (seeds are never short: basic seeds multiply). Harvests per hour = the lower of the cap rate (cap / grow time) and the PUNCH limit (one
 * harvest punch + one replant tap per plant, each BLOCK_HIT_COOLDOWN_MS apart). Gems are the WORST case of the real harvest rule (rng 0 =
 * every chance hits). Value = blocks x baseValue (blocks never sell: a measure only). `growMs` overrides the data grow time (to compare).
 */
export function basicFarmRate(blockId: string, cap: number = REALM_PLANT_CAP, growMs?: number): { growMs: number; harvestsPerHour: number; punchLimited: boolean; gemsPerHour: number; itemsPerHour: number; valuePerHour: number } {
  const type = getBlockType(blockId);
  const seed = type.seedId as SeedId;
  const grow = growMs ?? seedGrowMs(seed);
  const capRate = cap * (3_600_000 / grow);
  const punchRate = 3_600_000 / (2 * BLOCK_HIT_COOLDOWN_MS);
  const harvestsPerHour = Math.min(capRate, punchRate);
  const worst = harvestPlant({ seed, plantedAt: 0, readyAt: 0 }, () => 0);
  const itemsPerHour = harvestsPerHour * harvestYield(type.rank);
  return { growMs: grow, harvestsPerHour, punchLimited: punchRate <= capRate, gemsPerHour: harvestsPerHour * worst.gems, itemsPerHour, valuePerHour: itemsPerHour * type.baseValue };
}

/** W-B8: the punch ceiling of a basic farm (no grow time, however short, gives more): harvests per hour x mean yield x baseValue. */
export function basicFarmCeiling(blockId: string): number {
  const type = getBlockType(blockId);
  return (3_600_000 / (2 * BLOCK_HIT_COOLDOWN_MS)) * harvestYield(type.rank) * type.baseValue;
}

/**
 * GP3-7 COMPANION ROWS: harvests of `seed` per `seed` cell-hour in a row of `cells` plants on the REAL rule (farmCompanions.ts applyCompanions), every plant
 * punched the moment it ripens and replanted at once. `pattern` 'alone' = only `seed` (no partner anywhere: the plain rate); 'alternate' =
 * seed / partner / seed ... (the best layout: every replant lands beside a partner). Value per harvest never changes (harvestPlant does not
 * read the boost), so the harvest-rate ratio IS the value-per-hour ratio. balanceFaucets.test.ts holds it under COMPANION_VALUE_GAIN_MAX.
 */
export function companionRowRate(seed: SeedId, partner: SeedId, pattern: 'alone' | 'alternate', hours = 24, cells = 6): number {
  const seedAt = (i: number): SeedId => (pattern === 'alternate' && i % 2 === 1 ? partner : seed);
  const keyAt = (i: number): string => `${i},0`;
  const neighbours = (i: number): string[] => roomNeighbourKeys(i, 0);
  let plants: Record<string, Plant> = {};
  const end = hours * 3_600_000;
  for (let i = 0; i < cells; i++) {
    plants[keyAt(i)] = { seed: seedAt(i), plantedAt: 0, readyAt: seedGrowMs(seedAt(i)) };
    plants = applyCompanions(plants, keyAt(i), neighbours(i), 0);
  }
  let harvests = 0;
  for (;;) {
    let next = -1;
    let at = Infinity;
    for (let i = 0; i < cells; i++) {
      const p = plants[keyAt(i)];
      if (p && p.readyAt < at) {
        at = p.readyAt;
        next = i;
      }
    }
    if (next < 0 || at > end) break;
    const s = seedAt(next);
    if (s === seed) harvests++;
    plants = { ...plants, [keyAt(next)]: { seed: s, plantedAt: at, readyAt: at + seedGrowMs(s) } };
    plants = applyCompanions(plants, keyAt(next), neighbours(next), at);
  }
  let seedCells = 0;
  for (let i = 0; i < cells; i++) if (seedAt(i) === seed) seedCells++;
  return harvests / seedCells / hours;
}

/** GP3-7: per companion pair the best-layout gain (alternate / alone harvests per cell-hour) of each of its two crops; the gate holds every gain <= COMPANION_VALUE_GAIN_MAX. */
export function companionGains(): { a: SeedId; b: SeedId; gainA: number; gainB: number }[] {
  return COMPANION_PAIRS.map(({ a, b }) => {
    const hours = Math.max(24, (8 * Math.max(seedGrowMs(a), seedGrowMs(b))) / 3_600_000);
    return {
      a,
      b,
      gainA: companionRowRate(a, b, 'alternate', hours) / companionRowRate(a, b, 'alone', hours),
      gainB: companionRowRate(b, a, 'alternate', hours) / companionRowRate(b, a, 'alone', hours),
    };
  });
}

/** Breaks per hour at the punch cooldown (one hit blocks), the most a player can punch. */
export const PUNCHES_PER_HOUR_MAX = 3_600_000 / BLOCK_HIT_COOLDOWN_MS;

// ---------- The worst hour and the ceiling ----------

/** Every WALLET faucet at its worst inside ONE mixed hour (see WORST_HOUR_MULT). The claw pile is items (decor, bound until Q60), gated on its own by DAILY_FAUCET_SHARE_MAX. */
export function worstHour(stage: Stage): { total: number; parts: Record<string, number> } {
  const rng = seededRng(11);
  const base = walletBySource(stage, undefined, HOUSE_BONUS_BEST + REGULAR_FAV_GEMS);
  const crypt = cryptRound2Mixed(stage);
  base.set('crypt', Math.max(crypt.round1, crypt.round2));
  const att = TAVERN_ATTENTION_BY_STAGE[stage];
  const best = guestGoldPerHour(stage, 0, 0, HOUSE_BONUS_BEST + REGULAR_FAV_GEMS);
  const nights = guestGoldPerHour(stage, 0, 0, HOUSE_BONUS_BEST + REGULAR_FAV_GEMS, undefined, nightArrivalMult());
  const reserve = guestShareWithReserve(stage, rng).extraMixed;
  const parts: Record<string, number> = {
    wallet: [...base.values()].reduce((a, b) => a + b, 0),
    nights: (nights.gold - best.gold) * att,
    reserveCellar: reserve,
    commissionDayCap: commissionDayCap(STAGE_LEVEL[stage]),
  };
  return { total: Object.values(parts).reduce((a, b) => a + b, 0), parts };
}

// ---------- Faucet / sink per stage ----------

/** The one-off gem sinks: every catalog piece once, every catalog style once, the room upgrades (hotel + tavern + farm) and the cellar upgrades (the cellar itself is free since 30 Dec). */
export function oneOffSinks(): { catalog: number; styles: number; rooms: number; cellar: number; total: number } {
  const catalog = catalogTypes().reduce((a, t) => a + catalogPrice(t.id), 0);
  const styles = STYLE_TYPES.filter((s) => s.inCatalog).reduce((a, s) => a + stylePrice(s), 0);
  const roomUp = ROOM_UPGRADE_COST[2] + ROOM_UPGRADE_COST[3];
  const rooms = 2 * roomUp + FARM_UPGRADE_COST[2] + FARM_UPGRADE_COST[3];
  const cellar = CELLAR_UPGRADE_COST[0] + CELLAR_UPGRADE_COST[1];
  return { catalog, styles, rooms, cellar, total: catalog + styles + rooms + cellar };
}

/** The level a stage ends at (the next stage's level; level 8 runs to 12). */
const STAGE_END: Record<Stage, number> = { new: 3, level3: 8, level8: 12 };

/** Per stage: mixed income per hour, hours in the stage, income earned in it, and how many hours of that income the one-off sinks absorb. */
export function faucetSink(stage: Stage): { perHour: number; stageHours: number; stageIncome: number; sinkHours: number; repeatSinks: number } {
  const perHour = walletGemsPerHour(stage);
  const stageHours = hoursToLevel(STAGE_END[stage], LEVEL_TOTAL_XP) - hoursToLevel(STAGE_LEVEL[stage], LEVEL_TOTAL_XP);
  return { perHour, stageHours, stageIncome: perHour * stageHours, sinkHours: oneOffSinks().total / perHour, repeatSinks: PACK_TYPES.length };
}

/** Gem income from the start to level 12 (the three stages back to back) against the one-off sinks: gems must not pile up before level 12. */
export function incomeToLevel12(): number {
  return STAGES.reduce((a, s) => a + faucetSink(s).stageIncome, 0);
}

// ---------- The plant cap is no gem loop (rooms and the realm, REALM_PLANT_CAP) ----------

/** Per buyable food seed: the harvest gems against the net seed cost (seed price minus the seed that comes back). Under 1 = every harvest costs more than it pays. */
export function harvestGemsPerSeedCost(): { crop: string; gems: number; seedCost: number; ratio: number }[] {
  return CROP_TYPES.filter((c) => c.seedPrice !== null).map((c) => {
    const gems = gemsPerEvent('harvest', c.rank);
    const seedCost = (c.seedPrice ?? 0) * (1 - SEED_BACK_CHANCE);
    return { crop: c.id, gems, seedCost, ratio: gems / seedCost };
  });
}

// ---------- C6 the singer: joining a song tips SONG_TIP gem (owner Q80), at most once per SONG_TIP_GAP_MS ----------

/** The share of the guests' focused gems per hour the song tips may reach (a TEST limit: plan C6 "under 1% at every stage"). */
export const SONG_GEMS_SHARE_MAX = 0.01;

/** The most song gems in one hour: one tip per SONG_TIP_GAP_MS (however many songs are joined; the renown has no gem). */
export function songGemsPerHourMax(): number {
  return SONG_TIP * Math.ceil(3_600_000 / SONG_TIP_GAP_MS);
}

/** The guests' wallet share of a stage's mixed hour with the most song gems on top (the worst case). */
export function songWorstShare(stage: Stage): number {
  const by = walletBySource(stage);
  const total = [...by.values()].reduce((a, b) => a + b, 0) + songGemsPerHourMax();
  return ((by.get('guests') ?? 0) + songGemsPerHourMax()) / total;
}

/**
 * D-TR2 + D-TR15 gate: the house cheer and the packed house add NO money. Drives the real rules through their best case (a full cheer gauge, 8 then
 * 10 guests seated at once on every seat for 3 party windows, a clean night) and returns what changed in the wallet and the bag. Marks give xp only.
 */
export function cheerAndPartyGems(): { gems: number; gold: number; materials: number; items: number; marks: number; parties: number } {
  const start = createNewPlayer();
  let s = start;
  for (let k = 0; k < CHEER_RING; k++) s = { ...s, tavern: noteCheer(s.tavern, 2) };
  const seats = Array.from({ length: 10 }, (_, k) => ({ uid: 9000 + Math.floor(k / 4), index: k % 4 }));
  s = { ...s, tavern: { ...s.tavern, guests: seats.map((seat, k) => ({ id: -1 - k, seat, seated: true }) as unknown as Guest) } };
  let parties = 0;
  let at = 0;
  const end = 3 * PARTY_REST_MS;
  for (; at <= end; at += SHOP_TICK_MS) {
    const r = stepPacked(s, { seats, dtMs: SHOP_TICK_MS, at, playerHere: true, ...(at === end ? { nightDone: { served: 20, unhappy: 0 } } : {}) });
    s = r.state;
    parties += r.events.filter((e) => e.t === 'party').length;
  }
  const count = (m: Record<string, number | undefined>): number => Object.values(m).reduce<number>((a, b) => a + (b ?? 0), 0);
  return {
    gems: s.player.wallet.gems - start.player.wallet.gems,
    gold: s.player.wallet.gold - start.player.wallet.gold,
    materials: count(s.player.materials) - count(start.player.materials),
    items: s.items.length - start.items.length,
    marks: s.tavern.packed?.marks.length ?? 0,
    parties,
  };
}

/**
 * D-TR4 + D-TR6 gate: the wipe-down and the house signature add NO money. Runs the same seeded 20-minute tavern twice (the player serves and keeps
 * the taps full): A plain, B with every crumb wiped as soon as it shows, a house signature set up and renamed. Returns B minus A for the wallet and
 * the bag (must be all 0) and B's extra renown (the only reward).
 */
export function tidyAndSignatureGems(): { gems: number; gold: number; materials: number; items: number; renown: number; wiped: number } {
  const dish = FOOD_TYPES[0]!.id;
  const run = (tidyUp: boolean): { s: GameState; wiped: number } => {
    // Enough ale in the bag for the whole run (refillTaps keeps the taps full), the same in both runs.
    let s = applyChange(withAle(), { reason: 'debug', materials: { root_ale: 120 } }, 0) ?? withAle();
    if (tidyUp) {
      let seen = s.player.seen;
      for (let k = 0; k < 10; k++) seen = recordServed(seen, dish, 0);
      s = renameSignature({ ...s, player: { ...s.player, seen } }) ?? s;
    }
    let wiped = 0;
    const end = runTavern(s, 0, 20 * 60_000, seededRng(31), true, (x, _e, t) => {
      let y = refillTaps(clearTables(serveAll(x, seededRng(t)), t), t);
      if (tidyUp) {
        for (const c of liveCrumbs(y.tavern.tidy, t)) {
          const tidy = wipeCrumbs(y.tavern.tidy, c.key, t);
          if (tidy) {
            y = { ...y, tavern: { ...y.tavern, tidy } };
            wiped++;
          }
        }
      }
      return y;
    });
    return { s: end, wiped };
  };
  const a = run(false).s;
  const b = run(true);
  const count = (m: Record<string, number | undefined>): number => Object.values(m).reduce<number>((x, y) => x + (y ?? 0), 0);
  return {
    gems: b.s.player.wallet.gems - a.player.wallet.gems,
    gold: b.s.player.wallet.gold - a.player.wallet.gold,
    materials: count(b.s.player.materials) - count(a.player.materials),
    items: b.s.items.length - a.items.length,
    renown: (b.s.tavern.renown ?? 0) - (a.tavern.renown ?? 0),
    wiped: b.wiped,
  };
}

/**
 * EV3 gate: Midwinter tickets never become gems or gold and the stall is the only limit. Serves MIDWINTER_GATE_SERVES warm orders 1 s apart
 * inside the event window (every serve in one long streak: the worst case, far beyond a real night), then buys every stall row until refused.
 * Returns the wallet change (must be 0 gems, 0 gold), the tickets earned and spent and the pieces bought (at most the stall's total stock).
 */
export const MIDWINTER_GATE_SERVES = 5000;
export function midwinterTicketGate(): { gems: number; gold: number; earned: number; spent: number; pieces: number; stallTickets: number; stallPieces: number } {
  const start = createNewPlayer(undefined, 0);
  let s = start;
  let at = MIDWINTER_START_MS;
  let earned = 0;
  for (let k = 0; k < MIDWINTER_GATE_SERVES; k++, at += 1000) {
    const r = earnMidwinterTickets(s, 'roasted_turnip', at);
    s = r.state;
    earned += r.tickets;
  }
  const before = s.player.materials[MIDWINTER_TICKET] ?? 0;
  let pieces = 0;
  for (const row of MIDWINTER_EVENT.shop.rows) {
    for (;;) {
      const r = buyMidwinterStall(s, row.id, at);
      if (!r.ok) break;
      s = r.state;
      pieces++;
    }
  }
  const total = midwinterStallTotal();
  return {
    gems: s.player.wallet.gems - start.player.wallet.gems,
    gold: s.player.wallet.gold - start.player.wallet.gold,
    earned,
    spent: before - (s.player.materials[MIDWINTER_TICKET] ?? 0),
    pieces,
    stallTickets: total.tickets,
    stallPieces: total.pieces,
  };
}

/**
 * L2c gate: carnival tickets and prize tokens never become gold, a game itself pays no gems, and the only gems are the tiny capped gem
 * prizes of the prize table. Starts with CARNIVAL_GATE_TICKETS tickets (a debug grant: far beyond any quest supply), plays one WON round
 * per ticket on an open evening (the worst case: every round wins), then turns every token into a prize. Run with the flag forced ON
 * (the shipped flag is off: then nothing at all happens, see carnivalGames.test).
 * TICKET INFLOW (L14b: quests, commission hand-ins, errands) is bounded by the caps those systems already have: the quest board's rows
 * of a day, the commission board's COMMISSION_HANDINS_PER_DAY, and one hand-in per errand per save. The gate PLAYS the two new sources
 * with an endless bag (carnivalInflow) and compares what came in with those caps.
 */
export const CARNIVAL_INFLOW_DAYS = 5;
/** Plays CARNIVAL_INFLOW_DAYS days of the commission board (every request in stock, hand in all, then try again the same day) and every
 * errand twice, with the carnival flag as given. Returns the tickets that came in: the most on one day from commissions, and all errands. */
export function carnivalInflow(carnival: boolean): { commissionMaxDay: number; commissionDays: number[]; errands: number; errandsAgain: number; gold: number; ledgerOnlyOwnReasons: boolean } {
  const tix = (g: GameState): number => carnivalTickets(g);
  // A high level (the largest gem cap of a day) and the board open; an endless bag of everything the board or an errand can ask for.
  const stock: Record<string, number> = {};
  for (const p of commissionPool(30)) stock[p.id] = 999;
  for (const e of ERRANDS) for (const [m, n] of Object.entries(e.ask)) stock[m] = (stock[m] ?? 0) + (n ?? 0) * 2 + 999;
  const fresh = createNewPlayer(undefined, 0);
  const base: GameState = { ...fresh, player: { ...fresh.player, level: 30 }, tavern: { ...fresh.tavern, renown: Math.max(...RENOWN_RANKS.map((k) => k.renown)) } };
  const start = applyChange(base, { reason: 'debug', materials: stock }, 0)!;
  let s = start;
  const rng = seededRng(20261205);
  const commissionDays: number[] = [];
  for (let d = 0; d < CARNIVAL_INFLOW_DAYS; d++) {
    const key = `2026-12-${String(5 + d).padStart(2, '0')}`;
    const before = tix(s);
    // Three passes on the same day: the board refills only the next day and the day limit holds, so passes 2 and 3 add nothing.
    for (let pass = 0; pass < 3; pass++) {
      s = refreshBoard(s, key, rng);
      s = handInAll(s, key, d * 86_400_000, carnival).state;
    }
    commissionDays.push(tix(s) - before);
  }
  const beforeErrands = tix(s);
  for (const e of ERRANDS) s = handInErrand(s, e.id, 1, carnival)?.state ?? s;
  const errands = tix(s) - beforeErrands;
  const beforeAgain = tix(s);
  for (const e of ERRANDS) s = handInErrand(s, e.id, 2, carnival)?.state ?? s;
  const ticketEntries = s.ledger.filter((l) => (l.materials?.['carnival_ticket' as MaterialId] ?? 0) !== 0 && l.reason !== 'debug');
  return {
    commissionMaxDay: Math.max(0, ...commissionDays),
    commissionDays,
    errands,
    errandsAgain: tix(s) - beforeAgain,
    gold: s.player.wallet.gold - start.player.wallet.gold,
    ledgerOnlyOwnReasons: ticketEntries.every((l) => l.reason === 'commission' || l.reason === 'renown'),
  };
}

/** The most carnival tickets one day can bring in, by source, from the caps of the systems that give them (flag forced ON). Errands are
 * one-time (each once per save; TK2: only the first ERRAND_TICKET_HANDINS_MAX add tickets), so they are listed apart and are not part of the daily number (like the one-time achievements). */
export function carnivalTicketsPerDayMax(): { quests: number; commissions: number; perDay: number; errandsEver: number } {
  // The most quest rewards one day can hold: the dailies plus the largest event's quests (achievements are one-time, not a daily supply).
  const quests = (QUEST_DATA.dailyCount + Math.max(0, ...QUEST_DATA.events.map((e) => e.quests.length))) * carnivalTicketsForQuest(true);
  const commissions = COMMISSION_HANDINS_PER_DAY * carnivalTicketsForCommission(true);
  return { quests, commissions, perDay: quests + commissions, errandsEver: Math.min(ERRANDS.length, ERRAND_TICKET_HANDINS_MAX) * carnivalTicketsForErrand(true) };
}

export const CARNIVAL_GATE_TICKETS = 2000;
export function carnivalTicketGate(): {
  gold: number; gemsFromGames: number; gemsFromPrizes: number; maxPrizeGems: number; rounds: number; tokens: number; draws: number;
  ticketsLeft: number; tokensLeft: number; extraStart: boolean; extraDraw: boolean; gemsPerTicket: number; gemsPerDay: number;
  /** The daily ticket ceiling by source (caps of the quest board and the commission board) and the one-time errand supply. */
  ticketsPerDay: number; questTicketsPerDay: number; commissionTicketsPerDay: number; errandTicketsEver: number; gemsErrandsEver: number;
  /** What a played run of the commission board and the errands really brought in, flag on and flag off. */
  inflow: ReturnType<typeof carnivalInflow>; inflowOff: ReturnType<typeof carnivalInflow>;
} {
  const at = Date.UTC(2026, 11, 5, 12); // a Saturday: open all day
  const start = applyChange(createNewPlayer(undefined, 0), { reason: 'debug', materials: { carnival_ticket: CARNIVAL_GATE_TICKETS } }, 0)!;
  let s = start;
  let rounds = 0;
  const booths = CARNIVAL_BOOTHS.filter((b) => b.open);
  for (;;) {
    const booth = booths[rounds % booths.length]!;
    const r = startCarnivalGame(s, booth.id, at, null, true);
    if (!r.ok) break;
    s = finishCarnivalGame(r.state, r.play, booth.game, carnivalWinScore(booth.game), at).state;
    rounds++;
  }
  const afterGames = s;
  const tokens = carnivalTokens(s);
  const rng = seededRng(20261204);
  let draws = 0;
  let maxPrizeGems = 0;
  for (;;) {
    const r = drawCarnivalPrize(s, rng, at, true);
    if (!r.ok) break;
    if (r.prize.kind === 'gems') maxPrizeGems = Math.max(maxPrizeGems, r.prize.qty);
    s = r.state;
    draws++;
  }
  // The average gems of one roll, straight from the odds the card shows.
  const gemsPerTicket = carnivalOdds().reduce((a, row) => a + row.chance * row.kinds.reduce((b, k) => b + k.chance * (k.gems ?? 0), 0), 0);
  const cap = carnivalTicketsPerDayMax();
  return {
    gold: s.player.wallet.gold - start.player.wallet.gold,
    gemsFromGames: afterGames.player.wallet.gems - start.player.wallet.gems,
    gemsFromPrizes: s.player.wallet.gems - afterGames.player.wallet.gems,
    maxPrizeGems,
    rounds,
    tokens,
    draws,
    ticketsLeft: carnivalTickets(s),
    tokensLeft: carnivalTokens(s),
    extraStart: startCarnivalGame(s, booths[0]!.id, at, null, true).ok,
    extraDraw: drawCarnivalPrize(s, rng, at, true).ok,
    gemsPerTicket,
    // Every ticket of the fullest day (quests + commission hand-ins) played, won and rolled: the average gems of that day.
    gemsPerDay: gemsPerTicket * cap.perDay,
    ticketsPerDay: cap.perDay,
    questTicketsPerDay: cap.quests,
    commissionTicketsPerDay: cap.commissions,
    errandTicketsEver: cap.errandsEver,
    gemsErrandsEver: gemsPerTicket * cap.errandsEver,
    inflow: carnivalInflow(true),
    inflowOff: carnivalInflow(false),
  };
}
