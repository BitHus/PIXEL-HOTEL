// L7 DODGE ENEMIES: the Ash Bowman's arrow, the Laser Sentinel's beam and the laser room, all behind the flag (run.dodge).
import { describe, expect, it } from 'vitest';
import {
  ARROW_RANGE_PX, BEAM_FIRE_MS, BOWMAN_CLOSE_PX, BOWMAN_KEEP_MIN_PX, DODGE_ENEMIES_ENABLED, DUNGEON_TICK_MS, ENEMIES, TELEGRAPH_SLOW_MULT,
} from '../config.ts';
import { seededRng } from '../rng.ts';
import { applyDodge, dodgeEnemiesOnOf, LASER_ROOMS, laserRoomEmitters } from './dodgeSpawn.ts';
import { generateFloor } from './generate.ts';
import { blockCenter, dungeonNavGrid, isFloorBlock } from './grid.ts';
import { aimLineOf, isRangedKind, newDodgeState, rayEnd } from './ranged.ts';
import { newRun, type DungeonInput, type DungeonMap, type DungeonRun, type RunEvent, type Shot } from './run.ts';
import { step } from './step.ts';
import { B, enemyAt, openMap, testRun } from './testRun.ts';

const TICK = DUNGEON_TICK_MS;
const mid = (): number => 0.5;

/** A test run with the flag on. */
function dodgeRun(o: Parameters<typeof testRun>[0] = {}, slow = false): DungeonRun {
  return { ...testRun(o), dodge: newDodgeState(slow) };
}

/** Runs `ticks` ticks (inputs by run time ms), collecting every event with its run time. */
function play(run: DungeonRun, ticks: number, inputs: Record<number, DungeonInput[]> = {}, rng = mid): { run: DungeonRun; log: { at: number; e: RunEvent }[] } {
  const log: { at: number; e: RunEvent }[] = [];
  let r = run;
  for (let i = 0; i < ticks; i++) {
    r = step(r, inputs[r.timeMs] ?? [], TICK, rng);
    for (const e of r.events) log.push({ at: r.timeMs, e });
  }
  return { run: r, log };
}
const first = (log: { at: number; e: RunEvent }[], t: RunEvent['t']): number => log.find((x) => x.e.t === t)?.at ?? -1;
const count = (log: { at: number; e: RunEvent }[], t: RunEvent['t']): number => log.filter((x) => x.e.t === t).length;

/** An open room with a wall block at each given cell. */
function mapWithWalls(walls: [number, number][], cols = 12, rows = 12): DungeonMap {
  const map = openMap(cols, rows);
  const blocks = [...map.blocks];
  for (const [c, r] of walls) blocks[r * cols + c] = 'wall';
  return { ...map, blocks };
}

const arrow = (x: number, y: number, dx: number, dy: number, extra: Partial<Shot> = {}): Shot => ({ id: 1, ownerId: 9, by: 'ash_bowman', x, y, dx, dy, speed: 150, damage: 3, leftPx: ARROW_RANGE_PX, ...extra });

