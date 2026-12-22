import { describe, expect, it } from 'vitest';
import { CRYPT_SPAWN_SAFE_BLOCKS, DODGE_OPEN_MS, DODGE_OPEN_STAGGER_MS, DUNGEON_BLOCK, PACK_MAX, PACK_MAX_FLOOR1, PACK_MIN, PACK_ROOM_MIN_BLOCKS, PACK_WINDUPS_MAX } from '../config.ts';
import { seededRng } from '../rng.ts';
import { fixedEnemy, packFight, spreadFight } from './cryptFight.ts';
import { packAfterKill, packFlush, packMark, startPacks } from './fight2Packs.ts';
import { generateFloor } from './generate.ts';
import { blockCenter } from './grid.ts';
import { newRun, type DungeonRun, type RunEvent } from './run.ts';
import { step } from './step.ts';
import { enemyAt, openMap, testRun } from './testRun.ts';

const U = DUNGEON_BLOCK;
type Hit = Extract<RunEvent, { t: 'hit' }>;

/** An open 12 x 12 map split in two 'rooms': the west strip (index 0) and the east hall (index 1, the pack's room). */
function twoRooms(): DungeonRun['map'] {
  return { ...openMap(), rooms: [{ x: 1, y: 1, w: 4, h: 10 }, { x: 5, y: 1, w: 6, h: 10 }] };
}
const west = blockCenter(2, 5);
function packRun(extra: Partial<DungeonRun> = {}): DungeonRun {
  const e1 = enemyAt(1, blockCenter(7, 5).x, blockCenter(7, 5).y, 'skeleton', 500);
  const e2 = enemyAt(2, blockCenter(8, 7).x, blockCenter(8, 7).y, 'slime', 500);
  return { ...testRun({ at: west, map: twoRooms(), enemies: [e1, e2] }), fight2: true, packs: startPacks([{ room: 1, ids: [1, 2] }]), ...extra };
}
function play(r: DungeonRun, ms: number, inputs: Parameters<typeof step>[1] = [], seed = 1): { r: DungeonRun; ev: RunEvent[] } {
  const rng = seededRng(seed);
  const ev: RunEvent[] = [];
  for (let t = 0; t < ms; t += 100) {
    r = step(r, t === 0 ? inputs : [], 100, rng);
    ev.push(...r.events);
  }
  return { r, ev };
}

describe('C5 packFight: the placement', () => {
  it('moves, never adds: same ids, kinds and count; packs of PACK_MIN..max in big fight rooms, away from the spawn; deterministic', () => {
    let packsSeen = 0;
    for (let seed = 1; seed <= 40; seed++) {
      for (const floor of [1, 2, 3]) {
        const spread = spreadFight(generateFloor(seed, floor, 2), seed, floor);
        const { plan, packs } = packFight(spread, seed, floor);
        expect(packFight(spread, seed, floor)).toEqual({ plan, packs });
        expect(plan.enemies.map((e) => `${e.id}:${e.kind}:${e.hp}`)).toEqual(spread.enemies.map((e) => `${e.id}:${e.kind}:${e.hp}`));
        const max = floor === 1 ? PACK_MAX_FLOOR1 : PACK_MAX;
        const spawn = { c: Math.floor(plan.map.spawn.x / U), r: Math.floor(plan.map.spawn.y / U) };
        const seen = new Set<number>();
        const cells = new Set<string>();
        for (const pk of packs) {
          packsSeen++;
          expect(pk.room).toBeGreaterThan(0);
          expect(pk.ids.length).toBeGreaterThanOrEqual(PACK_MIN);
          expect(pk.ids.length).toBeLessThanOrEqual(max);
          const rc = plan.map.rooms[pk.room]!;
          expect(Math.min(rc.w, rc.h)).toBeGreaterThanOrEqual(PACK_ROOM_MIN_BLOCKS);
          for (const id of pk.ids) {
            expect(seen.has(id)).toBe(false);
            seen.add(id);
            const e = plan.enemies.find((x) => x.id === id)!;
            expect(fixedEnemy(e)).toBe(false);
            const c = Math.floor(e.x / U);
            const r = Math.floor(e.y / U);
            expect(c >= rc.x && c < rc.x + rc.w && r >= rc.y && r < rc.y + rc.h).toBe(true);
            expect(Math.max(Math.abs(c - spawn.c), Math.abs(r - spawn.r))).toBeGreaterThanOrEqual(CRYPT_SPAWN_SAFE_BLOCKS);
            expect(plan.map.blocks[r * plan.map.cols + c]).toBe('floor');
            expect(cells.has(`${c},${r}`)).toBe(false);
            cells.add(`${c},${r}`);
          }
        }
        // The king and the mimics stand where they stood.
        for (const e of spread.enemies.filter(fixedEnemy)) expect(plan.enemies.find((x) => x.id === e.id)).toEqual(e);
      }
    }
    expect(packsSeen).toBeGreaterThan(60);
  });

  it('only a fight2 life run gets packs, and every id of a pack is an enemy of the run (after the monster passes)', () => {
    const base = { seed: 9, xp: 0, gear: [], potions: 0 } as const;
    expect(newRun({ ...base, life: true }).packs).toBeUndefined();
    expect(newRun({ ...base, fight2: true }).packs).toBeUndefined();
    expect(newRun({ ...base, fight2: true, life: true, packs: false }).packs).toBeUndefined();
    for (let seed = 1; seed <= 20; seed++) {
      const r = newRun({ ...base, seed, fight2: true, life: true, dodge: true, mobs: true, elders: true });
      expect(r.packs).toBeDefined();
      for (const pk of r.packs!) for (const id of pk.ids) expect(r.enemies.some((e) => e.id === id)).toBe(true);
    }
  });
});

