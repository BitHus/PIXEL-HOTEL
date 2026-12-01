import { describe, expect, it } from 'vitest';
import { ATTACK_AUTO_REACH, DODGE_COOLDOWN_MS, DODGE_DIST_PX, DODGE_ROLL_MS, ENEMIES, PLAYER_ATTACK_COOLDOWN_MS } from '../config.ts';
import { seededRng } from '../rng.ts';
import { blockCenter } from './grid.ts';
import { attackTarget, canDodge, dodgeDirection, dodgeReadyProgress, isDodgeSafe } from './combat.ts';
import type { DungeonInput, DungeonRun } from './run.ts';
import { distance, step } from './step.ts';
import { enemyAt, openMap, testRun } from './testRun.ts';

const start = blockCenter(5, 5);
const hitsOf = (r: DungeonRun) => r.events.filter((e) => e.t === 'hit').length;
/** Steps in 100 ms steps for ms, summing the events of type t. */
function play(r: DungeonRun, ms: number, count: string, seed = 1): { r: DungeonRun; n: number } {
  const rng = seededRng(seed);
  let n = 0;
  for (let t = 0; t < ms; t += 100) {
    r = step(r, [], 100, rng);
    n += r.events.filter((e) => e.t === count).length;
  }
  return { r, n };
}

