// Fishing on the lakeside (brief section 10d, step 9f). A session is advanced by one pure function,
// step(session, inputs, dtMs, rng), in fixed FISH_TICK_MS ticks (like the dungeon), so it is
// deterministic and the server can run the same code later.
//
//   cast -> 'wait': the bobber floats 2 to 8 s (rng), the fish nibbles 2 to 3 times just before (J10: a tap or press while it still
//      floats is 'early': the line comes up, nothing lost, and a new cast waits FISH_EARLY_LOCK_MS: fast tapping never hooks)
//   -> 'bite' (J10 BOBBER DIP): the bobber is UNDER the water for the rank's window (700 ms for common, shorter for rarer fish):
//      tap BEFORE it comes back up to hook; after it = 'missed'
//   -> 'reel': a bar with a fish swimming back and forth and a green catch box (like Stardew
//      Valley's): holding (or tapping) pushes the box right, it falls back left by itself; keep the
//      box on the fish to fill the catch bar, lose the fish and it drains
//   -> 'done' (outcome 'caught' | 'escaped' | 'missed' | 'early' | 'cancelled').
//
// The catch (a fish or a fished-up thing) is rolled when the line is cast: its rank sets the
// strength (config FISH_BITE_MS, FISH_REEL), RANK_WEIGHTS the odds, and a better rod shifts the odds
// and gives a bigger catch box that falls slower (gear.ts RodType). Missing loses nothing. A
// caught fish goes into the bag through the ledger (reason 'fish'), and its size into
// Player.biggest if it is a record.

import type { BaitPull } from './fishBait.ts';
import { rollWaterFind, type WaterFind } from './fishFinds.ts';
import { noteCaughtSize } from './fishMarket.ts';
import { grantFishTrophies, trophyCatch } from './fishTrophy.ts';
import { grantEarnedHats } from './hats.ts';
import {
  FISH_BAR,
  FISH_BITE_MS,
  FISH_BOX_BASE,
  FISH_BOX_BOUNCE,
  FISH_BOX_DRAG,
  FISH_BOX_MAX_SPEED,
  FISH_EARLY_LOCK_MS,
  FISH_FIGHT,
  FISH_FIGHT_ENABLED,
  FISH_GRAVITY,
  FISH_REEL,
  FISH_REEL_FULL,
  FISH_REEL_MAX_MS,
  FISH_REEL_START,
  FISH_SIZE_POWER,
  FISH_NIBBLE_GAP_MAX_MS,
  FISH_NIBBLE_GAP_MIN_MS,
  FISH_NIBBLE_MS,
  FISH_NIBBLE_PULSE_MS,
  FISH_SWIM_ACCEL,
  FISH_TAP_KICK,
  FISH_THRUST,
  FISH_TICK_MS,
  FISH_WAIT_MAX_MS,
  FISH_WAIT_MIN_MS,
} from './config.ts';
import type { SurpriseTier } from './config/surprise.ts';
import { fishWeightG } from './fishWeight.ts';
import { type FightStyle, sessionFightStyle, slackDrain, tensionStep, tensionTap } from './fishFight.ts';
import { BASE_CATCH_TYPES, getCatchType, type CatchType } from './fish.ts';
import type { GameState } from './gameState.ts';
import { ownedRod } from './gear.ts';
import { rodBoost } from './rodUpgrades.ts';
import { applyChange } from './ledger.ts';
import { grantXp } from './xp.ts';
import { gemDrop } from './gems.ts';
import { RANKS, rollRank } from './ranks.ts';
import { effective, type Bonuses } from './stats.ts';
import { bonusesOf } from './skillRules.ts';
import { rngInt } from './rng.ts';
import type { MaterialId, Rank, Rng } from './types.ts';

export type FishPhase = 'wait' | 'bite' | 'reel' | 'done';
export type FishOutcome = 'caught' | 'escaped' | 'missed' | 'early' | 'cancelled';
/** FISH-2: what the fish is doing in the reel (rules: FISH_REEL; the art may show a burst or a hover). */
export type FishMood = 'swim' | 'burst' | 'pause' | 'pull' | 'dive';

