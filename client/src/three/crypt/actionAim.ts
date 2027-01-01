// TWO THUMBS ACTION aim (docs/PLAN-PHONE-CONTROLS-RUNS.md; shared rules shared/src/dungeon/combat.ts actionTarget / useTarget /
// actionMeaning): the way the avatar faces (from its drawn movement, else the stick), the kept target (ACTION_KEEP_MS after a pick or a
// hit) and the button's meaning. Pure: no THREE, no DOM; crypt3d.ts and mine3d.ts own one each.
import { ACTION_KEEP_MS, ACTION_RING_PX, actionMeaning, actionTarget, attackTarget, smashInReach, type ActionKeep, type ActionMeaning, type DungeonRun, type Enemy } from '@pixel-hotel/shared';

/** The avatar must move this far (world px) between two frames before the facing follows the movement. */
export const FACING_MIN_PX = 0.5;

export interface Vec {
  x: number;
  y: number;
}

/** The new facing: the stick's way while it is pushed, else the drawn movement when it moved at least FACING_MIN_PX, else unchanged. */
export function nextFacing(prev: Vec, from: Vec, to: Vec, stick: Vec | null): Vec {
  if (stick && Math.hypot(stick.x, stick.y) > 1e-6) return { x: stick.x, y: stick.y };
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  return Math.hypot(dx, dy) >= FACING_MIN_PX ? { x: dx, y: dy } : prev;
}

/** The ACTION button's label: the run's meaning, with 'dig' when a mine block lies ahead and nothing else is there. */
export type ActionLabel = ActionMeaning | 'dig' | 'catch' | 'stairs' | 'exit' | 'smash';

export function attackReady(r: DungeonRun): boolean {
  return r.status === 'active' && r.timeMs + r.carryMs >= r.player.attackReadyAt && attackTarget(r) !== null;
}

export function actionLabel(r: Pick<DungeonRun, 'player' | 'enemies' | 'chests' | 'map' | 'floor' | 'maxFloors' | 'place' | 'pouches' | 'smash'>, digAhead: boolean): ActionLabel {
  const m = actionMeaning(r);
  if (m === 'none' && r.place === 'crypt' && smashInReach(r)) return 'smash';
  if (m === 'down') {
    if (r.floor >= r.maxFloors) return 'exit';
    if (r.place === 'crypt') return 'stairs';
  }
  return m === 'none' && digAhead ? 'dig' : m;
}

export class ActionAim {
  facing: Vec = { x: 0, y: 1 };
  keep: ActionKeep | null = null;
  private last: Vec | null = null;

  reset(at: Vec): void {
    this.facing = { x: 0, y: 1 };
    this.keep = null;
    this.last = { ...at };
  }

  /** Every frame: the drawn position and the stick's ground direction (null = let go). */
  track(at: Vec, stick: Vec | null): void {
    this.facing = nextFacing(this.facing, this.last ?? at, at, stick);
    this.last = { ...at };
  }

  /** Run time `now` (ms): the enemy ACTION hits (keeps it ACTION_KEEP_MS), or null. */
  pick(r: Pick<DungeonRun, 'player' | 'enemies'>, now: number): Enemy | null {
    const e = actionTarget(r, this.facing, now, this.keep);
    if (e) this.keep = { id: e.id, until: now + ACTION_KEEP_MS };
    return e;
  }

  /** A hit landed on this enemy at run time `now`: keep it. */
  hit(id: number, now: number): void {
    this.keep = { id, until: now + ACTION_KEEP_MS };
  }

  /** The enemy the ring marks (within ACTION_RING_PX), without changing the keep. */
  ringTarget(r: Pick<DungeonRun, 'player' | 'enemies'>, now: number): Enemy | null {
    return actionTarget(r, this.facing, now, this.keep, ACTION_RING_PX);
  }
}