describe('L7 flag', () => {
  it('is ON in the config since D11 (15 Dec) and ?dodge=0 / ?dodge=1 switch it for one page', () => {
    expect(DODGE_ENEMIES_ENABLED).toBe(true);
    expect(dodgeEnemiesOnOf(null)).toBe(true);
    expect(dodgeEnemiesOnOf('0')).toBe(false);
    expect(dodgeEnemiesOnOf(null, false)).toBe(false);
    expect(dodgeEnemiesOnOf('1')).toBe(true);
    expect(dodgeEnemiesOnOf('0', true)).toBe(false);
    expect(dodgeEnemiesOnOf('x', true)).toBe(true);
  });

  it('a run without the flag has no dodge state and no ranged enemy, on every floor', () => {
    for (const seed of [1, 2, 3, 40, 500]) {
      const run = newRun({ seed, round: 2, xp: 0, gear: [], potions: 0 });
      expect(run.dodge).toBeUndefined();
      for (let n = 1; n <= 3; n++) expect(generateFloor(seed, n, 2).enemies.some((e) => isRangedKind(e.kind))).toBe(false);
    }
  });

  it('with the flag: the same floor, chests and enemy places; only some kinds change, none is added', () => {
    let bowmen = 0;
    let sentinels = 0;
    for (let seed = 1; seed <= 30; seed++) {
      const off = newRun({ seed, round: 2, xp: 0, gear: [], potions: 0 });
      const on = newRun({ seed, round: 2, xp: 0, gear: [], potions: 0, dodge: true });
      expect(on.map).toEqual(off.map);
      expect(on.chests).toEqual(off.chests);
      expect(on.enemies.map((e) => [e.id, e.x, e.y])).toEqual(off.enemies.map((e) => [e.id, e.x, e.y]));
      on.enemies.forEach((e, i) => {
        const was = off.enemies[i]!;
        if (e.kind !== was.kind) expect(['slime', 'skeleton', 'bat']).toContain(was.kind);
        if (was.kind === 'bone_king' || was.kind === 'twin_ooze') expect(e.kind).toBe(was.kind);
      });
      bowmen += on.enemies.filter((e) => e.kind === 'ash_bowman').length;
      sentinels += on.enemies.filter((e) => e.kind === 'laser_sentinel').length;
      expect(on.dodge).toBeDefined();
    }
    expect(bowmen).toBeGreaterThan(10);
    expect(sentinels).toBeGreaterThan(5);
  });

  it('applyDodge is the same for the same seed and floor and does not change the plan it was given', () => {
    const plan = generateFloor(77, 2, 2);
    const copy = JSON.parse(JSON.stringify(plan.enemies));
    const a = applyDodge(plan, 77, 2);
    const b = applyDodge(generateFloor(77, 2, 2), 77, 2);
    expect(plan.enemies).toEqual(copy);
    expect(a.plan.enemies).toEqual(b.plan.enemies);
    expect(a.emitters).toEqual(b.emitters);
  });

  it('going deeper keeps the flag: the next floor gets its own bowmen and no old arrow flies on', () => {
    let run = newRun({ seed: 5, round: 2, xp: 0, gear: [], potions: 0, dodge: { slow: true } });
    expect(run.dodge?.slow).toBe(true);
    run = { ...run, status: 'exit_choice', dodge: { ...run.dodge!, shots: [arrow(10, 10, 1, 0)] } };
    const next = step(run, [{ t: 'choose_exit', choice: 'deeper' }], 0, mid);
    expect(next.floor).toBe(2);
    expect(next.dodge?.shots).toEqual([]);
    expect(next.dodge?.slow).toBe(true);
    expect(next.enemies).toEqual(applyDodge(generateFloor(5, 2, 2), 5, 2).plan.enemies);
  });
});