export type FishEvent =
  /** FISH-1: the fish nibbles at the bait (2 to 3 times just before the bite). */
  | { t: 'nibble' }
  /** The bobber dipped: the "!" shows. */
  | { t: 'bite' }
  /** Hooked in time: the reel starts. F2: `perfect` = hooked within the session's perfectMs of the dip (the bar starts higher). */
  | { t: 'hooked'; perfect?: true }
  /** `chest` (fishChest.ts): not the catch but a ladder chest of this tier came up; `id` is then not banked. */
  | { t: 'caught'; id: string; rank: Rank; cm: number | null; chest?: SurpriseTier }
  /** D3: `snapped` = the line tension reached full (held through a strain move). */
  | { t: 'escaped'; snapped?: true }
  | { t: 'missed' }
  /** J10: tapped while the bobber still floated: the line comes up. */
  | { t: 'early' }
  | { t: 'cancelled' };

export interface FishSession {
  phase: FishPhase;
  outcome: FishOutcome | null;
  /** What is on the line (rolled at the cast; the player only sees it when it is caught). */
  catchId: string;
  rank: Rank;
  /** The size in cm (fish only; null for a thing). */
  cm: number | null;
  /** 'wait': ms until the bite. */
  waitMs: number;
  /** 'bite': ms left to tap. */
  biteMs: number;
  // ---- the reel (positions in bar units, 0 to FISH_BAR) ----
  /** The catch bar, 0 to FISH_REEL_FULL. */
  fill: number;
  /** Where the fish is, where it swims to, ms until the next segment, and the segment's tempo (x speed; 0 = a pause). */
  fishPos: number;
  fishTarget: number;
  fishTurnMs: number;
  fishSpeedMul: number;
  /** FISH-2: the segment's mood (swim, burst or pause; absent = swim) for the art, and the catch's strength (1 to 1 + FISH_SIZE_POWER by size; absent = 1). */
  fishMood?: FishMood;
  fishPower?: number;
  /** FISH-1: the fish's speed (units/s, signed, smooth) and the way it faces (follows the speed). */
  fishVel: number;
  fishFace: 'left' | 'right';
  /** FISH-1: 'wait': nibbles still to come, ms to the next one, and a pulse (ms left, 0 = none) the art can follow. */
  nibblesLeft: number;
  nibbleGapMs: number;
  nibbleMs: number;
  /** The catch box: its middle, its speed, its width and how hard it falls (from the rod), and whether it is held. */
  boxPos: number;
  boxVel: number;
  boxSize: number;
  gravityScale: number;
  /** MG-7: Sharp eye (ms added to the strike window) and Reel master (the fill drains by this factor; absent = 1). */
  strikeBonusMs?: number;
  drainScale?: number;
  /** FISHING LADDER: the rod's line holds this many times as long under strain (gear.ts RodType; absent = 1). */
  lineHold?: number;
  held: boolean;
  /** F2 (fishSpots.ts, FISH_DEPTH_ENABLED): a hook within this many ms of the dip is PERFECT (the bar starts at perfectStart); absent = no
   *  perfect strike (the realm's and old sessions). Set by the API at the cast. */
  perfectMs?: number;
  perfectStart?: number;
  /** F2: this session was hooked perfectly. */
  perfect?: boolean;
  /** BAIT KEPT (fishEscape.ts): the bait dish this cast used (set by the API at a baited lake cast; absent = no bait). */
  bait?: string;
  /** F1 / F2 (look only, set by the API at the cast): the bobber is in a hot spot, the water's depth there, and the streak's quick bite. */
  hot?: boolean;
  depth?: 'shallow' | 'deep';
  quick?: boolean;
  /** D3 (fishFight.ts): the fish's fight style (set at the hook from the catch; absent = no style, no tension) and the line tension 0..1
   *  (1 = the line snaps). */
  fight?: FightStyle;
  tension?: number;
  /** SURPRISE LADDER V5 (fishChest.ts, set by the API at the cast): a chest of this tier is on the line INSTEAD of the catch (`rank` is
   *  then the chest's reel rank, `cm` null); `chestFirst` = the player's first fishing chest (fixed contents). */
  chest?: SurpriseTier;
  chestFirst?: true;
  /** ms in the reel (a reel over FISH_REEL_MAX_MS is lost). */
  reelMs: number;
  timeMs: number;
  /** The rest of a tick that did not fit yet (like DungeonRun.carryMs). */
  carryMs: number;
  events: FishEvent[];
}

/** press / release: the hold (a button, the bar, Space); tap: one kick to the right (and hooks at the bite). */
export type FishInput = { t: 'tap' } | { t: 'press' } | { t: 'release' } | { t: 'cancel' };

