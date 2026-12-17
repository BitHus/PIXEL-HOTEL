// C5 CRYPT RUNE GATE (runeGate.ts): rune keys in the rooms of every floor with a way deeper; the stairs down stay sealed until all are
// taken (walk over one); leaving is never sealed; never unsolvable; only life runs started with runes.
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { CRYPT_LIFE_ENABLED, DUNGEON_BLOCK, RUNE_GATE_ENABLED, RUNE_KEYS_PER_FLOOR, RUNE_PICK_PX, RUNE_SPAWN_SAFE_BLOCKS } from '../config.ts';
import { findPath } from '../nav.ts';
import { createNewPlayer } from '../newPlayer.ts';
import { seededRng } from '../rng.ts';
import { startRun } from './bank.ts';
import { dungeonNavGrid } from './grid.ts';
import { newRun, type DungeonRun, type RunEvent } from './run.ts';
import { floorRunes, runeLabel, runesSealed } from './runeGate.ts';
import { exitChoices, step } from './step.ts';
import { trapCells } from './traps.ts';

const U = DUNGEON_BLOCK;
const life = (seed: number, runes = true): DungeonRun => newRun({ seed, round: 2, xp: 0, gear: [], potions: 0, life: true, ...(runes ? { runes: true } : {}) });
const deeper = (r: DungeonRun): DungeonRun => step({ ...r, status: 'exit_choice' }, [{ t: 'choose_exit', choice: 'deeper' }], 0, seededRng(1));
/** Every key taken (as if walked over), stairs open. */
const allTaken = (r: DungeonRun): DungeonRun => (r.runes ? { ...r, runes: { ...r.runes, items: [], got: r.runes.need } } : r);

function checkRun(r: DungeonRun): void {
  const s = r.runes!;
  const map = r.map;
  expect(s.floor).toBe(r.floor);
  if (r.floor >= r.maxFloors) {
    expect(s.need).toBe(0); // the last floor has no gate
    return;
  }
  expect(s.need).toBe(s.items.length);
  expect(s.need).toBeLessThanOrEqual(RUNE_KEYS_PER_FLOOR);
  const spawn = { c: Math.floor(map.spawn.x / U), r: Math.floor(map.spawn.y / U) };
  const blocked = new Set<string>([
    ...(map.decor ?? []).map((d) => `${d.c},${d.r}`),
    ...r.chests.map((c) => `${Math.floor(c.x / U)},${Math.floor(c.y / U)}`),
    ...r.enemies.map((e) => `${Math.floor(e.x / U)},${Math.floor(e.y / U)}`),
    ...(r.smash?.items ?? []).map((b) => `${Math.floor(b.x / U)},${Math.floor(b.y / U)}`),
    ...(r.traps?.items ?? []).flatMap((t) => [`${t.c},${t.r}`, ...trapCells(t).map((x) => `${x.c},${x.r}`)]),
  ]);
  if (r.shrine?.floor === r.floor) blocked.add(`${Math.floor(r.shrine.x / U)},${Math.floor(r.shrine.y / U)}`);
  const rooms = new Set<number>();
  const grid = dungeonNavGrid(map);
  for (const k of s.items) {
    const c = Math.floor(k.x / U);
    const row = Math.floor(k.y / U);
    expect(map.blocks[row * map.cols + c]).toBe('floor');
    expect(blocked.has(`${c},${row}`)).toBe(false);
    expect(Math.max(Math.abs(c - spawn.c), Math.abs(row - spawn.r))).toBeGreaterThanOrEqual(RUNE_SPAWN_SAFE_BLOCKS);
    expect(Math.max(Math.abs(c - map.exit.c), Math.abs(row - map.exit.r))).toBeGreaterThan(1);
    const room = map.rooms.findIndex((rc) => c >= rc.x && c < rc.x + rc.w && row >= rc.y && row < rc.y + rc.h);
    expect(room).toBeGreaterThan(0); // a main room, never the spawn room
    expect(map.roomInfo?.[room]?.theme).not.toBe('arena');
    rooms.add(room);
    expect(findPath(grid, map.spawn, k)).not.toBeNull(); // never unsolvable
  }
  expect(rooms.size).toBe(s.items.length); // one key per room
}