describe('L7 (a) Ash Bowman', () => {
  // The player stands at block (2, 5); the bowman 4.5 blocks to the right in the same row.
  const at = blockCenter(2, 5);
  const bow = () => enemyAt(1, at.x + 144, at.y, 'ash_bowman', 99);

  it('the aim line always comes at least the wind-up before the damage', () => {
    const { log } = play(dodgeRun({ at, enemies: [bow()] }), 40);
    const aim = first(log, 'windup');
    const shot = first(log, 'shot');
    const hurt = first(log, 'enemy_hit');
    expect(aim).toBeGreaterThan(0);
    expect(shot - aim).toBe(ENEMIES.ash_bowman.windupMs);
    expect(hurt).toBeGreaterThan(shot);
    expect(hurt - aim).toBeGreaterThanOrEqual(ENEMIES.ash_bowman.windupMs);
    // The line locks before the arrow leaves (the cue), and the arrow that hit is gone.
    expect(first(log, 'aim_lock')).toBeGreaterThan(aim);
    expect(first(log, 'aim_lock')).toBeLessThan(shot);
    expect(log.some((x) => x.e.t === 'shot_end' && x.e.why === 'hit')).toBe(true);
  });

  it("the 'slower telegraphs' option makes the aim line longer", () => {
    const { log } = play(dodgeRun({ at, enemies: [bow()] }, true), 40);
    expect(first(log, 'shot') - first(log, 'windup')).toBeGreaterThanOrEqual(ENEMIES.ash_bowman.windupMs * TELEGRAPH_SLOW_MULT);
  });

  it('shows its aim line on the floor while it aims (up to the first wall)', () => {
    const { run } = play(dodgeRun({ at, enemies: [bow()] }), 3);
    const e = run.enemies[0]!;
    expect(e.windupMs).toBeGreaterThan(0);
    const line = aimLineOf(run, e, dungeonNavGrid(run.map))!;
    expect(line.x1).toBe(e.x);
    expect(line.x2).toBeLessThan(at.x); // it points at the player and goes on to the wall behind
    expect(line.x2).toBeGreaterThanOrEqual(B);
    expect(Math.abs(line.y2 - at.y)).toBeLessThan(1);
  });

  it('a side-step off the locked line makes the arrow miss', () => {
    const run = dodgeRun({ at, enemies: [bow()] });
    const lock = first(play(run, 40).log, 'aim_lock');
    const { log, run: end } = play(run, 40, { [lock]: [{ t: 'click_point', x: at.x, y: at.y + 64 }] });
    expect(count(log, 'shot')).toBeGreaterThan(0);
    expect(count(log, 'enemy_hit')).toBe(0);
    expect(end.player.hp).toBe(end.player.maxHp);
  });

  it('an arrow never passes a wall or a solid prop', () => {
    const wall = mapWithWalls([[5, 5]]);
    const a = play({ ...dodgeRun({ at, map: wall }), dodge: { ...newDodgeState(), shots: [arrow(at.x + 144, at.y, -1, 0)] } }, 30);
    expect(a.log.some((x) => x.e.t === 'shot_end' && x.e.why === 'wall')).toBe(true);
    expect(count(a.log, 'enemy_hit')).toBe(0);
    expect(a.run.dodge!.shots).toEqual([]);
    const prop: DungeonMap = { ...openMap(), decor: [{ id: 1, kind: 'barrel', c: 5, r: 5, solid: true }] };
    const b = play({ ...dodgeRun({ at, map: prop }), dodge: { ...newDodgeState(), shots: [arrow(at.x + 144, at.y, -1, 0)] } }, 30);
    expect(b.log.some((x) => x.e.t === 'shot_end' && x.e.why === 'wall')).toBe(true);
    expect(count(b.log, 'enemy_hit')).toBe(0);
    // Every step of a free arrow stays on the floor until it ends at the room's wall.
    let r: DungeonRun = { ...dodgeRun({ at: blockCenter(2, 2) }), dodge: { ...newDodgeState(), shots: [arrow(at.x + 144, at.y, 0.6, 0.8)] } };
    for (let i = 0; i < 40 && r.dodge!.shots.length > 0; i++) {
      r = step(r, [], TICK, mid);
      for (const s of r.dodge!.shots) expect(isFloorBlock(r.map, Math.floor(s.x / B), Math.floor(s.y / B))).toBe(true);
    }
    expect(r.dodge!.shots).toEqual([]);
  });

  it('never aims without a free line to the player', () => {
    const wall = mapWithWalls([[4, 4], [4, 5], [4, 6]]);
    const { log } = play(dodgeRun({ at, map: wall, enemies: [enemyAt(1, at.x + 144, at.y, 'ash_bowman', 99)] }), 8);
    expect(count(log, 'windup')).toBe(0);
  });

  it("the roll's safe window lets the arrow pass through, and it cannot hit afterwards", () => {
    const base = { ...dodgeRun({ at }), dodge: { ...newDodgeState(), shots: [arrow(at.x + 40, at.y, -1, 0)] } };
    const hit = play(base, 10);
    expect(count(hit.log, 'enemy_hit')).toBe(1);
    const rolled = play(base, 10, { 0: [{ t: 'dodge', dx: 1, dy: 0 }] });
    expect(count(rolled.log, 'dodged')).toBe(1);
    expect(count(rolled.log, 'enemy_hit')).toBe(0);
    expect(rolled.run.player.hp).toBe(rolled.run.player.maxHp);
  });

  it('keeps its distance, never leaves the floor, and never aims up close', () => {
    const near = dodgeRun({ at, enemies: [enemyAt(1, at.x + 60, at.y, 'ash_bowman', 99)] });
    let r = near;
    for (let i = 0; i < 30; i++) {
      r = step(r, [], TICK, mid);
      const e = r.enemies[0]!;
      expect(isFloorBlock(r.map, Math.floor(e.x / B), Math.floor(e.y / B))).toBe(true);
    }
    expect(Math.hypot(r.enemies[0]!.x - at.x, r.enemies[0]!.y - at.y)).toBeGreaterThan(60);
    // Cornered right next to the player: no aim, no arrow (weak up close).
    const corner = blockCenter(1, 1);
    const cornered = dodgeRun({ at: { x: corner.x + BOWMAN_CLOSE_PX - 20, y: corner.y }, enemies: [enemyAt(1, corner.x, corner.y, 'ash_bowman', 99)] });
    const c = play(cornered, 30);
    expect(count(c.log, 'windup')).toBe(0);
    expect(count(c.log, 'shot')).toBe(0);
    // Far away it walks in until it is in its range, then stands.
    const far = play(dodgeRun({ at, enemies: [enemyAt(1, at.x + 185, at.y, 'ash_bowman', 99)] }), 3);
    expect(far.run.enemies[0]!.x).toBeLessThan(at.x + 185);
    expect(far.run.enemies[0]!.x - at.x).toBeGreaterThanOrEqual(BOWMAN_KEEP_MIN_PX);
  });

  it('dies like any enemy: xp, its own kill in the Book, and no arrow from a dead bowman', () => {
    const p = blockCenter(5, 5);
    const run = dodgeRun({ at: p, enemies: [enemyAt(1, p.x + 30, p.y, 'ash_bowman', 1)] });
    const { run: end, log } = play(run, 20, { 0: [{ t: 'click_enemy', id: 1 }] });
    expect(end.enemies).toEqual([]);
    expect(end.kills).toEqual({ ash_bowman: 1 });
    expect(end.xpGained).toBe(ENEMIES.ash_bowman.xp);
    expect(count(log, 'shot')).toBe(0);
  });

  it('is deterministic: the same seed, inputs and rng give the same run', () => {
    const go = (seed: number): DungeonRun => {
      const rng = seededRng(seed * 3 + 1);
      let r = newRun({ seed, round: 2, xp: 0, gear: [], potions: 0, dodge: true });
      for (let i = 0; i < 400; i++) {
        const e = r.enemies[i % Math.max(1, r.enemies.length)];
        const inputs: DungeonInput[] = i % 25 === 0 && e ? [{ t: 'click_point', x: e.x, y: e.y }] : i % 40 === 7 ? [{ t: 'dodge' }] : [];
        r = step(r, inputs, TICK, rng);
        if (r.status === 'exit_choice') r = step(r, [{ t: 'choose_exit', choice: 'stay' }], 0, rng);
        if (r.status !== 'active') break;
      }
      return r;
    };
    expect(go(11)).toEqual(go(11));
    expect(go(12)).toEqual(go(12));
    expect(JSON.stringify(go(11))).not.toBe(JSON.stringify(go(12)));
  });
});

