// READABLE BOSSES (23 Dec): every boss blow winds up 1 to 1.5 s, and one that misses leaves the boss stuck long enough for the whole
// three-hit combo, also from the edge of the slam.
import { describe, expect, it } from 'vitest';
import {
  BOSS_OPEN_MS, BOSS_RAIN_WINDUP_MS, BOSS_SLAM_RADIUS_PX, BOSS_SLAM_WINDUP_MS, CAVE_GUARDIAN_EVERY, CAVE_GUARDIAN_WINDUP_PLUS_MS, DUNGEON_BLOCK, ENEMIES, ENEMY_MISS_RANGE,
  MISS_OPEN_NEAR_PX, PLAYER_DUNGEON_SPEED, STAGGER_MS,
} from '../config.ts';
import { seededRng } from '../rng.ts';
import type { BossState } from './bossPhases.ts';
import { stagger } from './fight2.ts';
import { newCaveRun, type DungeonInput, type DungeonRun, type RunEvent } from './run.ts';
import { step, windupProgressOf, windupTotalOf } from './step.ts';
import { enemyAt, testRun } from './testRun.ts';

const U = DUNGEON_BLOCK;
const at = { x: 5.5 * U, y: 5.5 * U };
const phase = (p: 2 | 3, move: 'slam' | 'melee'): BossState => ({ phase: p, n: move === 'slam' ? 0 : 1, staggerMs: 0, off: [], move, at });
/** The king in the middle with his blow about to land, the player `d` px beside him. */
function kingRun(d: number, boss?: BossState, fight2 = true): DungeonRun {
  const r = testRun({ at: { x: at.x + d, y: at.y }, enemies: [{ ...enemyAt(1, at.x, at.y, 'bone_king', 500), windupMs: 100, ...(boss ? { boss } : {}) }] });
  return { ...r, bossPhases: true, ...(fight2 ? { fight2: true as const } : {}) };
}
function play(r0: DungeonRun, ms: number, inputs: DungeonInput[] = []): { r: DungeonRun; ev: RunEvent[] } {
  const rng = seededRng(4);
  let r = step(r0, inputs, 0, rng);
  const ev = [...r.events];
  for (let t = 0; t < ms; t += 100) {
    r = step(r, [], 100, rng);
    ev.push(...r.events);
  }
  return { r, ev };
}

describe('boss wind-ups', () => {
  it('last 1 to 1.5 s: the hammer, the slam, the rain and the warden', () => {
    for (const ms of [ENEMIES.bone_king.windupMs, BOSS_SLAM_WINDUP_MS, BOSS_RAIN_WINDUP_MS, ENEMIES.skeleton.windupMs + CAVE_GUARDIAN_WINDUP_PLUS_MS]) {
      expect(ms).toBeGreaterThanOrEqual(1000);
      expect(ms).toBeLessThanOrEqual(1500);
    }
  });

  it('are long enough to step out of the hammer circle from his feet', () => {
    expect((PLAYER_DUNGEON_SPEED * ENEMIES.bone_king.windupMs) / 1000).toBeGreaterThan(ENEMY_MISS_RANGE);
  });
});