describe('C5 packs: wake together, clear together', () => {
  it('a pack sleeps while the player is outside its room, though well inside the chase range', () => {
    const { r, ev } = play(packRun(), 2000);
    expect(ev.some((e) => e.t === 'room_wake' || e.t === 'windup')).toBe(false);
    expect(r.enemies.map((e) => [e.x, e.y])).toEqual(packRun().enemies.map((e) => [e.x, e.y]));
  });

  it('stepping into the room wakes all of it in the same tick, once', () => {
    const inside = blockCenter(5, 5);
    const { r, ev } = play(packRun({ player: { ...packRun().player, x: inside.x, y: inside.y } }), 1500);
    const wakes = ev.filter((e) => e.t === 'room_wake');
    expect(wakes).toEqual([{ t: 'room_wake', room: 1, ids: [1, 2] }]);
    expect(r.packs![0]!.woke).toBe(true);
    expect(r.enemies.every((e, i) => e.x !== packRun().enemies[i]!.x || e.y !== packRun().enemies[i]!.y)).toBe(true);
  });

  it('a hit from outside wakes the whole pack', () => {
    const door = blockCenter(4, 5); // the last block of the west strip
    const run = packRun({ player: { ...packRun().player, x: door.x, y: door.y } });
    run.enemies[0] = { ...run.enemies[0]!, x: door.x + 34, y: door.y };
    const { ev } = play(run, 600, [{ t: 'attack', id: 1 }]);
    expect(ev.filter((e): e is Hit => e.t === 'hit').length).toBe(1);
    expect(ev.filter((e) => e.t === 'room_wake')).toHaveLength(1);
  });

  it('the loot of an earlier kill is held and pops with the last kill; the room is clear once', () => {
    const r = packRun();
    r.packs![0]!.woke = true;
    // The first falls: its gem pile and its event are held.
    const dead1 = r.enemies[0]!;
    const m1 = packMark(r);
    r.enemies = r.enemies.filter((e) => e.id !== 1);
    r.pickups.push({ id: 501, x: dead1.x, y: dead1.y, qty: 3, bornMs: 0 });
    r.events.push({ t: 'kill', enemyId: 1, kind: 'skeleton', xp: 3, mimic: false }, { t: 'gem_drop', id: 501, x: dead1.x, y: dead1.y, qty: 3 });
    packAfterKill(r, dead1, m1);
    expect(r.pickups).toHaveLength(0);
    expect(r.events.map((e) => e.t)).toEqual(['kill']);
    expect(r.packs![0]!.cleared).toBeUndefined();
    // The last falls: room_clear, and both piles lie on the ground now.
    const dead2 = r.enemies[0]!;
    const m2 = packMark(r);
    r.enemies = [];
    r.pickups.push({ id: 601, x: dead2.x, y: dead2.y, qty: 1, bornMs: 0 });
    r.events.push({ t: 'gem_drop', id: 601, x: dead2.x, y: dead2.y, qty: 1 });
    packAfterKill(r, dead2, m2);
    expect(r.packs![0]!.cleared).toBe(true);
    expect(r.packs![0]!.held).toBeUndefined();
    expect(r.pickups.map((g) => g.qty).sort()).toEqual([1, 3]);
    expect(r.events.filter((e) => e.t === 'room_clear')).toEqual([{ t: 'room_clear', room: 1, x: dead2.x, y: dead2.y }]);
    expect(r.events.filter((e) => e.t === 'gem_drop')).toHaveLength(2);
  });

  it('playing it through: two kills in the room give ONE room_clear, after the second kill', () => {
    const inside = blockCenter(6, 5);
    const run = packRun({ player: { ...packRun().player, x: inside.x, y: inside.y } });
    run.enemies = run.enemies.map((e) => ({ ...e, hp: 6, maxHp: 6 }));
    let r = run;
    const rng = seededRng(4);
    const ev: RunEvent[] = [];
    for (let t = 0; t < 20000 && r.enemies.length > 0; t += 100) {
      const near = r.enemies[0]!;
      r = step(r, r.player.attackHold && r.player.targetEnemyId === near.id ? [] : [{ t: 'attack', id: near.id, hold: true }], 100, rng);
      ev.push(...r.events);
    }
    const order = ev.filter((e) => e.t === 'kill' || e.t === 'room_clear' || e.t === 'room_wake').map((e) => e.t);
    expect(order).toEqual(['room_wake', 'kill', 'kill', 'room_clear']);
  });

  it('leaving the floor with a room unfinished keeps its held loot (gems to the bag, drops back on the ground)', () => {
    const r = packRun();
    r.packs![0]!.held = { pickups: [{ id: 1, x: 0, y: 0, qty: 4 }], drops: [{ id: 1, item: 'bone', qty: 1, rank: 'common', x: 0, y: 0, vx: 0, vy: 0, ageMs: 0, state: 'pop' as never }], gems: [{ id: 1, qty: 4 }] };
    const gems = r.bag.gems;
    packFlush(r);
    expect(r.bag.gems).toBe(gems + 4);
    expect(r.drops?.map((d) => d.item)).toEqual(['bone']);
    expect(r.packs![0]!.held).toBeUndefined();
  });

  it('at most PACK_WINDUPS_MAX enemies wind up at once', () => {
    const at = blockCenter(6, 6);
    const foes = [enemyAt(1, at.x + 32, at.y, 'skeleton', 500), enemyAt(2, at.x - 32, at.y, 'skeleton', 500), enemyAt(3, at.x, at.y + 32, 'skeleton', 500), enemyAt(4, at.x, at.y - 32, 'skeleton', 500)];
    let r: DungeonRun = { ...testRun({ at, enemies: foes }), fight2: true };
    r.player.hp = r.player.maxHp = 9999;
    const rng = seededRng(2);
    let most = 0;
    let windups = 0;
    for (let t = 0; t < 8000; t += 100) {
      r = step(r, [], 100, rng);
      most = Math.max(most, r.enemies.filter((e) => e.windupMs > 0).length);
      windups += r.events.filter((e) => e.t === 'windup').length;
    }
    expect(most).toBe(PACK_WINDUPS_MAX);
    expect(windups).toBeGreaterThan(8); // they all still get their turn
    // Without the mark all four wind up together, as before.
    let old: DungeonRun = testRun({ at, enemies: foes });
    old.player.hp = old.player.maxHp = 9999;
    old = step(old, [], 100, seededRng(2));
    expect(old.enemies.filter((e) => e.windupMs > 0).length).toBe(4);
  });
});

