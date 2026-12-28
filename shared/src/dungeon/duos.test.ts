// SET PAIRS (26 Dec): the packs of a crypt run are pairs that cover each other; the same foes, only placed on purpose.
import { describe, expect, it } from 'vitest';
import { BELL_DUO_RING_MS, CRYPT_SPAWN_SAFE_BLOCKS, DUNGEON_BLOCK, FOE_DUOS, PACK_MAX, PACK_MAX_FLOOR1, type DuoId } from '../config.ts';
import { createNewPlayer } from '../newPlayer.ts';
import { seededRng } from '../rng.ts';
import { startRun } from './bank.ts';
import { fixedEnemy } from './cryptFight.ts';
import { blockAt } from './grid.ts';
import { shootsFromAfar } from './ranged.ts';
import { newRun, type DungeonInput, type DungeonRun, type RunEvent } from './run.ts';
import { step } from './step.ts';
import { enemyAt, openMap, testRun } from './testRun.ts';

const LIVE = { round: 2 as const, xp: 0, gear: [], potions: 0, dodge: true, mobs: true, life: true, elders: true, fight2: true, foeMoves: true, mobs2: true, library: true };
/** The run on `floor`, straight down the stairs. */
function runOn(seed: number, floor: number, duos: boolean): DungeonRun {
  let r = newRun({ seed, ...LIVE, duos });
  while (r.floor < floor) r = step({ ...r, status: 'exit_choice' }, [{ t: 'choose_exit', choice: 'deeper' }], 0, seededRng(1));
  return r;
}
const bag = (r: DungeonRun): string[] => r.enemies.map((e) => `${e.id}:${e.kind}:${e.hp}:${e.elder ?? ''}`).sort();
const kindsOf = (r: DungeonRun, ids: readonly number[]) => ids.map((id) => r.enemies.find((e) => e.id === id)!.kind);

describe('pairUp: the placement', () => {
  it('moves, never adds or changes; every pair is a real pair in one room; deterministic', () => {
    const seen: Partial<Record<DuoId, number>> = {};
    let pairs = 0;
    let none = 0;
    for (const floor of [1, 2, 3]) {
      let withPair = 0;
      let alone = 0;
      let trios = 0;
      for (let seed = 1; seed <= 25; seed++) {
        const was = runOn(seed, floor, false);
        const r = runOn(seed, floor, true);
        expect(runOn(seed, floor, true)).toEqual(r);
        expect(bag(r)).toEqual(bag(was));
        expect(r.packs!.flatMap((p) => p.ids).length).toBeLessThanOrEqual(was.packs!.flatMap((p) => p.ids).length);
        for (const e of was.enemies.filter(fixedEnemy)) expect(r.enemies.find((x) => x.id === e.id)).toEqual(e);
        const cells = r.enemies.map((e) => `${blockAt(e).c},${blockAt(e).r}`);
        expect(new Set(cells).size).toBe(cells.length);
        const spawn = blockAt(r.map.spawn);
        const inPack = new Set<number>();
        for (const p of r.packs!) {
          const rc = r.map.rooms[p.room]!;
          expect(p.ids.length).toBeGreaterThanOrEqual(2);
          expect(p.ids.length).toBeLessThanOrEqual(floor === 1 ? PACK_MAX_FLOOR1 : PACK_MAX);
          for (const id of p.ids) {
            expect(inPack.has(id)).toBe(false);
            inPack.add(id);
            const c = blockAt(r.enemies.find((e) => e.id === id)!);
            expect(c.c >= rc.x && c.c < rc.x + rc.w && c.r >= rc.y && c.r < rc.y + rc.h).toBe(true);
            expect(r.map.blocks[c.r * r.map.cols + c.c]).toBe('floor');
            expect(Math.max(Math.abs(c.c - spawn.c), Math.abs(c.r - spawn.r))).toBeGreaterThanOrEqual(CRYPT_SPAWN_SAFE_BLOCKS);
          }
          const kinds = kindsOf(r, p.ids);
          if (!p.duo) expect(p.ids.length).toBe(3); // no chance pairs
          if (p.duo) expect(new Set(kinds.filter((k) => p.bell === undefined || k !== 'bell_keeper')).size).toBeLessThanOrEqual(2);
          expect(kinds.filter(shootsFromAfar).length, `seed ${seed} floor ${floor}: ${kinds.join()}`).toBeLessThanOrEqual(1);
          if (!p.duo) continue;
          pairs++;
          seen[p.duo] = (seen[p.duo] ?? 0) + 1;
          const def = FOE_DUOS.find((d) => d.id === p.duo)!;
          expect(floor).toBeGreaterThanOrEqual(def.from);
          expect(def.front).toContain(kinds[0]);
          expect(def.back).toContain(kinds[1]);
          expect(p.bell).toBe(p.duo === 'bell' ? p.ids[1] : undefined);
        }
        const n = r.packs!.filter((p) => p.duo).length;
        expect(n).toBeLessThanOrEqual(2);
        if (n > 0) withPair++;
        if (n === 0) none++;
        trios += r.packs!.filter((p) => !p.duo).length;
        alone += r.enemies.filter((e) => !fixedEnemy(e) && !r.packs!.some((p) => p.ids.includes(e.id))).length;
      }
      expect(withPair).toBeGreaterThanOrEqual(12);
      expect(alone / 25).toBeGreaterThan(1); // most floors have loners
      expect(trios > 0).toBe(floor > 1);
    }
    for (const d of FOE_DUOS) expect(seen[d.id] ?? 0, d.id).toBeGreaterThan(0);
    expect(none).toBeGreaterThan(0);
    expect(pairs).toBeGreaterThan(45);
  });

  it('nobody stands loose in a room that sleeps, and a sentinel or a ram keeps a real room', () => {
    for (const floor of [1, 2]) {
      for (let seed = 1; seed <= 25; seed++) {
        const r = runOn(seed, floor, true);
        const packed = new Set(r.packs!.flatMap((p) => p.ids));
        for (const e of r.enemies.filter((x) => !fixedEnemy(x))) {
          const c = blockAt(e);
          const room = r.map.rooms.findIndex((rc) => c.c >= rc.x && c.c < rc.x + rc.w && c.r >= rc.y && c.r < rc.y + rc.h);
          if (!packed.has(e.id)) expect(r.packs!.some((p) => p.room === room)).toBe(false);
          if (e.kind === 'tomb_ram' || e.kind === 'laser_sentinel') expect(room).toBeGreaterThanOrEqual(0);
        }
      }
    }
  });

  it('a new crypt run has them; a run without the switch (an older saved run) never gets them, on no floor', () => {
    expect(startRun(createNewPlayer(), 5, 1).run.duos).toBe(true);
    const old = runOn(5, 2, false);
    expect(old.duos).toBeUndefined();
    expect(old.packs!.some((p) => p.duo || p.bell !== undefined)).toBe(false);
  });
});