describe('L7 saved runs', () => {
  const at = blockCenter(2, 5);

  it('step never changes the run it was given (arrows, beams and aims are copied)', () => {
    let r = dodgeRun({ at, enemies: [enemyAt(1, at.x + 144, at.y, 'ash_bowman', 99), enemyAt(2, at.x, at.y + 96, 'laser_sentinel', 99)] });
    for (let i = 0; i < 30; i++) {
      const before = JSON.stringify(r);
      const next = step(r, [], TICK, mid);
      expect(JSON.stringify(r)).toBe(before);
      r = next;
    }
  });

  it('a run saved before L7 (no dodge field) plays on as before', () => {
    const old = testRun({ at, enemies: [enemyAt(1, at.x + 30, at.y, 'slime', 50)] });
    expect('dodge' in old).toBe(false);
    const { run } = play(old, 30);
    expect(run.dodge).toBeUndefined();
    expect(run.player.hp).toBeLessThan(run.player.maxHp);
  });

  it('a saved run with a ranged enemy but a missing or half dodge state does not break', () => {
    const noState = testRun({ at, enemies: [enemyAt(1, at.x + 144, at.y, 'ash_bowman', 99), enemyAt(2, at.x, at.y + 96, 'laser_sentinel', 99)] });
    const a = play(noState, 40);
    expect(a.run.dodge).toBeDefined();
    expect(count(a.log, 'shot')).toBeGreaterThan(0);
    const half = { ...noState, dodge: { nextId: 1 } } as unknown as DungeonRun;
    expect(() => play(half, 3)).not.toThrow();
  });

  it('a run in flight survives a save and load (JSON) unchanged', () => {
    const run = dodgeRun({ at, enemies: [enemyAt(1, at.x + 144, at.y, 'ash_bowman', 99), enemyAt(2, at.x, at.y + 96, 'laser_sentinel', 99)] });
    const midway = play(run, 9).run;
    expect(midway.dodge!.shots.length + midway.dodge!.beams.length).toBeGreaterThan(0);
    const loaded = JSON.parse(JSON.stringify(midway)) as DungeonRun;
    expect(play(loaded, 30).run).toEqual(play(midway, 30).run);
  });
});

