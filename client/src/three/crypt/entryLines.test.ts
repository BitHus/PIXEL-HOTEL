import { describe, expect, it } from 'vitest';
import { ELDER_TIER_TITLE, elderEntryLine, elderTierLine } from './entryLines.ts';

describe('entry lines', () => {
  it('names the elder floor and the xp', () => {
    expect(elderEntryLine()).toMatch(/^Floor 3 holds an old Elder.*2 times the xp\.$/);
  });
  it('the Elder crypt line says what it is and who it is for', () => {
    expect(ELDER_TIER_TITLE).toBe('The Elder crypt');
    expect(elderTierLine()).toMatch(/Every old one is an Elder.*2 times the xp.*Bone King\.$/);
  });
});