/** The catches of a rank, for rolling (fish weigh 3, things 1; see fish.json). */
export function catchesOfRank(rank: Rank): CatchType[] {
  return BASE_CATCH_TYPES.filter((c) => c.rank === rank);
}

/** Rolls what bites: a rank by RANK_WEIGHTS times the rod's multiplier, then one catch of that rank by weight. */
export function rollCatch(rng: Rng, multiplier: Partial<Record<Rank, number>> = {}, pool: readonly CatchType[] = BASE_CATCH_TYPES): { type: CatchType; rank: Rank } {
  const rank = rollRank(rng, multiplier, RANKS.filter((r) => pool.some((c) => c.rank === r)));
  const options = pool.filter((c) => c.rank === rank);
  const total = options.reduce((a, c) => a + c.weight, 0);
  let r = rng() * total;
  let pick = options[options.length - 1]!;
  for (const c of options) {
    if (r < c.weight) {
      pick = c;
      break;
    }
    r -= c.weight;
  }
  return { type: pick, rank };
}

/** FISH-2: how strong a catch fights: 1 for the smallest of its kind (and things), up to 1 + FISH_SIZE_POWER for the biggest. */
export function fishPowerOf(type: Pick<CatchType, 'minCm' | 'maxCm'>, cm: number | null): number {
  if (cm === null || type.minCm === undefined || type.maxCm === undefined || type.maxCm <= type.minCm) return 1;
  const t = Math.max(0, Math.min(1, (cm - type.minCm) / (type.maxCm - type.minCm)));
  return 1 + FISH_SIZE_POWER * t;
}

/** The length of a catch, cm (null for a thing). A bait's `lean` pulls it to the long end; without one every length is as likely. */
export function rollCm(type: CatchType, rng: Rng, lean = 0): number | null {
  if (type.kind !== 'fish') return null;
  const lo = type.minCm ?? 10;
  const hi = type.maxCm ?? 30;
  return lean > 0 ? Math.min(hi, lo + Math.floor((hi - lo + 1) * rng() ** (1 / (1 + lean)))) : rngInt(rng, lo, hi);
}

/** How far a cast leans to the long end of a kind: the bait, the rod and what you wear together. */
export const castLean = (gear: readonly string[], skill?: Bonuses, pull?: BaitPull): number => (pull?.sizeLean ?? 0) + (ownedRod(gear as never)?.sizeLean ?? 0) + (skill?.fishLeanPct ?? 0) / 100;

/** A new session: the line is cast. The rod comes from the player's gear (`gear`). */
export function newFishSession(rng: Rng, gear: readonly string[] = [], skill?: Bonuses, pool?: readonly CatchType[], pull?: BaitPull): FishSession {
  const rod = ownedRod(gear as never);
  const odds = 1 + (skill?.rankOddsPct ?? 0) / 100; // Trophy hunter: the rarer ranks come a little more often
  const mult: Partial<Record<Rank, number>> = { ...(rod?.rankMultiplier ?? {}) };
  if (odds !== 1) for (const r of RANKS) if (r !== 'common') mult[r] = (mult[r] ?? 1) * odds;
  if (pull) for (const r of RANKS) mult[r] = (mult[r] ?? 1) * (pull.rankMultiplier[r] ?? 1);
  const { type, rank } = rollCatch(rng, mult, pool);
  const cm = rollCm(type, rng, castLean(gear, skill, pull));
  const fit = rodBoost(gear); // F-A rod fittings (rodUpgrades.ts): bite window, box, drag; never the rank odds
  const boxSize = effective(FISH_BOX_BASE + (rod?.boxBonus ?? 0) + fit.boxBonus, 'boxSizePct', skill); // Wide box
  return {
    fishPower: fishPowerOf(type, cm),
    phase: 'wait',
    outcome: null,
    catchId: type.id,
    rank,
    cm,
    waitMs: Math.round(effective(rngInt(rng, FISH_WAIT_MIN_MS, FISH_WAIT_MAX_MS), 'biteWaitPct', skill)), // Patient
    biteMs: 0,
    fill: 0,
    fishPos: FISH_BAR / 2,
    fishTarget: FISH_BAR / 2,
    fishTurnMs: 0,
    fishSpeedMul: 1,
    fishVel: 0,
    fishFace: 'right',
    nibblesLeft: rngInt(rng, 2, 3),
    nibbleGapMs: 0,
    nibbleMs: 0,
    boxPos: boxSize / 2,
    boxVel: 0,
    boxSize,
    gravityScale: (rod?.gravityScale ?? 1) * fit.gravityScale,
    ...(rod && rod.lineHold !== 1 ? { lineHold: rod.lineHold } : {}),
    ...(skill ? { strikeBonusMs: effective(0, 'strikeWindowMs', skill), drainScale: effective(1, 'tensionRisePct', skill) } : {}),
    ...(fit.strikeMs > 0 ? { strikeBonusMs: (skill ? effective(0, 'strikeWindowMs', skill) : 0) + fit.strikeMs } : {}),
    held: false,
    reelMs: 0,
    timeMs: 0,
    carryMs: 0,
    events: [],
  };
}

