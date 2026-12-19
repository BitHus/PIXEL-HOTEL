import { weekStartMs, weighInTarget, weighInView } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import { weighInCatchText, weighInDoneText, weighInWaitText } from './weighInText.ts';

const T = weekStartMs(2900) + 3_600_000;

describe('F-C weigh-in words', () => {
  it('the wait line names the fish and the next mark, and goes quiet once every mark is reached (then the done line names the fish of next week)', () => {
    const v = weighInView({}, T)!;
    const line = weighInWaitText(v);
    expect(line).toContain(weighInTarget(2900).name.toLowerCase());
    expect(line).toMatch(/over \d/);
    expect(line).not.toContain('best');
    expect(weighInWaitText({ ...v, next: null })).toBe('');
    expect(weighInDoneText({ ...v, next: null })).toBe(`Weigh-in done. Next week: a ${weighInTarget(2901).name.toLowerCase()}`);
    expect(weighInDoneText(v)).toBe('');
    expect(weighInDoneText(null)).toBe('');
    expect(weighInWaitText(null)).toBe('');
    expect(weighInWaitText({ ...v, bestG: 1500 })).toContain('(best 1.5 kg)');
  });

  it('the catch line: a mark first (with every prize), else a best of the week, else nothing', () => {
    expect(weighInCatchText({ best: true, bestG: 400, marks: [{ id: 'bronze', prize: '2 Grilled perch' }, { id: 'silver', prize: 'Fishing net' }] })).toBe(
      'Weigh-in: Silver mark! +2 Grilled perch, Fishing net',
    );
    expect(weighInCatchText({ best: true, bestG: 400, marks: [] })).toBe('Weigh-in: 400 g, your best this week');
    expect(weighInCatchText({ best: false, bestG: 400, marks: [] })).toBeNull();
    expect(weighInCatchText(undefined)).toBeNull();
  });
});
