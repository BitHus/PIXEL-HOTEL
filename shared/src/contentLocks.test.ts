import { describe, expect, it } from 'vitest';
import blockLock from '../data/locks/blockIds.lock.json';
import spliceLock from '../data/locks/splice.lock.json';
import { BLOCK_TYPES } from './blockTypes.ts';
import { spliceResult } from './spliceRule.ts';

/**
 * SPLICE TREE LOCKS (docs/PLAN-SPLICE-TREE.md 2.6, written once from main 17 Dec before slice S1; tools/write-locks.ts appends, never
 * rewrites). A failing lock test means the game would change something players already own or already learned: change the new content,
 * never the lock.
 */
describe('content locks', () => {
  it('every block id ever shipped still exists with the same rank and seed', () => {
    const now = new Map(BLOCK_TYPES.map((b) => [b.id as string, `${b.rank}|${b.seedId ?? ''}`]));
    for (const [id, v] of Object.entries(blockLock as Record<string, string>)) expect(now.get(id), id).toBe(v);
  });

  it('no locked splice pair changes its result (RL1: old pairs are frozen)', () => {
    const wrong: string[] = [];
    for (const [key, v] of Object.entries(spliceLock as Record<string, string>)) {
      const [a, b] = key.split('+') as [string, string];
      const r = spliceResult(a as never, b as never) ?? '';
      if (r !== v) wrong.push(`${key}: ${v || 'nothing'} -> ${r || 'nothing'}`);
    }
    expect(wrong).toEqual([]);
    expect(Object.keys(spliceLock).length).toBeGreaterThan(6000);
  });
});
