import { describe, expect, it } from 'vitest';
import { GUIDE_TURN_FAIR_MS, GUIDE_TURN_LAPSE_MS, GUIDE_TURN_RAD, GUIDE_TURN_STEP } from './config.ts';
import { canDoNow, currentStep, GUIDE_V2_NEW, guideV2Step, parseGuideV2, skipTurnStep, tick, tickGuideV2, turnAdd, turnedEnough, turnStepLapses, withTurnStep } from './guideV2.ts';

// TURN STEP (owner 13 Dec: "you can tap to walk, but also that you can turn with the screen").
// 27 DEC: out of the first minute: it comes after the first brew, before the garden door in the back wall.
const walked = () => ['walk', 'hearth_lit', 'guest_served', 'brew_started'].reduce(tick, GUIDE_V2_NEW);
const calm = { shownMs: 0, guestWaiting: false, away: false };

describe('guide turn step', () => {
  it('comes after the first brew, short, skippable, no gift, ticked by a real turn', () => {
    const st = guideV2Step(GUIDE_TURN_STEP)!;
    expect(st.text.split(/\s+/).length).toBeLessThanOrEqual(8);
    expect(st.gift).toBeNull();
    expect(st.skippable).toBe(true);
    expect(canDoNow(GUIDE_V2_NEW, GUIDE_TURN_STEP)).toBe(false);
    expect(canDoNow(tick(GUIDE_V2_NEW, 'walk'), GUIDE_TURN_STEP)).toBe(false); // the first guest and the brew first
    expect(currentStep(walked())?.id).toBe(GUIDE_TURN_STEP);
    const r = tickGuideV2(walked(), 'view_turned');
    expect(r).toMatchObject({ ticked: [GUIDE_TURN_STEP], gems: 0 });
    expect(currentStep(r.state)?.id).toBe('land_walk');
  });
  it('never blocks: it gives way when a guest waits, away from the tavern, or after the lapse time', () => {
    expect(turnStepLapses(walked(), calm)).toBe(false);
    expect(turnStepLapses(walked(), { ...calm, shownMs: GUIDE_TURN_LAPSE_MS - 1 })).toBe(false);
    expect(turnStepLapses(walked(), { ...calm, shownMs: GUIDE_TURN_LAPSE_MS })).toBe(true);
    // T13B-2: a guest that already waits (it came while a slow reader read the walk step) never lapses it before a fair look
    expect(turnStepLapses(walked(), { ...calm, guestWaiting: true })).toBe(false);
    expect(turnStepLapses(walked(), { ...calm, guestWaiting: true, shownMs: GUIDE_TURN_FAIR_MS - 1 })).toBe(false);
    expect(turnStepLapses(walked(), { ...calm, guestWaiting: true, shownMs: GUIDE_TURN_FAIR_MS })).toBe(true);
    expect(GUIDE_TURN_FAIR_MS).toBeLessThan(GUIDE_TURN_LAPSE_MS);
    expect(turnStepLapses(walked(), { ...calm, away: true })).toBe(true);
    // before the walk or once resolved it never lapses
    expect(turnStepLapses(GUIDE_V2_NEW, { ...calm, guestWaiting: true })).toBe(false);
    const gone = skipTurnStep(walked());
    expect(gone.skipped).toEqual([GUIDE_TURN_STEP]);
    expect(currentStep(gone)?.id).toBe('land_walk');
    expect(turnStepLapses(gone, { ...calm, guestWaiting: true })).toBe(false);
    expect(tickGuideV2(gone, 'view_turned').ticked).toEqual([]);
    expect(skipTurnStep(GUIDE_V2_NEW)).toBe(GUIDE_V2_NEW);
  });
  it('a turn of about 30 degrees counts, either way round, across the wrap; a twitch does not', () => {
    expect(turnedEnough(turnAdd(0, 0, 0.1))).toBe(false);
    expect(turnedEnough(turnAdd(0, 0, GUIDE_TURN_RAD + 1e-6))).toBe(true);
    expect(turnedEnough(turnAdd(0, 0, -GUIDE_TURN_RAD - 1e-6))).toBe(true);
    // small steps add up (an eased turn is many frames)
    let acc = 0;
    let yaw = 0;
    for (let i = 0; i < 40; i++) acc = turnAdd(acc, yaw, (yaw += 0.015));
    expect(turnedEnough(acc)).toBe(true);
    // across +-pi it is the short way, not a full circle
    expect(turnAdd(0, Math.PI - 0.05, -Math.PI + 0.05)).toBeCloseTo(0.1, 6);
    expect(turnAdd(0.2, 0, Number.NaN)).toBe(0.2);
  });
  it('existing players past the first step never see it; a run before the walk keeps it', () => {
    const old = parseGuideV2(JSON.stringify({ active: true, legacyDone: false, done: ['walk', 'pour'], skipped: [], bonus: [] }), null);
    expect(old.skipped).toContain(GUIDE_TURN_STEP);
    expect(currentStep(old)?.id).toBe('brew');
    const before = withTurnStep({ ...GUIDE_V2_NEW, turnStep: undefined });
    expect(before.skipped).toEqual([]);
    expect(currentStep(['walk', 'hearth_lit', 'guest_served', 'brew_started'].reduce(tick, before))?.id).toBe(GUIDE_TURN_STEP);
    // a new run (marked) keeps the step after a reload past the walk
    const fresh = parseGuideV2(JSON.stringify(walked()), null);
    expect(currentStep(fresh)?.id).toBe(GUIDE_TURN_STEP);
  });
});