function cloneSession(s: FishSession): FishSession {
  return { ...s, events: [] };
}

function finish(s: FishSession, outcome: FishOutcome, event: FishEvent): void {
  s.phase = 'done';
  s.outcome = outcome;
  s.events.push(event);
}

/** The fish is hooked: the reel starts with the fish in the middle and the box at the left. */
function hook(s: FishSession): void {
  // F2: within perfectMs of the dip (biteMs counts down from the full window) = a perfect strike.
  const perfect = s.perfectMs !== undefined && FISH_BITE_MS[s.rank] + (s.strikeBonusMs ?? 0) - s.biteMs <= s.perfectMs;
  s.phase = 'reel';
  s.fill = perfect ? Math.max(FISH_REEL_START, Math.min(FISH_REEL_FULL - 1, s.perfectStart ?? FISH_REEL_START)) : FISH_REEL_START;
  if (perfect) s.perfect = true;
  s.fishPos = FISH_BAR * 0.6;
  s.fishTarget = s.fishPos;
  s.fishTurnMs = 600;
  s.fishSpeedMul = 1;
  s.fishMood = 'swim';
  s.fishVel = 0;
  // D3: the fight style of what is on the line (the catch is known here, also when a caller set catchId after the cast).
  // V5: a chest never darts or dives: it is a dead weight (the HEAVY pull).
  const fight = s.chest ? (FISH_FIGHT_ENABLED ? 'heavy' : undefined) : sessionFightStyle(s.catchId);
  if (fight) {
    s.fight = fight;
    s.tension = 0;
  } else {
    delete s.fight;
    delete s.tension;
  }
  s.fishFace = 'right';
  s.nibbleMs = 0;
  s.boxPos = s.boxSize / 2;
  s.boxVel = 0;
  s.reelMs = 0;
  s.events.push(perfect ? { t: 'hooked', perfect: true } : { t: 'hooked' });
}

/** How fast the line strains: Reel master and the rod's own line. */
const strainScale = (s: FishSession): number => (s.drainScale ?? 1) / (s.lineHold ?? 1);

function applyInput(s: FishSession, input: FishInput): void {
  if (s.phase === 'done') return;
  if (input.t === 'cancel') {
    finish(s, 'cancelled', { t: 'cancelled' });
    return;
  }
  if (input.t === 'release') {
    s.held = false;
    return;
  }
  // A press or a tap: in the bite it hooks the fish; in the reel it pushes the box right.
  if (s.phase === 'bite') {
    hook(s);
    if (input.t === 'press') s.held = true;
  } else if (s.phase === 'reel') {
    if (input.t === 'press') s.held = true;
    else {
      s.boxVel = Math.min(FISH_BOX_MAX_SPEED, s.boxVel + FISH_TAP_KICK);
      if (s.fight) s.tension = tensionTap(s.tension ?? 0, { style: s.fight, rank: s.rank, mood: s.fishMood, power: s.fishPower ?? 1, scale: strainScale(s) });
    }
  } else if (s.phase === 'wait') {
    // J10: a tap or press while the bobber still floats (nibbles included) pulls the line up: 'early' (nothing lost).
    finish(s, 'early', { t: 'early' });
  }
}

/** The half width of the box and the room it moves in. */
const lo = (s: FishSession): number => s.boxSize / 2;
const hi = (s: FishSession): number => FISH_BAR - s.boxSize / 2;

/** The fish's swim state (the part of a session the path changes). */
export type FishSwim = Pick<FishSession, 'fishPos' | 'fishTarget' | 'fishTurnMs' | 'fishSpeedMul' | 'fishVel' | 'fishFace' | 'fishMood'>;

/** FISH-2: the top speed a fish of this rank and strength can ever reach (a burst at full tempo), units/s. */
export function fishTopSpeed(rank: Rank, power = 1): number {
  const r = FISH_REEL[rank];
  return r.speed * Math.max(1, r.burstMul) * power;
}

