// ROOM TO READ (25 Dec): foes of a fight2 run keep apart, the striker keeps its place, nothing is random.
import { describe, expect, it } from 'vitest';
import { DUNGEON_BLOCK, FIGHT2_STOP_PX, FOE_SPACING_PX, FOE_SPREAD_MAX_PX, FOE_STRIKER_SPACING_PX, type EnemyKind } from '../config.ts';
import { seededRng } from '../rng.ts';
import { blockCenter, isFloorBlock } from './grid.ts';
import { makeEnemy } from './generate.ts';
import type { DungeonRun, Enemy } from './run.ts';
import { leapSpotFree } from './spacing.ts';
import { distance, step } from './step.ts';
import { enemyAt, openMap, testRun } from './testRun.ts';

const at = blockCenter(5, 5);
const f2 = (enemies: Enemy[], o: Partial<DungeonRun> = {}): DungeonRun => {
  const r = testRun({ at, enemies });
  return { ...r, fight2: true, foeMoves: true, ...o, player: { ...r.player, hp: 9999, maxHp: 9999, ...(o.player ?? {}) } };
};
const resting = (id: number, x: number, y: number, kind: EnemyKind = 'skeleton'): Enemy => ({ ...enemyAt(id, x, y, kind, 500), cooldownMs: 60_000 });
const closest = (r: DungeonRun): number => {
  let m = Infinity;
  for (const a of r.enemies) for (const b of r.enemies) if (a.id < b.id) m = Math.min(m, distance(a, b));
  return m;
};
const run = (r: DungeonRun, ms: number, seed = 1): DungeonRun => {
  const rng = seededRng(seed);
  for (let t = 0; t < ms; t += 100) r = step(r, [], 100, rng);
  return r;
};