describe('L7 (b) Laser Sentinel', () => {
  // The eye at block (6, 5); the player in its row, 3 blocks to the left.
  const eye = blockCenter(6, 5);
  const at = { x: eye.x - 96, y: eye.y };
  const sentinel = (hp = 99) => enemyAt(1, eye.x, eye.y, 'laser_sentinel', hp);

  it('charges its whole wind-up with a warning line before the beam can hurt', () => {
    const { log, run } = play(dodgeRun({ at, enemies: [sentinel()] }), 14);
    const warn = first(log, 'beam_warn');
    expect(warn).toBeGreaterThan(0);
    expect(first(log, 'windup')).toBe(warn);
    expect(first(log, 'beam_fire') - warn).toBe(ENEMIES.laser_sentinel.windupMs);
    expect(first(log, 'enemy_hit') - warn).toBeGreaterThanOrEqual(ENEMIES.laser_sentinel.windupMs);
    expect(run.lastHitBy).toBe('laser_sentinel');
    // One firing hurts once, however long you stand in it.
    expect(count(log, 'enemy_hit')).toBe(1);
  });

  it("with 'slower telegraphs' the warning lasts longer", () => {
    const { log } = play(dodgeRun({ at, enemies: [sentinel()] }, true), 20);
    expect(first(log, 'beam_fire') - first(log, 'beam_warn')).toBeGreaterThanOrEqual(ENEMIES.laser_sentinel.windupMs * TELEGRAPH_SLOW_MULT);
  });

  it('the beam lies along its row or column, towards the player, and stops at the wall', () => {
    const a = play(dodgeRun({ at, enemies: [sentinel()] }), 2).run.dodge!.beams[0]!;
    expect(a.y1).toBe(a.y2);
    expect(a.x2).toBeLessThan(a.x1);
    expect(a.x2).toBeGreaterThanOrEqual(B); // the room's left wall is block 0
    // The player mostly below: the column, even when a little to the side.
    const below = play(dodgeRun({ at: { x: eye.x - 20, y: eye.y + 96 }, enemies: [sentinel()] }), 2).run.dodge!.beams[0]!;
    expect(below.x1).toBe(below.x2);
    expect(below.y2).toBeGreaterThan(below.y1);
    // A wall block in the row cuts the line there: the player stands between that wall (block 2) and the eye.
    const cut = play(dodgeRun({ at: blockCenter(4, 5), map: mapWithWalls([[2, 5]]), enemies: [sentinel()] }), 2).run.dodge!.beams[0]!;
    expect(cut.y1).toBe(cut.y2);
    expect(cut.x2).toBeGreaterThanOrEqual(3 * B);
    expect(cut.x2).toBeLessThan(blockCenter(4, 5).x);
  });

  it('standing beside the line is safe; stepping out during the warning dodges it', () => {
    const beside = play(dodgeRun({ at: { x: at.x, y: at.y + 24 }, enemies: [sentinel()] }), 30);
    expect(count(beside.log, 'beam_fire')).toBeGreaterThan(0);
    expect(count(beside.log, 'enemy_hit')).toBe(0);
    const run = dodgeRun({ at, enemies: [sentinel()] });
    const warn = first(play(run, 14).log, 'beam_warn');
    const out = play(run, 14, { [warn]: [{ t: 'click_point', x: at.x, y: at.y + 40 }] });
    expect(count(out.log, 'beam_fire')).toBe(1);
    expect(count(out.log, 'enemy_hit')).toBe(0);
  });

  it("the roll's safe window negates the beam", () => {
    const run = dodgeRun({ at, enemies: [sentinel()] });
    const fire = first(play(run, 14).log, 'beam_fire');
    // Roll along the line (still in it) right as it fires: safe; the same firing cannot hurt afterwards.
    const rolled = play(run, 16, { [fire - TICK]: [{ t: 'dodge', dx: -1, dy: 0 }] });
    expect(count(rolled.log, 'dodged')).toBe(1);
    expect(count(rolled.log, 'enemy_hit')).toBe(0);
  });

  it('never moves, and killing it cuts the beam', () => {
    const p = { x: eye.x - 36, y: eye.y };
    const still = play(dodgeRun({ at, enemies: [sentinel()] }), 40).run.enemies[0]!;
    expect([still.x, still.y]).toEqual([eye.x, eye.y]);
    const run = dodgeRun({ at: p, enemies: [sentinel(1)] });
    const warn = first(play(run, 5).log, 'beam_warn');
    const { log, run: end } = play(run, 20, { [warn]: [{ t: 'click_enemy', id: 1 }] });
    expect(end.enemies).toEqual([]);
    expect(log.some((x) => x.e.t === 'beam_end' && x.e.cut)).toBe(true);
    expect(count(log, 'beam_fire')).toBe(0);
    expect(count(log, 'enemy_hit')).toBe(0);
    expect(end.dodge!.beams).toEqual([]);
  });

  it('does not charge at a player it cannot see', () => {
    const wall = mapWithWalls([[4, 4], [4, 5], [4, 6]]);
    const { log } = play(dodgeRun({ at: { x: blockCenter(2, 5).x, y: eye.y }, map: wall, enemies: [sentinel()] }), 20);
    expect(count(log, 'beam_warn')).toBe(0);
  });

  it('fires again only after its rest', () => {
    const { log } = play(dodgeRun({ at: { x: at.x, y: at.y + 24 }, enemies: [sentinel()] }), 80);
    const warns = log.filter((x) => x.e.t === 'beam_warn').map((x) => x.at);
    expect(warns.length).toBeGreaterThanOrEqual(2);
    expect(warns[1]! - warns[0]!).toBeGreaterThanOrEqual(ENEMIES.laser_sentinel.windupMs + BEAM_FIRE_MS + ENEMIES.laser_sentinel.attackEveryMs);
  });
});

