// D17 CRYPT 3: THE BONE KING IN PHASES (ROADMAP D17, docs/PLAN-DEPTH-14DEC.md C6, docs/IDEAS-14DEC.md M4). Pure rules; step.ts calls them.
// - Only a run started with the switch (run.bossPhases: a crypt LIFE run with BOSS_PHASES_ENABLED). Without it the king fights as before.
// - Phase 1 (hp above 2/3) = the old fight: one hammer blow (his wind-up, a miss beyond ENEMY_MISS_RANGE). bossTick hands it back to step.ts.
// - A hit that takes his hp to 2/3 or 1/3 (or lower) starts the next phase(s): event 'boss_phase' with the armour pieces that fall off
//   (BOSS_ARMOR_PIECES), the wind-up going on is dropped, he staggers BOSS_STAGGER_MS doing nothing. Without the armour he takes
//   BOSS_EXPOSED_PLUS more per hit.
// - Phase 2 and 3 take turns through BOSS_PATTERN: 'melee' (the old blow), 'slam' (a ring around the spot he stands on: walk out or
//   roll), 'rain' (marked circles, one on the player: step off or roll). Every move is telegraphed (event 'windup' + 'boss_move' with
//   the circles) and the existing roll's safe window makes any of them miss ('dodged'). Rain picks its circles with the passed rng.
// - READABLE BOSSES (23 Dec): a move that lands without hitting leaves him stuck (fight2Packs.ts openBoss, fight2 runs): the combo's turn.
// - THE STONE WATCHER (28 Dec; a run with run.watcher): the same floor, hp, phases, stagger and openings, but from phase 1 on his own two blows
//   (WATCHER_PATTERN): the slam, and a SWEEP, which is a foe move (Enemy.move kind 'sweep', foeMoves.ts): one cone for rule and drawing.
// - State: Enemy.boss (optional; replaced, never changed in place, so an older run copy is never touched).

import {
  ATTACK_REACH,
  BOSS_ARMOR_PIECES,
  BOSS_EXPOSED_PLUS,
  BOSS_P3_COOLDOWN_MULT,
  BOSS_PATTERN,
  BOSS_PHASE_AT,
  BOSS_RAIN_HIT,
  BOSS_RAIN_RADIUS_PX,
  BOSS_RAIN_REACH_PX,
  BOSS_RAIN_SPOTS,
  BOSS_RAIN_SPREAD_PX,
  BOSS_RAIN_WINDUP_MS,
  BOSS_SLAM_HIT,
  BOSS_SLAM_RADIUS_PX,
  BOSS_SLAM_WINDUP_MS,
  BOSS_STAGGER_MS,
  DUNGEON_TICK_MS,
  ENEMIES,
  ENEMY_MISS_RANGE,
  WATCHER_ONE_IN,
  WATCHER_PATTERN,
  WATCHER_SWEEP_HIT,
  WATCHER_SWEEP_LOCK_MS,
  WATCHER_SWEEP_WINDUP_MS,
  type BossMoveId,
} from '../config.ts';
import { lineOfSight, type NavGrid } from '../nav.ts';
import { rngInt, seededRng } from '../rng.ts';
import { enemyWindupOf } from '../skillRules.ts';
import type { Point, Rng } from '../types.ts';
import { isDodgeSafe } from './combat.ts';
import { kingMixSeed } from './cryptTiers.ts';
import { openBoss } from './fight2Packs.ts';
import { foeMoveReaches } from './foeMoves.ts';
import { onFloor } from './grid.ts';
import type { DungeonRun, Enemy } from './run.ts';

const TICK = DUNGEON_TICK_MS;

export type BossPhase = 1 | 2 | 3;

/** The Bone King's phase state (Enemy.boss). Missing = phase 1 with all his armour. */
export interface BossState {
  phase: BossPhase;
  /** Moves made in this phase (the next one is BOSS_PATTERN[phase][n % length]). */
  n: number;
  /** ms of the phase-change stagger left (he does nothing). */
  staggerMs: number;
  /** The armour pieces that fell off so far (BOSS_ARMOR_PIECES ids, in order). */
  off: string[];
  /** The move being wound up (missing = none), the slam's middle, the rain's circles. */
  move?: BossMoveId;
  at?: Point;
  spots?: Point[];
}

