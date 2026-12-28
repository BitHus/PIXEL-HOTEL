// ATTACK HELD WHILE YOU WALK (27 Dec): the stick sends a click_point every 100 ms and the rule ends a held attack on each one (made for a tap
// on the floor). So while the button or the finger is down the client asks again when the weapon is ready. Pure: the rule keeps the pace.
import { ATTACK_AUTO_REACH, attackTarget, isFoe, isRolling, PLAYER_ATTACK_REACH, type DungeonInput, type DungeonRun, type Enemy } from '@pixel-hotel/shared';

/** A hidden page can precede blur or pointercancel. Paused runs discard input, including releases. */
export function pauseFight(clearHold: () => void, input: (i: DungeonInput) => void, pause: () => void): void {
  clearHold();
  input({ t: 'attack_release' });
  pause();
}

type Run = Pick<DungeonRun, 'player' | 'enemies' | 'timeMs' | 'carryMs'>;

/** The enemy a held attack should ask for again now, or null (the rule still holds it, not ready, rolling, nobody in reach). `id` = only this
 *  one. While you steer only an enemy the blow reaches from here: a hold never pulls you back to one you walk away from. */
export function blowDue(run: Run, moving: boolean, id?: number): Enemy | null {
  const p = run.player;
  const now = run.timeMs + run.carryMs;
  if (p.attackHold || now < p.attackReadyAt || isRolling(p, now)) return null;
  const e = id === undefined ? attackTarget(run) : run.enemies.find((x) => x.id === id);
  if (!e || !isFoe(e)) return null;
  return Math.hypot(e.x - p.x, e.y - p.y) <= (moving ? PLAYER_ATTACK_REACH : ATTACK_AUTO_REACH) ? e : null;
}

/** The longest a press while steering holds back the stick, for the last step up to an enemy (16 px at most). */
const BLOW_WAIT_MS = 400;
/** The answer to the press itself has not been read yet. */
const ANSWER_MS = 20;

/** A blow pressed `since` ms ago while steering still has to land: the stick waits, or its next goal would wipe it. */
export const blowComing = (run: Pick<DungeonRun, 'player'>, since: number): boolean =>
  since < ANSWER_MS || (run.player.pendingHit && since < BLOW_WAIT_MS);
