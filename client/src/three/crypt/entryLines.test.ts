import { describe, expect, it } from 'vitest';
import { MINE_FINDS_LINE, elderEntryLine } from './entryLines.ts';

describe('entry lines', () => {
  it('names the elder floor and the xp', () => {
    expect(elderEntryLine()).toMatch(/^Floor 3 holds an old Elder.*2 times the xp\.$/);
  });
  it('mine finds line mentions the Forge', () => {
    expect(MINE_FINDS_LINE).toContain('Forge');
  });
});