/**
 * FISH-1 / FISH-2: one tick of the fish's path, pure (rng passed in). The fish swims in segments
 * (FISH_REEL): a swim at a varying tempo, a sudden burst, or a pause where it hovers; while moving
 * it may jink (reverse at once). It speeds up and slows down smoothly (a turn goes through a stop,
 * never a snap), eases in at its target, stays in the bar, and faces the way it moves. `power`
 * (fishPowerOf: a big fish) makes it faster.
 */
export function swimStep(f: FishSwim, rank: Rank, rng: Rng, dtMs: number, power = 1, style?: FightStyle): FishSwim {
  if (style) return styledSwimStep(f, rank, rng, dtMs, power, style);
  const r = FISH_REEL[rank];
  const out: FishSwim = { ...f };
  const dtS = dtMs / 1000;
  out.fishTurnMs -= dtMs;
  const pausing = out.fishMood === 'pause';
  if (out.fishTurnMs <= 0 || (!pausing && Math.abs(out.fishTarget - out.fishPos) < 4)) {
    // A new segment. A pause never follows a pause (it always sets off again).
    const roll = rng();
    if (!pausing && roll < r.pause) {
      out.fishMood = 'pause';
      out.fishSpeedMul = 0;
      out.fishTarget = out.fishPos;
      out.fishTurnMs = rngInt(rng, r.pauseMin, r.pauseMax);
    } else {
      const burst = rng() < r.burst;
      out.fishMood = burst ? 'burst' : 'swim';
      out.fishSpeedMul = burst ? r.burstMul : 0.75 + 0.25 * rng();
      // Anywhere in the bar (the far ends a little rare); a burst goes at least a third of the bar.
      let target = 6 + rng() * (FISH_BAR - 12);
      if (burst && Math.abs(target - out.fishPos) < FISH_BAR / 3) target = out.fishPos < FISH_BAR / 2 ? Math.min(FISH_BAR - 6, out.fishPos + FISH_BAR / 3) : Math.max(6, out.fishPos - FISH_BAR / 3);
      out.fishTarget = target;
      out.fishTurnMs = burst ? rngInt(rng, 400, 800) : rngInt(rng, r.turnMin, r.turnMax);
    }
  } else if (!pausing && r.jink > 0 && rng() < r.jink * dtS) {
    // A jink: it turns back the way it came (mirrored around where it is, kept in the bar).
    out.fishTarget = Math.max(6, Math.min(FISH_BAR - 6, 2 * out.fishPos - out.fishTarget));
  }
  const maxV = r.speed * out.fishSpeedMul * power;
  const d = out.fishTarget - out.fishPos;
  // Ease in: the wanted speed falls to 0 as the target gets near (a pause brakes to a hover).
  const want = Math.sign(d) * Math.min(maxV, Math.abs(d) * 6);
  const a = FISH_SWIM_ACCEL[rank] * Math.max(1, out.fishSpeedMul) * power * dtS;
  out.fishVel += Math.max(-a, Math.min(a, want - out.fishVel));
  out.fishPos = Math.max(0, Math.min(FISH_BAR, out.fishPos + out.fishVel * dtS));
  if (out.fishPos === 0 || out.fishPos === FISH_BAR) out.fishVel = 0;
  if (Math.abs(out.fishVel) > 1) out.fishFace = out.fishVel > 0 ? 'right' : 'left';
  return out;
}

/**
 * D3: the path of a fish with a fight style (fishFight.ts, FISH_FIGHT). Like swimStep (segments, smooth speed, eases in, stays in the
 * bar), but the rank's burst is replaced by the style's STRAIN move: HEAVY a long steady pull up the bar (it keeps pulling at the top
 * until the time is up), DARTING a short dash either way, DIVING a plunge to the far (right) end of the bar, too fast to follow, then a surge back.
 */
