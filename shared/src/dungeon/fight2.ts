// C1 'DE KLAP' (22 Dec, vault note 'Crypt vechten opnieuw'): the crypt's new hit rules, pure helpers for step.ts. They count only in
// a run started with the switch (run.fight2, set by bank.ts startRun from FIGHT2_ENABLED); the mine and every older run never get it.
// - COMBO: a hit within COMBO_WINDOW_MS of the one before is the next step (1, 2, 3, then 1 again). Holding the button walks the
//   combo by itself, so the simple way to play loses nothing.
// - FINISHER (step 3): damage x FINISHER_MULT rounded up, on every enemy within FINISHER_REACH inside the ACTION_CONE_DEG cone around
//   the direction to the target (id order, the target first). ONE damage roll per hit, however many it hits.
// - REAL KNOCKBACK: the hit slides the enemy away from the player (combat.ts slide: 2 px steps, stops at a wall).
// - STAGGER: the finisher makes a plain melee enemy reel STAGGER_MS: a running wind-up is broken, it neither walks nor attacks.
//   An elder reels half as long. The Bone King reels (half, his wind-up only waits) only with his armour off (phase 2 / 3 of D17).
//   Bowmen, sentinels, Wicklings and Tomb Rams keep their own state machines: pushed (not the sentinel, not a charging ram), never staggered.

import { ACTION_CONE_DEG, COMBO_WINDOW_MS, DUNGEON_TICK_MS, ENEMY_STOP_PX, FIGHT2_STOP_PX, FINISHER_MULT, FINISHER_PUSH_PX, FINISHER_REACH, HIT_PUSH_PX, STAGGER_MS } from '../config.ts';
import { lineOfSight, type NavGrid } from '../nav.ts';
import type { Point } from '../types.ts';
import { isFoe, slide } from './combat.ts';
import { dungeonNavGrid } from './grid.ts';
import { isNewMobKind } from './newMobs.ts';
import { isRangedKind } from './ranged.ts';
import type { DungeonRun, Enemy, RunPlayer } from './run.ts';

export type ComboStep = 1 | 2 | 3;

const dist = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);

/** How close an enemy walks up to the player in this run (px). */
export function enemyStopPx(r: Pick<DungeonRun, 'fight2'>): number {
  return r.fight2 ? FIGHT2_STOP_PX : ENEMY_STOP_PX;
}

/** The combo step a hit landing at run time `now` is: the next one inside the window, else 1; after 3 comes 1. */
export function comboStepOf(p: Pick<RunPlayer, 'combo' | 'openUntil'>, now: number): ComboStep {
  if (p.openUntil !== undefined && now <= p.openUntil) return 3; // C4: the enemy stands open after a roll through its blow
  const c = p.combo;
  if (!c || c.step === 3 || now - c.at > COMBO_WINDOW_MS || now < c.at) return 1;
  return (c.step + 1) as ComboStep;
}

/** The step the NEXT hit would be at run time `now` (the client's button and arc read this). */
export function nextComboStep(r: Pick<DungeonRun, 'fight2' | 'player'>, now: number): ComboStep {
  return r.fight2 ? comboStepOf(r.player, now) : 1;
}

/** A finisher's damage from the rolled damage (before the flat bonuses). */
export function finisherDamage(rolled: number): number {
  return Math.ceil(rolled * FINISHER_MULT);
}

/** The Bone King with his armour off (D17 phase 2 / 3). */
function kingOpen(r: Pick<DungeonRun, 'bossPhases'>, e: Pick<Enemy, 'kind' | 'boss'>): boolean {
  return r.bossPhases === true && e.kind === 'bone_king' && (e.boss?.phase ?? 1) >= 2;
}

/** ms a finisher makes this enemy reel (0 = it does not stagger). */
export function staggerMsOf(r: Pick<DungeonRun, 'bossPhases'>, e: Pick<Enemy, 'kind' | 'boss' | 'elder'>): number {
  if (e.kind === 'bone_king') return kingOpen(r, e) ? STAGGER_MS / 2 : 0;
  if (isRangedKind(e.kind) || isNewMobKind(e.kind)) return 0;
  return e.elder ? STAGGER_MS / 2 : STAGGER_MS;
}

/** May a hit push this enemy? Not the king in his armour, not the sentinel (it stands), not a ram in its charge. */
export function pushable(r: Pick<DungeonRun, 'bossPhases'>, e: Pick<Enemy, 'kind' | 'boss' | 'charge'>): boolean {
  if (e.kind === 'bone_king') return kingOpen(r, e);
  return e.kind !== 'laser_sentinel' && !e.charge;
}

/** Every living enemy a finisher on `target` hits: the target first, then the others inside the reach and the cone, by id. */
export function finisherTargets(r: Pick<DungeonRun, 'player' | 'enemies' | 'map'>, target: Enemy): Enemy[] {
  const p = r.player;
  const grid = dungeonNavGrid(r.map);
  const fx = target.x - p.x;
  const fy = target.y - p.y;
  const fl = Math.hypot(fx, fy);
  const cosHalf = Math.cos(((ACTION_CONE_DEG / 2) * Math.PI) / 180);
  const others = r.enemies
    .filter((e) => {
      if (e.id === target.id || !isFoe(e)) return false;
      const d = dist(e, p);
      if (d > FINISHER_REACH || !lineOfSight(grid, p, e)) return false;
      if (fl < 1e-6 || d < 1e-6) return true;
      return ((e.x - p.x) * fx + (e.y - p.y) * fy) / (d * fl) >= cosHalf - 1e-9;
    })
    .sort((a, b) => a.id - b.id);
  return [target, ...others];
}

/** Slides an enemy `px` straight away from the player (down when they stand on one point); stops at a wall. */
export function pushEnemy(r: Pick<DungeonRun, 'player' | 'bossPhases'>, e: Enemy, px: number, grid: NavGrid): void {
  if (px <= 0 || !pushable(r, e)) return;
  const dx = e.x - r.player.x;
  const dy = e.y - r.player.y;
  const l = Math.hypot(dx, dy);
  slide(e, l > 1e-6 ? dx / l : 0, l > 1e-6 ? dy / l : 1, px, grid);
  e.path = [];
}

/** The push of a hit (px). */
export function pushPxOf(finisher: boolean): number {
  return finisher ? FINISHER_PUSH_PX : HIT_PUSH_PX;
}

/** A finisher landed on a living enemy: it reels, and a plain enemy's running wind-up is broken (the king's only waits). */
export function stagger(r: Pick<DungeonRun, 'bossPhases'>, e: Enemy): void {
  const ms = staggerMsOf(r, e);
  if (ms <= 0) return;
  e.staggerMs = e.kind === 'bone_king' ? Math.max(ms, e.staggerMs ?? 0) : ms; // a finisher never cuts the king's opening short
  e.path = [];
  if (e.kind !== 'bone_king') delete e.move; // C6: out of the air, off its line (the watcher's sweep only waits, like every blow of a boss)
  delete e.hops;
  if (e.kind !== 'bone_king') e.windupMs = 0;
}

/** One tick of reeling; true = it still reels (the caller skips the enemy's own tick). */
export function staggerTick(e: Enemy): boolean {
  if (!e.staggerMs || e.staggerMs <= 0) return false;
  e.staggerMs = Math.max(0, e.staggerMs - DUNGEON_TICK_MS);
  if (e.staggerMs === 0) delete e.staggerMs;
  return true;
}
