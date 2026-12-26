import { describe, expect, it } from 'vitest';
import { CRYPT_FINDS, FLOOR_SHAPES, VARIED_FOES_MIN } from '../config.ts';
import { cellAt, reachableCells } from '../nav.ts';
import { dailyCryptSeed } from './dailyTwists.ts';
import { chestLocked, floorFindOf } from './floorFinds.ts';
import { FLOOR_MOODS, floorMoodOf } from './floorMood.ts';
import { floorShapeOf, readPiece, SET_PIECES, turnRows } from './floorShapes.ts';
import { generateFloor } from './generate.ts';
import { blockAt, dungeonNavGrid, floorStaysConnected } from './grid.ts';
import { floorLandmark } from './landmarkWake.ts';
import type { LayoutStats } from './layout.ts';
import { routeBetween } from './pacing.ts';
import { newRun, type DungeonRun } from './run.ts';
import { step } from './step.ts';
import { ROOM_THEMES } from './themes.ts';

const SEEDS = Array.from({ length: 200 }, (_, i) => i * 7919 + 13);
const varied = (seed: number, n: number, stats?: LayoutStats) => generateFloor(seed, n, 2, stats, true);
const LIVE = { round: 2 as const, xp: 0, gear: [], potions: 0, dodge: true, mobs: true, life: true, runes: true, runeOneFloor: true, moodRules: true, elders: true, fight2: true, foeMoves: true, mobs2: true, duos: true };
const down = (r: DungeonRun): DungeonRun => step({ ...r, status: 'exit_choice', runes: undefined }, [{ t: 'choose_exit', choice: 'deeper' }], 0, () => 0.5);

describe('set pieces (dungeonPieces.json)', () => {
  it('every picture, turned all eight ways, is one connected floor of zones that never overlap', () => {
    for (const p of SET_PIECES) {
      expect(new Set(p.rows.map((r) => r.length)).size, p.id).toBe(1);
      for (const t of p.themes) expect(ROOM_THEMES.some((x) => x.id === t && x.enemies !== 'none'), `${p.id} ${t}`).toBe(true);
      for (let turn = 0; turn < 8; turn++) {
        const rows = turnRows(p.rows, turn);
        const w = rows[0]!.length;
        const blocks = rows.flatMap((r) => [...r].map((c) => (/[A-Z=]/.test(c) ? ('floor' as const) : ('wall' as const))));
        const first = blocks.indexOf('floor');
        expect(floorStaysConnected({ cols: w, rows: rows.length, blocks }, new Set(), { c: first % w, r: Math.floor(first / w) }), `${p.id} ${turn}`).toBe(true);
        const { zones, bridges } = readPiece(rows);
        zones.forEach(({ rect: a, mask }, i) => {
          expect(mask.filter(Boolean).length).toBeGreaterThanOrEqual(14);
          for (const { rect: b } of zones.slice(i + 1)) expect(a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h, p.id).toBe(false);
        });
        for (const b of bridges) expect(b.b).toBeDefined();
      }
    }
  });
  it('every shape but the old rooms and the chambers has at least two pictures', () => {
    for (const s of FLOOR_SHAPES) if (s !== 'rooms' && s !== 'chambers') expect(SET_PIECES.filter((p) => p.shape === s).length).toBeGreaterThanOrEqual(2);
  });
});

