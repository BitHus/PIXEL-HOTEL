import { describe, expect, it } from 'vitest';
import { DUNGEON_ROUNDS, ENEMIES, NEW_MOBS_ENABLED, RAM_CHARGE_MAX_PX, RAM_DAZE_MS, RAM_WALL_STOP_PX, WICKLING_BURST_PX } from '../config.ts';
import { seededRng } from '../rng.ts';
import { blockCenter } from './grid.ts';
import { generateFloor } from './generate.ts';
import { applyNewMobs, newMobsOnOf, ramLaneOf } from './newMobs.ts';
import { newRun, type DungeonRun } from './run.ts';
import { enemyTypeOf, step } from './step.ts';
import { dungeonNavGrid } from './grid.ts';
import { B, enemyAt, openMap, testRun } from './testRun.ts';

const tick = (r: DungeonRun, n = 1, inputs: Parameters<typeof step>[1] = []): DungeonRun => {
  let x = step(r, inputs, 100, seededRng(3));
  for (let i = 1; i < n; i++) x = step(x, [], 100, seededRng(3 + i));
  return x;
};

describe('3.2b new monsters: the flag and the spawn', () => {
  it('is ON by default since D11 (15 Dec); ?mobs=1 / ?mobs=0 switch it for one page', () => {
    expect(NEW_MOBS_ENABLED).toBe(true);
    expect(newMobsOnOf(null)).toBe(true);
    expect(newMobsOnOf('0')).toBe(false);
    expect(newMobsOnOf(null, false)).toBe(false);
    expect(newMobsOnOf('1')).toBe(true);
    expect(newMobsOnOf('0', true)).toBe(false);
    expect(DUNGEON_ROUNDS[2].enemies).not.toContain('wickling');
    expect(DUNGEON_ROUNDS[2].enemies).not.toContain('tomb_ram');
  });

  it('a run without the flag is exactly the run it always was', () => {
    const a = newRun({ seed: 99, xp: 0, gear: [], potions: 0 });
    const b = newRun({ seed: 99, xp: 0, gear: [], potions: 0, mobs: false });
    expect(b).toEqual(a);
    expect(a.mobs).toBeUndefined();
  });

  it('with the flag: same layout, same enemy count and places, only kinds change; a wickling on floor 1, a ram from floor 2', () => {
    for (let seed = 1; seed <= 40; seed++) {
      for (const n of [1, 2, 3]) {
        const plan = generateFloor(seed * 977, n, 2);
        const out = applyNewMobs(plan, seed * 977, n);
        expect(out.map).toBe(plan.map);
        expect(out.chests).toBe(plan.chests);
        expect(out.enemies.map((e) => [e.id, e.x, e.y])).toEqual(plan.enemies.map((e) => [e.id, e.x, e.y]));
        expect(out.enemies.filter((e) => e.kind === 'bone_king' || e.kind === 'twin_ooze' || e.mimic)).toEqual(plan.enemies.filter((e) => e.kind === 'bone_king' || e.kind === 'twin_ooze' || e.mimic));
        const wick = out.enemies.filter((e) => e.kind === 'wickling').length;
        const ram = out.enemies.filter((e) => e.kind === 'tomb_ram').length;
        const plainFoes = plan.enemies.filter((e) => !e.mimic && ['slime', 'bat', 'skeleton'].includes(e.kind)).length;
        if (plainFoes >= 2) expect(wick).toBeGreaterThanOrEqual(1);
        if (n === 1) expect(ram).toBe(0);
        expect(applyNewMobs(plan, seed * 977, n)).toEqual(out); // same seed, same floor = same result
      }
    }
  });

  it('the run carries the flag to deeper floors', () => {
    const r = newRun({ seed: 1234, xp: 0, gear: [], potions: 0, mobs: true });
    expect(r.mobs).toBe(true);
    expect(r.enemies.some((e) => e.kind === 'wickling')).toBe(true);
  });

  it('drops and the Book: wickling = slime, tomb ram = skeleton', () => {
    expect(enemyTypeOf({ kind: 'wickling', mimic: false })).toBe('slime');
    expect(enemyTypeOf({ kind: 'tomb_ram', mimic: false })).toBe('skeleton');
  });
});

