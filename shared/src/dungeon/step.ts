// The real-time dungeon (brief section 10): step(run, inputs, dtMs, rng) applies the inputs, then
// runs fixed DUNGEON_TICK_MS ticks (the rest of dtMs waits in run.carryMs). Pure and deterministic:
// no Date.now and no Math.random; the same run, inputs, dtMs and rng give the same result.
//
// - click_point: walk there (nav grid path). click_enemy: walk next to it; the click is one hit if
//   the attack cooldown is ready at the moment of the click (otherwise the click is ignored); the
//   hit lands at once when in reach, else when the player gets there. No auto-attack.
// - Input times are exact (run.timeMs + run.carryMs), so the 350 ms cooldown is not rounded to
//   ticks. drink_potion heals at once (1 s between potions). choose_exit answers the exit choice.
// - Enemies chase within ENEMY_CHASE_RANGE (straight when they see the player, else a nav path),
//   start a wind-up within ATTACK_REACH with clear sight (ENEMIES[kind].windupMs, + Parry), and miss if sight
//   is blocked or the player is beyond ENEMY_MISS_RANGE when it ends. Bats make half of their
//   moves in a random direction.
// - Q9 dodge / Q10 attack button (combat.ts): a roll with a safe window ('dodged'), and the attack button's auto target + hold.
// - Walking onto the exit pauses the run (status 'exit_choice') until choose_exit.
// - The mine (step 9c, run.place 'mine'): click_rock walks next to a rock and swings (one swing per
//   tap, PICKAXE_COOLDOWN_MS apart, like hits); a broken rock drops ore (and maybe a gem) into the
//   bag. 'leave' walks out at once with everything; so does the lantern running out. At 0 hp the
//   player is carried out and loses half of each ore (rounded down), nothing else. Enemies there give
//   xp but no rare drops.

import {
  ATTACK_REACH,
  CAVE_GUARDIAN_KIND,
  CAVE_GUARDIAN_WINDUP_PLUS_MS,
  CHEST_OPEN_REACH,
  DEATH_GOLD_LOSS,
  DUNGEON_TICK_MS,
  ENEMIES,
  ENEMY_CHASE_RANGE,
  ENEMY_MISS_RANGE,
  ENEMY_REPATH_MS,
  ENEMY_STOP_PX,
  FINISHER_RECOVER_MS,
  PACK_WINDUP_WAIT_MS,
  MIMIC_WAKE_MS,
  TWIN_OOZE_SPLIT_COUNT,
  TWIN_OOZE_SPLIT_SPREAD_PX,
  TWIN_OOZE_SPLIT_WAIT_MS,
  MIMIC_XP,
  PLAYER_ATTACK_REACH,
  PLAYER_DUNGEON_SPEED,

  GEM_PICKUP_REACH,
  ENEMY_GEM_RANK,
  ROCK_GEM_RANK,
  MINE_REACH,
  ROCK_ORE_MAX,
  ROCK_ORE_MIN,
  RARE_DROP_CHANCE,
  DROP_CAP_PER_ROOM,
  DROP_POP_MS,
  GEMS_GAIN_ID,
} from '../config.ts';
import { nextFloorPouches, openPouch, pouchInReach, sweepPouches, tickPouches } from './minePouch.ts';
import { dropsLoot, inMagnet, magnetStep, nextDropId, scatterArc, spawnDrops, stepDrops, type Drop, type DropItem } from '../drops.ts';
import { gemStacks } from '../gemStacks.ts';
import { POTION } from '../gear.ts';
import { gemDrop, type GemSource } from '../gems.ts';
import { getFoodType } from '../materials.ts';
import { attackBonusAt, levelForXp, maxHpAt } from '../levels.ts';
import { xpFor } from '../xp.ts';
import { findPath, lineOfSight, type NavGrid } from '../nav.ts';
import { rngInt } from '../rng.ts';
import type { Rank, FoodId, Point, Rng } from '../types.ts';
import { chestHasSpore } from './spore.ts';
import { chestLocked, lockChest } from './floorFinds.ts';
import { generateFloor, makeEnemy } from './generate.ts';
import { guardianStep } from './caveGuardian.ts';
import { digAfterWalk, digHazardTick, digInput, digWalkTarget, ropeUpBreak, ropeUpInput, ropeUpTick, type DigHooks } from './mineStep.ts';
import { generateDigMine } from './mineGen.ts';
import { blockAt, dungeonNavGrid, onFloor } from './grid.ts';
import { getLootTable, rollLoot, type EnemyTableId, type Loot } from './loot.ts';
import { caveFloor, emptyRunBag, type DungeonInput, type DungeonRun, type Enemy, type ExitChoice, type FoodBuff, type GemPickup, type Rock, type RunBag, type RunPlayer } from './run.ts';
import { addToBag, bagLoot } from './runBag.ts';
import { applyDodge } from './dodgeSpawn.ts';
import { applyElders, elderHit, elderOf, elderRestMs, elderSpeedMult, elderWander, elderXp } from './elders.ts';
import { applyNewMobs, isNewMobKind, newMobTick } from './newMobs.ts';
import { applyCryptMobs, applyMineMobs, bellRingMs, breakLid, lidGuards, miteLoot, moreMobTick } from './moreMobs.ts';
import { applyLibraryFoes, libraryWalk } from './libraryFoes.ts';
import { applyTwist, extraChestRolls, runTwist } from './dailyTwists.ts';
import { isRangedKind, rangedEnemyTick, rangedWindupOf, resetDodge, tickDodge } from './ranged.ts';
import { packFight, spreadFight, type PackPlan } from './cryptFight.ts';
import { pairUp } from './duos.ts';
import { foeMoveKind, foeMoveTick } from './foeMoves.ts';
import { clonePacks, openBoss, openFoe, packAfterKill, packFlush, packAsleep, packMark, packTouched, packWakeTick, startPacks, windupSlotFree } from './fight2Packs.ts';
import { tierHitPlus, withKingGuards } from './cryptTiers.ts';
import { firstStrikePlus, floorShrine, ironSkinCut, shrineInput, stairsHealShare } from './shrine.ts';
import { spreadFoes } from './spacing.ts';
import { applySmash, batAsleep, headOff, headTick, landmarkInput, smashAfterWalk, smashInput, smashNearest, wardEats, type SmashHooks } from './cryptLife.ts';
import { carriedOutSplit } from './stopPoint.ts';
import { bossAfterHit, bossExposedPlus, bossMoveWindup, bossTick } from './bossPhases.ts';
import { floorTraps, trapTick } from './traps.ts';
import { unstuckInput } from './unstuck.ts';
import { openCache, splitOnDeath, startCacheFloor } from './caches.ts';
import { floorRunes, noRunes, runeTick, runesSealed } from './runeGate.ts';
import { withVeinHearts } from './veinHeart.ts';
import { withOreSizes } from './oreSize.ts';
import { isCalmShaft, shaftHeal, shaftOffers, withShaft, type MineShaft } from './mineShafts.ts';
import { gateInput, hasWard, wardPicks } from './gateChoice.ts';
import { moodRuleOf } from './floorMood.ts';
import { comboStepOf, enemyStopPx, finisherDamage, finisherTargets, pushEnemy, pushPxOf, stagger, staggerTick } from './fight2.ts';
import { tallyBonus, withTally } from './mineTally.ts';
import { generateHollow, isHollowDepth } from './mineHollow.ts';
import { bagThings, cartBanksHere } from './oreCart.ts';
import { mineCritterDrop } from './mineCritters.ts';
import { bugAfterWalk, bugPays, bugTick, bugWalkTarget, calmFloor, catchInput, catchPace, type MineBug } from './mineBugs.ts';
import { getBug } from '../bugTypes.ts';
import { attackTarget, isDodgeSafe, isFoe, isRolling as rollingAt, rollTick, startDodge, useTarget } from './combat.ts';
import { damageTakenOf, enemyWindupOf, foodHealOf, heavyHitOf, maxHpScaled, oreQtyOf, pickCooldownOf, potionHealOf, rockGemChanceOf, runSpeedOf } from '../skillRules.ts';

const TICK = DUNGEON_TICK_MS;
/** A mimic's enemy id: this plus the chest id. */
export const MIMIC_ID_BASE = 1000;

/** What the Book counts: the foe the player saw, never the one it pays as (enemyTypeOf). */
export const bookTypeOf = (e: Pick<Enemy, 'kind' | 'mimic'>): string => (e.mimic ? 'mimic' : e.kind);

/** The enemy's type for its drops: its kind, 'mimic', or the kind whose table it shares. */
export function enemyTypeOf(e: Pick<Enemy, 'kind' | 'mimic' | 'paysAs'>): EnemyTableId {
  if (e.mimic) return 'mimic';
  if (e.paysAs) return enemyTypeOf({ kind: e.paysAs, mimic: false });
  // The Twin Ooze and its small ones are slimes for drops.
  if (e.kind === 'twin_ooze' || e.kind === 'ooze_bit') return 'slime';
  // 3.2b: the Wickling drops as a slime, the Tomb Ram as a skeleton, until they get their own table (OWNER OPEN).
  if (e.kind === 'wickling') return 'slime';
  if (e.kind === 'tomb_ram') return 'skeleton';
  if (e.kind === 'lid_warden' || e.kind === 'bell_keeper') return 'skeleton';
  // LIBRARY FOES: without paysAs (an older saved run) they pay as a bat and a shooter.
  if (e.kind === 'bite_book') return 'bat';
  if (e.kind === 'ink_spirit') return 'skeleton';
  if (e.kind === 'pebble_mite' || e.kind === 'rock_worm' || e.kind === 'glint_beetle') return 'slime';
  // L7: the Ash Bowman and the Laser Sentinel drop as skeletons until they get their own table (OWNER OPEN).
  return e.kind === 'ash_bowman' || e.kind === 'laser_sentinel' ? 'skeleton' : e.kind;
}

