import { describe, expect, it } from 'vitest';
import { FUN_ROWS, QUIET_ROWS } from './menuGroups3d.ts';

describe('Slice A quiet shift: the More fold', () => {
  it('the minigame rows and the bests card stay in the Tavern fun fold (reachable)', () => {
    for (const sel of ['.bests-card', '.mug-row', '.bowl-row', '.bard-row']) expect(FUN_ROWS as readonly string[]).toContain(sel);
    for (const sel of FUN_ROWS) expect(QUIET_ROWS as readonly string[]).not.toContain(sel);
  });
  it('variety, house cheer, signature and visitors leave the panel; bell, renown, regulars and cravings are never quiet rows', () => {
    expect([...QUIET_ROWS]).toEqual(['.menu-variety', '.house-cheer-row', '.signature-row', 'details.visitors-fold']);
    for (const kept of ['.night-bell', '.renown-row', 'details.regulars-fold', '.craving-board']) expect(QUIET_ROWS as readonly string[]).not.toContain(kept);
  });
});
