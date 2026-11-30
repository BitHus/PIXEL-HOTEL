import { describe, expect, it } from 'vitest';
import { DUNGEON_BLOCK, type DungeonRun } from '@pixel-hotel/shared';
import { stepToward } from './mineReach.ts';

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
