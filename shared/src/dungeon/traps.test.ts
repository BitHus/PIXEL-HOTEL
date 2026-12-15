// D17 CRYPT 3 (traps.ts): spike plates and dart walls that blink before they fire; never in the spawn room or the arena, never
// unavoidable, only in life runs.
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  DODGE_SAFE_MS,
  DUNGEON_BLOCK,
  DUNGEON_TICK_MS,
  PLAYER_DUNGEON_SPEED,
  TRAP_DART_HIT_PX,
  TRAP_DART_MAX_BLOCKS,
  TRAP_DART_MIN_BLOCKS,
  TRAP_EXIT_SAFE_BLOCKS,
  TRAP_PERIOD_MS,
  TRAP_SPAWN_SAFE_BLOCKS,
  TRAP_SPIKE_DAMAGE,
  TRAP_WARN_MS,
} from '../config.ts';
import { seededRng } from '../rng.ts';
import { applySmash } from './cryptLife.ts';
import { generateFloor } from './generate.ts';
import { blockCenter } from './grid.ts';
import { newRun, type DungeonInput, type DungeonRun, type RunEvent } from './run.ts';
import { floorShrine } from './shrine.ts';
import { step } from './step.ts';
import { testRun } from './testRun.ts';
import { dartLine, floorTraps, trapCells, trapFiresIn, trapLook, trapReaches, type Trap, type TrapState } from './traps.ts';

const U = DUNGEON_BLOCK;
const life = (seed: number, traps?: boolean): DungeonRun => newRun({ seed, round: 2, xp: 0, gear: [], potions: 0, life: true, ...(traps === false ? { traps: false } : {}) });

/** A floor's plan with its breakables and shrine, and its traps (as newRun / deeper make them). */
function floorOf(seed: number, floor: number) {
  const plan0 = generateFloor(seed, floor, 2);
  const s = applySmash(plan0, seed, floor);
  const shrine = floorShrine(seed, floor, s.plan, s.smash, []) ?? undefined;
  return { plan: s.plan, smash: s.smash, shrine, traps: floorTraps(seed, floor, s.plan, s.smash, shrine) };
}

function checkFloor(seed: number, floor: number): void {
  const { plan, smash, shrine, traps } = floorOf(seed, floor);
  const map = plan.map;
  const isFloor = (c: number, r: number) => c >= 0 && r >= 0 && c < map.cols && r < map.rows && map.blocks[r * map.cols + c] === 'floor';
  const inRect = (c: number, r: number, rc: { x: number; y: number; w: number; h: number }) => c >= rc.x && c < rc.x + rc.w && r >= rc.y && r < rc.y + rc.h;
  const spawn = { c: Math.floor(map.spawn.x / U), r: Math.floor(map.spawn.y / U) };
  const arena = map.rooms.filter((_, i) => map.roomInfo?.[i]?.theme === 'arena');
  const king = plan.enemies.find((e) => e.kind === 'bone_king');
  const blocked = new Set<string>([...(map.decor ?? []).map((d) => `${d.c},${d.r}`), ...plan.chests.map((c) => `${Math.floor(c.x / U)},${Math.floor(c.y / U)}`), ...smash.items.map((b) => `${Math.floor(b.x / U)},${Math.floor(b.y / U)}`)]);
  if (shrine) blocked.add(`${Math.floor(shrine.x / U)},${Math.floor(shrine.y / U)}`);
  for (const t of traps.items) {
    for (const x of trapCells(t)) {
      expect(isFloor(x.c, x.r)).toBe(true);
      expect(inRect(x.c, x.r, map.rooms[0]!)).toBe(false); // never the spawn room
      for (const rc of arena) expect(inRect(x.c, x.r, rc)).toBe(false); // never the arena
      if (king) expect(Math.hypot(x.c * U - king.x, x.r * U - king.y)).toBeGreaterThan(U); // never at the king
      expect(Math.max(Math.abs(x.c - spawn.c), Math.abs(x.r - spawn.r))).toBeGreaterThanOrEqual(TRAP_SPAWN_SAFE_BLOCKS);
      expect(Math.max(Math.abs(x.c - map.exit.c), Math.abs(x.r - map.exit.r))).toBeGreaterThan(TRAP_EXIT_SAFE_BLOCKS);
      expect(blocked.has(`${x.c},${x.r}`)).toBe(false);
    }
    if (t.kind === 'darts') {
      expect(map.blocks[t.r * map.cols + t.c]).toBe('wall');
      expect(t.len).toBeGreaterThanOrEqual(TRAP_DART_MIN_BLOCKS);
      expect(t.len).toBeLessThanOrEqual(TRAP_DART_MAX_BLOCKS);
      // One step aside from every block of the line is free floor.
      for (const x of trapCells(t)) expect(isFloor(x.c + (t.dr ?? 0), x.r + (t.dc ?? 0)) || isFloor(x.c - (t.dr ?? 0), x.r - (t.dc ?? 0))).toBe(true);
    }
    expect(t.offsetMs % DUNGEON_TICK_MS).toBe(0);
  }
}

