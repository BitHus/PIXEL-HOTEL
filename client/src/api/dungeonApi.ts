// LocalGameAPI helpers: dungeon, mine and forge. Each method takes the API instance first and does what the
// class method of the same name did (R1 split: no change in behaviour; the class delegates here).

import {
  gain,
  gainsFromRunEvents,
  bagRunFinds,
  bagRunChest,
  cryptKey,
  holdFinds,
  DUNGEON_HINT,
  RECIPES,
  RUN_SAVE_EVERY_MS,
  forgePiece,
  forgeWeapon,
  isWeaponId,
  applyRodUpgrade,
  isRodUpgradeId,
  applyPickUpgrade,
  isPickUpgradeId,
  applyMineGear,
  isMineGearId,
  type MineGearId,
  activeGear,
  workingClothing,
  toolProblem,
  dropCatch,
  smelt,
  startMine,
  noteMineDepth,
  newCaveRun,
  bonusesOf,
  MINE_HINT,
  MINE_CAVES_ENABLED,
  buyGear,
  beachAction,
  craft as craftRecipe,
  finishRun,
  startRun,
  startDailyRun,
  claimDailyShards,
  dailyCryptView,
  CRYPT_SHARD,
  type DailyCryptView,
  step,
  rngInt,
  type GainList,
  type BarId,
  type GearId,
  type FoodId,
  type DungeonInput,
  type DungeonRun,
  type RunResult,
  type RunUpdate,
  type RunView,
  cryptTierCleared,
  runTier,
  type ShopGearId,
  tryBench,
  type BenchSlot,
  type BenchTryResult,
} from '@pixel-hotel/shared';
import { caveMineDebug } from './caveDebug.ts';
import { beachAllowed } from './beachGate.ts';
import { dodgeRunOption } from './dodgeFlag.ts';
import { newMobsRunOption } from './mobsFlag.ts';
import { NOT_ENTERED_NOTICE, NOT_MADE_NOTICE, NOT_PICKED_NOTICE, notMadeNotice } from './safeLoad.ts';
import type { LocalGameAPI } from './localGameAPI.ts';

/** THE CALM MINE: a catch under way ends when the net is no longer in the hand (swapped on the way to the insect). */
const netCheck = (h: LocalGameAPI, run: DungeonRun): DungeonRun =>
  run.player.targetBug != null && toolProblem(h.state.player, 'net') ? dropCatch(run) : run;

/** A pickup that could not be written is tried again after this long (ms), not on every frame you stand on it. */
const PICKUP_RETRY_MS = 10_000;

/**
 * One step of the run. SAVE 95: a closed find only leaves the floor when the save that has it in the bag is on the device. If it cannot be written, the step
 * is done again with the finds left lying, so after a reload a find is in your bag or still where you saw it.
 */
function stepRun(h: LocalGameAPI, run: DungeonRun, inputs: DungeonInput[], dtMs: number): RunUpdate {
  const from = netCheck(h, run);
  if (h.now() >= h.bagShutUntil) {
    const u = dungeonApi.applyRun(h, step(from, inputs, dtMs, h.rng), true);
    if (u) return u;
    h.bagShutUntil = h.now() + PICKUP_RETRY_MS;
  }
  const next = step({ ...from, bagShut: true }, inputs, dtMs, h.rng);
  delete next.bagShut;
  return h.applyRun(next);
}

/** Games whose finished run could not be booked: the log says it once, not on every step. */
const unbooked = new WeakSet<LocalGameAPI>();