/** The plain xp of a kill (before the elder's extra). A stand-in gives the whole xp of the foe it replaced: a twin ooze with its small ones. */
function killXp(e: Pick<Enemy, 'kind' | 'mimic' | 'paysAs'>): number {
  if (e.mimic) return MIMIC_XP;
  return ENEMIES[e.paysAs ?? e.kind].xp + (e.paysAs === 'twin_ooze' ? TWIN_OOZE_SPLIT_COUNT * ENEMIES.ooze_bit.xp : 0);
}

/** PER-ENEMY WIND-UP: the full wind-up of this enemy in this run (its kind + the player's Parry), ms. */
export function windupTotalOf(r: Pick<DungeonRun, 'player' | 'dodge'> & Partial<Pick<DungeonRun, 'moodRules' | 'place' | 'seed' | 'floor' | 'dig' | 'packs'>>, e: Partial<Pick<Enemy, 'id' | 'ringing' | 'move'>> & Pick<Enemy, 'kind' | 'boss'>): number {
  if (e.ringing) return bellRingMs(r, e);
  if (e.move?.ms) return e.move.ms; // C6: a later blow of a row
  if (e.boss?.move) return bossMoveWindup(r, e.boss.move); // D17: the king's phase moves
  if (isRangedKind(e.kind)) return rangedWindupOf(r, e.kind);
  // BIG-CRYPT-1 'Echoing': the plain melee wind-up (not the new monsters' own) rings longer.
  const plus = !isNewMobKind(e.kind) && r.moodRules && r.place !== undefined && r.seed !== undefined && r.floor !== undefined ? (moodRuleOf({ moodRules: r.moodRules, place: r.place, seed: r.seed, floor: r.floor })?.windupPlusMs ?? 0) : 0;
  const warden = r.dig?.guardian !== undefined && r.dig.guardian.id === e.id ? CAVE_GUARDIAN_WINDUP_PLUS_MS : 0;
  return enemyWindupOf(e.kind, r.player.skill) + plus + warden;
}

/** How far this enemy's wind-up is, 0 (just started or none) to 1 (the hit lands); for the client tell. */
export function windupProgressOf(r: Pick<DungeonRun, 'player' | 'dodge'> & Partial<Pick<DungeonRun, 'moodRules' | 'place' | 'seed' | 'floor' | 'dig' | 'packs'>>, e: Partial<Pick<Enemy, 'id' | 'ringing' | 'move'>> & Pick<Enemy, 'kind' | 'windupMs' | 'boss'>): number {
  if (e.windupMs <= 0) return 0;
  const total = windupTotalOf(r, e);
  return Math.min(1, Math.max(0, 1 - e.windupMs / total));
}

function canStrike(grid: NavGrid, player: Point, enemy: Point): boolean {
  return distance(player, enemy) <= PLAYER_ATTACK_REACH && lineOfSight(grid, player, enemy);
}

export function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** Copies everything step changes (the map is never changed and is shared). */
function cloneRun(run: DungeonRun): DungeonRun {
  return {
    ...run,
    player: { ...run.player, food: [...run.player.food], buffs: [...run.player.buffs] },
    enemies: run.enemies.map((e) => ({ ...e })),
    chests: run.chests.map((c) => ({ ...c })),
    rocks: run.rocks.map((x) => ({ ...x })),
    ...(run.dig ? { dig: { ...run.dig, hits: { ...run.dig.hits }, hazards: run.dig.hazards.map((h) => ({ ...h })), rare: [...run.dig.rare], ...(run.dig.bugs ? { bugs: run.dig.bugs.map((b) => ({ ...b })) } : {}), ...(run.dig.great ? { great: { ...run.dig.great } } : {}) } } : {}),
    pickups: run.pickups.map((x) => ({ ...x })),
    ...(run.drops ? { drops: run.drops.map((x) => ({ ...x })) } : {}),
    ...(run.dodge ? { dodge: { ...run.dodge, shots: (run.dodge.shots ?? []).map((x) => ({ ...x })), beams: (run.dodge.beams ?? []).map((x) => ({ ...x })), emitters: run.dodge.emitters ?? [] } } : {}),
    bag: { ...run.bag },
    banked: { ...run.banked },
    lost: { ...run.lost },
    kills: { ...run.kills },
    met: [...run.met],
    ...(run.bugs ? { bugs: { ...run.bugs } } : {}),
    ...(run.packs ? { packs: clonePacks(run.packs) } : {}),
    ...(run.elderMet ? { elderMet: [...run.elderMet] } : {}),
    ...(run.elderKills ? { elderKills: { ...run.elderKills } } : {}),
    events: [],
  };
}

export function step(run: DungeonRun, inputs: readonly DungeonInput[], dtMs: number, rng: Rng): DungeonRun {
  const r = cloneRun(run);
  for (const input of inputs) applyInput(r, input, rng);
  if (r.status !== 'active') {
    r.carryMs = 0;
    return r;
  }
  let left = r.carryMs + Math.max(0, dtMs);
  while (left >= TICK && r.status === 'active') {
    tick(r, rng);
    left -= TICK;
  }
  r.carryMs = r.status === 'active' ? left : 0;
  return r;
}

/** True while the run waits for the exit choice. */
export function isPaused(run: DungeonRun): boolean {
  return run.status === 'exit_choice';
}

/** The choices at the exit: deeper only when there is a deeper floor and (C5 RUNE GATE) every rune key of the floor was taken. */
export function exitChoices(run: DungeonRun): ExitChoice[] {
  return run.floor < run.maxFloors && !runesSealed(run) ? ['deeper', 'leave', 'stay'] : ['leave', 'stay'];
}

function applyInput(r: DungeonRun, input: DungeonInput, rng: Rng): void {
  const p = r.player;
  const now = r.timeMs + r.carryMs;
  if (input.t === 'choose_exit') {
    if (r.status !== 'exit_choice') return;
    // SK-2: reaching an exit (going deeper or out through it) gives xp; a mine 'leave' from anywhere does not.
    const exitXp = (): void => gainRunXp(r, xpFor({ t: r.dig ? 'mine_exit' : 'floor_exit' }));
    if (input.choice === 'leave') {
      exitXp();
      payTally(r);
      leave(r);
    } else if (input.choice === 'deeper' && r.floor < r.maxFloors && !runesSealed(r)) {
      const shaft = shaftOffers(r)?.find((x) => x.id === input.shaft) ?? null;
      exitXp();
      payTally(r);
      deeper(r, shaft);
    }
    else if (input.choice === 'stay') {
      r.status = 'active';
      p.exitArmed = false;
    }
    return;
  }
  if (input.t === 'exit_mode') {
    // TWO THUMBS: only the dig mine's ladder waits for ACTION; false drops the field (the old automatic exit choice).
    if (input.manual) r.manualExit = true;
    else delete r.manualExit;
    return;
  }
  if (r.status !== 'active') return;
  if (input.t === 'use') {
    useInput(r, rng, input.pouchId);
    return;
  }
  const grid = dungeonNavGrid(r.map);
  // J6: walking, digging or hitting breaks a rope-up channel.
  if (input.t === 'click_point' || input.t === 'click_dig' || input.t === 'click_enemy' || input.t === 'click_rock' || input.t === 'dodge' || input.t === 'attack' || input.t === 'catch') ropeUpBreak(r, 'moved');
  if (p.targetBug != null && (input.t === 'click_point' || input.t === 'click_dig' || input.t === 'rope_up' || input.t === 'unstuck')) p.targetBug = null;
  // Q10: walking, digging or a tap on something else ends a held attack.
  if (input.t === 'click_point' || input.t === 'click_dig' || input.t === 'click_rock' || input.t === 'click_enemy' || input.t === 'attack_release') p.attackHold = false;
  // D2 C3: any other walk or fight input drops the walk to a breakable.
  if (p.targetSmash != null && (input.t === 'click_point' || input.t === 'click_dig' || input.t === 'click_rock' || input.t === 'click_enemy' || input.t === 'attack' || input.t === 'dodge')) p.targetSmash = null;
  if (input.t === 'leave') {
    if (r.place === 'mine') leave(r);
  } else if (input.t === 'rope_up') {
    ropeUpInput(r, now);
  } else if (input.t === 'unstuck') {
    unstuckInput(r);
  } else if (input.t === 'abandon') {
    if (r.place !== 'crypt') return;
    r.abandoned = true;
    die(r);
  } else if (input.t === 'click_point') {
    const path = findPath(grid, p, { x: input.x, y: input.y });
    if (!path) return;
    p.path = path.slice(1);
    p.targetEnemyId = null;
    p.pendingHit = false;
    p.targetRockId = null;
    p.pendingSwing = false;
    p.targetDig = null;
    p.pendingDig = false;
  } else if (input.t === 'click_dig') {
    digInput(r, input.c, input.r, now, rng, digHooks(r, rng), input.tap === true);
  } else if (input.t === 'catch') {
    catchInput(r, input.id);
  } else if (input.t === 'click_rock') {
    const rock = r.rocks.find((x) => x.id === input.id);
    if (!rock) return;
    p.targetRockId = rock.id;
    p.targetEnemyId = null;
    p.pendingHit = false;
    p.path = [];
    if (now < p.pickReadyAt) {
      p.pendingSwing = false; // a tap during the cooldown is ignored (it only keeps walking there)
      return;
    }
    if (distance(p, rock) <= MINE_REACH) swing(r, rock, now, rng);
    else p.pendingSwing = true;
  } else if (input.t === 'click_enemy') {
    const e = r.enemies.find((x) => x.id === input.id);
    if (!e || (!isFoe(e) && e.kind !== 'pebble_mite')) return; // a mite still a rock may be hit too
    p.targetEnemyId = e.id;
    p.targetRockId = null;
    p.pendingSwing = false;
    p.targetDig = null;
    p.pendingDig = false;
    p.path = [];
    if (now < p.attackReadyAt) {
      p.pendingHit = false; // a click during the cooldown is ignored (it only keeps walking there)
      return;
    }
    if (canStrike(grid, p, e) && !rollingAt(p, now)) hit(r, e, now, rng);
    else p.pendingHit = true;
  } else if (input.t === 'dodge') {
    startDodge(r, now, input.dx, input.dy);
  } else if (input.t === 'attack') {
    const e = attackTarget(r, input.id);
    if (!e) {
      p.attackHold = false;
      r.events.push({ t: 'no_target' });
      return;
    }
    p.targetEnemyId = e.id;
    p.targetRockId = null;
    p.pendingSwing = false;
    p.targetDig = null;
    p.pendingDig = false;
    p.path = [];
    p.attackHold = input.hold === true;
    if (now < p.attackReadyAt) {
      p.pendingHit = false; // as a click: one press during the cooldown is ignored (a held one hits when it is ready)
      return;
    }
    if (canStrike(grid, p, e) && !rollingAt(p, now)) hit(r, e, now, rng);
    else p.pendingHit = true;
  } else if (input.t === 'drink_potion') {
    if (p.potions <= 0 || now < p.potionReadyAt || p.hp >= p.maxHp) return;
    const healed = Math.min(potionHealOf(POTION.heal, p.skill), p.maxHp - p.hp);
    p.hp += healed;
    p.potions -= 1;
    p.potionReadyAt = now + POTION.cooldownMs;
    r.events.push({ t: 'potion', healed });
  } else if (input.t === 'eat') {
    eat(r, now);
  } else if (input.t === 'smash') {
    smashInput(r, input.id, grid, smashHooks(r, rng)); // D2 C3
  } else if (input.t === 'landmark') {
    landmarkInput(r, input.pick); // D2 M10
  } else if (input.t === 'shrine') {
    shrineInput(r, input.pick); // D23 SHRINE
  } else if (input.t === 'gate') {
    gateInput(r, input.pick); // BIG-CRYPT-1 the rune gate's gift
  }
}