describe('the bell pair: only the bell or a blow wakes the sleepers', () => {
  const U = DUNGEON_BLOCK;
  const room = (o: Partial<DungeonRun> = {}): DungeonRun => {
    const map = { ...openMap(20, 12), rooms: [{ x: 1, y: 1, w: 5, h: 10 }, { x: 6, y: 1, w: 8, h: 10 }] };
    const run = testRun({ map, at: { x: 7.5 * U, y: 5.5 * U }, enemies: [enemyAt(1, 9.5 * U, 7.5 * U, 'skeleton'), enemyAt(2, 11.5 * U, 5.5 * U, 'bell_keeper'), enemyAt(3, 9.5 * U, 3.5 * U, 'bat')] });
    return { ...run, fight2: true, foeMoves: true, life: true, duos: true, packs: [{ room: 1, ids: [1, 2, 3], duo: 'bell', bell: 2 }], ...o };
  };
  const play = (r: DungeonRun, ms: number, inputs: DungeonInput[] = []): { r: DungeonRun; ev: RunEvent[] } => {
    const rng = seededRng(3);
    r = step(r, inputs, 0, rng);
    const ev = [...r.events];
    for (let t = 0; t < ms; t += 100) {
      r = step(r, [], 100, rng);
      ev.push(...r.events);
    }
    return { r, ev };
  };

  it('coming in wakes the keeper alone; its bell sounds after the long ring and wakes its own room', () => {
    const early = play(room(), BELL_DUO_RING_MS - 200);
    expect(early.ev).toContainEqual({ t: 'room_wake', room: 1, ids: [2], duo: 'bell' });
    expect(early.r.enemies.find((e) => e.id === 2)!.ringing).toBe(true);
    expect(early.r.packs![0]!.woke).toBeUndefined();
    expect(early.r.enemies.find((e) => e.id === 1)).toMatchObject({ x: 9.5 * U, y: 7.5 * U });
    const { r, ev } = play(early.r, 400);
    expect(ev).toContainEqual({ t: 'bell', enemyId: 2, called: 2 });
    expect(ev).toContainEqual({ t: 'room_wake', room: 1, ids: [1, 3] });
    expect(r.packs![0]!.woke).toBe(true);
  });

  it('from the door you can run up and fell it in time; then the others sleep on until you strike one', () => {
    const { r, ev } = play(room(), 4000, [{ t: 'attack', id: 2, hold: true }]);
    expect(ev.some((e) => e.t === 'kill' && e.enemyId === 2)).toBe(true);
    expect(ev.some((e) => e.t === 'bell' || e.t === 'enemy_hit' || e.t === 'room_clear')).toBe(false);
    expect(r.packs![0]!.woke).toBeUndefined();
    const hit = play(r, 2500, [{ t: 'attack', id: 1 }]);
    expect(hit.ev.filter((e) => e.t === 'room_wake')).toHaveLength(1);
    expect(hit.r.packs![0]!.woke).toBe(true);
  });

  it('nobody stirs while you stay outside', () => {
    const { ev } = play(room({ player: { ...room().player, x: 3.5 * U } }), 3000);
    expect(ev.some((e) => e.t === 'room_wake' || e.t === 'windup')).toBe(false);
  });
});
