import { MIDWINTER_END_MS, MIDWINTER_STALL_END_MS } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import { midwinterGoal } from './midwinterGoal.ts';
import { winterCard, dateText, endedLine, endsSoonLine, localEnd, MIDWINTER_LEFTOVER_LINE, stallEndsSoonLine } from './midwinterWords.ts';

describe('the Midwinter stall week in words', () => {
  it('keeps the shortcut and directions until the chest is opened, even without the stall', () => {
    const v = { enabled: true, open: false, ended: true, canClaim: false, landWaits: null, chest: 'waits' as const };
    expect(winterCard(v, false)).toMatchObject({ shown: true, reward: true, tasks: false });
    expect(winterCard(v, false).directions).toContain('town map');
    expect(winterCard(v, false).directions).not.toContain('stall');
    expect(winterCard({ ...v, chest: 'opened' }, false).shown).toBe(false);
    expect(winterCard({ ...v, chest: 'opened', canClaim: true }, false).reward).toBe(true);
  });
  it('names the real last days', () => {
    expect(dateText(MIDWINTER_END_MS - 1)).toBe('5 Jan');
    expect(dateText(MIDWINTER_STALL_END_MS - 1)).toBe('12 Jan');
    const line = endsSoonLine(MIDWINTER_END_MS, MIDWINTER_STALL_END_MS);
    expect(endsSoonLine(MIDWINTER_END_MS, MIDWINTER_STALL_END_MS, false)).not.toContain('stall');
    expect(line).toContain(`ends ${localEnd(MIDWINTER_END_MS)}`);
    expect(line).toContain(`until ${localEnd(MIDWINTER_STALL_END_MS)}`);
    expect(stallEndsSoonLine(MIDWINTER_STALL_END_MS)).toContain(localEnd(MIDWINTER_STALL_END_MS));
  });
  it('calls tickets keepsakes only when they cannot be spent', () => {
    expect(endedLine({ leftover: true, endMs: MIDWINTER_STALL_END_MS })).toContain(localEnd(MIDWINTER_STALL_END_MS));
    expect(endedLine({ leftover: true, endMs: MIDWINTER_STALL_END_MS })).not.toContain('keepsake');
    expect(endedLine({ leftover: false, endMs: MIDWINTER_STALL_END_MS })).toContain(MIDWINTER_LEFTOVER_LINE);
  });
  it('a goal out of reach never tells you to earn more after the end', () => {
    const rows = [{ id: 'x', name: 'X', price: 20, left: 1 }] as never;
    expect(midwinterGoal({ open: true, earning: false, tickets: 5, rows })?.text).toBe('15 tickets short. The festival is over: no new tickets.');
    expect(midwinterGoal({ open: true, earning: true, tickets: 5, rows })?.text).toContain('Serve warm orders');
  });
});