describe('D17 traps: placement', () => {
  it('only a life run started with the switch has traps; floors get them as they come', () => {
    expect(newRun({ seed: 3, round: 2, xp: 0, gear: [], potions: 0 }).traps).toBeUndefined();
    expect(life(3, false).traps).toBeUndefined();
    let n = 0;
    for (let seed = 1; seed <= 20; seed++) n += life(seed).traps?.items.length ?? 0;
    expect(n).toBeGreaterThan(20); // most floors get both kinds
  });

  it('is deterministic and never moves the layout (enemies, chests, breakables, shrine as without traps)', () => {
    for (const seed of [4, 77, 1234]) {
      const a = life(seed);
      const b = life(seed, false);
      expect(a.traps).toEqual(life(seed).traps);
      expect(a.enemies).toEqual(b.enemies);
      expect(a.chests).toEqual(b.chests);
      expect(a.smash).toEqual(b.smash);
      expect(a.shrine).toEqual(b.shrine);
    }
  });

  it('never in the spawn room, the arena, at the exit, a chest, a prop, a breakable or the shrine; darts always leave a step aside', () => {
    for (let seed = 1; seed <= 40; seed++) for (const floor of [1, 2, 3]) checkFloor(seed, floor);
  });

  it('property: the placement rules hold for any seed', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 2 ** 30 }), fc.integer({ min: 1, max: 3 }), (seed, floor) => {
        checkFloor(seed, floor);
        return true;
      }),
      { numRuns: 40 },
    );
  });

  it('going deeper gives the next floor its own traps', () => {
    let r = life(5);
    r = { ...r, status: 'exit_choice' };
    r = step(r, [{ t: 'choose_exit', choice: 'deeper' }], 0, seededRng(1));
    expect(r.floor).toBe(2);
    expect(r.traps?.floor).toBe(2);
  });
});