describe('C4 roll and strike back', () => {
  const at = blockCenter(5, 5);
  const windingFoe = () => ({ ...enemyAt(1, at.x + 32, at.y, 'skeleton', 500), windupMs: 100 });

  it('a roll through the blow opens the enemy: it reels, and the next hit is a finisher at once', () => {
    let r: DungeonRun = { ...testRun({ at, enemies: [windingFoe()] }), fight2: true };
    r = step(r, [{ t: 'dodge', dx: 0, dy: 1 }], 100, seededRng(1));
    expect(r.events).toContainEqual({ t: 'dodged', enemyId: 1 });
    expect(r.events).toContainEqual({ t: 'opened', enemyId: 1, ms: DODGE_OPEN_MS });
    expect(r.player.openUntil).toBe(r.timeMs + DODGE_OPEN_MS);
    expect(r.enemies[0]!.staggerMs).toBe(DODGE_OPEN_STAGGER_MS);
    const { r: after, ev } = play(r, 900, [{ t: 'attack', id: 1 }]);
    const hit = ev.find((e): e is Hit => e.t === 'hit')!;
    expect(hit.step).toBe(3);
    expect(hit.finisher).toBe(true);
    expect(after.player.openUntil).toBeUndefined();
  });

  it('the opening runs out after DODGE_OPEN_MS; a roll into nothing opens nothing; an old run never opens', () => {
    let r: DungeonRun = { ...testRun({ at, enemies: [windingFoe()] }), fight2: true };
    r = step(r, [{ t: 'dodge', dx: 0, dy: 1 }], 100, seededRng(1));
    r = play(r, DODGE_OPEN_MS + 100).r;
    const late = play({ ...r, enemies: r.enemies.map((e) => ({ ...e, x: r.player.x + 32, y: r.player.y, windupMs: 0, cooldownMs: 99999 })) }, 600, [{ t: 'attack', id: 1 }]).ev.find((e): e is Hit => e.t === 'hit')!;
    expect(late.step).toBe(1);
    const empty = step({ ...testRun({ at }), fight2: true }, [{ t: 'dodge', dx: 0, dy: 1 }], 100, seededRng(1));
    expect(empty.player.openUntil).toBeUndefined();
    const old = step(testRun({ at, enemies: [windingFoe()] }), [{ t: 'dodge', dx: 0, dy: 1 }], 100, seededRng(1));
    expect(old.events).toContainEqual({ t: 'dodged', enemyId: 1 });
    expect(old.events.some((e) => e.t === 'opened')).toBe(false);
    expect(old.player.openUntil).toBeUndefined();
  });
});