export const dungeonApi = {
  async getRun(h: LocalGameAPI): Promise<RunView | null> {
    const run = h.state.run;
    return run ? { run, paused: h.runPaused } : null;
  },

  async getDailyCrypt(h: LocalGameAPI): Promise<DailyCryptView> {
    return dailyCryptView(h.state.player, h.now());
  },

  async dungeonStart(h: LocalGameAPI, lunch: readonly FoodId[] = [], opts: { daily?: boolean; tier?: number } = {}): Promise<DungeonRun | null> {
    if (h.state.run) return null;
    if (toolProblem(h.state.player, 'weapon')) return null; // SAVE 72: the sword in the hand (only while HAND_REQUIRED is on)
    if (cryptKey(h.state) === 'open_first') return null; // the door says so (dailyCryptCard.ts)
    // RT2 TODAY'S CRYPT: that day's seed and twist (null while the kill switch is off); never the L7 trial (the same floors for everyone).
    const r = opts.daily
      ? startDailyRun(h.state, h.now(), lunch)
      : startRun(h.state, rngInt(h.rng, 1, 2 ** 31 - 1), h.now(), undefined, lunch, dodgeRunOption(), undefined, newMobsRunOption(), opts.tier); // L7 ?dodge=1, 3.2b ?mobs=1 trials (off = a run as always)
    if (!r) return null;
    // The dungeon hint is done once the player goes in.
    if (!h.commitPaid({ ...h.hintDone(r.state, DUNGEON_HINT), run: r.run }, NOT_ENTERED_NOTICE)) return null;
    if (h.errand) h.dropServe(); // on the way to the taps: the order stays open, no pour comes up over the run
    h.runPaused = false;
    h.runSavedAt = 0;
    return r.run;
  },

  async dungeonInput(h: LocalGameAPI, input: DungeonInput): Promise<RunUpdate | null> {
    const run = h.state.run;
    if (!run || h.runPaused) return null;
    if (input.t === 'catch' && toolProblem(h.state.player, 'net')) return null; // THE CALM MINE: an insect is caught with the net in the hand
    return stepRun(h, run, [input], 0);
  },

  async dungeonAdvance(h: LocalGameAPI, dtMs: number): Promise<RunUpdate | null> {
    const run = h.state.run;
    if (!run) return null;
    if (h.runPaused || !(dtMs > 0)) return { run, result: null, gains: [] };
    return stepRun(h, run, [], dtMs);
  },

  async dungeonPause(h: LocalGameAPI): Promise<void> {
    if (!h.state.run) return;
    h.runPaused = true;
    // The phone may close the game now: the quiet steps since the last save go with it.
    h.saveSoon();
    h.flushSave();
  },

  async dungeonResume(h: LocalGameAPI): Promise<void> {
    // A run saved while Attack was held: nobody holds it now, so it goes on only at a new press.
    const run = h.state.run;
    if (run?.player.attackHold) h.state = { ...h.state, run: { ...run, player: { ...run.player, attackHold: false, targetEnemyId: null, pendingHit: false } } };
    h.runPaused = false;
  },

  async craft(h: LocalGameAPI, recipeId: string, madeBefore = 0): Promise<GainList | null> {
    if (recipeId.startsWith('beach:')) {
      if (!beachAllowed(h, recipeId)) return null;
      const next = beachAction(h.state, recipeId, h.now());
      return next ? h.commitGains(next) : null;
    }
    const recipe = RECIPES.find((r) => r.id === recipeId);
    const next = recipe ? craftRecipe(recipe, h.state, h.now()) : null;
    return next ? h.payGains(next, notMadeNotice(madeBefore)) : null;
  },

  /** SH7 + GP3-3: one try on the Workshop bench (shared/src/bench.ts); saves only when the notes changed. */
  async benchTry(h: LocalGameAPI, slots: readonly BenchSlot[]): Promise<BenchTryResult | null> {
    const out = tryBench(h.state.player, slots);
    if (!out) return null;
    if (out.player !== h.state.player) h.commit({ ...h.state, player: out.player });
    return out.result;
  },

  async buyGear(h: LocalGameAPI, id: ShopGearId): Promise<GainList | null> {
    const next = buyGear(h.state, id, h.now());
    if (!next || !h.commitPaid(next)) return null;
    // Gear and potions are not in the ledger's materials: the piece itself is the gain.
    return [gain(id)];
  },

  async mineStart(h: LocalGameAPI, depth = 1): Promise<DungeonRun | null> {
    if (h.state.run) return null;
    const seed = rngInt(h.rng, 1, 2 ** 31 - 1);
    const r = startMine(h.state, seed, depth, h.now()); // RT3: the visit carries today's seam
    if (!r) return null;
    // MINE CAVES slice 2: the Debug toggle (Settings -> Debug: Start cave mine) swaps the new visit for a cave run while the live flag is off (on since slice 3).
    if (!MINE_CAVES_ENABLED && caveMineDebug()) {
      const p = h.state.player;
      r.run = newCaveRun({ seed, xp: p.xp, gear: activeGear(p), potions: p.potions, skills: bonusesOf(p), worn: workingClothing(p, h.state.look) });
    }
    if (!h.commitPaid({ ...h.hintDone(r.state, MINE_HINT), run: r.run }, NOT_ENTERED_NOTICE)) return null;
    if (h.errand) h.dropServe(); // on the way to the taps: the order stays open, no pour comes up over the run
    h.runPaused = false;
    h.runSavedAt = 0;
    return r.run;
  },

  async smelt(h: LocalGameAPI, bar: BarId, madeBefore = 0): Promise<GainList | null> {
    const next = smelt(h.state, bar, h.now());
    return next ? h.payGains(next, notMadeNotice(madeBefore)) : null; // not on the device = the ore and the gems stay
  },

  async forge(h: LocalGameAPI, piece: GearId | MineGearId): Promise<GainList | null> {
    // M-E: a mine gear id (mineGear.json) makes one wardrobe copy of that clothing piece: a bar + mine finds through the ledger.
    if (isMineGearId(piece)) {
      const made = applyMineGear(h.state, piece, h.now());
      if (!made || !h.commitPaid(made, NOT_MADE_NOTICE)) return null;
      return [gain(piece)];
    }
    // F-A: a rod fitting id (rodUpgrades.json) goes through the same Forge call: bars + fish + thing through the ledger.
    // M-C: a pick fitting id (pickUpgrades.json) too: bars + mine finds through the ledger.
    const fitting = isRodUpgradeId(piece) || isPickUpgradeId(piece);
    const next = isRodUpgradeId(piece)
      ? applyRodUpgrade(h.state, piece, h.now())
      : isPickUpgradeId(piece)
        ? applyPickUpgrade(h.state, piece, h.now())
        : isWeaponId(piece)
          ? forgeWeapon(h.state, piece, h.now())
          : forgePiece(h.state, piece, h.now(), h.wateringOn()); // FV7: the watering can only while watering is on (?water=1 trial)
    if (!next || !h.commitPaid(next, NOT_MADE_NOTICE)) return null;
    return fitting ? [] : [gain(piece)]; // a fitting is no bag item: no popup
  },

  /**
   * Keeps a stepped run. A run that ended is banked at once (finishRun: the ledger, xp, potions)
   * and removed from the state, so it can never be banked twice. A going run is saved when
   * something happened, and at least every RUN_SAVE_EVERY_MS of run time.
   * `stored`: null, and nothing happened, when this step of a going run picked something up and could not be written. An end that could not be
   * written stays in memory: on the device the run is still going, with its finds, until a later save brings the end.
   */
  applyRun(h: LocalGameAPI, stepped: DungeonRun, stored = false): RunUpdate | null {
    // SAVE 95: picked up pouches and the mine chest go first, closed into the bag at home (the commit below keeps them with the run).
    const before = h.state.player;
    const pouches = bagRunFinds(h.state, stepped, h.rng, h.now());
    const next = holdFinds(stepped, pouches.finds);
    if (next.status === 'left' || next.status === 'dead') {
      const banked0 = finishRun({ ...pouches.state, run: null }, next, h.now());
      if (!banked0) {
        // The ledger refused the loot (it never should): this end did not happen. The run stays as it was, loot and all, and may end again.
        if (!unbooked.has(h)) console.error('A finished run could not be booked: it is kept', next.place, next.status);
        unbooked.add(h);
        return { run: { ...h.state.run!, events: [] }, result: null, gains: [] }; // no events: those of the last step were shown already
      }
      // RT2 TODAY'S CRYPT: the day's first clear pays the crypt shards (ledger 'daily_crypt').
      const daily = claimDailyShards(banked0, next, h.now());
      // SURPRISE LADDER V4: every crypt run ends with its chest, closed in the bag in the same commit as the bank.
      const chest = bagRunChest(daily.state, next, h.rng, h.now());
      const banked = chest.state;
      const finds = chest.find ? [...pouches.finds, chest.find] : pouches.finds;
      h.commit(banked);
      const cleared = runTier(next);
      const result: RunResult = {
        status: next.status,
        place: next.place,
        lanternOut: next.events.some((e) => e.t === 'lantern_out'),
        banked: next.banked,
        lost: next.lost,
        // All the xp this end paid: the run's own plus the new Book entries of what came home (bank, daily shards).
        xpGained: banked.player.xp - before.xp,
        levelBefore: before.level,
        levelAfter: banked.player.level,
        floor: next.floor,
        lastHitBy: next.lastHitBy,
        ...(daily.shards > 0 ? { shards: daily.shards } : {}),
        ...(next.place === 'crypt' && next.bossDefeated && cleared > 0 && !cryptTierCleared(before.seen, cleared) ? { tierCleared: cleared } : {}),
      };
      const shardGain = daily.shards > 0 ? [gain(CRYPT_SHARD, daily.shards)] : [];
      return { run: next, result, gains: [...gainsFromRunEvents(next.events), ...shardGain], ...(finds.length > 0 ? { finds } : {}) };
    }
    if (stored && pouches.finds.length > 0) {
      const arrived = next.place === 'mine' && next.events.some((e) => e.t === 'stairs');
      if (!h.commitPaid({ ...(arrived ? noteMineDepth(pouches.state, next.floor) : pouches.state), run: next }, NOT_PICKED_NOTICE)) return null;
      h.runSavedAt = next.timeMs;
      return { run: next, result: null, gains: gainsFromRunEvents(next.events), finds: pouches.finds };
    }
    h.state = pouches.state;
    const worth = next.events.some((e) => e.t !== 'windup') || next.status !== h.state.run?.status;
    // MINE LIFT: arriving at a new mine depth is remembered at once (Player.mineDeepest), not only when the visit ends.
    if (next.place === 'mine' && next.events.some((e) => e.t === 'stairs')) h.state = noteMineDepth(h.state, next.floor);
    // Per-step drawing coordinates belong only to the live reply. Save the original event shape.
    const run = next.events.some(e => 'visualAt' in e) ? {
      ...next,
      events: next.events.map(e => {
        if (!('visualAt' in e)) return e;
        const { visualAt: _point, ...event } = e;
        return event;
      }),
    } : next;
    if (worth || next.timeMs - h.runSavedAt >= RUN_SAVE_EVERY_MS) {
      h.runSavedAt = next.timeMs;
      h.commit({ ...h.state, run });
    } else {
      h.state = { ...h.state, run };
    }
    return { run: next, result: null, gains: gainsFromRunEvents(next.events), ...(pouches.finds.length > 0 ? { finds: pouches.finds } : {}) };
  },
};
