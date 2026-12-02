import { describe, expect, it } from 'vitest';
import { dropLabel, outcomeText, refusalText, specialLine, triesLine } from './clawText.ts';

describe('claw panel texts', () => {
  it('tries, special pile and drop label', () => {
    expect(triesLine({ free: 2, freePerDay: 3, tokens: 4, tokenCap: 20 })).toBe('Free tries 2 / 3 · Extra tries 4 / 20');
    expect(specialLine({ special: false, finds: 3, specialAfter: 8 })).toContain('3 / 8');
    expect(specialLine({ special: true, finds: 9, specialAfter: 8 })).toContain('legendary prize lies');
    expect(dropLabel({ free: 1, tokens: 0 })).toBe('DROP (free)');
    expect(dropLabel({ free: 0, tokens: 2 })).toBe('DROP (extra try)');
    expect(dropLabel({ free: 0, tokens: 0 })).toBe('DROP');
  });
  it('outcomes and refusals', () => {
    expect(outcomeText({ kind: 'grab', slot: 0, id: 'claw_mini_mug' })).toContain('Mini mug');
    const nudge = { kind: 'nudge' as const, slot: 0, id: 'claw_mini_mug', from: { x: 1, z: 1 }, to: { x: 1, z: 1 }, blocked: true, misses: 2, helped: true };
    expect(outcomeText(nudge)).toContain('neighbour');
    expect(outcomeText(nudge)).toContain('wider');
    expect(outcomeText({ kind: 'empty' })).toContain('nothing');
    expect(refusalText('no_tries')).toContain('extra free tries');
  });
});