describe('varied crypt floors', () => {
  it('the three floors of a run have three shapes, every shape comes on every floor', () => {
    const seen = new Set<string>();
    for (const s of SEEDS) {
      expect(new Set([1, 2, 3].map((n) => floorShapeOf(s, n))).size).toBe(3);
      for (const n of [1, 2, 3]) seen.add(`${n}${floorShapeOf(s, n)}`);
    }
    expect(seen.size).toBe(18);
  });

  it('ALWAYS REACHABLE: 200 seeds x 3 floors: all floor is one piece, the exit, every chest and foe can be walked to, the way out is 25 to 70 blocks', () => {
    const stats: LayoutStats = { attempts: 0, placeRetries: 0, legacy: false, fallback: false };
    let fallbacks = 0;
    for (const seed of SEEDS) {
      for (const n of [1, 2, 3]) {
        Object.assign(stats, { legacy: false, fallback: false });
        const { map, chests, enemies } = varied(seed, n, stats);
        const tag = `${seed} ${n} ${map.shape}`;
        expect(stats.legacy, tag).toBe(false);
        if (stats.fallback) fallbacks++;
        const solids = new Set((map.decor ?? []).filter((d) => d.solid).map((d) => d.r * map.cols + d.c));
        expect(floorStaysConnected(map, solids, blockAt(map.spawn)), tag).toBe(true);
        const g = dungeonNavGrid(map);
        const at = cellAt(g, map.spawn);
        const reach = reachableCells(g, at.r * g.cols + at.c);
        for (const p of [{ x: (map.exit.c + 0.5) * 32, y: (map.exit.r + 0.5) * 32 }, ...chests, ...enemies]) {
          const c = cellAt(g, p);
          expect(reach[c.r * g.cols + c.c], tag).toBe(true);
        }
        const steps = routeBetween(map, blockAt(map.spawn), map.exit).length - 1;
        expect(steps, tag).toBeGreaterThanOrEqual(25);
        expect(steps, tag).toBeLessThanOrEqual(70);
        for (const k of map.pits ?? []) expect(map.blocks[k]).toBe('wall');
        expect(map.blocks.every((b) => b === 'floor' || b === 'wall')).toBe(true);
        for (let k = 0; k < 40; k++) for (const i of [k, k * 40, k * 40 + 39, 39 * 40 + k]) expect(map.blocks[i]).toBe('wall');
        if (n === 3) {
          expect(map.roomInfo!.at(-1)!.theme).toBe('arena');
          expect(enemies.filter((e) => e.kind === 'bone_king')).toHaveLength(1);
          expect(chests.filter((c) => c.kind === 'golden')).toHaveLength(1);
        }
      }
    }
    expect(fallbacks).toBe(0);
  });

  it('as many foes and chests as the old floors (means within 8%)', () => {
    for (const n of [1, 2]) {
      const sum = { old: [0, 0], nu: [0, 0] };
      for (const seed of SEEDS) {
        const a = generateFloor(seed, n, 2);
        const b = varied(seed, n);
        sum.old[0]! += a.enemies.length; sum.nu[0]! += b.enemies.length;
        sum.old[1]! += a.chests.length; sum.nu[1]! += b.chests.length;
      }
      for (const i of [0, 1]) expect(Math.abs(sum.nu[i]! / sum.old[i]! - 1), `floor ${n} ${i ? 'chests' : 'foes'} ${sum.old[i]} ${sum.nu[i]}`).toBeLessThan(0.08);
    }
  });

  it('never an empty floor: at least VARIED_FOES_MIN foes besides the king', () => {
    for (const seed of SEEDS) for (const n of [1, 2, 3]) expect(varied(seed, n).enemies.filter((e) => e.kind !== 'bone_king').length, `${seed} ${n}`).toBeGreaterThanOrEqual(VARIED_FOES_MIN);
  });

  it('a run without the switch, and a saved one going deeper, keeps the old floors; the switch is remembered', () => {
    const old = newRun({ ...LIVE, seed: 77 });
    expect(old.varied).toBeUndefined();
    expect(old.map.shape).toBeUndefined();
    expect(old.map.blocks).toEqual(generateFloor(77, 1, 2).map.blocks);
    expect(down(old).map.blocks).toEqual(generateFloor(77, 2, 2).map.blocks);
    const nu = down(newRun({ ...LIVE, seed: 77, varied: true }));
    expect(nu.map.blocks).toEqual(varied(77, 2).map.blocks);
    expect(nu.varied).toBe(true);
  });

  it("today's crypt is the same for everyone", () => {
    const seed = dailyCryptSeed(20_800);
    const daily = { day: 20_800, twist: 'gilded_chests' };
    const a = newRun({ ...LIVE, seed, daily, varied: true });
    const b = newRun({ ...LIVE, seed, daily, varied: true, xp: 4000, potions: 3 });
    expect(a.map).toEqual(b.map);
    expect(a.enemies.map((e) => [e.kind, e.x, e.y])).toEqual(b.enemies.map((e) => [e.kind, e.x, e.y]));
  });
});