function styledSwimStep(f: FishSwim, rank: Rank, rng: Rng, dtMs: number, power: number, style: FightStyle): FishSwim {
  const r = FISH_REEL[rank];
  const st = FISH_FIGHT[style];
  const out: FishSwim = { ...f };
  const dtS = dtMs / 1000;
  out.fishTurnMs -= dtMs;
  const mood = out.fishMood ?? 'swim';
  const pausing = mood === 'pause';
  const arrived = mood !== 'pull' && !pausing && Math.abs(out.fishTarget - out.fishPos) < 4;
  if (out.fishTurnMs <= 0 || arrived) {
    if (mood === 'dive' && st.surge > 0) {
      // From the deep end a diver surges back (towards the box's side).
      out.fishMood = 'swim';
      out.fishSpeedMul = st.surge;
      out.fishTarget = FISH_BAR * 0.1 + rng() * (FISH_BAR * 0.35);
      out.fishTurnMs = rngInt(rng, r.turnMin, r.turnMax);
    } else if (!pausing && rng() < r.pause * st.pauseMul) {
      out.fishMood = 'pause';
      out.fishSpeedMul = 0;
      out.fishTarget = out.fishPos;
      out.fishTurnMs = rngInt(rng, r.pauseMin, r.pauseMax);
    } else if (rng() < st.strain + r.burst * st.rankStrain) {
      out.fishSpeedMul = st.strainMul;
      out.fishTurnMs = rngInt(rng, st.strainMin, st.strainMax);
      if (style === 'heavy') {
        out.fishMood = 'pull';
        out.fishTarget = FISH_BAR - 6 - rng() * 12;
      } else if (style === 'dive') {
        out.fishMood = 'dive';
        out.fishTarget = FISH_BAR - 4 - rng() * 8;
      } else {
        out.fishMood = 'burst';
        const span = FISH_BAR * (0.3 + 0.2 * rng());
        const dir = out.fishPos < 20 ? 1 : out.fishPos > FISH_BAR - 20 ? -1 : rng() < 0.5 ? -1 : 1;
        out.fishTarget = Math.max(6, Math.min(FISH_BAR - 6, out.fishPos + dir * span));
      }
    } else {
      out.fishMood = 'swim';
      out.fishSpeedMul = (0.75 + 0.25 * rng()) * st.speedMul;
      out.fishTarget = 6 + rng() * (FISH_BAR - 12);
      out.fishTurnMs = rngInt(rng, r.turnMin, r.turnMax);
    }
  } else if (mood === 'swim' && rng() < (r.jink * st.jinkMul + st.jinkAdd) * dtS) {
    out.fishTarget = Math.max(6, Math.min(FISH_BAR - 6, 2 * out.fishPos - out.fishTarget));
  }
  const maxV = r.speed * out.fishSpeedMul * power;
  const d = out.fishTarget - out.fishPos;
  const want = Math.sign(d) * Math.min(maxV, Math.abs(d) * 6);
  const a = FISH_SWIM_ACCEL[rank] * st.accelMul * Math.max(1, out.fishSpeedMul) * power * dtS;
  out.fishVel += Math.max(-a, Math.min(a, want - out.fishVel));
  out.fishPos = Math.max(0, Math.min(FISH_BAR, out.fishPos + out.fishVel * dtS));
  if (out.fishPos === 0 || out.fishPos === FISH_BAR) out.fishVel = 0;
  if (Math.abs(out.fishVel) > 1) out.fishFace = out.fishVel > 0 ? 'right' : 'left';
  return out;
}

function swim(s: FishSession, rng: Rng): void {
  Object.assign(s, swimStep(s, s.rank, rng, FISH_TICK_MS, s.fishPower ?? 1, s.fight));
}

function moveBox(s: FishSession, dtS: number): void {
  // Holding pushes right, gravity pulls left, the box slows down by itself.
  let a = -FISH_GRAVITY * s.gravityScale;
  if (s.held) a += FISH_THRUST;
  s.boxVel += a * dtS;
  s.boxVel *= Math.max(0, 1 - FISH_BOX_DRAG * dtS);
  s.boxVel = Math.max(-FISH_BOX_MAX_SPEED, Math.min(FISH_BOX_MAX_SPEED, s.boxVel));
  s.boxPos += s.boxVel * dtS;
  if (s.boxPos < lo(s)) {
    s.boxPos = lo(s);
    s.boxVel = Math.abs(s.boxVel) * FISH_BOX_BOUNCE;
  } else if (s.boxPos > hi(s)) {
    s.boxPos = hi(s);
    s.boxVel = -Math.abs(s.boxVel) * FISH_BOX_BOUNCE;
  }
}

/** True while the fish is inside the catch box. */
export function fishInBox(s: Pick<FishSession, 'fishPos' | 'boxPos' | 'boxSize'>): boolean {
  return Math.abs(s.fishPos - s.boxPos) <= s.boxSize / 2;
}