/**
 * TWO THUMBS ACTION 'Use': the nearest unopened chest within ACTION_USE_REACH opens (or wakes as a mimic) as if walked onto; else at the
 * open exit within reach the dig mine goes one depth deeper at once (exit xp, like choose_exit 'deeper'), the last depth and the crypt
 * stairs ask the exit choice. Nothing in reach = a 'no_use' event.
 */
function useInput(r: DungeonRun, rng: Rng, pouchId?: number): void {
  if (r.player.targetBug != null) r.player.targetBug = null;
  // A stale tap must never activate another pouch, chest or exit.
  if (pouchId !== undefined) {
    const pouch = pouchInReach(r, pouchId);
    if (pouch) openPouch(r, pouch);
    return;
  }
  const u = useTarget(r);
  if (u === null) {
    if (smashNearest(r, smashHooks(r, rng))) return; // D2 C3: a breakable in reach
    r.events.push({ t: 'no_use' });
    return;
  }
  const p = r.player;
  if (u.kind === 'chest') {
    if (chestLocked(r, u.chest)) r.events.push({ t: 'chest_shut', chestId: u.chest.id, left: r.enemies.filter((e) => e.hp > 0 && u.chest.guards!.includes(e.id)).length });
    else openChest(r, u.chest, rng);
    return;
  }
  if (u.kind === 'pouch') {
    openPouch(r, u.pouch);
    return;
  }
  p.path = [];
  p.targetEnemyId = null;
  p.pendingHit = false;
  p.attackHold = false;
  // TWO SHAFTS: with a choice of shafts Down asks which one (the exit choice).
  if (r.dig && r.floor < r.maxFloors && !shaftOffers(r)) {
    gainRunXp(r, xpFor({ t: 'mine_exit' }));
    payTally(r);
    deeper(r);
    return;
  }
  p.roll = null;
  r.status = 'exit_choice';
  r.events.push({ t: 'exit' });
}

/** A chest the player reached (walked onto, or ACTION 'Use'): it goes closed into the bag, or a mimic wakes. */
function openChest(r: DungeonRun, c: DungeonRun['chests'][number], rng: Rng): void {
  if (r.bagShut) return;
  if (c.mimic) {
    r.chests = r.chests.filter((x) => x.id !== c.id);
    if (r.caches) cacheOpened(r); // a sprung mimic counts, it pays nothing
    // It opens like a chest, then waits MIMIC_WAKE_MS before its first wind-up (fair to dodge).
    // (+ one tick: it already counts down in this tick.)
    const e = { ...makeEnemy(MIMIC_ID_BASE + c.id, 'skeleton', r.floor, c.x, c.y, true), cooldownMs: MIMIC_WAKE_MS + TICK };
    r.enemies = [...r.enemies, e];
    r.events.push({ t: 'mimic', enemyId: e.id, chestId: c.id });
    return;
  }
  c.opened = true;
  r.events.push({ t: 'chest', chestId: c.id });
  takeChest(r, c.id, c.kind === 'golden', c, rng);
}

/**
 * SAVE 95 (owner 1 Jan 2027): a chest is not opened where it stands, it goes closed into the bag at home. What is in it is rolled now, the same rolls in
 * the same order as when it was opened on the spot (table, the gilded day's extra thing, the spore of its chest id, its gems), so the odds did not change.
 * Nothing of it ever was in the run bag: a fall cannot take it.
 */
function takeChest(r: DungeonRun, chestId: number, golden: boolean, at: Point, rng: Rng): void {
  const table = getLootTable(golden ? 'golden_chest' : 'wooden_chest');
  const loot: Loot[] = rollLoot(table, rng).map(({ item, qty }) => ({ item, qty }));
  // RT2 TODAY'S CRYPT: a 'gilded chests' twist rolls the same table again, ITEMS ONLY (never more gold; the gems below stay as they are).
  const more = extraChestRolls(r);
  for (let i = more; i > 0; i--) loot.push(...itemsOnlyRoll(table, rng).map(({ item, qty }) => ({ item, qty })));
  // Step 9b: sometimes a glowcap spore for the farm. BIG-CRYPT-1 'Glowing': always.
  const glowing = moodRuleOf(r)?.sporeChests === true;
  if (chestHasSpore(r.seed, chestId) || glowing) loot.push({ item: 'glowcap_spore', qty: 1 });
  if (r.caches) cacheOpened(r);
  const gems = gemDrop('chest', golden ? 'rare' : 'common', rng);
  if (gems > 0) loot.push({ item: GEMS_GAIN_ID, qty: gems });
  r.events.push({ t: 'chest_found', chest: golden ? 'crypt_golden' : 'crypt_wooden', loot, x: at.x, y: at.y, ...(more > 0 ? { extra: true as const } : {}), ...(glowing ? { spore: true as const } : {}) });
}

/** Counted caches (caches.ts): one more found on this floor (what it holds is in the bag at home already). */
function cacheOpened(r: DungeonRun): void {
  r.caches = openCache(r.caches!);
  r.events.push({ t: 'cache', opened: r.caches.opened, total: r.caches.total });
}

/** Mine floor tally (mineTally.ts): every vein of this cave floor cleared = the sure bonus, once, as the player goes on through the ladder. */
function payTally(r: DungeonRun): void {
  const bonus = r.dig ? tallyBonus(r.dig) : null;
  if (!bonus || !r.dig?.tally) return;
  r.dig = { ...r.dig, tally: { ...r.dig.tally, paid: true } };
  addLoot(r, [bonus]);
  r.events.push({ t: 'tally_bonus', item: bonus.item, qty: bonus.qty });
}

/** D2 C3: the wooden chest hidden in a breakable comes out closed: the same as taking one that stands on the floor. */
function smashHooks(r: DungeonRun, rng: Rng): SmashHooks {
  return { stash: (chestId, at) => takeChest(r, chestId, false, at, rng) };
}

/** RT2: ONE find from a table without its gold (the first item of up to 4 tries; else nothing). */
function itemsOnlyRoll(table: ReturnType<typeof getLootTable>, rng: Rng): ReturnType<typeof rollLoot> {
  for (let k = 0; k < 4; k++) {
    const got = rollLoot(table, rng).filter((l) => l.item !== 'gold');
    if (got.length > 0) return [got[0]!];
  }
  return [];
}

/** What eating this food now would do: heal (when hurt and the potion cooldown is ready), or a buff
 *  not taken yet on this run. Null = it would do nothing now. */
function foodUse(p: RunPlayer, id: FoodId, now: number): { heal: number; buff: FoodBuff | null } | null {
  const e = getFoodType(id).effect;
  if (e.kind === 'heal') return p.hp < p.maxHp && now >= p.potionReadyAt ? { heal: Math.min(foodHealOf(e.amount, p.skill), p.maxHp - p.hp), buff: null } : null;
  return p.buffs.includes(e.kind) ? null : { heal: 0, buff: e.kind };
}