describe('Q9 dodge roll', () => {
  it('rolls DODGE_DIST_PX in the asked direction over DODGE_ROLL_MS, then stops', () => {
    let r = step(testRun({ at: start }), [{ t: 'dodge', dx: 3, dy: 0 }], 0, seededRng(1));
    expect(r.events).toContainEqual({ t: 'dodge', dx: 1, dy: 0 });
    r = step(r, [], 100, seededRng(1));
    expect(r.player.x).toBeCloseTo(start.x + (DODGE_DIST_PX * 100) / DODGE_ROLL_MS, 6);
    r = step(r, [], 200, seededRng(1));
    expect(r.player.x).toBeCloseTo(start.x + DODGE_DIST_PX, 6);
    expect(r.player.y).toBeCloseTo(start.y, 6);
    r = step(r, [], 500, seededRng(1));
    expect(r.player.x).toBeCloseTo(start.x + DODGE_DIST_PX, 6);
    expect(r.player.roll).toBeNull();
  });

  it('times are exact: a roll started between ticks spreads over the ticks it overlaps', () => {
    let r = step(testRun({ at: start }), [], 50, seededRng(1)); // carry 50 ms
    r = step(r, [{ t: 'dodge', dx: 0, dy: 1 }], 0, seededRng(1));
    expect(r.player.roll!.at).toBe(50);
    r = step(r, [], 50, seededRng(1)); // tick at 100: 50 ms of the roll
    expect(r.player.y).toBeCloseTo(start.y + (DODGE_DIST_PX * 50) / DODGE_ROLL_MS, 6);
    r = step(r, [], 300, seededRng(1));
    expect(r.player.y).toBeCloseTo(start.y + DODGE_DIST_PX, 6);
  });

  it('stops at a wall (never ends inside one)', () => {
    const at = blockCenter(1, 5); // next to the left wall
    const r = play(step(testRun({ at }), [{ t: 'dodge', dx: -1, dy: 0 }], 0, seededRng(1)), 400, 'x').r;
    expect(r.player.x).toBeGreaterThanOrEqual(32);
    expect(r.player.x).toBeLessThan(at.x);
  });

  it('one roll per DODGE_COOLDOWN_MS (from the start)', () => {
    let r = step(testRun({ at: start }), [{ t: 'dodge', dx: 1 }], 0, seededRng(1));
    r = step(r, [], 700, seededRng(1));
    expect(canDodge(r.player, r.timeMs)).toBe(false);
    expect(dodgeReadyProgress(r.player, r.timeMs)).toBeCloseTo(700 / DODGE_COOLDOWN_MS, 6);
    const x = r.player.x;
    r = step(r, [{ t: 'dodge', dx: 1 }], 300, seededRng(1));
    expect(r.events.some((e) => e.t === 'dodge')).toBe(false);
    expect(r.player.x).toBe(x);
    r = step(r, [{ t: 'dodge', dx: 1 }], 0, seededRng(1)); // at 1000 ms: ready
    expect(r.events.some((e) => e.t === 'dodge')).toBe(true);
    expect(dodgeReadyProgress(r.player, r.timeMs)).toBe(0);
  });

  it('a hit landing in the safe window is dodged, even when the roll stays within reach', () => {
    // A slime right next to the player; the roll goes along it (still within 48 px at the end).
    let r = testRun({ at: start, enemies: [enemyAt(1, start.x + 20, start.y, 'slime', 99)] });
    r = step(r, [], 100, seededRng(1)); // wind-up starts
    const land = 100 + Math.ceil(ENEMIES.slime.windupMs / 100) * 100;
    r = step(r, [], land - 100 - 200, seededRng(1)); // 200 ms before the hit
    r = step(r, [{ t: 'dodge', dx: 0, dy: 1 }], 0, seededRng(1));
    const { r: after } = play(r, 300, 'dodged');
    expect(after.player.hp).toBe(30);
    expect(distance(after.player, after.enemies[0]!)).toBeLessThanOrEqual(80);
    // The same without the roll: hurt.
    let s = testRun({ at: start, enemies: [enemyAt(1, start.x + 20, start.y, 'slime', 99)] });
    s = step(s, [], land, seededRng(1));
    expect(s.player.hp).toBeLessThan(30);
  });

  it('the dodged event fires; a roll too early is not safe at the hit', () => {
    let r = testRun({ at: start, enemies: [enemyAt(1, start.x + 20, start.y, 'slime', 99)] });
    r = step(r, [], 100, seededRng(1));
    r = step(r, [], 700, seededRng(1)); // hit lands at 1000
    r = step(r, [{ t: 'dodge', dx: 0, dy: 1 }], 0, seededRng(1)); // roll at 800: safe 800..1050
    let dodged = 0;
    for (let k = 0; k < 3; k++) {
      r = step(r, [], 100, seededRng(1));
      dodged += r.events.filter((e) => e.t === 'dodged').length;
    }
    expect(dodged).toBe(1);
    expect(isDodgeSafe({ roll: { at: 0, dx: 1, dy: 0 } }, 249)).toBe(true);
    expect(isDodgeSafe({ roll: { at: 0, dx: 1, dy: 0 } }, 250)).toBe(false);
    // Rolled far too early (through the slime, ending still within reach): hurt.
    let s = testRun({ at: start, enemies: [enemyAt(1, start.x + 20, start.y, 'slime', 99)] });
    s = step(s, [], 100, seededRng(1));
    s = step(s, [{ t: 'dodge', dx: 1, dy: 0 }], 0, seededRng(1));
    s = step(s, [], 900, seededRng(1));
    expect(s.player.hp).toBeLessThan(30);
  });

  it('without a direction: along the walk, else away from the winding-up enemy, else down', () => {
    const base = testRun({ at: start, enemies: [enemyAt(1, start.x + 30, start.y, 'slime', 99)] });
    expect(dodgeDirection({ ...base, player: { ...base.player, path: [{ x: start.x, y: start.y - 50 }] } })).toEqual({ x: 0, y: -1 });
    expect(dodgeDirection(base)).toEqual({ x: -1, y: 0 });
    expect(dodgeDirection(testRun({ at: start }))).toEqual({ x: 0, y: 1 });
  });

  it('cancels the walk and a waiting hit; no hit lands while rolling', () => {
    let r = testRun({ at: start, enemies: [enemyAt(1, start.x + 100, start.y, 'slime', 99)] });
    r = step(r, [{ t: 'click_enemy', id: 1 }, { t: 'dodge', dx: 0, dy: 1 }], 0, seededRng(1));
    expect(r.player.pendingHit).toBe(false);
    expect(r.player.path).toEqual([]);
    expect(play(r, 1000, 'hit').n).toBe(0);
  });

  it('is deterministic', () => {
    const go = () => {
      let r = testRun({ at: start, enemies: [enemyAt(1, start.x + 30, start.y, 'skeleton', 99)] });
      const ins: DungeonInput[][] = [[], [{ t: 'dodge' }], [], [{ t: 'attack', hold: true }], [], [{ t: 'dodge', dx: 1, dy: 1 }]];
      const rng = seededRng(3);
      for (let k = 0; k < 40; k++) r = step(r, ins[k % ins.length]!, 70, rng);
      return r;
    };
    expect(go()).toEqual(go());
  });
});

