import { describe, expect, it } from 'vitest';
import { digCellCenter, DUNGEON_BLOCK, type DungeonRun, newCaveRun, seededRng, step } from '@pixel-hotel/shared';
import { aheadDig, digFate, digRefused, stepToward } from './mineReach.ts';

/** A 5 x 5 cave: all stone except the avatar's cell (2, 2). */
function cave(open: [number, number][] = []): DungeonRun {
  const cols = 5;
  const kinds: string[] = Array(25).fill('stone');
  const blocks: string[] = Array(25).fill('wall');
  for (const [c, r] of [[2, 2] as [number, number], ...open]) {
    kinds[r * cols + c] = '';
    blocks[r * cols + c] = 'floor';
  }
  return { map: { cols, rows: 5, blocks }, dig: { kinds } } as unknown as DungeonRun;
}
const all = new Set(Array.from({ length: 25 }, (_, i) => i));
const at = (c: number, r: number) => ({ x: (c + 0.5) * DUNGEON_BLOCK, y: (r + 0.5) * DUNGEON_BLOCK });

describe('stepToward (RUN 3D-3 #8)', () => {
  it('a diagonal block with solid sides: dig a side block first', () => {
    const run = cave();
    const s = stepToward(run, all, at(2, 2), 3 * 5 + 3);
    expect([2 * 5 + 3, 3 * 5 + 2]).toContain(s);
  });
  it('a far block: the larger axis first', () => {
    const run = cave();
    expect(stepToward(run, all, at(2, 2), 3 * 5 + 4)).toBe(2 * 5 + 3);
    expect(stepToward(run, all, at(2, 2), 0 * 5 + 2)).toBe(1 * 5 + 2);
  });
  it('nothing diggable on the way (open or unseen): null', () => {
    const run = cave([[3, 2], [2, 3]]);
    expect(stepToward(run, all, at(2, 2), 3 * 5 + 3)).toBeNull();
    expect(stepToward(cave(), new Set<number>(), at(2, 2), 3 * 5 + 3)).toBeNull();
  });
});

