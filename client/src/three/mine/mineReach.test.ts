import { describe, expect, it } from 'vitest';
import { DUNGEON_BLOCK, type DungeonRun } from '@pixel-hotel/shared';
import { aheadDig, stepToward } from './mineReach.ts';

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
});
