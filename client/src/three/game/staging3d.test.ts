// T13C-4 (tester 13 Dec C): a New card that hid for a panel came back beside the NEXT guide step at once (it skipped the step's quiet time).
import { describe, expect, it } from 'vitest';
import { STAGE_CARD_GUIDE_QUIET_MS, stageCardNow } from '@pixel-hotel/shared';
import { holdsStepQuiet } from './staging3d.ts';

describe('T13C-4 New card vs the guide step', () => {
  const base = { now: 100_000, lastAt: null, guideOn: true, served: 6, orderWaiting: false, busy: false };
  const may = (showing: boolean, hidden: boolean, ageMs: number): boolean =>
    stageCardNow({ ...base, ...(holdsStepQuiet(showing, hidden) ? { guideStepAgeMs: ageMs } : {}) });

  it('a card waiting off screen (it hid for the barrel panel) comes back only after the new step had its quiet time', () => {
    expect(may(true, true, 500)).toBe(false);
    expect(may(true, true, STAGE_CARD_GUIDE_QUIET_MS)).toBe(true);
  });
  it('a new card waits too; a card on screen never vanishes because the step moved on', () => {
    expect(may(false, true, 500)).toBe(false);
    expect(may(true, false, 500)).toBe(true);
  });
});
