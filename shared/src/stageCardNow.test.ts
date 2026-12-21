// A3 NEW CARDS NEVER STARVE, NEVER FLOOD (docs/PLAN-FIRST-HOUR-13DEC.md): staging.ts stageCardNow.
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { STAGE_CARD_AFTER_SERVED, STAGE_CARD_GAP_MS, STAGE_CARD_GUIDE_QUIET_MS } from './config/staging.ts';
import { FIRST_GUESTS_PATIENT } from './config.ts';
import { type StageCardMoment, stageCardNow } from './staging.ts';

const calm: StageCardMoment = { now: 1_000_000, lastAt: null, guideOn: false, served: 5, orderWaiting: false, busy: false };

describe('stageCardNow', () => {
  it('the gap is a few minutes and the guide only holds cards until the first shift is done', () => {
    expect(STAGE_CARD_GAP_MS).toBeGreaterThanOrEqual(60_000);
    expect(STAGE_CARD_AFTER_SERVED).toBe(FIRST_GUESTS_PATIENT);
  });
  it('shows the first card when nothing is going on', () => {
    expect(stageCardNow(calm)).toBe(true);
  });
  it('never while an order waits, a panel / menu / run is on', () => {
    expect(stageCardNow({ ...calm, orderWaiting: true })).toBe(false);
    expect(stageCardNow({ ...calm, busy: true })).toBe(false);
  });
  it('the guide holds cards back only until the first shift is done: three served, nobody at a table (never starve)', () => {
    expect(stageCardNow({ ...calm, guideOn: true, served: 0 })).toBe(false);
    expect(stageCardNow({ ...calm, guideOn: true, served: 2 })).toBe(false);
    expect(stageCardNow({ ...calm, guideOn: true, served: 3 })).toBe(true);
    expect(stageCardNow({ ...calm, guideOn: true, served: 3, guestsSeated: true })).toBe(false);
    expect(stageCardNow({ ...calm, guestsSeated: true })).toBe(true); // the guide is over: a full tavern never blocks cards for good
    expect(stageCardNow({ ...calm, guideOn: false, served: 0 })).toBe(true);
  });
  it('one card per gap, counted from the last Got it (never flood)', () => {
    const lastAt = calm.now;
    expect(stageCardNow({ ...calm, lastAt, now: lastAt + 1 })).toBe(false);
    expect(stageCardNow({ ...calm, lastAt, now: lastAt + STAGE_CARD_GAP_MS - 1 })).toBe(false);
    expect(stageCardNow({ ...calm, lastAt, now: lastAt + STAGE_CARD_GAP_MS })).toBe(true);
    expect(stageCardNow({ ...calm, lastAt, now: lastAt + 10 }, 5)).toBe(true);
  });
  it('a clock that went backwards never blocks cards for good', () => {
    expect(stageCardNow({ ...calm, lastAt: calm.now + 999_999 })).toBe(true);
  });
  it('property: within one gap after a card at most that one card shows; after the gap a calm moment always shows', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 10 ** 9 }), fc.integer({ min: 0, max: 3 * STAGE_CARD_GAP_MS }), fc.boolean(), fc.integer({ min: 0, max: 50 }), (lastAt, dt, guideOn, served) => {
        const m: StageCardMoment = { now: lastAt + dt, lastAt, guideOn, served, orderWaiting: false, busy: false };
        const ok = stageCardNow(m);
        if (dt < STAGE_CARD_GAP_MS) expect(ok).toBe(false);
        else expect(ok).toBe(!(guideOn && served < STAGE_CARD_AFTER_SERVED));
      }),
    );
  });
});

describe('T13B-8 a New card never lands on a fresh guide step', () => {
  it('waits while the guide step on the card is younger than the quiet time, then shows', () => {
    const g = { ...calm, guideOn: true, served: 3 };
    expect(stageCardNow({ ...g, guideStepAgeMs: 0 })).toBe(false); // "Tap the barrel" just came: one task at a time
    expect(stageCardNow({ ...g, guideStepAgeMs: STAGE_CARD_GUIDE_QUIET_MS - 1 })).toBe(false);
    expect(stageCardNow({ ...g, guideStepAgeMs: STAGE_CARD_GUIDE_QUIET_MS })).toBe(true);
    expect(stageCardNow(g)).toBe(true); // no age known = as before
    expect(stageCardNow({ ...calm, guideStepAgeMs: 0 })).toBe(true); // the guide off: no hold
  });
  it('tester 22 Dec: never while a guide step is active, however old; between steps and after the guide it comes', () => {
    const g = { ...calm, guideOn: true, served: 3, guideStepAgeMs: 10 * STAGE_CARD_GUIDE_QUIET_MS };
    expect(stageCardNow({ ...g, guideStepActive: true })).toBe(false);
    expect(stageCardNow({ ...g, guideStepActive: false })).toBe(true);
    expect(stageCardNow({ ...g, guideOn: false, guideStepActive: true })).toBe(true);
  });
});
