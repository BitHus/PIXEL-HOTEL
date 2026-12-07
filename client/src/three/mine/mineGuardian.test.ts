import { describe, expect, it } from 'vitest';
import type { RunEvent, DungeonRun } from '@pixel-hotel/shared';
import { guardianFeedback, guardianId, lodeGlowCells, seamGlintCells } from './mineGuardian.ts';

const run = (dig: unknown): DungeonRun => ({ dig }) as unknown as DungeonRun;

describe('mineGuardian', () => {
  it('guardianId is the living guardian only', () => {
    expect(guardianId(run({ guardian: { id: 7, phase: 1 } }))).toBe(7);
    expect(guardianId(run({ guardian: { id: 7, phase: 3, done: true } }))).toBe(-1);
    expect(guardianId(run({}))).toBe(-1);
  });
  it('lodeGlowCells keeps standing, seen nodes and respects max', () => {
    const r = run({ kinds: ['', 'iron', 'iron', 'iron'], lodes: [[0, 1, 2, 3]] });
    expect(lodeGlowCells(r, new Set([0, 1, 2, 3]), 10)).toEqual([1, 2, 3]);
    expect(lodeGlowCells(r, new Set([1, 3]), 10)).toEqual([1, 3]);
    expect(lodeGlowCells(r, new Set([1, 2, 3]), 2)).toEqual([1, 2]);
    expect(lodeGlowCells(run({ kinds: [] }), new Set(), 5)).toEqual([]);
  });
  it('seamGlintCells (RT3) keeps standing, seen seam nodes and respects max', () => {
    const r = run({ kinds: ['', 'iron', '', 'iron'], seam: [1, 2, 3] });
    expect(seamGlintCells(r, new Set([1, 2, 3]), 10)).toEqual([1, 3]);
    expect(seamGlintCells(r, new Set([1, 2, 3]), 1)).toEqual([1]);
    expect(seamGlintCells(r, new Set([1, 2, 3]), 0)).toEqual([]);
    expect(seamGlintCells(run({ kinds: [] }), new Set(), 5)).toEqual([]);
  });
  it('guardianFeedback maps the three events', () => {
    expect(guardianFeedback({ t: 'guardian_down' } as RunEvent)?.toast).toMatch(/falls/);
    expect(guardianFeedback({ t: 'guardian_phase', phase: 3 })?.shake).toBeGreaterThan(0.1);
    expect(guardianFeedback({ t: 'guardian_blocks', cell: 1 })).not.toBeNull();
    expect(guardianFeedback({ t: 'kill', enemyId: 1 } as RunEvent)).toBeNull();
  });
});