describe('L7 (c) laser room', () => {
  const t = LASER_ROOMS[0]!;
  // The open test room is blocks 1..10; the laser room fills it.
  const room = { x: 1, y: 1, w: 10, h: 10 };
  const withRoom = (at: { x: number; y: number }, slow = false): DungeonRun => ({ ...testRun({ at }), dodge: { ...newDodgeState(slow), emitters: laserRoomEmitters(t, room) } });

  it('is data: 2 to 3 beams along rows, staggered, with a safe lane no beam reaches', () => {
    expect(t).toBeDefined();
    const ems = laserRoomEmitters(t, room);
    expect(ems.length).toBeGreaterThanOrEqual(2);
    expect(ems.length).toBeLessThanOrEqual(3);
    expect(new Set(ems.map((e) => e.offsetMs)).size).toBe(ems.length);
    for (const e of ems) {
      expect(e.y1).toBe(e.y2);
      expect(e.x2).toBeLessThanOrEqual((room.x + room.w - t.safeLane) * B);
      expect(e.warnMs + e.fireMs).toBeLessThan(e.periodMs);
      expect(e.warnMs).toBeGreaterThanOrEqual(800);
    }
    // A small room gets fewer beams, never one outside it.
    for (const e of laserRoomEmitters(t, { x: 3, y: 3, w: 5, h: 4 })) expect(e.y1).toBeLessThan((3 + 4) * B);
  });

  it('every beam warns its whole warning time before it burns, on a steady beat', () => {
    const { log } = play(withRoom(blockCenter(10, 5)), 100);
    const warns = log.filter((x) => x.e.t === 'beam_warn');
    expect(warns.length).toBeGreaterThanOrEqual(6);
    for (const w of warns) {
      if (w.e.t !== 'beam_warn') continue;
      const id = w.e.id;
      const fire = log.find((x) => x.e.t === 'beam_fire' && x.e.id === id);
      if (fire) expect(fire.at - w.at).toBe(t.warnMs);
    }
    const mine = warns.filter((w) => w.e.t === 'beam_warn' && w.e.ownerId === -1).map((w) => w.at);
    expect(mine[1]! - mine[0]!).toBe(t.periodMs);
  });

  it('the safe lane and the rows between the beams never hurt; a beam row does', () => {
    const lane = play(withRoom(blockCenter(10, 2)), 120);
    expect(count(lane.log, 'beam_fire')).toBeGreaterThan(3);
    expect(count(lane.log, 'enemy_hit')).toBe(0);
    const between = play(withRoom(blockCenter(4, 3)), 120);
    expect(count(between.log, 'enemy_hit')).toBe(0);
    const inBeam = play({ ...withRoom(blockCenter(4, 2)), player: { ...withRoom(blockCenter(4, 2)).player, hp: 999, maxHp: 999 } }, 120);
    expect(count(inBeam.log, 'enemy_hit')).toBeGreaterThan(1);
    expect(inBeam.run.lastHitBy).toBe('laser');
    const hit = first(inBeam.log, 'enemy_hit');
    expect(hit - first(inBeam.log, 'beam_warn')).toBeGreaterThanOrEqual(t.warnMs);
  });

  it('never burns all beams at once (there is always a row to stand in)', () => {
    let r = withRoom(blockCenter(10, 5));
    for (let i = 0; i < 150; i++) {
      r = step(r, [], TICK, mid);
      const burning = r.dodge!.beams.filter((b) => r.timeMs >= b.fireAt).length;
      expect(burning).toBeLessThan(r.dodge!.emitters.length);
    }
  });

  it('the eyes sleep while the player is far away', () => {
    const far = { ...testRun({ at: blockCenter(2, 2), map: openMap(30, 30) }), dodge: { ...newDodgeState(), emitters: laserRoomEmitters(t, { x: 18, y: 18, w: 8, h: 8 }) } };
    expect(count(play(far, 60).log, 'beam_warn')).toBe(0);
  });

  it('a floor gets at most one laser room: in a plain room, not the spawn room, its lines stop at walls and props', () => {
    let withEyes = 0;
    for (let seed = 1; seed <= 40; seed++) {
      for (const n of [1, 2, 3]) {
        const plan = generateFloor(seed, n, 2);
        const { emitters } = applyDodge(plan, seed, n);
        if (emitters.length === 0) continue;
        withEyes++;
        const grid = dungeonNavGrid(plan.map);
        const rooms = plan.map.rooms.filter((r) => emitters.every((e) => e.y1 > r.y * B && e.y1 < (r.y + r.h) * B && e.x1 >= r.x * B && e.x2 <= (r.x + r.w) * B));
        expect(rooms.length).toBeGreaterThanOrEqual(1);
        expect(rooms).not.toContain(plan.map.rooms[0]);
        for (const e of emitters) {
          const end = rayEnd(grid, { x: e.x1 + 1, y: e.y1 }, 1, 0, 400);
          expect(e.x2).toBeLessThanOrEqual(end.x + 1e-6);
          expect(e.x2 - e.x1).toBeGreaterThanOrEqual(2 * B);
        }
      }
    }
    expect(withEyes).toBeGreaterThan(10);
  });
});