export interface BossHooks {
  /** An enemy hit on the player (step.ts hurtPlayer: armour, skills, ward, the event). */
  hurt(raw: number, by: string, enemyId: number): void;
  /** The usual chase (step.ts). */
  chase(): void;
}

/** True when this enemy fights in phases in this run. */
export function bossPhased(r: Pick<DungeonRun, 'bossPhases'>, e: Pick<Enemy, 'kind'>): boolean {
  return r.bossPhases === true && e.kind === 'bone_king';
}

/** Whether this trip's boss is the Stone Watcher (one seed in WATCHER_ONE_IN); run.ts newRun writes it into the run as run.watcher. */
export function watcherSeed(seed: number): boolean {
  let h = Math.imul((seed ^ 0x3c6ef372) >>> 0, 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 14), 0xc2b2ae35) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) % WATCHER_ONE_IN === 0;
}

/** The phase his hp puts him in (thirds by BOSS_PHASE_AT). */
export function bossPhaseOf(hp: number, maxHp: number): BossPhase {
  const share = maxHp > 0 ? hp / maxHp : 0;
  if (share <= BOSS_PHASE_AT[1]) return 3;
  if (share <= BOSS_PHASE_AT[0]) return 2;
  return 1;
}

const MIX: readonly BossMoveId[] = ['slam', 'rain', 'melee'];

/** The mixed order made so far, kept for the last boss asked about, so a tick adds at most one blow. Only a shortcut: the same question always
 *  gets the same answer, and nothing of it is saved. */
let mixed: { seed: number; phase: BossPhase; watcher: boolean; rng: Rng; made: BossMoveId[] } | null = null;
function mixedMove(seed: number, phase: BossPhase, watcher: boolean, n: number): BossMoveId {
  if (!mixed || mixed.seed !== seed || mixed.phase !== phase || mixed.watcher !== watcher) {
    mixed = { seed, phase, watcher, rng: seededRng((seed ^ (phase * 0x51ed27)) >>> 0), made: [] };
  }
  const { rng, made } = mixed;
  for (let k = made.length; k <= n; k++) {
    if (watcher) {
      const pick: BossMoveId = rng() < 0.5 ? 'slam' : 'sweep';
      made.push(made[k - 1] === pick && made[k - 2] === pick ? (pick === 'slam' ? 'sweep' : 'slam') : pick);
    } else made.push(k === 0 ? MIX[Math.floor(rng() * MIX.length)]! : MIX[(MIX.indexOf(made[k - 1]!) + 1 + Math.floor(rng() * (MIX.length - 1))) % MIX.length]!);
  }
  return made[n]!;
}

/** The move he makes next in his phase (phase 1: the old blow). `mixSeed` (crypt tier IV and up): any of his blows, never one twice in a row
 *  (the watcher has only two: in any order, never one three times in a row). */
export function bossNextMove(b: BossState | undefined, mixSeed?: number, watcher = false): BossMoveId {
  if (watcher) {
    const phase = b?.phase ?? 1;
    const n = b?.n ?? 0;
    if (mixSeed === undefined) return WATCHER_PATTERN[phase][n % WATCHER_PATTERN[phase].length]!;
    return mixedMove(mixSeed, phase, true, n);
  }
  if (!b || b.phase === 1) return 'melee';
  if (mixSeed !== undefined) return mixedMove(mixSeed, b.phase, false, b.n);
  const list = BOSS_PATTERN[b.phase];
  return list[b.n % list.length]!;
}

/** The whole wind-up of a move, ms (the blow uses his own wind-up + Parry, as before). */
export function bossMoveWindup(r: Pick<DungeonRun, 'player'>, move: BossMoveId): number {
  if (move === 'slam') return BOSS_SLAM_WINDUP_MS;
  if (move === 'rain') return BOSS_RAIN_WINDUP_MS;
  if (move === 'sweep') return WATCHER_SWEEP_WINDUP_MS + enemyWindupOf('bone_king', r.player.skill) - ENEMIES.bone_king.windupMs;
  return enemyWindupOf('bone_king', r.player.skill);
}