/**
 * Eats the first food in the lunch box that does something now (section 10b): healing food heals
 * and shares the potions' cooldown; each buff kind works once per run. A food that would do
 * nothing stays in the box.
 */
function eat(r: DungeonRun, now: number): void {
  const p = r.player;
  const k = p.food.findIndex((id) => foodUse(p, id, now) !== null);
  const id = p.food[k];
  if (id === undefined) return;
  const use = foodUse(p, id, now)!;
  p.food.splice(k, 1);
  if (use.heal > 0) {
    p.hp += use.heal;
    p.potionReadyAt = now + POTION.cooldownMs;
  }
  if (use.buff) {
    const e = getFoodType(id).effect;
    p.buffs.push(use.buff);
    if (e.kind === 'attack') {
      p.attackMin += e.amount;
      p.attackMax += e.amount;
    } else if (e.kind === 'max_hp') {
      p.maxHp += e.amount;
      p.hp += e.amount;
    } else if (e.kind === 'attack_cooldown') {
      p.attackCooldownMs = Math.min(p.attackCooldownMs, e.amount);
    }
  }
  r.events.push({ t: 'eat', food: id, healed: use.heal, buff: use.buff });
}

/** What the dig mine's code needs from this file (the loot bag and the gem piles). */
function digHooks(r: DungeonRun, rng: Rng): DigHooks {
  return {
    addLoot: (loot, at) => (at ? dropLoot(r, loot, at) : addLoot(r, loot)),
    addFiller: (loot, at) => {
      if (at) {
        dropLoot(r, [loot], at, true); // OB-8: on the ground too; it only goes in if it fits (soft)
        return;
      }
      const added = addToBag(r.bag, [loot], r.player.bagSlots);
      if (added.leftBehind.length > 0) return; // a full bag never loses ore to filler
      r.bag = added.bag;
      r.events.push({ t: 'loot', item: loot.item, qty: loot.qty });
    },
    dropGems: (rank, at) => dropGems(r, 'rock', rank, at, rng),
    gainXp: (xp) => gainRunXp(r, xp),
    greatDown: (cell, at) => greatStoneDown(r, cell, at, rng),
  };
}

function hit(r: DungeonRun, e: Enemy, now: number, rng: Rng): void {
  if (r.fight2) return hit2(r, e, now, rng); // C1 FIGHT 2: combo, finisher, real knockback, stagger
  const p = r.player;
  p.hitCount = (p.hitCount ?? 0) + 1;
  const damage = rngInt(rng, p.attackMin, p.attackMax) * (heavyHitOf(p.hitCount, p.skill) ? 2 : 1) + firstStrikePlus(r, e) + bossExposedPlus(r, e); // Bone breaker; D23 'first_strike'; D17 armour off
  e.hp -= damage;
  p.attackReadyAt = now + p.attackCooldownMs;
  p.pendingHit = false;
  r.events.push({ t: 'hit', enemyId: e.id, damage });
  if (e.hp <= 0) kill(r, e, rng);
  else {
    headOff(r, e); // D2 M2: a skeleton at half hp loses its head
    bossAfterHit(r, e); // D17: the king's next phase (armour falls off)
  }
}

/** C1 FIGHT 2 (fight2.ts): the hit of a run started with the switch. ONE damage roll, also when the finisher hits more than one. */
function hit2(r: DungeonRun, e: Enemy, now: number, rng: Rng): void {
  const p = r.player;
  p.hitCount = (p.hitCount ?? 0) + 1;
  const stepNo = comboStepOf(p, now);
  const finisher = stepNo === 3;
  const rolled = rngInt(rng, p.attackMin, p.attackMax) * (heavyHitOf(p.hitCount, p.skill) ? 2 : 1); // Bone breaker
  const base = finisher ? finisherDamage(rolled) : rolled;
  const targets = finisher ? finisherTargets(r, e) : [e];
  p.combo = { step: stepNo, at: now };
  delete p.openUntil; // C4: the opening is spent
  p.attackReadyAt = now + p.attackCooldownMs + (finisher ? FINISHER_RECOVER_MS : 0);
  p.pendingHit = false;
  const grid = dungeonNavGrid(r.map);
  for (const t of targets) {
    if (!finisher && lidGuards(t, p)) {
      r.events.push({ t: 'blocked', enemyId: t.id }); // the lid takes it; the combo goes on
      continue;
    }
    const damage = base + firstStrikePlus(r, t) + bossExposedPlus(r, t); // D23 'first_strike'; D17 armour off
    t.hp -= damage;
    r.events.push(t === e ? { t: 'hit', enemyId: t.id, damage, step: stepNo, ...(finisher ? { finisher: true as const, ids: targets.map((x) => x.id) } : {}) } : { t: 'hit', enemyId: t.id, damage, step: stepNo, cleave: true });
    if (t.hp <= 0) {
      const mark = packMark(r); // C5: a pack member's loot waits for the room to be clear
      kill(r, t, rng);
      packAfterKill(r, t, mark);
      continue;
    }
    pushEnemy(r, t, pushPxOf(finisher), grid);
    if (finisher) {
      stagger(r, t);
      breakLid(t);
    }
    headOff(r, t); // D2 M2: a skeleton at half hp loses its head
    bossAfterHit(r, t); // D17: the king's next phase (armour falls off)
  }
}

/** One pickaxe swing at a rock (step 9c). Mithril needs the steel pickaxe. */
function swing(r: DungeonRun, rock: Rock, now: number, rng: Rng): void {
  const p = r.player;
  p.pickReadyAt = now + pickCooldownOf(p.skill);
  p.pendingSwing = false;
  if (rock.kind === 'mithril' && !p.minesMithril) {
    r.events.push({ t: 'too_hard', rockId: rock.id });
    return;
  }
  const strong = (p.skill?.doubleStrikePct ?? 0) > 0 && rng() < (p.skill?.doubleStrikePct ?? 0) / 100; // Double strike: a swing sometimes counts double
  const hits = Math.min(rock.hitsLeft, p.hitsPerSwing * (strong ? 2 : 1));
  rock.hitsLeft -= hits;
  r.events.push({ t: 'swing', rockId: rock.id, hits });
  if (rock.hitsLeft > 0) return;
  r.rocks = r.rocks.filter((x) => x.id !== rock.id);
  p.targetRockId = null;
  r.events.push({ t: 'rock_broken', rockId: rock.id });
  const loot: Loot[] = [{ item: `${rock.kind}_ore`, qty: oreQtyOf(rngInt(rng, ROCK_ORE_MIN, ROCK_ORE_MAX), p.skill, rng) }];
  if (rng() < rockGemChanceOf(p.skill)) loot.push({ item: 'gem', qty: 1 });
  addLoot(r, loot, rock);
  dropGems(r, 'rock', ROCK_GEM_RANK[rock.kind], rock, rng);
}

/**
 * Rolls gems for a source (step BG4) and lays them on the floor at a point; they count once the player picks them
 * up. `direct` puts them in the bag at once (the boss: the bag is banked in the same step).
 */
function dropGems(r: DungeonRun, source: GemSource, rank: Rank, at: Point, rng: Rng, direct = false): void {
  const qty = gemDrop(source, rank, rng);
  if (qty <= 0) return;
  let id = r.pickups.reduce((m, x) => Math.max(m, x.id), r.timeMs) + 1;
  // An earlier kill in this same swing may already have reserved a whole stack.
  for (const pack of r.packs ?? []) {
    for (const g of pack.held?.pickups ?? []) id = Math.max(id, g.id + 1);
  }
  if (direct) {
    r.bag.gems += qty;
    r.events.push({ t: 'gem_pickup', id, qty, visualAt: { x: at.x, y: at.y } });
    return;
  }
  // GEM STACKS (owner 2 Dec): the amount lies as denomination gems, spread a little round the point (a hash of the id, no rng). One
  // 'gem_drop' event per drop as before (its id = the first piece; caveSim counts drops, not pieces).
  const pieces = gemStacks(qty);
  pieces.forEach((piece, i) => {
    const o = pieces.length > 1 ? scatterArc(id + i, i, pieces.length) : { vx: 0, vy: 0 };
    r.pickups.push({ id: id + i, x: at.x + (o.vx * DROP_POP_MS) / 1000, y: at.y + (o.vy * DROP_POP_MS) / 1000, qty: piece.value, bornMs: r.timeMs });
  });
  r.events.push({ t: 'gem_drop', id, x: at.x, y: at.y, qty });
}

/**
 * Gem piles: one within GEM_PICKUP_REACH goes into the run bag at once (as before); one inside the magnet radius (DROP_MAGNET_PX, after
 * DROP_PICKUP_DELAY_MS) flies to the player on the OB-8 magnet (drops.ts magnetStep) and goes in on arrival. Each piece pays its own value.
 */
function collectGems(r: DungeonRun): void {
  const p = r.player;
  const left: GemPickup[] = [];
  for (const g0 of r.pickups) {
    let g = g0;
    if (distance(p, g) > GEM_PICKUP_REACH) {
      const ageMs = r.timeMs - (g.bornMs ?? -Infinity);
      const asDrop: Drop = { id: g.id, item: 'gem', qty: g.qty, rank: 'common', x: g.x, y: g.y, vx: g.vx ?? 0, vy: g.vy ?? 0, ageMs, state: g.fly ? 'magnet' : 'rest' };
      if (inMagnet(asDrop, p)) {
        const m = magnetStep(asDrop, p, TICK);
        g = { ...g, x: m.x, y: m.y, vx: m.vx, vy: m.vy, fly: true };
      }
    }
    if (distance(p, g) <= GEM_PICKUP_REACH) {
      r.bag.gems += g.qty;
      r.events.push({ t: 'gem_pickup', id: g.id, qty: g.qty });
    } else left.push(g);
  }
  r.pickups = left;
}