describe('Wickling (exploder, easy)', () => {
  const start = blockCenter(4, 4);

  it('one hit kills it', () => {
    expect(ENEMIES.wickling.hp).toBeLessThan(4);
    let r = testRun({ at: start, enemies: [enemyAt(1, start.x + 30, start.y, 'wickling')] });
    r = step(r, [{ t: 'click_enemy', id: 1 }], 0, seededRng(1));
    expect(r.enemies).toHaveLength(0);
    expect(r.xpGained).toBe(ENEMIES.wickling.xp);
  });

  it('next to you its flame grows for its tell, then it bursts and is gone; staying in the burst hurts', () => {
    let r = testRun({ at: start, enemies: [enemyAt(1, start.x + 30, start.y, 'wickling')] });
    r = tick(r);
    expect(r.enemies[0]!.windupMs).toBe(ENEMIES.wickling.windupMs);
    expect(ENEMIES.wickling.windupMs).toBeGreaterThanOrEqual(900); // an easy, long tell
    const hp = r.player.hp;
    r = tick(r, ENEMIES.wickling.windupMs / 100);
    expect(r.enemies).toHaveLength(0);
    expect(r.player.hp).toBeLessThan(hp);
    expect(hp - r.player.hp).toBeGreaterThanOrEqual(ENEMIES.wickling.hitMin);
    expect(r.xpGained).toBe(0); // a burst pays nothing
    expect(r.lastHitBy).toBe('wickling');
  });

  it('walking out of the burst during the tell = no damage', () => {
    let r = testRun({ at: start, enemies: [enemyAt(1, start.x + 30, start.y, 'wickling')] });
    r = tick(r);
    const far = { x: start.x - 4 * B, y: start.y };
    r = { ...r, player: { ...r.player, x: far.x, y: far.y } };
    const hp = r.player.hp;
    r = tick(r, ENEMIES.wickling.windupMs / 100);
    expect(r.enemies).toHaveLength(0);
    expect(r.player.hp).toBe(hp);
    expect(Math.hypot(far.x - (start.x + 30), 0)).toBeGreaterThan(WICKLING_BURST_PX);
  });
});

describe('Tomb Ram (charger, hard)', () => {
  // A long hall: the ram at the east end, the player at the west.
  const map = openMap(16, 7);
  const ramAt = blockCenter(12, 3);
  const youAt = blockCenter(8, 3);

  it('paws with a locked lane, then charges: standing in the lane hurts once', () => {
    let r = testRun({ map, at: youAt, enemies: [enemyAt(1, ramAt.x, ramAt.y, 'tomb_ram', 99)] });
    r = tick(r);
    const e = r.enemies[0]!;
    expect(e.windupMs).toBe(ENEMIES.tomb_ram.windupMs);
    expect(e.aim!.dx).toBeCloseTo(-1);
    const lane = ramLaneOf(e, dungeonNavGrid(map))!;
    expect(lane.x2).toBeLessThan(youAt.x);
    const hp = r.player.hp;
    r = tick(r, ENEMIES.tomb_ram.windupMs / 100 + 1);
    expect(r.enemies[0]!.charge).toBeTruthy();
    r = tick(r, 20);
    const lost = hp - r.player.hp;
    expect(lost).toBeGreaterThanOrEqual(ENEMIES.tomb_ram.hitMin);
    expect(lost).toBeLessThanOrEqual(ENEMIES.tomb_ram.hitMax);
  });

  it('stepping out of the lane during the paw = the charge misses', () => {
    let r = testRun({ map, at: youAt, enemies: [enemyAt(1, ramAt.x, ramAt.y, 'tomb_ram', 99)] });
    r = tick(r);
    r = { ...r, player: { ...r.player, y: youAt.y + 2 * B } };
    const hp = r.player.hp;
    r = tick(r, ENEMIES.tomb_ram.windupMs / 100 + 4);
    expect(r.player.hp).toBe(hp);
  });

  it('a charge into a wall leaves it dazed: it does nothing for RAM_DAZE_MS', () => {
    // Player near the west wall: the lane ends on the wall well inside the max charge.
    const near = blockCenter(3, 3);
    const from = blockCenter(6, 3);
    let r = testRun({ map, at: near, enemies: [enemyAt(1, from.x, from.y, 'tomb_ram', 99)] });
    r = tick(r);
    r = { ...r, player: { ...r.player, y: near.y + 2 * B } }; // step out, so it runs on into the wall
    let dazed = false;
    for (let i = 0; i < 40 && !dazed; i++) {
      r = tick(r);
      dazed = r.events.some((ev) => ev.t === 'dazed');
    }
    expect(dazed).toBe(true);
    const e = r.enemies[0]!;
    expect(e.dazedMs).toBe(RAM_DAZE_MS);
    const at = { x: e.x, y: e.y };
    r = tick(r, RAM_DAZE_MS / 100 - 1);
    expect({ x: r.enemies[0]!.x, y: r.enemies[0]!.y }).toEqual(at);
    expect(r.enemies[0]!.windupMs).toBe(0);
    expect(r.enemies[0]!.x).toBeGreaterThanOrEqual(B + RAM_WALL_STOP_PX - 2); // it stops a body short of the wall
  });

  it('the charge never runs farther than RAM_CHARGE_MAX_PX', () => {
    const wide = openMap(30, 7);
    const from = blockCenter(26, 3);
    let r = testRun({ map: wide, at: blockCenter(22, 3), enemies: [enemyAt(1, from.x, from.y, 'tomb_ram', 99)] });
    r = tick(r);
    r = { ...r, player: { ...r.player, y: r.player.y + 2 * B } };
    r = tick(r, ENEMIES.tomb_ram.windupMs / 100 + 20);
    expect(from.x - r.enemies[0]!.x).toBeLessThanOrEqual(RAM_CHARGE_MAX_PX + 0.5);
  });

  it('a hard foe: more hp and a bigger hit than a skeleton', () => {
    expect(ENEMIES.tomb_ram.hp).toBeGreaterThan(ENEMIES.skeleton.hp);
    expect(ENEMIES.tomb_ram.hitMax).toBeGreaterThan(ENEMIES.skeleton.hitMax);
  });
});