describe('foe spacing', () => {
  it('six that come from one side end apart, beside the player and not inside it', () => {
    const r = run(f2([0, 1, 2, 3, 4, 5].map((i) => resting(i + 1, at.x + 90 + i * 4, at.y + i))), 5000);
    expect(closest(r)).toBeGreaterThan(FOE_SPACING_PX - 2);
    for (const e of r.enemies) expect(distance(e, r.player)).toBeGreaterThan(FIGHT2_STOP_PX - 0.5);
  });

  it('on exactly one point they part too, a small step per tick', () => {
    let r = f2([resting(1, at.x + 60, at.y), resting(2, at.x + 60, at.y), resting(3, at.x + 60, at.y)]);
    const rng = seededRng(1);
    for (let t = 0; t < 1500; t += 100) {
      const was = r.enemies;
      r = step(r, [], 100, rng);
      for (const [i, e] of r.enemies.entries()) expect(distance(e, was[i]!)).toBeLessThanOrEqual(FOE_SPREAD_MAX_PX + 6.4 + 0.01);
    }
    expect(closest(r)).toBeGreaterThan(FOE_SPACING_PX - 2);
  });

  it('a settled ring stands still (no trembling)', () => {
    let r = run(f2([0, 1, 2, 3].map((i) => resting(i + 1, at.x + 80, at.y + i * 3))), 6000);
    const rng = seededRng(1);
    for (let t = 0; t < 1000; t += 100) {
      const was = r.enemies;
      r = step(r, [], 100, rng);
      for (const [i, e] of r.enemies.entries()) expect(distance(e, was[i]!)).toBeLessThan(0.5);
    }
  });

  it('the striker keeps its place and the others make room for it', () => {
    const s: Enemy = { ...enemyAt(1, at.x + 34, at.y, 'skeleton', 500), windupMs: 600, move: { kind: 'sweep', dx: -1, dy: 0, x: 0, y: 0 } };
    const r = run(f2([s, resting(2, at.x + 34, at.y + 6), resting(3, at.x + 40, at.y - 5)]), 500);
    expect(r.enemies[0]).toMatchObject({ x: at.x + 34, y: at.y });
    expect(r.enemies[0]!.windupMs).toBeGreaterThan(0);
    for (const e of r.enemies.slice(1)) expect(distance(e, r.enemies[0]!)).toBeGreaterThan(FOE_STRIKER_SPACING_PX - 1);
  });

  it('never into a wall, also in a corner', () => {
    const c = blockCenter(1, 1);
    const map = openMap();
    let r = { ...testRun({ map, at: blockCenter(3, 3), enemies: [0, 1, 2, 3, 4].map((i) => resting(i + 1, c.x + i, c.y)) }), fight2: true as const };
    const rng = seededRng(1);
    for (let t = 0; t < 2000; t += 100) {
      r = { ...step(r, [], 100, rng), fight2: true as const };
      for (const e of r.enemies) expect(isFloorBlock(map, Math.floor(e.x / DUNGEON_BLOCK), Math.floor(e.y / DUNGEON_BLOCK))).toBe(true);
    }
  });

  it('along a wall nobody is shoved into the player to make room', () => {
    const p = { x: at.x, y: 2 * DUNGEON_BLOCK - 18 }; // 14 px under the room's upper wall
    const striker: Enemy = { ...enemyAt(1, p.x + 35, p.y + 10, 'skeleton', 500), windupMs: 5000 };
    let r = { ...testRun({ at: p, enemies: [striker, resting(2, p.x + 30, p.y - 12), resting(3, p.x + 40, p.y - 12)] }), fight2: true as const };
    const rng = seededRng(1);
    for (let t = 0; t < 2000; t += 100) {
      r = { ...step(r, [], 100, rng), fight2: true as const };
      for (const e of r.enemies) expect(distance(e, p)).toBeGreaterThan(FIGHT2_STOP_PX - 0.6);
    }
  });

  it('a sleeping bat, the king and a worm under the floor are left where they are', () => {
    const bat = enemyAt(1, at.x + 150, at.y, 'bat', 500);
    const king = { ...enemyAt(2, at.x + 32, at.y, 'bone_king', 500), cooldownMs: 60_000 };
    const r = run(f2([bat, king, resting(3, at.x + 150, at.y + 2), resting(4, at.x + 34, at.y + 3)], { life: true }), 100);
    expect(r.enemies[0]).toMatchObject({ x: bat.x, y: bat.y });
    expect(r.enemies[1]).toMatchObject({ x: king.x, y: king.y });
    const worm = { ...makeEnemy(5, 'rock_worm', 1, at.x + 60, at.y), hid: true as const, cooldownMs: 60_000 };
    const over = run(f2([worm, resting(6, at.x + 60, at.y)]), 100);
    expect(over.enemies[1]!.y).toBe(at.y); // it walks straight on, over the worm
  });

  it('two leaps never aim at one spot at once', () => {
    let r = f2([enemyAt(1, at.x + 80, at.y, 'slime', 500), enemyAt(2, at.x - 80, at.y, 'slime', 500), enemyAt(3, at.x, at.y + 80, 'slime', 500)]);
    const rng = seededRng(4);
    let leaps = 0;
    for (let t = 0; t < 12000; t += 100) {
      r = step(r, [], 100, rng);
      const aims = r.enemies.filter((e) => e.move?.kind === 'leap' && e.windupMs > 0);
      leaps = Math.max(leaps, aims.length);
      for (const a of aims) for (const b of aims) if (a.id < b.id) expect(distance(a.move!, b.move!)).toBeGreaterThanOrEqual(FOE_SPACING_PX);
    }
    expect(leaps).toBeGreaterThan(0);
    expect(leapSpotFree(f2([]), at)).toBe(true);
  });

  it('is the same every time, and a run without fight2 keeps the old crowd', () => {
    const mk = (): Enemy[] => [0, 1, 2, 3, 4].map((i) => enemyAt(i + 1, at.x + 90, at.y + i, i % 2 ? 'bat' : 'skeleton', 500));
    expect(JSON.stringify(run(f2(mk()), 8000, 9))).toBe(JSON.stringify(run(f2(mk()), 8000, 9)));
    const old = run(testRun({ at, enemies: [resting(1, at.x + 80, at.y), resting(2, at.x + 80, at.y)] }), 2000);
    expect(closest(old)).toBe(0);
  });
});