function addLoot(r: DungeonRun, loot: readonly (Loot & { rank?: Rank })[], at?: Point): void {
  layDown(r, putIn(r, loot, r.player.bagSlots, at));
}

/** Loot into the run bag; what does not fit comes back (never lost: owner 24 Dec). The 'loot' event counts what went in. */
function putIn(r: DungeonRun, loot: readonly (Loot & { rank?: Rank })[], limit?: number, at?: Point): DropItem[] {
  const rest: DropItem[] = [];
  for (const l of loot) {
    const added = addToBag(r.bag, [l], limit);
    r.bag = added.bag;
    const left = added.leftBehind.reduce((a, s) => a + (s.kind === 'material' ? s.qty : 1), 0);
    if (l.qty > left) r.events.push({
      t: 'loot', item: l.item, qty: l.qty - left,
      ...(l.rank && l.rank !== 'common' ? { rank: l.rank } : {}),
      ...(at && l.item !== 'gold' ? { visualAt: { x: at.x, y: at.y } } : {}),
    });
    if (left > 0) rest.push({ item: l.item, qty: left, ...(l.rank ? { rank: l.rank } : {}) });
  }
  return rest;
}

/** What the bag had no room for lies at the player's feet (one pile per kind, "Bag full" once) and comes by itself once there is room. */
function layDown(r: DungeonRun, rest: readonly DropItem[]): void {
  if (rest.length === 0) return;
  const piles = new Map<string, DropItem>();
  for (const l of rest) piles.set(`${l.item}|${l.rank ?? ''}`, { ...l, qty: l.qty + (piles.get(`${l.item}|${l.rank ?? ''}`)?.qty ?? 0) });
  const have = r.drops ?? [];
  const { drops } = spawnDrops(r.player, [...piles.values()], nextDropId(have), Infinity);
  r.drops = [...have, ...drops.map((d) => ({ ...d, full: true }))];
  r.events.push({ t: 'drop_full', id: drops[0]!.id });
}

/**
 * OB-8: loot that lands on the ground at a point as drops (gold goes in at once: it takes no slot). Past
 * DROP_CAP_PER_ROOM the rest goes in at once too. No rng is used, so a seeded run rolls exactly as before.
 */
function dropLoot(r: DungeonRun, loot: readonly (Loot & { rank?: Rank })[], at: Point, soft = false): void {
  const gold = loot.filter((l) => l.item === 'gold');
  if (gold.length > 0) addLoot(r, gold);
  const have = r.drops ?? [];
  const { drops, overflow } = spawnDrops(at, loot.filter((l) => l.item !== 'gold'), nextDropId(have), DROP_CAP_PER_ROOM - have.length);
  r.drops = [...have, ...(soft ? drops.map((d) => ({ ...d, soft: true })) : drops)];
  for (const d of drops) r.events.push({ t: 'drop', id: d.id, item: d.item, qty: d.qty, rank: d.rank, x: at.x, y: at.y });
  if (overflow.length > 0) {
    addLoot(r, overflow, at);
  }
}

/** A drop the bag takes whole (true), else it stays on the ground. The 'loot' event (popup, sound) fires now. */
function takeDrop(r: DungeonRun, d: Pick<Drop, 'item' | 'qty' | 'rank'>): boolean {
  const added = addToBag(r.bag, [{ item: d.item, qty: d.qty }], r.player.bagSlots);
  if (added.leftBehind.length > 0) return false;
  r.bag = added.bag;
  r.events.push({ t: 'loot', item: d.item, qty: d.qty, ...(d.rank !== 'common' ? { rank: d.rank } : {}) });
  return true;
}

/** One tick of the ground drops: they land, fly to the player and go in the bag. */
function tickDrops(r: DungeonRun): void {
  if (!r.drops || r.drops.length === 0) return;
  const s = stepDrops(r.drops, r.player, TICK, (d) => takeDrop(r, d), undefined, undefined, (d) => addToBag(r.bag, [d], r.player.bagSlots).leftBehind.length === 0);
  r.drops = s.drops;
  for (const d of s.full) if (!d.soft) r.events.push({ t: 'drop_full', id: d.id });
}

/** Leaving the floor (exit, deeper, leave): every drop still lying there goes in the bag (`limit` Infinity = the bag is emptied right after,
 *  so all of it fits); what does not fit comes back for the caller to lay down on the next floor. */
function sweepDrops(r: DungeonRun, limit = r.player.bagSlots): DropItem[] {
  sweepPouches(r); // SURPRISE LADDER V3: a pouch is never left behind
  packFlush(r); // C5: the held loot of a room left unfinished comes along
  for (const g of r.pickups) r.bag.gems += g.qty;
  r.pickups = [];
  const all = r.drops ?? [];
  if (all.length === 0) return [];
  r.drops = [];
  // Give ore first claim on slots. Even loose filler comes home if the player leaves immediately.
  return putIn(r, dropsLoot([...all.filter((d) => !d.soft), ...all.filter((d) => d.soft)]), limit);
}

/** Death in the crypt: the drops on the floor are lost with the bag (filler is not counted). */
function loseDrops(r: DungeonRun): void {
  const all = (r.drops ?? []).filter((d) => !d.soft);
  r.drops = [];
  if (all.length > 0) r.lost = addToBag(r.lost, dropsLoot(all), Infinity).bag;
}

/** Moves the bag into the banked bag (leaving, or killing the boss). */
function bankBag(r: DungeonRun): void {
  // Spend only the protection for banked items. Overflow on the floor stays covered.
  if (r.caches?.kept.length) r.caches = { ...r.caches, kept: splitOnDeath(r.caches.kept, bagLoot(r.bag)).lose };
  r.banked = { ...addToBag(r.banked, bagLoot(r.bag), Infinity).bag, gold: r.banked.gold + r.bag.gold, gems: r.banked.gems + r.bag.gems };
  r.bag = emptyRunBag();
}

/** BOOK ELDERS (19 Dec): an elder of this kind noticed the player (met) or was felled; finishRun writes it to Player.seen. */
function noteElder(r: DungeonRun, kind: string, felled: boolean): void {
  if (!r.elderMet?.includes(kind)) r.elderMet = [...(r.elderMet ?? []), kind];
  if (felled) r.elderKills = { ...r.elderKills, [kind]: (r.elderKills?.[kind] ?? 0) + 1 };
}

function kill(r: DungeonRun, e: Enemy, rng: Rng): void {
  const p = r.player;
  r.enemies = r.enemies.filter((x) => x.id !== e.id);
  if (p.targetEnemyId === e.id) {
    p.targetEnemyId = null;
    p.pendingHit = false;
    p.attackHold = false; // Q10: a held attack stops when its target dies
  }
  const xp = elderXp(e, killXp(e)); // C-C: an elder gives more xp
  r.events.push({ t: 'kill', enemyId: e.id, kind: e.kind, xp, mimic: e.mimic === true, ...(e.elder ? { elder: true as const } : {}) });
  // The Book: a kill counts for the foe itself (a mimic is its own type).
  const seenAs = bookTypeOf(e);
  r.kills[seenAs] = (r.kills[seenAs] ?? 0) + 1;
  if (!r.met.includes(seenAs)) r.met.push(seenAs);
  if (e.elder) noteElder(r, e.kind, true); // BOOK ELDERS: felled
  gainRunXp(r, xp);
  if (e.mimic) addLoot(r, rollLoot(getLootTable('golden_chest'), rng), e);
  // Both boss rolls are banked immediately below, even when the carried bag is full.
  if (e.kind === 'bone_king') putIn(r, rollLoot(getLootTable('boss'), rng), Infinity, e);
  // The enemy's own drop table (step 9e): RARE_DROP_CHANCE per kill, and the table decides the
  // rank. The Bone King always drops. No such drops in the mine (step 9c): there only the M-G mine find below.
  // OB-8: it lands on the ground at the enemy (the boss's goes in at once: its bag is banked in this step).
  // A small ooze is a leftover: xp only, no drop roll and no gems.
  const bit = e.kind === 'ooze_bit';
  // C-C: an elder always drops a find from its kind's table (items only; its gem roll below is the kind's usual one).
  if (!bit && r.place === 'crypt' && (e.kind === 'bone_king' || elderOf(e) !== null || rng() < RARE_DROP_CHANCE + (moodRuleOf(r)?.dropChancePlus ?? 0))) {
    const drop = rollLoot(getLootTable(enemyTypeOf(e)), rng);
    if (e.kind === 'bone_king') putIn(r, drop, Infinity, e);
    else dropLoot(r, drop, e);
  }
  // M-G: a mine critter may drop ONE mine find (bone, crystal, the band's block) on the ground; a hash roll, no rng drawn.
  if (e.kind === 'pebble_mite' && r.dig) dropLoot(r, [miteLoot(r.dig.depth)], e); // the ore it ran off with
  else if (!bit && r.place === 'mine' && r.dig && r.dig.guardian?.id !== e.id) {
    const find = mineCritterDrop(r.seed, r.dig.depth, e.id, e.kind);
    if (find) dropLoot(r, [find], e);
  }
  // Gems (step BG4): a mimic and the boss have their own sources, every other kill rolls by the enemy's rank.
  if (e.kind === 'bone_king') dropGems(r, 'boss', 'ultra_rare', e, rng, true);
  else if (e.mimic) dropGems(r, 'mimic', 'rare', e, rng);
  else if (!bit) dropGems(r, 'kill', ENEMY_GEM_RANK[e.paysAs ?? e.kind], e, rng);
  if (e.kind === 'twin_ooze') splitOoze(r, e);
  if (r.dig?.guardian?.id === e.id && !r.dig.guardian.done) {
    // GP3-8: the cave guardian fell: ONE roll of the existing skeleton table on the ground (materials only; gems and gold never come from it).
    r.dig.guardian.done = true;
    dropLoot(r, rollLoot(getLootTable('skeleton'), rng), e);
    r.events.push({ t: 'guardian_down' });
  }
  if (e.kind === 'bone_king') {
    r.bossDefeated = true;
    bankBag(r);
    r.events.push({ t: 'boss_banked' });
  }
}