/** Extra damage of a player hit on him (his armour is off). 0 for every other enemy or a run without phases. */
export function bossExposedPlus(r: Pick<DungeonRun, 'bossPhases'>, e: Pick<Enemy, 'kind' | 'boss'>): number {
  if (!bossPhased(r, e)) return 0;
  return BOSS_EXPOSED_PLUS[(e.boss?.phase ?? 1) - 1] ?? 0;
}

/** After a player hit (he lives): a phase change when his hp crossed a third. Event 'boss_phase' with the pieces that fell. */
export function bossAfterHit(r: DungeonRun, e: Enemy): void {
  if (!bossPhased(r, e) || e.hp <= 0) return;
  const was = e.boss?.phase ?? 1;
  const now = bossPhaseOf(e.hp, e.maxHp);
  if (now <= was) return;
  const pieces: string[] = [];
  for (let ph = was + 1; ph <= now; ph++) pieces.push(...BOSS_ARMOR_PIECES[ph as 2 | 3]);
  e.boss = { phase: now, n: 0, staggerMs: BOSS_STAGGER_MS, off: [...(e.boss?.off ?? []), ...pieces] };
  e.windupMs = 0;
  e.cooldownMs = 0;
  delete e.move;
  delete e.staggerMs; // the phase stagger takes over from an opening
  e.path = [];
  r.events.push({ t: 'boss_phase', enemyId: e.id, phase: now as 2 | 3, pieces });
}

/** The rain's circles: the player's spot first, the rest round it at a seeded angle (a circle off the floor stays out). */
function rainSpots(r: DungeonRun, rng: Rng): Point[] {
  const p = r.player;
  const spots: Point[] = [{ x: p.x, y: p.y }];
  const base = rng() * Math.PI * 2;
  for (let i = 1; i < BOSS_RAIN_SPOTS; i++) {
    const a = base + ((i - 1) * Math.PI * 2) / Math.max(1, BOSS_RAIN_SPOTS - 1);
    const at = { x: p.x + Math.cos(a) * BOSS_RAIN_SPREAD_PX, y: p.y + Math.sin(a) * BOSS_RAIN_SPREAD_PX };
    if (onFloor(r.map, at)) spots.push(at);
  }
  return spots;
}

/** True when the player stands where the move lands (the blow: within ENEMY_MISS_RANGE of him; the sweep: in the cone of his Enemy.move). */
export function bossMoveReaches(move: BossMoveId, b: Pick<BossState, 'at' | 'spots'>, e: Point & Pick<Partial<Enemy>, 'move'>, p: Point): boolean {
  const d = (a: Point, c: Point): number => Math.hypot(a.x - c.x, a.y - c.y);
  if (move === 'slam') return d(b.at ?? e, p) <= BOSS_SLAM_RADIUS_PX;
  if (move === 'rain') return (b.spots ?? []).some((s) => d(s, p) <= BOSS_RAIN_RADIUS_PX);
  if (move === 'sweep') return e.move !== undefined && foeMoveReaches({ kind: 'bone_king', x: e.x, y: e.y }, e.move, p);
  return d(e, p) <= ENEMY_MISS_RANGE;
}

/** The unit direction from him to the player (down when they stand on one point). */
function aimAt(e: Point, p: Point): { dx: number; dy: number } {
  const d = Math.hypot(p.x - e.x, p.y - e.y);
  return d > 1e-6 ? { dx: (p.x - e.x) / d, dy: (p.y - e.y) / d } : { dx: 0, dy: 1 };
}