describe('the opening', () => {
  for (const [name, d, boss] of [['phase 1', ENEMY_MISS_RANGE + 6, undefined], ['the slam', BOSS_SLAM_RADIUS_PX + 8, phase(2, 'slam')], ['the phase 3 hammer', ENEMY_MISS_RANGE + 6, phase(3, 'melee')]] as const) {
    it(`${name}: a miss leaves him stuck, and walking in 200 ms later still lands three hits before he moves`, () => {
      const missed = play(kingRun(d, boss), 100);
      expect(missed.ev).toContainEqual({ t: 'opened', enemyId: 1, ms: BOSS_OPEN_MS, boss: true });
      expect(missed.r.enemies[0]!.staggerMs).toBe(BOSS_OPEN_MS);
      const wait = play(missed.r, 200);
      const { ev, r } = play(wait.r, BOSS_OPEN_MS - 300, [{ t: 'attack', id: 1, hold: true }]);
      expect(ev.filter((e) => e.t === 'hit').length).toBeGreaterThanOrEqual(3);
      expect(ev.some((e) => e.t === 'windup' || e.t === 'enemy_hit')).toBe(false);
      expect(r.enemies[0]!.staggerMs ?? 0).toBeGreaterThan(0); // the finisher did not cut it short
    });
  }

  it('a blow that hits you, a player far off, and a run without fight2 open nothing', () => {
    expect(play(kingRun(20), 100).ev.some((e) => e.t === 'opened')).toBe(false);
    expect(play(kingRun(MISS_OPEN_NEAR_PX + 10), 100).ev.some((e) => e.t === 'opened')).toBe(false);
    const old = play(kingRun(ENEMY_MISS_RANGE + 6, undefined, false), 100);
    expect(old.ev.some((e) => e.t === 'enemy_miss')).toBe(true);
    expect(old.r.enemies[0]!.staggerMs).toBeUndefined();
  });

  it('rolling through the hammer opens him too', () => {
    const { ev } = play(kingRun(20), 100, [{ t: 'dodge', dx: 0, dy: 1 }]);
    expect(ev.some((e) => e.t === 'dodged')).toBe(true);
    expect(ev.some((e) => e.t === 'opened' && e.boss)).toBe(true);
  });

  it('after the opening he fights on', () => {
    const { ev } = play(play(kingRun(ENEMY_MISS_RANGE + 6), 100).r, BOSS_OPEN_MS + 1500);
    expect(ev.some((e) => e.t === 'windup')).toBe(true);
  });

  it('a finisher never shortens it, on another enemy the reel stays as it was', () => {
    const king = { ...enemyAt(1, 0, 0, 'bone_king'), staggerMs: 1200, boss: { phase: 2 as const, n: 0, staggerMs: 0, off: [] } };
    stagger({ bossPhases: true }, king);
    expect(king.staggerMs).toBe(1200);
    const sk = { ...enemyAt(1, 0, 0, 'skeleton'), staggerMs: 1200 };
    stagger({}, sk);
    expect(sk.staggerMs).toBe(STAGGER_MS);
  });
});

describe('the warden of the mine', () => {
  const cave = (): { r: DungeonRun; id: number } => {
    const r = newCaveRun({ seed: 5, xp: 0, gear: [], potions: 0, depth: CAVE_GUARDIAN_EVERY });
    return { r, id: r.dig!.guardian!.id };
  };
  it('winds up longer than a plain skeleton, and the tell runs 0 to 1 over it', () => {
    const { r, id } = cave();
    const g = r.enemies.find((e) => e.id === id)!;
    const total = windupTotalOf(r, g);
    expect(total).toBe(ENEMIES.skeleton.windupMs + CAVE_GUARDIAN_WINDUP_PLUS_MS);
    expect(windupTotalOf(r, { ...g, id: 9999 })).toBe(ENEMIES.skeleton.windupMs);
    expect(windupProgressOf(r, { ...g, windupMs: total / 2 })).toBeCloseTo(0.5, 5);
  });
  it('is stuck after a miss; a plain skeleton beside it is not', () => {
    const { r, id } = cave();
    const g = r.enemies.find((e) => e.id === id)!;
    const far = { x: r.player.x + ENEMY_MISS_RANGE + 6, y: r.player.y };
    const one = (x: number): DungeonRun => step({ ...r, enemies: [{ ...g, id: x, ...far, windupMs: 100 }] }, [], 100, seededRng(1));
    expect(one(id).enemies[0]!.staggerMs).toBe(BOSS_OPEN_MS);
    expect(one(9999).enemies[0]!.staggerMs).toBeUndefined();
  });
});