describe('C5 rune gate: placement', () => {
  it('only a life run started with runes has them', () => {
    expect(newRun({ seed: 3, round: 2, xp: 0, gear: [], potions: 0 }).runes).toBeUndefined();
    expect(life(3, false).runes).toBeUndefined();
    expect(life(3).runes?.need).toBe(RUNE_KEYS_PER_FLOOR);
  });

  it('a real crypt run (startRun) gets runes exactly when the switch is on', () => {
    const { run } = startRun(createNewPlayer(undefined, 0), 7, 1000, 2);
    expect(run.runes !== undefined).toBe(CRYPT_LIFE_ENABLED && RUNE_GATE_ENABLED);
  });

  it('is deterministic and never moves the layout (enemies, chests, breakables, shrine, traps as without runes)', () => {
    for (const seed of [4, 77, 1234]) {
      const a = life(seed);
      const b = life(seed, false);
      expect(a.runes).toEqual(life(seed).runes);
      expect(a.enemies).toEqual(b.enemies);
      expect(a.chests).toEqual(b.chests);
      expect(a.smash).toEqual(b.smash);
      expect(a.shrine).toEqual(b.shrine);
      expect(a.traps).toEqual(b.traps);
    }
  });

  it('every floor: keys on free, reachable floor blocks, one per main room, off everything; the last floor has none', () => {
    let full = 0;
    for (let seed = 1; seed <= 40; seed++) {
      let r = life(seed);
      checkRun(r);
      if (r.runes!.need === RUNE_KEYS_PER_FLOOR) full++;
      while (r.floor < r.maxFloors) {
        r = deeper(allTaken(r));
        checkRun(r);
      }
    }
    expect(full).toBeGreaterThanOrEqual(38); // nearly every floor 1 holds all three
  });

  it('property: placement holds for any seed', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 2 ** 30 }), (seed) => {
        const r = life(seed);
        checkRun(r);
        checkRun(deeper(allTaken(r)));
        return true;
      }),
      { numRuns: 30 },
    );
  });

  it('a floor at or past the last has no gate', () => {
    const r = life(9);
    const plan = { map: r.map, enemies: r.enemies, chests: r.chests, rocks: r.rocks };
    expect(floorRunes(9, 3, 3, plan, {}).need).toBe(0);
    expect(runeLabel({ runes: floorRunes(9, 3, 3, plan, {}), floor: 3 })).toBe('');
  });
});

describe('C5 rune gate: the seal', () => {
  it('sealed stairs offer leave and stay, never deeper; a deeper answer does nothing', () => {
    const r = { ...life(11), status: 'exit_choice' as const };
    expect(runesSealed(r)).toBe(true);
    expect(exitChoices(r)).toEqual(['leave', 'stay']);
    const d = step(r, [{ t: 'choose_exit', choice: 'deeper' }], 0, seededRng(1));
    expect(d.floor).toBe(1);
    expect(d.status).toBe('exit_choice');
    // Leaving is never sealed.
    const out = step(r, [{ t: 'choose_exit', choice: 'leave' }], 0, seededRng(1));
    expect(out.status).toBe('left');
  });

  it('walking over each key takes it (events), the last opens the stairs; the next floor has its own keys', () => {
    let r = life(12);
    const need = r.runes!.need;
    expect(runeLabel(r)).toBe(`runes 0/${need}`);
    const events: RunEvent[] = [];
    for (const k of [...r.runes!.items]) {
      // Stand just within reach of the key; one tick takes it.
      r = { ...r, enemies: [], player: { ...r.player, x: k.x + RUNE_PICK_PX - 1, y: k.y, path: [] } };
      r = step(r, [], 100, seededRng(2));
      events.push(...r.events);
    }
    expect(events.filter((e) => e.t === 'rune').map((e) => (e.t === 'rune' ? e.got : 0))).toEqual(Array.from({ length: need }, (_, i) => i + 1));
    expect(events.filter((e) => e.t === 'runes_done')).toHaveLength(1);
    expect(runesSealed(r)).toBe(false);
    expect(runeLabel(r)).toBe(`runes ${need}/${need}`);
    expect(exitChoices({ ...r, status: 'exit_choice' })).toEqual(['deeper', 'leave', 'stay']);
    const d = deeper(r);
    expect(d.floor).toBe(2);
    expect(d.runes?.floor).toBe(2);
    expect(d.runes?.got).toBe(0);
    expect(runesSealed(d)).toBe(true);
  });

  it('a key just out of reach stays; the run before the step keeps its own keys', () => {
    const r0 = life(13);
    const k = r0.runes!.items[0]!;
    const far = { ...r0, enemies: [], player: { ...r0.player, x: k.x + RUNE_PICK_PX + 2, y: k.y, path: [] } };
    expect(step(far, [], 100, seededRng(2)).runes?.got).toBe(0);
    const near = { ...far, player: { ...far.player, x: k.x } };
    const after = step(near, [], 100, seededRng(2));
    expect(after.runes?.got).toBe(1);
    expect(near.runes?.got).toBe(0);
    expect(near.runes?.items).toHaveLength(r0.runes!.need);
  });

  it('a run without runes (old saves, the mine) is never sealed', () => {
    const r = { ...life(14, false), status: 'exit_choice' as const };
    expect(runesSealed(r)).toBe(false);
    expect(exitChoices(r)).toEqual(['deeper', 'leave', 'stay']);
  });
});
