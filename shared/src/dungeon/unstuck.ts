// I AM STUCK (23 Dec): a run input that stands the player on the start of THIS floor again. Only the place changes: bag, hp, time, rocks,
// drops and enemies stay exactly as they are. It is no way out of a fight: while a foe is after you, or a blow, shot or cave-in is already
// on its way, it is refused ('unstuck_no'). A foe that cannot reach you (you are shut in) does not count, so a real trap always opens.
import { ENEMY_CHASE_RANGE } from '../config.ts';
import { findPath, lineOfSight } from '../nav.ts';
import { packAsleep } from './fight2Packs.ts';
import { isHarmless } from './moreMobs.ts';
import { moodRuleOf } from './floorMood.ts';
import { dungeonNavGrid } from './grid.ts';
import { ropeUpBreak } from './mineStep.ts';
import type { DungeonRun } from './run.ts';

/** True while an awake foe has noticed the player and can get to them, or something is about to hit. */
export function inDanger(r: DungeonRun): boolean {
  const p = r.player;
  if ((r.dodge?.shots ?? []).length > 0 || r.dig?.hazards.some((h) => h.state === 'cracking')) return true;
  const range = ENEMY_CHASE_RANGE * (moodRuleOf(r)?.chaseRange ?? 1);
  const grid = dungeonNavGrid(r.map);
  return r.enemies.some((e) => {
    if (isHarmless(e)) return false;
    if (e.windupMs > 0) return true;
    if (packAsleep(r, e) || (r.life && e.kind === 'bat' && !e.mimic && !e.awake && e.hp >= e.maxHp)) return false;
    return Math.hypot(e.x - p.x, e.y - p.y) <= range && (lineOfSight(grid, e, p) || findPath(grid, e, p) !== null);
  });
}

/** Changes `r` (step.ts gives its own copy). */
export function unstuckInput(r: DungeonRun): void {
  if (inDanger(r)) {
    r.events.push({ t: 'unstuck_no' });
    return;
  }
  ropeUpBreak(r, 'moved');
  Object.assign(r.player, {
    x: r.map.spawn.x, y: r.map.spawn.y, path: [], roll: null, attackHold: false,
    targetEnemyId: null, pendingHit: false, targetRockId: null, pendingSwing: false, targetDig: null, pendingDig: false, targetSmash: null,
  } satisfies Partial<DungeonRun['player']>);
  r.events.push({ t: 'unstuck' });
}