describe('Q10 attack button', () => {
  it('targets the nearest enemy within ATTACK_AUTO_REACH, else nothing (no_target)', () => {
    const near = enemyAt(1, start.x + 30, start.y, 'slime', 99);
    const nearer = enemyAt(2, start.x, start.y + 20, 'slime', 99);
    const far = enemyAt(3, start.x + ATTACK_AUTO_REACH + 5, start.y, 'slime', 99);
    expect(attackTarget(testRun({ at: start, enemies: [near, nearer, far] }))?.id).toBe(2);
    expect(attackTarget(testRun({ at: start, enemies: [far] }))).toBeNull();
    expect(attackTarget(testRun({ at: start, enemies: [near, far] }), 3)?.id).toBe(3); // a tapped enemy wins
    const r = step(testRun({ at: start, enemies: [far] }), [{ t: 'attack' }], 0, seededRng(1));
    expect(r.events).toContainEqual({ t: 'no_target' });
    expect(r.player.targetEnemyId).toBeNull();
  });

  it('a press is one hit (no auto-attack); an enemy a little out of reach: steps in, then hits once', () => {
    let r = step(testRun({ at: start, enemies: [enemyAt(1, start.x + 30, start.y, 'slime', 99)] }), [{ t: 'attack' }], 0, seededRng(1));
    expect(hitsOf(r)).toBe(1);
    expect(play(r, 1500, 'hit').n).toBe(0);
    r = step(testRun({ at: start, enemies: [enemyAt(1, start.x + 52, start.y, 'slime', 99)] }), [{ t: 'attack' }], 0, seededRng(1));
    expect(hitsOf(r)).toBe(0);
    expect(play(r, 1500, 'hit').n).toBe(1);
  });

  it('HOLD repeats at the exact weapon cooldown until released', () => {
    let r = step(testRun({ at: start, enemies: [enemyAt(1, start.x + 30, start.y, 'slime', 1e6)] }), [{ t: 'attack', hold: true }], 0, seededRng(1));
    expect(hitsOf(r)).toBe(1);
    const times: number[] = [];
    for (let k = 0; k < 14; k++) {
      r = step(r, [], 100, seededRng(k));
      if (hitsOf(r) > 0) times.push(r.player.attackReadyAt - PLAYER_ATTACK_COOLDOWN_MS);
      r = { ...r, player: { ...r.player, hp: 30 } };
    }
    // Hits at 0, 350, 700, 1050, 1400 ms: the cadence is the weapon's, not the 100 ms tick's.
    expect(times).toEqual([350, 700, 1050, 1400]);
    r = step(r, [{ t: 'attack_release' }], 0, seededRng(1));
    expect(play(r, 1500, 'hit').n).toBe(0);
  });

  it('HOLD stops when the target dies; a walk ends it too', () => {
    let r = step(testRun({ at: start, enemies: [enemyAt(1, start.x + 30, start.y, 'slime', 10), enemyAt(2, start.x, start.y + 30, 'slime', 99)] }), [{ t: 'attack', id: 1, hold: true }], 0, seededRng(1));
    const { r: after } = play(r, 2000, 'hit');
    expect(after.enemies.map((e) => e.id)).toEqual([2]);
    expect(after.player.attackHold).toBe(false);
    expect(play(after, 1000, 'hit').n).toBe(0);
    r = step(testRun({ at: start, enemies: [enemyAt(1, start.x + 30, start.y, 'slime', 1e6)] }), [{ t: 'attack', hold: true }], 0, seededRng(1));
    r = step(r, [{ t: 'click_point', x: start.x - 60, y: start.y }], 0, seededRng(1));
    expect(r.player.attackHold).toBe(false);
  });

  it('a press during the cooldown is ignored, a held one hits when ready', () => {
    const e = enemyAt(1, start.x + 30, start.y, 'slime', 1e6);
    let r = step(testRun({ at: start, enemies: [e] }), [{ t: 'attack' }], 0, seededRng(1));
    r = step(r, [], 100, seededRng(1));
    r = step(r, [{ t: 'attack' }], 0, seededRng(1));
    expect(play(r, 1000, 'hit').n).toBe(0);
    r = step(testRun({ at: start, enemies: [e] }), [{ t: 'attack' }], 0, seededRng(1));
    r = step(r, [], 100, seededRng(1));
    r = step(r, [{ t: 'attack', hold: true }], 0, seededRng(1));
    expect(play(r, 300, 'hit').n).toBe(1);
  });

  it('works in the dig mine map too (same step)', () => {
    const r = step(testRun({ at: start, map: openMap(10, 10), enemies: [enemyAt(1, start.x + 20, start.y, 'bat', 99)] }), [{ t: 'attack' }], 0, seededRng(1));
    expect(hitsOf(r)).toBe(1);
  });
});
