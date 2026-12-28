// THE STONE WATCHER (bossPhases.ts, run.watcher): the king's floor, hp and loot with two blows of his own: a slam (circle) and a sweep (cone).
import { describe, expect, it } from 'vitest';
import {
  BOSS_AFTER_OPEN_MS, BOSS_OPEN_MS, BOSS_PATTERN, BOSS_SLAM_HIT, BOSS_SLAM_RADIUS_PX, BOSS_SLAM_WINDUP_MS, BOSS_STAGGER_MS, ENEMIES, FIGHT2_STOP_PX,
  PLAYER_DUNGEON_SPEED, SWEEP_ARC_DEG, SWEEP_REACH_PX, WATCHER_ONE_IN, WATCHER_PATTERN, WATCHER_SWEEP_HIT, WATCHER_SWEEP_LOCK_MS, WATCHER_SWEEP_WINDUP_MS, type BossMoveId,
} from '../config.ts';
import { seededRng } from '../rng.ts';
import { bossMoveWindup, bossNextMove, watcherSeed, type BossState } from './bossPhases.ts';
import { stagger } from './fight2.ts';
import { newRun, type DungeonInput, type DungeonRun, type RunEvent } from './run.ts';
import { step, windupProgressOf } from './step.ts';
import { enemyAt, testRun } from './testRun.ts';

const ID = 1;
const boss = (r: DungeonRun) => r.enemies.find((e) => e.id === ID)!;
const state = (phase: 1 | 2 | 3, n: number): BossState => ({ phase, n, staggerMs: 0, off: [] });

/** The watcher in the middle of the test room, the player `d` px off him at `deg` (0 = east), `n` blows into `phase`. */
function duel(o: { d?: number; deg?: number; n?: number; phase?: 1 | 2 | 3; hp?: number } = {}): DungeonRun {
  const at = { x: 112, y: 112 };
  const a = ((o.deg ?? 0) * Math.PI) / 180;
  const d = o.d ?? 32;
  const hp = o.hp ?? 60;
  const r = testRun({ at: { x: at.x + Math.cos(a) * d, y: at.y + Math.sin(a) * d }, enemies: [{ ...enemyAt(ID, at.x, at.y, 'bone_king'), hp, ...(o.phase || o.n ? { boss: state(o.phase ?? 1, o.n ?? 0) } : {}) }] });
  return { ...r, bossPhases: true, fight2: true, watcher: true, player: { ...r.player, hp: 500, maxHp: 500 } };
}
function play(r0: DungeonRun, ms: number, inputs: DungeonInput[] = []): { r: DungeonRun; ev: RunEvent[] } {
  const rng = seededRng(3);
  let r = step(r0, inputs, 0, rng);
  const ev = [...r.events];
  for (let t = 0; t < ms; t += 100) {
    r = step(r, [], 100, rng);
    ev.push(...r.events);
  }
  return { r, ev };
}
const hurt = (ev: RunEvent[]): number[] => ev.flatMap((e) => (e.t === 'enemy_hit' ? [e.damage] : []));
/** Starts the blow, puts the player at (d, deg) from him while the way of the sweep is fixed (east), and lets it land. */
function land(n: number, d: number, deg: number, inputs: DungeonInput[] = [], late = 0): { r: DungeonRun; ev: RunEvent[] } {
  const ms = n === 0 ? BOSS_SLAM_WINDUP_MS : WATCHER_SWEEP_WINDUP_MS;
  const { r } = play(duel({ n }), 100);
  const locked = play(r, ms - 100 - late).r;
  const e = boss(locked);
  const a = (deg * Math.PI) / 180;
  return play({ ...locked, player: { ...locked.player, x: e.x + Math.cos(a) * d, y: e.y + Math.sin(a) * d } }, 100 + late, inputs);
}