describe('D17 traps: the warning and the firing', () => {
  const plate: Trap = { id: 1, kind: 'spikes', c: 5, r: 5, offsetMs: 0 };
  const dart: Trap = { id: 2, kind: 'darts', c: 0, r: 6, dc: 1, dr: 0, len: 6, offsetMs: 1000 };
  const with_ = (traps: Trap[], at: { x: number; y: number }): DungeonRun => {
    const r = testRun({ at });
    return { ...r, traps: { floor: 1, items: traps } satisfies TrapState };
  };
  function play(r0: DungeonRun, ms: number, inputs: DungeonInput[] = []): { r: DungeonRun; ev: RunEvent[] } {
    const rng = seededRng(1);
    let r = step(r0, inputs, 0, rng);
    const ev: RunEvent[] = [...r.events];
    for (let t = 0; t < ms; t += 100) {
      r = step(r, [], 100, rng);
      ev.push(...r.events);
    }
    return { r, ev };
  }

  it('it blinks TRAP_WARN_MS before it fires, once a period, at whole ticks', () => {
    expect(trapLook(plate, TRAP_PERIOD_MS - TRAP_WARN_MS - 1)).toBe('idle');
    expect(trapLook(plate, TRAP_PERIOD_MS - TRAP_WARN_MS)).toBe('warn');
    expect(trapLook(plate, TRAP_PERIOD_MS)).toBe('up');
    expect(trapFiresIn(plate, TRAP_PERIOD_MS - 100, TRAP_PERIOD_MS)).toBe(TRAP_PERIOD_MS);
    expect(trapFiresIn(plate, TRAP_PERIOD_MS, TRAP_PERIOD_MS + 100)).toBeNull();
    let fires = 0;
    for (let t = 100; t <= TRAP_PERIOD_MS * 5; t += 100) if (trapFiresIn(dart, t - 100, t) !== null) fires++;
    expect(fires).toBe(5);
  });

  it('a plate hurts the player standing on it when it springs; next to it is safe', () => {
    const on = play(with_([plate], blockCenter(5, 5)), TRAP_PERIOD_MS);
    expect(on.ev).toContainEqual({ t: 'trap_fire', id: 1, kind: 'spikes', hit: true });
    expect(on.ev.filter((e) => e.t === 'enemy_hit').map((e) => (e.t === 'enemy_hit' ? e.damage : 0))).toEqual([TRAP_SPIKE_DAMAGE]);
    expect(on.r.lastHitBy).toBe('spike_trap');
    const off = play(with_([plate], blockCenter(6, 5)), TRAP_PERIOD_MS);
    expect(off.ev).toContainEqual({ t: 'trap_fire', id: 1, kind: 'spikes', hit: false });
    expect(off.ev.some((e) => e.t === 'enemy_hit')).toBe(false);
  });

  it('stepping off when it starts to blink is always in time', () => {
    const r0 = with_([plate], blockCenter(5, 5));
    const rng = seededRng(2);
    let r = r0;
    while (trapLook(plate, r.timeMs) !== 'warn') r = step(r, [], 100, rng);
    const { ev } = play(r, TRAP_WARN_MS + 200, [{ t: 'click_point', x: blockCenter(5, 6).x, y: blockCenter(5, 6).y }]);
    expect(ev.some((e) => e.t === 'enemy_hit')).toBe(false);
  });

  it('a roll through the moment it fires is safe (dodged), even when the roll stays on the plate', () => {
    // A plate by the west wall, a roll into the wall: the player stays on it, only the roll's safe window saves it.
    const wallPlate: Trap = { ...plate, c: 1 };
    let r = with_([wallPlate], blockCenter(1, 5));
    const rng = seededRng(2);
    while (r.timeMs < TRAP_PERIOD_MS - DODGE_SAFE_MS + 50) r = step(r, [], 100, rng);
    const { r: after, ev } = play(r, 300, [{ t: 'dodge', dx: -1, dy: 0 }]);
    expect(Math.floor(after.player.x / U)).toBe(1);
    expect(ev).toContainEqual({ t: 'trap_fire', id: 1, kind: 'spikes', hit: false });
    expect(ev.some((e) => e.t === 'dodged')).toBe(true);
    expect(ev.some((e) => e.t === 'enemy_hit')).toBe(false);
  });

  it('a dart hits along its line; one block aside is safe', () => {
    const line = dartLine(dart);
    expect(line.y1).toBe(line.y2);
    expect(trapReaches(dart, blockCenter(3, 6))).toBe(true);
    expect(trapReaches(dart, blockCenter(3, 7))).toBe(false);
    expect(trapReaches(dart, blockCenter(8, 6))).toBe(false); // past its last block
    const hit = play(with_([dart], blockCenter(3, 6)), TRAP_PERIOD_MS);
    expect(hit.ev.some((e) => e.t === 'trap_fire' && e.hit)).toBe(true);
    expect(hit.r.lastHitBy).toBe('dart_trap');
  });

  it('never unavoidable by the numbers: one block can be walked in the warning, a dart misses one block aside, there is a quiet gap', () => {
    expect((PLAYER_DUNGEON_SPEED * TRAP_WARN_MS) / 1000).toBeGreaterThanOrEqual(U);
    expect(TRAP_DART_HIT_PX).toBeLessThan(U / 2);
    expect(TRAP_PERIOD_MS - TRAP_WARN_MS).toBeGreaterThan((2 * U * 1000) / PLAYER_DUNGEON_SPEED);
  });

  it('traps of another floor never fire', () => {
    const r = { ...with_([plate], blockCenter(5, 5)), traps: { floor: 2, items: [plate] } };
    const { ev } = play(r, TRAP_PERIOD_MS);
    expect(ev.some((e) => e.t === 'trap_fire')).toBe(false);
  });
});
