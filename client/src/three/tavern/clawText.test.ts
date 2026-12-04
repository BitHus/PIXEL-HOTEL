import { describe, expect, it } from 'vitest';
import { actionLabel, gripLine, outcomeText, refusalText, specialLine, stageHint, triesLine } from './clawText.ts';

const land = { x: 1, z: 1 };

describe('claw panel texts', () => {
  it('tries, special pile and the action button per stage', () => {
    expect(triesLine({ free: 2, freePerDay: 3, tokens: 4, tokenCap: 20 })).toBe('Free tries 2/3 · Extra tries 4/20');
    expect(triesLine({ free: 3, freePerDay: 3, tokens: 20, tokenCap: 20 }).length).toBeLessThanOrEqual(34); // one line at 360 px
    expect(specialLine({ special: false, finds: 3, specialAfter: 8 })).toContain('3 / 8');
    expect(specialLine({ special: true, finds: 9, specialAfter: 8 })).toContain('legendary prize lies');
    expect(actionLabel('idle', { free: 1, tokens: 0 })).toBe('START (free)');
    expect(actionLabel('idle', { free: 0, tokens: 2 })).toBe('START (extra try)');
    expect(actionLabel('idle', { free: 0, tokens: 0 })).toBe('START');
    expect(actionLabel('x', { free: 1, tokens: 0 })).toContain('STOP');
    expect(actionLabel('z', { free: 1, tokens: 0 })).toContain('STOP');
    expect(actionLabel('swing', { free: 1, tokens: 0 })).toBe('DROP');
    expect(stageHint('swing')).toContain('3 / 3');
    expect(stageHint('idle')).toBe('');
    expect(gripLine(0.414, 0.62)).toBe('Grip 41% · needs 62%');
  });
  it('outcomes and refusals', () => {
    expect(outcomeText({ kind: 'grab', slot: 0, id: 'claw_mini_mug', land, grip: 0.9, hold: 0.55, blocked: false })).toContain('Mini mug');
    const base = { slot: 0, id: 'claw_mini_mug', land, hold: 0.55, from: land, to: land, misses: 2 };
    const slip = { ...base, kind: 'nudge' as const, grip: 0.3, lifted: true, blocked: true, helped: true };
    expect(outcomeText(slip)).toContain('slipped');
    expect(outcomeText(slip)).toContain('30%');
    expect(outcomeText(slip)).toContain('neighbour');
    expect(outcomeText(slip)).toContain('better');
    expect(outcomeText({ ...slip, lifted: false, grip: 0, blocked: false, helped: false })).toContain('prong edge');
    expect(outcomeText({ ...base, kind: 'chute', grip: 0.2, lifted: true, blocked: false })).toContain('into the chute');
    expect(outcomeText({ kind: 'empty', land })).toContain('nothing');
    expect(refusalText('no_tries')).toContain('extra free tries');
  });
});
