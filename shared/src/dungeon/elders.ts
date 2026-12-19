// C-C ELDER VERSIONS (config/elders.ts, data shared/data/elders.json): on deep crypt floors ONE plain enemy (slime, skeleton or bat; since
// 19 Dec B also a Wickling or a Tomb Ram, 19 Dec D an Ash Bowman or a Laser Sentinel; never a mimic or the boss) becomes an ELDER: more hp, one harder hit and
// ONE changed move (creep: walks faster; quick_rest: swings again sooner; straight: never flutters off course; wide_burst: a Wickling's
// burst reaches further; long_charge: a Tomb Ram's charge runs longer, its drawn lane too; since 19 Dec D the Ash Bowman (quick_rest:
// nocks the next arrow sooner) and the Laser Sentinel (long_beam: its beam and warning line reach further)). Felled, it always drops a find from its kind's own table and gives
// ELDER_XP_MULT times the xp (step.ts kill). The pick uses its own rng salt, so the layout's rolls, the other enemies and chests stay.
// Only a run started with `elders` (bank.ts startRun, ELDER_ENABLED) gets them. Pure.

import elderData from '../../data/elders.json';
import { ELDER_ENABLED, ELDER_TIER_ENABLED, ELDER_TIER_UNLOCK_KIND, ELDER_XP_MULT, ELDERS_PER_FLOOR, ENEMIES, RAM_CHARGE_MAX_PX, SENTINEL_BEAM_PX, WICKLING_BURST_PX, type EnemyKind } from '../config.ts';
import { floorRng, type FloorPlan } from './layoutCommon.ts';
import type { Enemy } from './run.ts';
import { enemyKey, seenCount } from '../seen.ts';
import type { SeenMap } from '../types.ts';

export type ElderMove = 'creep' | 'quick_rest' | 'straight' | 'wide_burst' | 'long_charge' | 'long_beam';

export interface ElderType {
  kind: EnemyKind;
  name: string;
  hpMult: number;
  hitPlus: number;
  move: ElderMove;
  /** creep: walk speed multiplier. */
  speedMult?: number;
  /** quick_rest: multiplier on the rest after a swing. */
  restMult?: number;
  /** straight: the chance of a random flutter (the kind's own is used without it). */
  wander?: number;
  /** wide_burst: multiplier on WICKLING_BURST_PX; long_charge: multiplier on RAM_CHARGE_MAX_PX; long_beam: multiplier on SENTINEL_BEAM_PX. */
  reachMult?: number;
  line: string;
}

export const ELDERS: readonly ElderType[] = elderData.elders as ElderType[];

/** The elder type of a kind (null = that kind has no elder). */
export function elderTypeOf(kind: EnemyKind): ElderType | null {
  return ELDERS.find((x) => x.kind === kind) ?? null;
}

/** The elder of an enemy (null = not an elder). */
export function elderOf(e: Pick<Enemy, 'kind' | 'elder'>): ElderType | null {
  return e.elder ? elderTypeOf(e.kind) : null;
}

/** How many elders floor n holds. */
export function eldersOnFloor(n: number): number {
  const i = Math.min(ELDERS_PER_FLOOR.length, Math.max(1, Math.floor(n))) - 1;
  return Math.max(0, ELDERS_PER_FLOOR[i] ?? 0);
}

/** The plan with this floor's elders (own rng; no enemy added or moved). The plan given is not changed. `all` = THE ELDER CRYPT
 *  (a run started with elderTier): every enemy that has an elder type becomes one, on every floor. */
export function applyElders(plan: FloorPlan, seed: number, n: number, all = false): FloorPlan {
  const want = all ? plan.enemies.length : eldersOnFloor(n);
  if (want <= 0) return plan;
  const rng = floorRng(seed ^ 0x0e1de5, n + 3000);
  const pool = plan.enemies.filter((e) => !e.mimic && !e.elder && elderTypeOf(e.kind) !== null);
  const chosen = new Set<number>();
  for (let i = 0; i < want && pool.length > 0; i++) {
    const e = pool.splice(Math.floor(rng() * pool.length), 1)[0]!;
    chosen.add(e.id);
  }
  if (chosen.size === 0) return plan;
  const enemies = plan.enemies.map((e) => {
    if (!chosen.has(e.id)) return e;
    const t = elderTypeOf(e.kind)!;
    const hp = Math.ceil(e.maxHp * t.hpMult);
    return { ...e, elder: true as const, hp, maxHp: hp };
  });
  return { ...plan, enemies };
}

/** An elder's hit: the kind's raw roll plus its hitPlus. */
export function elderHit(e: Pick<Enemy, 'kind' | 'elder'>, raw: number): number {
  return raw + (elderOf(e)?.hitPlus ?? 0);
}

/** The rest after a swing (ms). */
export function elderRestMs(e: Pick<Enemy, 'kind' | 'elder'>): number {
  const base = ENEMIES[e.kind].attackEveryMs;
  const t = elderOf(e);
  return t?.move === 'quick_rest' ? Math.round(base * (t.restMult ?? 1)) : base;
}

/** The walk speed multiplier (1 = the kind's own). */
export function elderSpeedMult(e: Pick<Enemy, 'kind' | 'elder'>): number {
  const t = elderOf(e);
  return t?.move === 'creep' ? (t.speedMult ?? 1) : 1;
}

/** The chance of a random flutter move. */
export function elderWander(e: Pick<Enemy, 'kind' | 'elder'>): number {
  const base = ENEMIES[e.kind].randomMoveChance;
  const t = elderOf(e);
  return t?.move === 'straight' ? (t.wander ?? base) : base;
}

/** The xp of a kill (a mimic keeps its own xp, passed in as `base`). */
export function elderXp(e: Pick<Enemy, 'kind' | 'elder'>, base: number): number {
  return elderOf(e) ? base * ELDER_XP_MULT : base;
}

/** A Wickling's burst reach (px): a Tallow Elder's reaches further (wide_burst). */
export function wicklingBurstPx(e: Pick<Enemy, 'kind' | 'elder'>): number {
  const t = elderOf(e);
  return t?.move === 'wide_burst' ? Math.round(WICKLING_BURST_PX * (t.reachMult ?? 1)) : WICKLING_BURST_PX;
}

/** A Tomb Ram's longest charge (px): a Barrow Elder's runs longer (long_charge). */
export function ramChargeMaxPx(e: Pick<Enemy, 'kind' | 'elder'>): number {
  const t = elderOf(e);
  return t?.move === 'long_charge' ? Math.round(RAM_CHARGE_MAX_PX * (t.reachMult ?? 1)) : RAM_CHARGE_MAX_PX;
}

/** A Laser Sentinel's beam reach (px; the warning line shows the same): a Watcher Elder's reaches further (long_beam). */
export function sentinelBeamPx(e: Pick<Enemy, 'kind' | 'elder'>): number {
  const t = elderOf(e);
  return t?.move === 'long_beam' ? Math.round(SENTINEL_BEAM_PX * (t.reachMult ?? 1)) : SENTINEL_BEAM_PX;
}

/** THE ELDER CRYPT (a harder run tier, every enemy an elder): open once the player has felled the Bone King (the Book's kill count in
 *  Player.seen, kept after death like xp; no new save field). False while the elders or the tier are switched off. */
export function elderTierOpen(seen: SeenMap): boolean {
  return ELDER_ENABLED && ELDER_TIER_ENABLED && seenCount(seen, enemyKey(ELDER_TIER_UNLOCK_KIND)) > 0;
}