describe('who sits on the boss floor', () => {
  const start = (seed: number, watcher = true) => newRun({ seed, round: 2, xp: 0, gear: [], potions: 0, life: true, fight2: true, watcher });
  it('one trip in three, by the seed alone, and only with the switch', () => {
    const n = Array.from({ length: 3000 }, (_, i) => watcherSeed(i * 7919)).filter(Boolean).length;
    expect(n / 3000).toBeGreaterThan(1 / WATCHER_ONE_IN - 0.04);
    expect(n / 3000).toBeLessThan(1 / WATCHER_ONE_IN + 0.04);
    const seed = Array.from({ length: 50 }, (_, i) => i + 1).find(watcherSeed)!;
    expect(start(seed).watcher).toBe(true);
    expect(start(seed, false).watcher).toBeUndefined();
    expect(newRun({ seed, round: 2, xp: 0, gear: [], potions: 0, life: true, watcher: true }).watcher).toBeUndefined(); // the old hit rules
    const other = Array.from({ length: 50 }, (_, i) => i + 1).find((i) => !watcherSeed(i))!;
    expect(start(other).watcher).toBeUndefined();
  });
});

describe('his blows', () => {
  it('phase 1 slam and sweep in turn, phase 2 sweep, sweep, slam, phase 3 in turn again; the king keeps his own', () => {
    const list = (phase: 1 | 2 | 3) => Array.from({ length: 6 }, (_, n) => bossNextMove(state(phase, n), undefined, true));
    expect(list(1)).toEqual(['slam', 'sweep', 'slam', 'sweep', 'slam', 'sweep']);
    expect(list(2)).toEqual(['sweep', 'sweep', 'slam', 'sweep', 'sweep', 'slam']);
    expect(list(3)).toEqual(list(1));
    expect(bossNextMove(undefined, undefined, true)).toBe(WATCHER_PATTERN[1][0]);
    expect(bossNextMove(state(2, 0))).toBe(BOSS_PATTERN[2][0]);
  });

  it('crypt tier IV and up: the same seed the same row, both blows, never one three times in a row', () => {
    for (let seed = 1; seed < 40; seed++) {
      const row = (): BossMoveId[] => Array.from({ length: 24 }, (_, n) => bossNextMove(state(3, n), seed, true));
      const a = row();
      expect(a).toEqual(row());
      expect(new Set(a)).toEqual(new Set(['slam', 'sweep']));
      for (let i = 2; i < a.length; i++) expect(a[i] === a[i - 1] && a[i] === a[i - 2]).toBe(false);
    }
  });

  it('the mixed order is the same whatever was asked before: another boss, another phase, a later blow first', () => {
    const row = (seed: number, phase: 1 | 2 | 3, watcher: boolean): BossMoveId[] => Array.from({ length: 12 }, (_, n) => bossNextMove(state(phase, n), seed, watcher));
    const [his, king] = [row(7, 2, true), row(7, 2, false)];
    for (const n of [11, 3, 0, 8]) {
      expect(bossNextMove(state(2, n), 7, false)).toBe(king[n]);
      expect(bossNextMove(state(2, n), 7, true)).toBe(his[n]);
      bossNextMove(state(3, n), 7, n % 2 === 0);
      bossNextMove(state(2, n), 8, true);
      expect(bossNextMove(state(2, n), 7, true)).toBe(his[n]);
    }
  });

  it('the slam lands on the drawn circle: hit at its edge, free one px outside', () => {
    const inside = hurt(land(0, BOSS_SLAM_RADIUS_PX - 1, 90).ev);
    expect(inside).toHaveLength(1);
    expect(inside[0]).toBeGreaterThanOrEqual(BOSS_SLAM_HIT[0]);
    expect(inside[0]).toBeLessThanOrEqual(BOSS_SLAM_HIT[1]);
    expect(hurt(land(0, BOSS_SLAM_RADIUS_PX + 1, 90).ev)).toEqual([]);
  });

  it('the sweep lands on the drawn cone: 63 / 65 px and one degree inside / outside its side', () => {
    const hit = hurt(land(1, SWEEP_REACH_PX - 1, 0).ev);
    expect(hit).toHaveLength(1);
    expect(hit[0]).toBeGreaterThanOrEqual(WATCHER_SWEEP_HIT[0]);
    expect(hit[0]).toBeLessThanOrEqual(WATCHER_SWEEP_HIT[1]);
    expect(hurt(land(1, SWEEP_REACH_PX + 1, 0).ev)).toEqual([]);
    for (const side of [1, -1]) {
      expect(hurt(land(1, 40, side * (SWEEP_ARC_DEG / 2 - 1)).ev)).toHaveLength(1);
      expect(hurt(land(1, 40, side * (SWEEP_ARC_DEG / 2 + 1)).ev)).toEqual([]);
    }
  });

  it('a roll goes through both', () => {
    for (const n of [0, 1]) {
      const { ev } = land(n, 30, 0, [{ t: 'dodge', dx: 0, dy: 1 }]);
      expect(hurt(ev), String(n)).toEqual([]);
      expect(ev.some((e) => e.t === 'dodged')).toBe(true);
    }
  });

  it('the sweep turns with you until the lock, then its way is fixed', () => {
    let { r } = play(duel({ n: 1 }), 100);
    expect(boss(r).move).toMatchObject({ kind: 'sweep' });
    expect(windupProgressOf(r, boss(r))).toBe(0);
    r = { ...r, player: { ...r.player, x: boss(r).x, y: boss(r).y + 32 } };
    r = play(r, 100).r;
    expect(boss(r).move!.dy).toBeCloseTo(1);
    r = play(r, WATCHER_SWEEP_WINDUP_MS - WATCHER_SWEEP_LOCK_MS - 100).r;
    expect(boss(r).move!.locked).toBe(true);
    r = { ...r, player: { ...r.player, x: boss(r).x + 32, y: boss(r).y } };
    const { r: end, ev } = play(r, WATCHER_SWEEP_LOCK_MS);
    expect(hurt(ev)).toEqual([]);
    expect(ev.find((e) => e.t === 'foe_land')).toMatchObject({ move: 'sweep', hit: false });
    expect(boss(end).move).toBeUndefined();
  });

  it('on foot you can always be out of the sweep in the time its way is fixed, from where he stops you', () => {
    const half = ((SWEEP_ARC_DEG / 2) * Math.PI) / 180;
    const walk = (PLAYER_DUNGEON_SPEED * WATCHER_SWEEP_LOCK_MS) / 1000;
    expect(walk).toBeGreaterThan(FIGHT2_STOP_PX * Math.sin(half) + 8); // straight for the side of the cone, with a tenth of a second to spare
  });

  it('a blow that misses leaves him open as long as the king; the armour break is the same', () => {
    for (const n of [0, 1]) {
      const { r } = land(n, n === 0 ? BOSS_SLAM_RADIUS_PX + 4 : 40, 180);
      expect(boss(r).staggerMs, String(n)).toBe(BOSS_OPEN_MS);
      expect(boss(r).cooldownMs).toBe(BOSS_AFTER_OPEN_MS);
      expect(boss(r).boss!.n).toBe(n + 1);
    }
    const { r, ev } = play(duel({ hp: 41 }), 0, [{ t: 'click_enemy', id: ID }]);
    expect(ev.some((e) => e.t === 'boss_phase')).toBe(true);
    expect(boss(r).boss).toMatchObject({ phase: 2, staggerMs: BOSS_STAGGER_MS });
  });

  it('a finisher in the middle of a sweep makes it wait, never land without its cone', () => {
    const { r } = play(duel({ phase: 2, hp: 30 }), 300);
    const e = boss(r);
    expect(e.move).toBeDefined();
    stagger(r, e);
    expect(e.staggerMs).toBeGreaterThan(0);
    expect(e.move).toBeDefined();
    expect(e.windupMs).toBeGreaterThan(0);
  });

  it('Parry gives more time to read the sweep, as it does for the king', () => {
    const r = duel();
    expect(bossMoveWindup(r, 'sweep')).toBe(WATCHER_SWEEP_WINDUP_MS);
    const skilled = { player: { ...r.player, skill: { ...r.player.skill, enemyMissMs: 150 } } };
    expect(bossMoveWindup(skilled, 'sweep')).toBe(WATCHER_SWEEP_WINDUP_MS + 150);
    expect(ENEMIES.bone_king.windupMs).toBe(1100);
  });
});