function startMove(r: DungeonRun, e: Enemy, b: BossState, move: BossMoveId, rng: Rng): void {
  const ms = bossMoveWindup(r, move);
  const spots = move === 'rain' ? rainSpots(r, rng) : undefined;
  e.windupMs = ms;
  e.path = [];
  e.boss = { ...b, move, at: { x: e.x, y: e.y }, ...(spots ? { spots } : {}) };
  if (move === 'sweep') e.move = { kind: 'sweep', ...aimAt(e, r.player), x: e.x, y: e.y };
  r.events.push({ t: 'windup', enemyId: e.id, ms });
  r.events.push({ t: 'boss_move', enemyId: e.id, move, ms, x: e.x, y: e.y, ...(spots ? { spots } : {}) });
}

function landMove(r: DungeonRun, e: Enemy, b: BossState, rng: Rng, hooks: BossHooks): void {
  const move = b.move ?? 'melee';
  const p = r.player;
  const inside = bossMoveReaches(move, b, e, p);
  const rolled = inside && isDodgeSafe(p, r.timeMs);
  if (rolled) r.events.push({ t: 'dodged', enemyId: e.id });
  else if (inside) {
    const [lo, hi] = move === 'slam' ? BOSS_SLAM_HIT : move === 'rain' ? BOSS_RAIN_HIT : move === 'sweep' ? WATCHER_SWEEP_HIT : [ENEMIES.bone_king.hitMin, ENEMIES.bone_king.hitMax];
    hooks.hurt(rngInt(rng, lo, hi), 'bone_king', e.id);
  }
  const wait = ENEMIES.bone_king.attackEveryMs * (b.phase === 3 ? BOSS_P3_COOLDOWN_MULT : 1);
  e.cooldownMs = Math.round(wait / TICK) * TICK;
  e.boss = { phase: b.phase, n: b.n + 1, staggerMs: 0, off: b.off };
  if ((!inside || rolled) && !openBoss(r, e) && !rolled) r.events.push({ t: 'enemy_miss', enemyId: e.id });
  if (move === 'sweep' && e.move) r.events.push({ t: 'foe_land', enemyId: e.id, move: 'sweep', x: e.x, y: e.y, dx: e.move.dx, dy: e.move.dy, hit: inside && !rolled });
  delete e.move;
  const at = b.at ?? e; // the middle bossMoveReaches measures from
  r.events.push({ t: 'boss_land', enemyId: e.id, move, x: at.x, y: at.y });
}

/**
 * One tick of the king in phase 2 or 3, of the watcher in every phase (true = handled; false = phase 1 or no phases: step.ts runs the old enemy tick).
 * Stagger, then the wind-up of the move going on, then the next move when its reach allows (else the usual chase).
 */
export function bossTick(r: DungeonRun, e: Enemy, grid: NavGrid, rng: Rng, hooks: BossHooks): boolean {
  if (!bossPhased(r, e)) return false;
  const watcher = r.watcher === true;
  const b: BossState | undefined = e.boss ?? (watcher ? { phase: 1, n: 0, staggerMs: 0, off: [] } : undefined);
  if (!b || (b.phase === 1 && !watcher)) return false;
  if (b.staggerMs > 0) {
    e.boss = { ...b, staggerMs: Math.max(0, b.staggerMs - TICK) };
    return true;
  }
  if (e.windupMs > 0) {
    e.windupMs = Math.max(0, e.windupMs - TICK);
    if (e.move && !e.move.locked) e.move = { ...e.move, ...aimAt(e, r.player), ...(e.windupMs <= WATCHER_SWEEP_LOCK_MS ? { locked: true as const } : {}) };
    if (e.windupMs === 0) landMove(r, e, b, rng, hooks);
    return true;
  }
  e.cooldownMs = Math.max(0, e.cooldownMs - TICK);
  if (e.cooldownMs === 0) {
    const p = r.player;
    const d = Math.hypot(e.x - p.x, e.y - p.y);
    const next = bossNextMove(b, kingMixSeed(r), watcher);
    if (next === 'rain' ? d <= BOSS_RAIN_REACH_PX && lineOfSight(grid, e, p) : d <= ATTACK_REACH) {
      startMove(r, e, b, next, rng);
      return true;
    }
  }
  hooks.chase();
  return true;
}
