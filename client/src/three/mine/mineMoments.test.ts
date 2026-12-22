import { describe, expect, it } from 'vitest';
import { DUNGEON_BLOCK, generateCaveFloor, MINE_BLOCKS, PALETTE, RANK_COLORS, type DungeonRun, type MineBlockId } from '@pixel-hotel/shared';
import { DRESS_MAX, TRACK_FLOOR_MAX, TRACK_RUN_MAX, TRACK_RUN_MIN, dressPlan } from './caveDress.ts';
import { CAVE_DRESS } from './mineLooks.ts';
import { fallenSince, fallShake, isRareNode, newRareSightings, oreSparkle, sightingLine } from './mineMoments.ts';

function caveRun(seed = 77, depth = 3): DungeonRun {
  const plan = generateCaveFloor(seed, depth, null);
  return { map: plan.map, dig: plan.dig, floor: depth } as unknown as DungeonRun;
}
const allCells = (r: DungeonRun) => new Set(Array.from({ length: r.map.cols * r.map.rows }, (_, i) => i));

describe('ore twinkles by rank (MINE 10 Dec)', () => {
  it('plain rock and bedrock never twinkle; every ore does', () => {
    for (const b of MINE_BLOCKS) {
      const s = oreSparkle(b.id);
      if (b.filler || b.unbreakable) expect(s).toBeNull();
      else expect(s?.rate).toBeGreaterThan(0);
    }
    expect(oreSparkle('')).toBeNull();
  });
  it('a rarer ore twinkles more often and bigger, in its rank colour', () => {
    const copper = oreSparkle('copper')!;
    const mithril = oreSparkle('mithril')!;
    const diamond = oreSparkle('diamond')!;
    expect(mithril.rate).toBeGreaterThan(copper.rate);
    expect(diamond.rate).toBeGreaterThan(mithril.rate);
    expect(diamond.size).toBeGreaterThan(copper.size);
    expect(mithril.color).toBe(PALETTE[RANK_COLORS.rare]);
    expect(diamond.color).toBe(PALETTE[RANK_COLORS.ultra_rare]);
  });
});

describe('rare sightings', () => {
  it('only standing nodes above common, each once', () => {
    const run = caveRun();
    const seen = allCells(run);
    const first = newRareSightings(run, seen, new Set());
    for (const cell of first) expect(isRareNode(run.dig!.kinds[cell] as MineBlockId)).toBe(true);
    expect(newRareSightings(run, seen, new Set(first))).toEqual([]);
    expect(newRareSightings(run, new Set(), new Set())).toEqual([]);
    expect(sightingLine('crystal')).toBe('Something glints: Crystal!');
  });
});

describe('cave-in falls', () => {
  const run = (state: 'armed' | 'cracking' | 'fallen') => ({ map: { cols: 10 }, dig: { hazards: [{ c: 2, r: 3, kind: 'cavein', state, crackMs: 0 }] } }) as unknown as DungeonRun;
  it('counts a tile that turned fallen since the last look, once', () => {
    const before = new Map<number, string>();
    expect(fallenSince(run('armed'), before)).toEqual([]);
    expect(fallenSince(run('cracking'), before)).toEqual([]);
    expect(fallenSince(run('fallen'), before)).toEqual([32]);
    expect(fallenSince(run('fallen'), before)).toEqual([]);
  });
  it('a tile first seen fallen (a resumed visit) does not fall again', () => {
    expect(fallenSince(run('fallen'), new Map())).toEqual([]);
  });
  it('the shake fades with distance', () => {
    expect(fallShake(0)).toBeGreaterThan(fallShake(3));
    expect(fallShake(6)).toBe(0);
  });
});

describe('cave dressing plan', () => {
  it('pieces stand on free floor only: never a node, the ladder, the exit, a cave-in or next to the start', () => {
    for (const seed of [3, 77, 501, 9001]) {
      for (const depth of [1, 3, 6]) {
        const r = caveRun(seed, depth);
        const plan = dressPlan(r, CAVE_DRESS);
        const cols = r.map.cols;
        const sc = Math.floor(r.map.spawn.x / DUNGEON_BLOCK);
        const sr = Math.floor(r.map.spawn.y / DUNGEON_BLOCK);
        expect(plan.length).toBeLessThanOrEqual(DRESS_MAX);
        expect(new Set(plan.map((p) => p.cell)).size).toBe(plan.length);
        for (const p of plan) {
          expect(r.dig!.kinds[p.cell]).toBeFalsy();
          expect(r.map.blocks[p.cell]).toBe('floor');
          expect(p.cell).not.toBe(r.dig!.ladder);
          expect(p.cell).not.toBe(r.map.exit.r * cols + r.map.exit.c);
          expect(r.dig!.hazards.some((h) => h.r * cols + h.c === p.cell)).toBe(false);
          const c = p.cell % cols;
          const rr = Math.floor(p.cell / cols);
          expect(Math.max(Math.abs(c - sc), Math.abs(rr - sr))).toBeGreaterThan(1);
          // The piece stays inside its cell (pushed toward the rim, never into the next cell's middle).
          expect(Math.abs(p.x - (c + 0.5))).toBeLessThan(0.5);
          expect(Math.abs(p.z - (rr + 0.5))).toBeLessThan(0.5);
        }
      }
    }
  });
  it('the same floor is always dressed the same; the entrance gets the camp', () => {
    const a = dressPlan(caveRun(77, 1), CAVE_DRESS);
    expect(dressPlan(caveRun(77, 1), CAVE_DRESS)).toEqual(a);
    expect(a.some((p) => p.kind === 'campfire')).toBe(true);
    expect(a.length).toBeGreaterThan(3);
  });
  it('a cart track is one straight run of 3 to 6 cells with one buffer stop at an end, within the floor cap (R21-LOOK-W10)', () => {
    let floors = 0;
    for (const seed of [3, 77, 501, 9001, 1011]) {
      for (const depth of [1, 3, 6]) {
        const r = caveRun(seed, depth);
        const cols = r.map.cols;
        const plan = dressPlan(r, CAVE_DRESS);
        const cells = plan.filter((p) => p.kind === 'track' || p.kind === 'buffer');
        expect(cells.length).toBeLessThanOrEqual(TRACK_FLOOR_MAX);
        if (cells.length > 0) floors++;
        for (const b of plan.filter((p) => p.kind === 'buffer')) {
          // Walk from the buffer away from its beam (the model's +z): the run is unbroken track, straight, 2 to 5 more cells.
          const dc = -Math.round(Math.sin(b.yaw));
          const dr = -Math.round(Math.cos(b.yaw));
          expect(Math.abs(dc) + Math.abs(dr)).toBe(1);
          let n = 1;
          for (let cell = b.cell + dr * cols + dc; plan.some((p) => p.kind === 'track' && p.cell === cell); cell += dr * cols + dc) n++;
          expect(n).toBeGreaterThanOrEqual(TRACK_RUN_MIN);
          expect(n).toBeLessThanOrEqual(TRACK_RUN_MAX);
        }
        expect(plan.filter((p) => p.kind === 'buffer').length).toBeGreaterThanOrEqual(cells.length > 0 ? 1 : 0);
      }
    }
    expect(floors).toBeGreaterThan(0);
  });
  it('an old dig run gets nothing', () => {
    const r = caveRun();
    expect(dressPlan({ ...r, dig: { ...r.dig!, cave: false } } as DungeonRun, CAVE_DRESS)).toEqual([]);
  });
});