/** THE CALM MINE: an insect was netted. It pays what the foes it stands in for paid (bugPays of them: xp, mine finds, gem rolls); an extra one its own xp. */
function caught(r: DungeonRun, b: MineBug, rng: Rng): void {
  const depth = r.dig!.depth;
  const xp = Math.max(getBug(b.kind).xp, b.from ? ENEMIES[b.from].xp * bugPays(b) : 0);
  r.bugs = { ...r.bugs, [b.kind]: (r.bugs?.[b.kind] ?? 0) + 1 };
  r.events.push({ t: 'bug_caught', bugId: b.id, kind: b.kind, xp, x: b.x, y: b.y });
  gainRunXp(r, xp);
  if (!b.from) return;
  for (let i = 0; i < bugPays(b); i++) {
    const find = b.from === 'pebble_mite' ? miteLoot(depth) : mineCritterDrop(r.seed, depth, b.id + i * 1000, b.from);
    if (find) dropLoot(r, [find], b);
    dropGems(r, 'kill', ENEMY_GEM_RANK[b.from], b, rng);
  }
}

/** THE CALM MINE: the great stone broke: all the warden paid (its xp, ONE roll of the skeleton table, its gem roll) lies there. */
function greatStoneDown(r: DungeonRun, cell: number, at: Point, rng: Rng): void {
  gainRunXp(r, ENEMIES[CAVE_GUARDIAN_KIND].xp);
  dropGems(r, 'kill', ENEMY_GEM_RANK[CAVE_GUARDIAN_KIND], at, rng);
  dropLoot(r, rollLoot(getLootTable('skeleton'), rng), at);
  r.events.push({ t: 'great_down', cell });
}

/** 3.2: a dying Twin Ooze leaves TWIN_OOZE_SPLIT_COUNT small ones on the floor beside it (never in a wall; they wait before their first wind-up). */
function splitOoze(r: DungeonRun, e: Enemy): void {
  let id = r.enemies.reduce((m, x) => Math.max(m, x.id), e.id) + 1;
  for (let i = 0; i < TWIN_OOZE_SPLIT_COUNT; i++) {
    const a = (i / TWIN_OOZE_SPLIT_COUNT) * Math.PI * 2;
    const at = { x: e.x + Math.cos(a) * TWIN_OOZE_SPLIT_SPREAD_PX, y: e.y + Math.sin(a) * TWIN_OOZE_SPLIT_SPREAD_PX };
    const p = onFloor(r.map, at) ? at : { x: e.x, y: e.y };
    const bit = makeEnemy(id++, 'ooze_bit', r.floor, p.x, p.y);
    r.enemies.push({ ...bit, cooldownMs: TWIN_OOZE_SPLIT_WAIT_MS });
  }
}

/** Xp earned in the run (kills, SK-2 mine digs and exits): counted now, banked at the end (never lost); a level up gives the new stats and a full heal. */
function gainRunXp(r: DungeonRun, xp: number): void {
  if (xp <= 0) return;
  const p = r.player;
  r.xpGained += xp;
  p.xp += xp;
  const level = levelForXp(p.xp);
  if (level > p.level) {
    // Level up: new stats and a full heal.
    const bonus = attackBonusAt(level) - attackBonusAt(p.level);
    // The new level's hp on top of what food added (pumpkin pie).
    p.maxHp += maxHpScaled(maxHpAt(level), p.skill) - maxHpScaled(maxHpAt(p.level), p.skill);
    p.level = level;
    p.hp = p.maxHp;
    p.attackMin += bonus;
    p.attackMax += bonus;
    r.events.push({ t: 'level_up', level });
  }
}

/** MINE CAVES slice 3: ends a run at once like Leave / Rope up (the floor's drops swept into the bag, the bag banked, status 'left';
 *  nothing lost). Pure: a copy comes back. bank.ts retireDigRun uses it for an old dig run found in a save. */
export function leaveNow(run: DungeonRun): DungeonRun {
  const r = cloneRun(run);
  r.player.ropeUpAt = null;
  leave(r);
  return r;
}

function leave(r: DungeonRun): void {
  sweepDrops(r, Infinity);
  bankBag(r);
  r.status = 'left';
  r.events.push({ t: 'left' });
}

function die(r: DungeonRun): void {
  if (r.place === 'mine') {
    carriedOut(r);
    return;
  }
  // Counted caches (caches.ts): of the bag and the floor's drops, what opened caches paid is kept (banked); the rest is lost as before.
  // BIG-CRYPT-1: the rune gate's WARD then keeps the best finds of what the caches did not (one of each, by base value).
  const ward = hasWard(r);
  if ((r.caches && r.caches.kept.length > 0) || ward) {
    const ground = dropsLoot((r.drops ?? []).filter((d) => !d.soft));
    const split = splitOnDeath([...bagLoot(r.bag), ...ground], r.caches?.kept ?? []);
    const byWard = ward ? splitOnDeath(split.lose, wardPicks(split.lose)) : { keep: [], lose: split.lose };
    r.drops = [];
    r.banked = { ...addToBag(r.banked, [...split.keep, ...byWard.keep], Infinity).bag, gold: r.banked.gold, gems: r.banked.gems };
    r.bag = { ...r.bag, slots: addToBag(emptyRunBag(), byWard.lose, Infinity).bag.slots };
    const items = split.keep.reduce((a, l) => a + l.qty, 0);
    if (items > 0) r.events.push({ t: 'caches_kept', items });
    const warded = byWard.keep.reduce((a, l) => a + l.qty, 0);
    if (warded > 0) r.events.push({ t: 'ward_kept', items: warded });
  } else loseDrops(r);
  const kept = Math.floor(r.bag.gold * (1 - DEATH_GOLD_LOSS));
  const keptGems = Math.floor(r.bag.gems * (1 - DEATH_GOLD_LOSS));
  const lostBag: RunBag = { slots: r.bag.slots, gold: r.bag.gold - kept, gems: r.bag.gems - keptGems };
  r.lost = { ...addToBag(r.lost, bagLoot(lostBag), Infinity).bag, gold: r.lost.gold + lostBag.gold, gems: r.lost.gems + lostBag.gems };
  r.banked = { ...r.banked, gold: r.banked.gold + kept, gems: r.banked.gems + keptGems };
  r.bag = emptyRunBag();
  // The lunch box is lost too (step 9b).
  const food = r.player.food.map((id) => ({ item: id, qty: 1 }));
  if (food.length > 0) r.lost = addToBag(r.lost, food, Infinity).bag;
  r.player.food = [];
  r.player.hp = 0;
  r.status = 'dead';
  r.events.push({ t: 'died' });
}

/**
 * 0 hp in the mine (section 10c): the player is carried out with everything but half of each ore of
 * this visit (rounded down). Gems, potions and xp stay.
 */
function carriedOut(r: DungeonRun): void {
  sweepDrops(r, Infinity); // OB-8: the ore on the ground counts like the bag (half of each ore is lost below)
  const { kept, lost } = carriedOutSplit(bagLoot(r.bag));
  r.banked = { ...addToBag(r.banked, kept, Infinity).bag, gold: r.banked.gold + r.bag.gold, gems: r.banked.gems + r.bag.gems };
  r.lost = addToBag(r.lost, lost, Infinity).bag;
  r.bag = emptyRunBag();
  r.player.hp = 0;
  r.status = 'dead';
  r.events.push({ t: 'died' });
}