function tick(s: FishSession, rng: Rng): void {
  s.timeMs += FISH_TICK_MS;
  const dtS = FISH_TICK_MS / 1000;
  if (s.phase === 'wait') {
    s.waitMs -= FISH_TICK_MS;
    s.nibbleMs = Math.max(0, s.nibbleMs - FISH_TICK_MS);
    if (s.waitMs > 0 && s.waitMs <= FISH_NIBBLE_MS && s.nibblesLeft > 0) {
      s.nibbleGapMs -= FISH_TICK_MS;
      if (s.nibbleGapMs <= 0) {
        s.nibblesLeft--;
        s.nibbleMs = FISH_NIBBLE_PULSE_MS;
        s.nibbleGapMs = rngInt(rng, FISH_NIBBLE_GAP_MIN_MS, FISH_NIBBLE_GAP_MAX_MS);
        s.events.push({ t: 'nibble' });
      }
    }
    if (s.waitMs <= 0) {
      s.phase = 'bite';
      s.biteMs = FISH_BITE_MS[s.rank] + (s.strikeBonusMs ?? 0);
      s.events.push({ t: 'bite' });
    }
  } else if (s.phase === 'bite') {
    s.biteMs -= FISH_TICK_MS;
    if (s.biteMs <= 0) finish(s, 'missed', { t: 'missed' });
  } else if (s.phase === 'reel') {
    s.reelMs += FISH_TICK_MS;
    swim(s, rng);
    moveBox(s, dtS);
    const r = FISH_REEL[s.rank];
    s.fill += (fishInBox(s) ? r.gain : -r.drain * (s.fishPower ?? 1) * (s.drainScale ?? 1) * slackDrain(s.fight, s.fishMood, s.held)) * dtS;
    if (s.fight) s.tension = tensionStep(s.tension ?? 0, { style: s.fight, rank: s.rank, mood: s.fishMood, held: s.held, power: s.fishPower ?? 1, scale: strainScale(s) }, dtS);
    if (s.fight && (s.tension ?? 0) >= 1 && s.fill < FISH_REEL_FULL) {
      // D3: held through the fish's strain move too long: the line snaps.
      s.tension = 1;
      finish(s, 'escaped', { t: 'escaped', snapped: true });
    } else if (s.fill >= FISH_REEL_FULL) {
      s.fill = FISH_REEL_FULL;
      finish(s, 'caught', { t: 'caught', id: s.catchId, rank: s.rank, cm: s.cm, ...(s.chest ? { chest: s.chest } : {}) });
    } else if (s.fill <= 0) {
      s.fill = 0;
      finish(s, 'escaped', { t: 'escaped' });
    } else if (s.reelMs >= FISH_REEL_MAX_MS) {
      finish(s, 'escaped', { t: 'escaped' });
    }
  }
}

/**
 * Advances a session: the inputs first (at the exact time), then whole FISH_TICK_MS ticks; the
 * rest of the time waits in carryMs. Returns a new session (the old one is untouched) with this
 * call's events.
 */
export function step(session: FishSession, inputs: readonly FishInput[], dtMs: number, rng: Rng): FishSession {
  const s = cloneSession(session);
  for (const input of inputs) applyInput(s, input);
  if (fishDone(s)) {
    s.carryMs = 0;
    return s;
  }
  let left = s.carryMs + Math.max(0, dtMs);
  while (left >= FISH_TICK_MS && !fishDone(s)) {
    tick(s, rng);
    left -= FISH_TICK_MS;
  }
  s.carryMs = fishDone(s) ? 0 : left;
  return s;
}

/** J10: the bobber for the art: floating, nibbling (a small dip, NOT the bite), UNDER the water during the bite (`underFrac` 1 = just
 *  went under, 0 = coming back up), thrashing in the reel, or gone. */
export function bobberState(s: Pick<FishSession, 'phase' | 'nibbleMs' | 'biteMs' | 'rank' | 'strikeBonusMs'>): { look: 'float' | 'nibble' | 'under' | 'reel' | 'none'; underFrac: number } {
  if (s.phase === 'wait') return { look: s.nibbleMs > 0 ? 'nibble' : 'float', underFrac: 0 };
  if (s.phase === 'bite') return { look: 'under', underFrac: Math.max(0, Math.min(1, s.biteMs / (FISH_BITE_MS[s.rank] + (s.strikeBonusMs ?? 0)))) };
  return { look: s.phase === 'reel' ? 'reel' : 'none', underFrac: 0 };
}

