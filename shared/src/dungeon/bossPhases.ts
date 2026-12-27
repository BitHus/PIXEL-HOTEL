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
  type BossMoveId,
} from '../config.ts';
import { lineOfSight, type NavGrid } from '../nav.ts';
import { rngInt, seededRng } from '../rng.ts';
import { enemyWindupOf } from '../skillRules.ts';
import type { Point, Rng } from '../types.ts';
import { isDodgeSafe } from './combat.ts';
import { kingMixSeed } from './cryptTiers.ts';
import { openBoss } from './fight2Packs.ts';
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

/** The phase his hp puts him in (thirds by BOSS_PHASE_AT). */
export function bossPhaseOf(hp: number, maxHp: number): BossPhase {
  const share = maxHp > 0 ? hp / maxHp : 0;
  if (share <= BOSS_PHASE_AT[1]) return 3;
  if (share <= BOSS_PHASE_AT[0]) return 2;
  return 1;
}

const MIX: readonly BossMoveId[] = ['slam', 'rain', 'melee'];

/** The move he makes next in his phase (phase 1: the old blow). `mixSeed` (crypt tier IV and up): any of his blows, never one twice in a row. */
export function bossNextMove(b: Pick<BossState, 'phase' | 'n'> | undefined, mixSeed?: number): BossMoveId {
  if (!b || b.phase === 1) return 'melee';
  if (mixSeed !== undefined) {
    const rng = seededRng((mixSeed ^ (b.phase * 0x51ed27)) >>> 0);
    let i = Math.floor(rng() * MIX.length);
    for (let k = 0; k < b.n; k++) i = (i + 1 + Math.floor(rng() * (MIX.length - 1))) % MIX.length;
    return MIX[i]!;
  }
  const list = BOSS_PATTERN[b.phase];
  return list[b.n % list.length]!;
}

/** The whole wind-up of a move, ms (the blow uses his own wind-up + Parry, as before). */
export function bossMoveWindup(r: Pick<DungeonRun, 'player'>, move: BossMoveId): number {
  if (move === 'slam') return BOSS_SLAM_WINDUP_MS;
  if (move === 'rain') return BOSS_RAIN_WINDUP_MS;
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

/** True when the player stands where the move lands (the blow: within ENEMY_MISS_RANGE of him). */
export function bossMoveReaches(move: BossMoveId, b: Pick<BossState, 'at' | 'spots'>, e: Point, p: Point): boolean {
  const d = (a: Point, c: Point): number => Math.hypot(a.x - c.x, a.y - c.y);
  if (move === 'slam') return d(b.at ?? e, p) <= BOSS_SLAM_RADIUS_PX;
  if (move === 'rain') return (b.spots ?? []).some((s) => d(s, p) <= BOSS_RAIN_RADIUS_PX);
  return d(e, p) <= ENEMY_MISS_RANGE;
}

function startMove(r: DungeonRun, e: Enemy, b: BossState, move: BossMoveId, rng: Rng): void {
  const ms = bossMoveWindup(r, move);
  const spots = move === 'rain' ? rainSpots(r, rng) : undefined;
  e.windupMs = ms;
  e.path = [];
  e.boss = { ...b, move, at: { x: e.x, y: e.y }, ...(spots ? { spots } : {}) };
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
    const [lo, hi] = move === 'slam' ? BOSS_SLAM_HIT : move === 'rain' ? BOSS_RAIN_HIT : [ENEMIES.bone_king.hitMin, ENEMIES.bone_king.hitMax];
    hooks.hurt(rngInt(rng, lo, hi), 'bone_king', e.id);
  }
  const wait = ENEMIES.bone_king.attackEveryMs * (b.phase === 3 ? BOSS_P3_COOLDOWN_MULT : 1);
  e.cooldownMs = Math.round(wait / TICK) * TICK;
  e.boss = { phase: b.phase, n: b.n + 1, staggerMs: 0, off: b.off };
  if ((!inside || rolled) && !openBoss(r, e) && !rolled) r.events.push({ t: 'enemy_miss', enemyId: e.id });
  r.events.push({ t: 'boss_land', enemyId: e.id, move });
}

/**
 * One tick of the king in phase 2 or 3 (true = handled; false = phase 1 or no phases: step.ts runs the old enemy tick).
 * Stagger, then the wind-up of the move going on, then the next move when its reach allows (else the usual chase).
 */
export function bossTick(r: DungeonRun, e: Enemy, grid: NavGrid, rng: Rng, hooks: BossHooks): boolean {
  if (!bossPhased(r, e)) return false;
  const b = e.boss;
  if (!b || b.phase === 1) return false;
  if (b.staggerMs > 0) {
    e.boss = { ...b, staggerMs: Math.max(0, b.staggerMs - TICK) };
    return true;
  }
  if (e.windupMs > 0) {
    e.windupMs = Math.max(0, e.windupMs - TICK);
    if (e.windupMs === 0) landMove(r, e, b, rng, hooks);
    return true;
  }
  e.cooldownMs = Math.max(0, e.cooldownMs - TICK);
  const p = r.player;
  const d = Math.hypot(e.x - p.x, e.y - p.y);
  const next = bossNextMove(b, kingMixSeed(r));
  if (e.cooldownMs === 0) {
    if (next === 'rain' ? d <= BOSS_RAIN_REACH_PX && lineOfSight(grid, e, p) : d <= ATTACK_REACH) {
      startMove(r, e, b, next, rng);
      return true;
    }
  }
  hooks.chase();
  return true;
}