function deeper(r: DungeonRun, shaft: MineShaft | null = null): void {
  // M5 ORE CART (oreCart.ts): from a cart depth the bag rides up safe. Bank first so the floor's drops get the whole bag's room, then
  // sweep them in and bank again (nothing on the floor is left behind for want of a slot).
  const cart = cartBanksHere(r);
  const things = cart ? bagThings(r.bag) : 0;
  const gems = cart ? r.bag.gems + r.bag.gold : 0;
  if (cart) bankBag(r);
  const rest = sweepDrops(r, cart ? Infinity : r.player.bagSlots);
  if (cart) {
    const swept = bagThings(r.bag);
    const sweptGems = r.bag.gems + r.bag.gold;
    bankBag(r);
    if (things + swept + gems + sweptGems > 0) r.events.push({ t: 'cart_banked', items: things + swept, gems: gems + sweptGems });
  }
  // MINE CAVES: a cave run goes on in caves; an old dig run (no dig.cave) keeps the dig mine until it ends.
  // BIG-MINE-1: past the last depth a cave visit reaches THE LANTERN HOLLOW (mineHollow.ts; only when the run's maxFloors allows it).
  const critters = <T extends Parameters<typeof applyMineMobs>[0]>(p: T): T => (r.critters ? applyMineMobs(p, r.seed, r.floor + 1, r.player.minesMithril) : p);
  const foesPlan = r.dig
    ? r.dig.cave
      ? isHollowDepth(r.floor + 1)
        ? generateHollow(r.seed, r.floor + 1)
        : critters(withOreSizes(withVeinHearts(withShaft(caveFloor(r.seed, r.floor + 1, r.seam ?? null, r.pockets === true, r.varied === true, shaft !== null && !isCalmShaft(shaft.id), r.calm === true), r.seed, r.floor + 1, shaft), r.seed, r.floor + 1, r.dig.hearts !== undefined), r.seed, r.floor + 1, r.dig.sizes !== undefined))
      : generateDigMine(r.seed, r.floor + 1)
    : null;
  const digPlan = foesPlan && r.calm ? calmFloor(foesPlan, r.seed, r.floor + 1) : foesPlan;
  let plan = digPlan ?? generateFloor(r.seed, r.floor + 1, r.round, undefined, r.varied === true);
  // RT2 TODAY'S CRYPT: every floor of a daily run gets its twist.
  const twist = !digPlan && r.place === 'crypt' ? runTwist(r) : null;
  if (twist) plan = applyTwist(plan, twist, r.floor + 1);
  // D11 CRYPT 2: the next floor's enemies keep clear of the arrival stairs and spread over the fight rooms (moved, never added).
  if (r.life && !digPlan && r.place === 'crypt') plan = spreadFight(plan, r.seed, r.floor + 1);
  // C5 PACKS: a run that started with packs packs every floor.
  const hadPacks = r.packs !== undefined;
  let packs: PackPlan[] | null = null;
  delete r.packs;
  if (hadPacks && r.life && !digPlan && r.place === 'crypt') {
    const pk = packFight(plan, r.seed, r.floor + 1);
    plan = pk.plan;
    packs = pk.packs;
  }
  if (r.dodge && !digPlan && r.place === 'crypt') {
    // L7: the next floor's bowmen, sentinels and laser room; nothing of this floor flies on.
    const d = applyDodge(plan, r.seed, r.floor + 1);
    plan = d.plan;
    r.dodge = resetDodge(r.dodge, d.emitters);
  }
  // 3.2b: the next floor's Wicklings and Tomb Rams (own rng; only a run started with the flag).
  if (r.mobs && !digPlan && r.place === 'crypt') plan = applyNewMobs(plan, r.seed, r.floor + 1);
  // C-C: the next floor's elders (own rng; a run started with them).
  if (r.elders && !digPlan && r.place === 'crypt') plan = applyElders(plan, r.seed, r.floor + 1, r.elderTier === true); // THE ELDER CRYPT: every one
  if (r.mobs2 && !digPlan && r.place === 'crypt') plan = applyCryptMobs(plan, r.seed, r.floor + 1);
  if (r.library && !digPlan && r.place === 'crypt') plan = applyLibraryFoes(plan, r.seed, r.floor + 1);
  // SET PAIRS: every kind is known now, so the packs become pairs (a run started with them).
  if (packs && r.duos) ({ plan, packs } = pairUp(plan, packs, r.seed, r.floor + 1));
  if (packs) r.packs = startPacks(packs);
  if (r.tier && !digPlan && r.place === 'crypt') plan = withKingGuards(plan, r.floor + 1, r.tier); // CRYPT TIER V: in no pack, they wake with him
  // D2 C3: the next floor's breakables (one wooden chest carved into them); the landmark's ward ends with the floor.
  if (r.life && !digPlan && r.place === 'crypt') {
    const s = applySmash(plan, r.seed, r.floor + 1);
    plan = s.plan;
    r.smash = s.smash;
    r.player.ward = false;
    r.player.targetSmash = null;
    // D23: the next floor's shrine (its own rng; boons already taken are never offered again).
    const shrine = floorShrine(r.seed, r.floor + 1, plan, r.smash, r.boons ?? []);
    if (shrine) r.shrine = shrine;
    else delete r.shrine;
    // D17: the next floor's traps (a run started with them; their own rng).
    if (r.traps) r.traps = floorTraps(r.seed, r.floor + 1, plan, r.smash, shrine ?? undefined, r.tier);
    // Counted caches: the next floor's count (the kept items stay).
    if (r.caches) r.caches = startCacheFloor(r.caches, r.floor + 1, plan.chests, r.smash.stash);
    // C5 RUNE GATE: the next floor's rune keys (a run started with them; their own rng).
    if (r.runes && r.runeFloor !== undefined && r.runeFloor !== r.floor + 1) r.runes = noRunes(r.floor + 1); // BIG-CRYPT-1: one gate floor
    else if (r.runes) r.runes = floorRunes(r.seed, r.floor + 1, r.maxFloors, plan, { smash: r.smash, ...(shrine ? { shrine } : {}), ...(r.traps ? { traps: r.traps } : {}) });
  }
  if (digPlan) {
    const tally = r.dig?.tally !== undefined; // MINE FLOOR TALLY: a visit started with it counts every floor
    const { rocksXp, swings } = r.dig!;
    r.dig = { ...digPlan.dig, enteredMs: r.timeMs }; // J6: the portal pity timer starts with the depth
    if (rocksXp !== undefined) r.dig.rocksXp = rocksXp;
    if (swings !== undefined) r.dig.swings = swings;
    if (tally) r.dig = withTally(r.dig, plan.map.cols, r.player.minesMithril);
    nextFloorPouches(r);
  }
  const p = r.player;
  r.floor += 1;
  r.map = plan.map;
  r.enemies = plan.enemies;
  r.chests = r.varied && !digPlan ? lockChest(plan.map, plan.chests, plan.enemies) : plan.chests;
  const healed = Math.min(p.maxHp - p.hp, Math.round(p.maxHp * stairsHealShare(r)) + shaftHeal(shaft, p.maxHp)); // D23 'stair_heal'
  p.hp += healed;
  p.x = plan.map.spawn.x;
  p.y = plan.map.spawn.y;
  layDown(r, rest); // no room for it: it came down along with you
  p.path = [];
  p.targetDig = null;
  p.pendingDig = false;
  if (p.targetBug != null) p.targetBug = null;
  p.targetEnemyId = null;
  p.pendingHit = false;
  p.attackHold = false;
  p.roll = null;
  p.exitArmed = true;
  p.ropeUpAt = null;
  r.status = 'active';
  r.events.push({ t: 'stairs', floor: r.floor, healed });
}

/** Moves a point along waypoints by up to `dist` px; returns the rest of the path. */
function walk(pos: Point, path: Point[], dist: number): Point[] {
  let left = dist;
  let i = 0;
  while (i < path.length && left > 0) {
    const wp = path[i]!;
    const d = distance(pos, wp);
    if (d <= left) {
      pos.x = wp.x;
      pos.y = wp.y;
      left -= d;
      i++;
    } else {
      pos.x += ((wp.x - pos.x) / d) * left;
      pos.y += ((wp.y - pos.y) / d) * left;
      left = 0;
    }
  }
  return path.slice(i);
}

function tick(r: DungeonRun, rng: Rng): void {
  r.timeMs += TICK;
  const now = r.timeMs;
  const p = r.player;
  const hpBefore = p.hp;
  const wasAt = { x: p.x, y: p.y };
  let grid = dungeonNavGrid(r.map);

  // The mine's lantern: when it goes out the player walks out with everything.
  if (r.lanternEndsAt !== null && now >= r.lanternEndsAt) {
    r.events.push({ t: 'lantern_out' });
    leave(r);
    return;
  }

  packWakeTick(r); // C5: a pack wakes together (the player stands in its room, or one of it was hurt)

  // The mine: walk to the target rock, then a waiting swing.
  const rock = r.rocks.find((x) => x.id === p.targetRockId) ?? null;
  if (rock && distance(p, rock) > MINE_REACH) {
    const end = p.path[p.path.length - 1];
    if (!end || distance(end, rock) > MINE_REACH) p.path = findPath(grid, p, rock)?.slice(1) ?? [];
  }

  // The dig mine: walk next to the block being dug.
  digWalkTarget(r, grid);
  bugWalkTarget(r, grid);

  // Q9: a roll moves the player instead of walking; no hit while it lasts.
  const rolling = rollTick(r, now, grid);
  // The player: walk (towards the target enemy if there is one), then a pending hit.
  const target = r.enemies.find((e) => e.id === p.targetEnemyId) ?? null;
  if (!rolling && target && !canStrike(grid, p, target)) {
    const end = p.path[p.path.length - 1];
    if (!end || distance(end, target) > ENEMY_STOP_PX) p.path = findPath(grid, p, target)?.slice(1) ?? [];
  }
  if (!rolling) p.path = walk(p, p.path, ((catchPace(r) ?? runSpeedOf(PLAYER_DUNGEON_SPEED, p.skill) * (moodRuleOf(r)?.playerSpeed ?? 1)) * TICK) / 1000); // BIG-CRYPT-1 'Damp'
  if (!rolling && target && canStrike(grid, p, target)) {
    p.path = [];
    if (p.pendingHit && now >= p.attackReadyAt) hit(r, target, now, rng);
    // Q10 HOLD: again at the weapon cooldown, at the exact ready time inside this tick (never rounded up to the tick).
    else if (p.attackHold && now >= p.attackReadyAt) hit(r, target, Math.max(p.attackReadyAt, now - TICK), rng);
  }
  if (rock && distance(p, rock) <= MINE_REACH) {
    p.path = [];
    if (p.pendingSwing && now >= p.pickReadyAt) swing(r, rock, now, rng);
  }
  if (r.smash) smashAfterWalk(r, smashHooks(r, rng)); // D2 C3

  // The dig mine: a waiting swing lands, cave-in tiles crack and fall (a broken block changes the map: the grid is rebuilt).
  if (r.dig) {
    digAfterWalk(r, now, rng, digHooks(r, rng));
    digHazardTick(r);
    bugTick(r, dungeonNavGrid(r.map), distance(p, wasAt));
    const bug = bugAfterWalk(r);
    if (bug) caught(r, bug, rng);
    guardianStep(r);
    grid = dungeonNavGrid(r.map);
    if (p.hp <= 0) {
      die(r);
      return;
    }
  }

  // Gem piles are picked up by walking close (step BG4).
  collectGems(r);
  tickDrops(r);
  tickPouches(r); // SURPRISE LADDER V3
  if (r.runes) runeTick(r); // C5 RUNE GATE: walking over a key takes it

  // Chests open (or wake as a mimic) when walked onto.
  for (const c of [...r.chests]) {
    if (c.guards && !c.opened && !chestLocked(r, c)) {
      delete c.guards;
      r.events.push({ t: 'chest_unlocked', chestId: c.id });
    }
    if (c.opened || c.guards || distance(p, c) > CHEST_OPEN_REACH) continue;
    openChest(r, c, rng);
  }

  // The exit pauses the run until the player chooses (TWO THUMBS manualExit: the dig mine's ladder waits for ACTION 'use').
  const b = blockAt(p);
  const onExit = b.c === r.map.exit.c && b.r === r.map.exit.r;
  if (onExit && p.exitArmed && !(r.dig && r.manualExit)) {
    p.path = [];
    p.targetEnemyId = null;
    p.pendingHit = false;
    p.attackHold = false;
    p.roll = null;
    r.status = 'exit_choice';
    r.events.push({ t: 'exit' });
    return;
  }
  if (!onExit) p.exitArmed = true;

  for (const e of r.enemies) {
    enemyTick(r, e, grid, rng);
    if (p.hp <= 0) {
      die(r);
      return;
    }
  }
  spreadFoes(r, grid); // ROOM TO READ: foes make room for each other and for the one that strikes (fight2)

  // D17: this floor's traps (a run started with them).
  if (r.traps) {
    trapTick(r, (raw, by, id) => hurtPlayer(r, raw, by, id));
    if (p.hp <= 0) {
      die(r);
      return;
    }
  }

  // L7: laser room eyes, beams and arrows (only a run started with the flag has them).
  if (r.dodge) {
    tickDodge(r, grid, (raw, by, enemyId) => hurtPlayer(r, raw, by, enemyId));
    if (p.hp <= 0) {
      die(r);
      return;
    }
  }

  // J6 Rope up: damage this tick breaks it; done = out with everything (no loss, no exit xp).
  if (ropeUpTick(r, hpBefore)) leave(r);
}

