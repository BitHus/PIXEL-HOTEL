import { describe, expect, it } from 'vitest';
import { FUN_ROWS, QUIET_ROWS, funRowShown } from './menuGroups3d.ts';

describe('Slice A quiet shift: the More fold', () => {
  it('a fun row shows only while one of its pieces stands in the room', () => {
    expect(funRowShown('.mug-row', new Set())).toBe(false);
    expect(funRowShown('.unknown-row', new Set(['anything']))).toBe(false);
    for (const [sel, pieces] of Object.entries(FUN_ROWS)) for (const id of pieces) expect(funRowShown(sel, new Set([id]))).toBe(true);
  });
  it('variety, house cheer, signature and visitors leave the panel; bell, renown, regulars and cravings are never quiet rows', () => {
    expect([...QUIET_ROWS]).toEqual(['.menu-variety', '.house-cheer-row', '.signature-row', 'details.visitors-fold']);
    for (const kept of ['.night-bell', '.renown-row', 'details.regulars-fold', '.craving-board']) expect(QUIET_ROWS as readonly string[]).not.toContain(kept);
  });
});