describe('find rooms', () => {
  it('at most one a run, about 6 in 10 runs, never on the king\'s floor; every kind comes', () => {
    const kinds = new Map<string, number>();
    let runs = 0;
    for (let s = 1; s <= 1000; s++) {
      const f = [1, 2, 3].map((n) => floorFindOf(s, n, 2));
      expect(f.filter(Boolean).length).toBeLessThanOrEqual(1);
      expect(f[2]).toBeNull();
      for (const k of f) if (k) runs++, kinds.set(k, (kinds.get(k) ?? 0) + 1);
    }
    expect(runs).toBeGreaterThan(540);
    expect(runs).toBeLessThan(660);
    for (const k of CRYPT_FINDS) expect(kinds.get(k)).toBeGreaterThan(80);
  });

  it('most promised finds are really there, each with its own thing in its own room', () => {
    let asked = 0;
    const got = new Map<string, number>();
    for (let seed = 1; seed <= 500; seed++) {
      for (const n of [1, 2]) {
        const want = floorFindOf(seed, n, 2);
        if (!want) continue;
        asked++;
        const { map, chests, enemies } = varied(seed, n);
        if (!map.find) continue;
        got.set(want, (got.get(want) ?? 0) + 1);
        expect(map.find.kind).toBe(want);
        const q = map.rooms[map.find.room]!;
        const inside = (p: { c: number; r: number }): boolean => p.c >= q.x && p.r >= q.y && p.c < q.x + q.w && p.r < q.y + q.h;
        expect(inside(map.exit) || map.find.room === 0).toBe(false);
        const own = chests.filter((c) => inside(blockAt(c)));
        if (want === 'hoard') expect(own.length).toBeGreaterThanOrEqual(2);
        if (want === 'camp') expect(own.length).toBeGreaterThanOrEqual(1);
        if (want === 'locked') expect(own.filter((c) => c.kind === 'golden')).toHaveLength(1);
        if (want === 'camp' || want === 'well') {
          expect(inside(floorLandmark(map)!)).toBe(true);
          expect(enemies.some((e) => inside(blockAt(e)))).toBe(false);
        }
        expect(chests.filter((c) => c.kind === 'golden').length).toBeLessThanOrEqual(1);
      }
    }
    expect([...got.values()].reduce((a, b) => a + b, 0) / asked).toBeGreaterThan(0.8);
  });

  it('the locked chest: shut while a guard stands, open after the last', () => {
    let tried = 0, guarded = 0;
    for (let seed = 1; seed <= 600; seed++) {
      if (floorFindOf(seed, 1, 2) !== 'locked') continue;
      const r = newRun({ ...LIVE, seed, varied: true });
      if (!r.map.find) continue;
      tried++;
      const chest = r.chests.find((c) => c.guards);
      if (!chest) continue;
      guarded++;
      const here = { ...r, traps: undefined, player: { ...r.player, x: chest.x, y: chest.y, hp: 999, maxHp: 999 } };
      const shut = step(here, [{ t: 'use' }], 100, () => 0.5);
      expect(shut.events.some((e) => e.t === 'chest_shut')).toBe(true);
      expect(shut.chests.find((c) => c.id === chest.id)!.opened).toBe(false);
      const free = step({ ...here, enemies: here.enemies.filter((e) => !chest.guards!.includes(e.id)) }, [], 100, () => 0.5);
      expect(chestLocked(free, free.chests.find((c) => c.id === chest.id)!)).toBe(false);
      expect(free.events.some((e) => e.t === 'chest_unlocked')).toBe(true);
      expect(free.chests.find((c) => c.id === chest.id)!.opened).toBe(true);
    }
    expect(guarded / tried).toBeGreaterThan(0.9);
  });
});

describe('moods of a varied run', () => {
  it('no mood twice in a run, every mood comes, an old run never sees the new ones', () => {
    const count = new Map<string, number>();
    for (const s of SEEDS) {
      const ids = [1, 2, 3].map((n) => floorMoodOf(s, n, true).id);
      expect(new Set(ids).size).toBe(3);
      for (const id of ids) count.set(id, (count.get(id) ?? 0) + 1);
      for (const n of [1, 2, 3]) expect(floorMoodOf(s, n).since).toBeUndefined();
    }
    expect(count.size).toBe(FLOOR_MOODS.length);
    for (const n of count.values()) expect(n / 600).toBeLessThan(0.25);
  });
});