/** An enemy's hit lands: armor and skills, Last stand, the death screen's name, the 'enemy_hit' event. `raw` = the rolled damage. */
function hurtPlayer(r: DungeonRun, raw: number, by: string, enemyId: number): void {
  const p = r.player;
  packTouched(r); // C6: this room is no longer clean
  if (wardEats(r, enemyId)) return; // D2 M10: the landmark's ward
  const damage = ironSkinCut(r, enemyId, damageTakenOf(Math.max(p.minDamage, raw + tierHitPlus(r) - p.damageReduction), p.minDamage, p.skill)); // D23 'iron_skin'
  p.hp -= damage;
  // Last stand: the first lethal hit of a run leaves 1 hp instead.
  if (p.hp <= 0 && (p.skill?.lastStand ?? 0) > 0 && !p.lastStandUsed) {
    p.hp = 1;
    p.lastStandUsed = true;
  }
  r.lastHitBy = by;
  r.events.push({ t: 'enemy_hit', enemyId, damage });
}

function enemyTick(r: DungeonRun, e: Enemy, grid: NavGrid, rng: Rng): void {
  // C1 FIGHT 2: an enemy reeling from a finisher does nothing (only a fight2 run ever sets it).
  if (staggerTick(e)) return;
  // C5 PACKS: a pack sleeps until the player steps into its room.
  if (r.packs && packAsleep(r, e)) return;
  // L7: the Ash Bowman and the Laser Sentinel have their own tick (ranged.ts).
  if (isRangedKind(e.kind)) return rangedEnemyTick(r, e, grid, rng);
  // 3.2b: the Wickling and the Tomb Ram have their own tick (newMobs.ts); they walk with the usual chase.
  if (isNewMobKind(e.kind)) return newMobTick(r, e, grid, rng, { hurt: (raw, by, id) => hurtPlayer(r, raw, by, id), chase: () => chase(r, e, grid, rng) });
  // D17: the Bone King in phase 2 / 3 has his own tick (bossPhases.ts); phase 1 plays below as before.
  if (bossTick(r, e, grid, rng, { hurt: (raw, by, id) => hurtPlayer(r, raw, by, id), chase: () => chase(r, e, grid, rng) })) return;
  // D2 M2: a sleeping bat does nothing; a headless skeleton only looks for its head.
  if (batAsleep(r, e) || headTick(r, e)) return;
  if (moreMobTick(r, e, grid, rng, { hurt: (raw, by, id) => hurtPlayer(r, raw, by, id), chase: () => chase(r, e, grid, rng), windupMs: windupTotalOf(r, e) })) return;
  // C6: every plain kind its own blow (foeMoves.ts).
  if (foeMoveKind(r, e)) return foeMoveTick(r, e, grid, rng, { windupMs: windupTotalOf(r, e), hurt: (raw, by, id) => hurtPlayer(r, raw, by, id), chase: () => chase(r, e, grid, rng) });
  const p = r.player;
  const stats = ENEMIES[e.kind];
  const d = distance(e, p);
  if (e.windupMs > 0) {
    e.windupMs = Math.max(0, e.windupMs - TICK);
    if (e.windupMs > 0) return;
    // Then it waits its attack cooldown (section 10: wind-up, attack, then the cooldown; C-C: a Grave Elder rests shorter).
    e.cooldownMs = elderRestMs(e);
    const canHit = d <= ENEMY_MISS_RANGE && lineOfSight(grid, e, p);
    if (canHit && isDodgeSafe(p, r.timeMs)) {
      r.events.push({ t: 'dodged', enemyId: e.id });
      if (!openBoss(r, e)) openFoe(r, e); // C4 (fight2): the roll through the blow opens it; a boss is stuck longer
    } else if (canHit) {
      hurtPlayer(r, elderHit(e, rngInt(rng, stats.hitMin, stats.hitMax)), e.mimic ? 'mimic' : e.kind, e.id); // C-C: an elder hits one harder
    } else if (!openBoss(r, e)) {
      r.events.push({ t: 'enemy_miss', enemyId: e.id });
    }
    return;
  }
  e.cooldownMs = Math.max(0, e.cooldownMs - TICK);
  const canStart = e.cooldownMs === 0 && d <= ATTACK_REACH && lineOfSight(grid, e, p);
  if (canStart && !windupSlotFree(r)) e.cooldownMs = PACK_WINDUP_WAIT_MS; // C5: not all at once
  else if (canStart) {
    e.windupMs = windupTotalOf(r, e); // its kind + Parry, BIG-CRYPT-1 'Echoing', the mine's warden
    e.path = [];
    r.events.push({ t: 'windup', enemyId: e.id, ms: e.windupMs });
    return;
  }
  chase(r, e, grid, rng);
}

/** The usual chase: notice the player within ENEMY_CHASE_RANGE, walk at the kind's speed (straight with a free line, else a path). */
function chase(r: DungeonRun, e: Enemy, grid: NavGrid, rng: Rng): void {
  const p = r.player;
  const stats = ENEMIES[e.kind];
  const d = distance(e, p);
  const mood = moodRuleOf(r); // BIG-CRYPT-1 'Candle-lit' / 'Echoing' notice range, 'Chilled' speed
  if (!e.called && d > ENEMY_CHASE_RANGE * (mood?.chaseRange ?? 1)) {
    e.path = [];
    return;
  }
  // It noticed the player: this enemy type is met (the Book, step 9e).
  const type = bookTypeOf(e);
  if (!r.met.includes(type)) r.met.push(type);
  if (e.elder) noteElder(r, e.kind, false); // BOOK ELDERS: met
  const move = (stats.speed * elderSpeedMult(e) * (mood?.enemySpeed ?? 1) * TICK) / 1000; // C-C: a Moss Elder creeps faster
  if (libraryWalk(r, e, grid, move)) return; // the book circles you, the ink spirit keeps its distance
  const stop = enemyStopPx(r); // C1 FIGHT 2: beside the doll, not inside it
  const canSeePlayer = lineOfSight(grid, e, p);
  if (canSeePlayer && d <= stop) return;
  const wander = elderWander(e); // C-C: a Pale Elder never flutters off course
  if (wander > 0 && rng() < wander) {
    const a = rng() * Math.PI * 2;
    const to = { x: e.x + Math.cos(a) * move, y: e.y + Math.sin(a) * move };
    if (onFloor(r.map, to) && lineOfSight(grid, e, to)) {
      e.x = to.x;
      e.y = to.y;
    }
    return;
  }
  if (canSeePlayer) {
    e.path = [];
    walk(e, [{ x: p.x, y: p.y }], Math.min(move, d - stop));
    return;
  }
  e.repathMs -= TICK;
  if (e.path.length === 0 || e.repathMs <= 0) {
    e.path = findPath(grid, e, p)?.slice(1) ?? [];
    e.repathMs = ENEMY_REPATH_MS;
  }
  e.path = walk(e, e.path, move);
}
