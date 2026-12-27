// A FINGER ON AN ENEMY (owner 26 Dec: hold repeats, also on an enemy; the crypt and the mine alike). In reach the blow falls at the press and
// repeats while the finger stays (the same rule as the hand button: 'attack' hold). Further off a tap walks there and hits once, as before; a
// hold walks there and keeps hitting. Draws and times nothing itself: the rule keeps the weapon's pace.
import { ATTACK_AUTO_REACH, isFoe, type DungeonInput, type DungeonRun } from '@pixel-hotel/shared';
import { blowDue } from './holdBlow.ts';

/** A finger that stays this long (ms) holds; shorter is a tap (CLAUDE.md 12). */
const HOLD_MS = 300;

type Run = Pick<DungeonRun, 'player' | 'enemies' | 'timeMs' | 'carryMs'>;

/** `moving` = the stick or keys steer now (their goals end the rule's own hold, so it is asked for again). */
export function createEnemyHold(send: (i: DungeonInput) => void, moving: () => boolean = () => false) {
  let id: number | null = null;
  let since = 0;
  let hitting = false;
  let walked = false;
  const step = (run: Run, now: number): void => {
    if (id === null) return;
    if (hitting) {
      if (blowDue(run, moving(), id)) send({ t: 'attack', id, hold: true });
      return;
    }
    const e = run.enemies.find((x) => x.id === id);
    if (!e) return void (id = null);
    if (!isFoe(e)) return; // a mite that still looks like a rock: a tap, as before
    if (Math.hypot(e.x - run.player.x, e.y - run.player.y) <= ATTACK_AUTO_REACH) {
      hitting = true;
      send({ t: 'attack', id: e.id, hold: true });
    } else if (!walked && now - since >= HOLD_MS) {
      walked = true;
      send({ t: 'click_enemy', id: e.id });
    }
  };
  return {
    down(run: Run, enemy: number, now: number): void {
      id = enemy;
      since = now;
      hitting = walked = false;
      step(run, now);
    },
    /** Every frame while the run is on. */
    step,
    up(tap: boolean): void {
      if (hitting) send({ t: 'attack_release' });
      else if (id !== null && tap && !walked) send({ t: 'click_enemy', id });
      id = null;
      hitting = false;
    },
  };
}