describe('aheadDig (CONTROLS BY PLACE)', () => {
  const at = { x: 2.5 * DUNGEON_BLOCK, y: 2.5 * DUNGEON_BLOCK };
  it('picks the block in the stick direction, down when there is none', () => {
    const run = cave();
    const seen = new Set(Array.from({ length: 25 }, (_, i) => i));
    expect(aheadDig(run, seen, at, { x: 1, y: 0 })).toBe(2 * 5 + 3);
    expect(aheadDig(run, seen, at, { x: -3, y: 0 })).toBe(2 * 5 + 1);
    expect(aheadDig(run, seen, at, { x: 0, y: 0 })).toBe(3 * 5 + 2);
  });
  it('skips an open cell and unseen blocks', () => {
    const run = cave([[3, 2]]);
    const seen = new Set(Array.from({ length: 25 }, (_, i) => i));
    expect(aheadDig(run, seen, at, { x: 1, y: 0 })).toBe(2 * 5 + 4);
    expect(aheadDig(run, new Set<number>(), at, { x: 1, y: 0 })).toBeNull();
  });
  it('digs what a tap would reach: a rock on the diagonal, whatever way you face; the way you face wins', () => {
    const open: [number, number][] = [[1, 1], [2, 1], [1, 2], [3, 2], [1, 3], [2, 3], [0, 2], [4, 2], [2, 0], [2, 4]];
    const run = cave(open); // left in reach: (3, 1) and (3, 3)
    for (const dir of [{ x: 0, y: 1 }, { x: 0, y: -1 }, { x: -1, y: 0 }]) expect([1 * 5 + 3, 3 * 5 + 3]).toContain(aheadDig(run, all, at, dir));
    expect(aheadDig(run, all, at, { x: 0.3, y: -1 })).toBe(1 * 5 + 3);
    expect(aheadDig(run, all, at, { x: 0.3, y: 1 })).toBe(3 * 5 + 3);
  });
  it('walks up to a rock a step or two away, and says nothing is near in an empty cave', () => {
    const floor = Array.from({ length: 25 }, (_, i) => [i % 5, Math.floor(i / 5)] as [number, number]);
    const run = cave(floor.filter(([c, r]) => !(c === 4 && r === 3)));
    expect(aheadDig(run, all, at, { x: -1, y: 0 })).toBe(3 * 5 + 4);
    expect(aheadDig(cave(floor), all, at, { x: 1, y: 0 })).toBeNull();
  });
  it('a HELD button passes over what cannot break, straight ahead and beside you; a fresh press may still say why', () => {
    const run = cave();
    const kinds = run.dig!.kinds as string[];
    kinds[2 * 5 + 3] = 'mithril';
    kinds[2 * 5 + 4] = 'lantern_dark';
    expect(aheadDig(run, all, at, { x: 1, y: 0 })).toBe(2 * 5 + 3);
    const held = aheadDig(run, all, at, { x: 1, y: 0 }, true)!;
    expect(kinds[held]).toBe('stone');
  });
  it('knows a refusal from a swing', () => {
    expect(digRefused([{ t: 'dig_too_hard', cell: 4 }])).toBe(4);
    expect(digRefused([{ t: 'guardian_blocks', cell: 5 }])).toBe(5);
    expect(digRefused([{ t: 'hollow_locked', cell: 6 }])).toBe(6);
    expect(digRefused([{ t: 'dig', cell: 7, hits: 1 }])).toBeNull();
  });
  it('never picks a lantern by itself off the line', () => {
    const floor = Array.from({ length: 25 }, (_, i) => [i % 5, Math.floor(i / 5)] as [number, number]);
    const run = cave(floor.filter(([c, r]) => !(c === 3 && r === 3)));
    (run.dig!.kinds as string[])[3 * 5 + 3] = 'lantern_dark';
    expect(aheadDig(run, all, at, { x: -1, y: 0 })).toBeNull();
  });
  it('HUD 27 DEC: the lantern chest is picked off the line only once it is open', () => {
    const floor = Array.from({ length: 25 }, (_, i) => [i % 5, Math.floor(i / 5)] as [number, number]);
    const run = cave(floor.filter(([c, r]) => !(c === 3 && r === 3)));
    const chest = 3 * 5 + 3;
    (run.dig!.kinds as string[])[chest] = 'hollow_chest';
    run.dig!.hollow = { lanterns: [], chest, note: 0, pocket: true };
    expect(aheadDig(run, all, at, { x: -1, y: 0 })).toBeNull();
    run.dig!.hollow = { ...run.dig!.hollow, open: true };
    expect(aheadDig(run, all, at, { x: -1, y: 0 })).toBe(chest);
  });
});

describe('digFate (S27-3: "dig a way to it first" while standing beside the locked chest)', () => {
  const pocketRun = (): DungeonRun => {
    for (let seed = 1; seed < 400; seed++) {
      const r = newCaveRun({ seed, xp: 0, gear: [], potions: 0, depth: 2 });
      if (r.dig?.hollow?.pocket) return { ...r, enemies: [], dig: { ...r.dig, hazards: [] } };
    }
    throw new Error('no pocket');
  };
  const beside = (r: DungeonRun, cell: number): DungeonRun => {
    const { cols, blocks } = r.map;
    const side = [cell + 1, cell - 1, cell + cols, cell - cols].find((i) => blocks[i] === 'floor')!;
    return { ...r, player: { ...r.player, ...digCellCenter(side, cols), pickReadyAt: 0, path: [] } };
  };
  it('the chest and a lantern answer in the update that takes the tap (no tick yet)', () => {
    const start = pocketRun();
    const h = start.dig!.hollow!;
    for (const cell of [h.chest, h.lanterns[0]!]) {
      const r = beside(start, cell);
      const want = { cell, at: r.timeMs };
      const after = step(r, [{ t: 'click_dig', c: cell % r.map.cols, r: Math.floor(cell / r.map.cols), tap: true }], 0, seededRng(1));
      expect(after.timeMs).toBe(want.at);
      expect(digFate(after, want)).toBe('swung');
    }
  });
  it('waits for a tick, waits while walking there, and says dropped when the rule let go', () => {
    const run = (timeMs: number, targetDig: number | null) => ({ events: [], timeMs, player: { targetDig } }) as unknown as DungeonRun;
    expect(digFate(run(100, null), { cell: 7, at: 100 })).toBe('coming');
    expect(digFate(run(150, 7), { cell: 7, at: 100 })).toBe('coming');
    expect(digFate(run(150, null), { cell: 7, at: 100 })).toBe('dropped');
  });
});