/** J10: true when a new cast may start: no early pull-up in the last FISH_EARLY_LOCK_MS (`earlyAt` = when it was, null = none). */
export function fishRecastReady(earlyAt: number | null, now: number): boolean {
  return earlyAt === null || now - earlyAt >= FISH_EARLY_LOCK_MS;
}

/** The name outside this file (the dungeon has its own step). */
export const fishStep = step;

/** True once the session has ended. */
export function fishDone(s: FishSession): boolean {
  return s.phase === 'done';
}

/**
 * Banks a caught fish or thing: it goes into the bag through the ledger (reason 'fish'), and the
 * size goes into Player.biggest when it is a record. Null unless the session ended with a catch.
 */
export function bankCatch(state: GameState, s: FishSession, at: number, rng: Rng): GameState | null {
  return bankCatchResult(state, s, at, rng)?.state ?? null;
}

/** What a banked catch was for the records: 'first' = the first of its species, 'record' = longer than the best so far, null = neither. */
export type CatchRecord = 'first' | 'record' | null;

/** A catch of nearly full length: `won` = it gave the species' wall trophy just now; `perfect` = as long as it can get. */
export interface TrophyMoment { won: boolean; perfect: boolean; maxCm: number }

/** bankCatch plus whether it set a record (FISH RECORDS). Records are display only: no payout reads them. */
export function bankCatchResult(state: GameState, s: FishSession, at: number, rng: Rng, opts: { noGems?: boolean; realm?: boolean } = {}): { state: GameState; record: CatchRecord; find?: WaterFind; trophy?: TrophyMoment } | null {
  if (s.outcome !== 'caught' || s.chest) return null; // V5: a chest on the line is paid by fishChest.ts landFishChest, never as a fish
  const type = getCatchType(s.catchId);
  // Gems (step BG4): by the rank of the catch.
  // LW2: a catch in realm water (opts.realm) carries ' @realm' in its note (the land fishing job counts those).
  // WG5: realm water (opts.noGems) pays no gems; the fish, xp and records stay.
  const gems = opts.noGems ? 0 : gemDrop('fish', s.rank, rng);
  // Double hook: sometimes a second fish of the same kind is on the line (rng only used with the skill).
  const dbl = (state.player.skills ? bonusesOf(state.player).doubleCatchPct ?? 0 : 0) > 0 && rng() < (bonusesOf(state.player).doubleCatchPct ?? 0) / 100;
  // RARE FINDS (fishFinds.ts): in the same ledger line, so one catch stays one catch for every quest that counts them.
  const find = rollWaterFind(s.rank, rng);
  const next = applyChange(state, { reason: 'fish', materials: { [type.id]: dbl ? 2 : 1, ...(find ? { [find]: 1 } : {}) } as Partial<Record<MaterialId, number>>, ...(gems > 0 ? { gems } : {}), note: `caught ${type.id}${s.cm ? ` ${s.cm} cm` : ''}${find ? ` +${find}` : ''}${opts.realm ? ' @realm' : ''}` }, at);
  if (!next) return null;
  const biggest = { ...next.player.biggest };
  let record: CatchRecord = null;
  let fishRecords = next.player.fishRecords;
  if (s.cm !== null && type.kind === 'fish') {
    // An older save has a biggest size but no record yet: that counts as the best so far.
    const best = Math.max(fishRecords?.[type.id]?.cm ?? 0, biggest[type.id] ?? 0);
    if (s.cm > best) {
      record = best > 0 ? 'record' : 'first';
      fishRecords = { ...fishRecords, [type.id]: { cm: s.cm, g: fishWeightG(type.id, s.cm) ?? 0, at } };
    }
  }
  if (s.cm !== null && s.cm > (biggest[type.id] ?? 0)) biggest[type.id] = s.cm;
  const banked = { ...next.player, biggest, ...(fishRecords ? { fishRecords } : {}) };
  const player = s.cm !== null && type.kind === 'fish' ? noteCaughtSize(banked, state.player, type.id, s.cm) : banked;
  const caught = { ...next, player };
  const big = trophyCatch(type.id, s.cm);
  const hung = big?.trophy ? grantFishTrophies(caught, at, type.id) : caught;
  const trophy: TrophyMoment | undefined = big?.trophy ? { won: hung !== caught, perfect: big.perfect, maxCm: big.maxCm } : undefined;
  return { state: grantXp(grantEarnedHats(hung, at), { t: 'fish', rank: s.rank }, at), record, ...(find ? { find } : {}), ...(trophy ? { trophy } : {}) };
}
