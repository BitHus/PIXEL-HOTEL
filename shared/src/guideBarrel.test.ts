// FIRST HOUR A2 (13 Dec): the barrel + tap steps after the brew. Shown at the right moment (the barrel step steps aside while the ale
// brews), never a dead end (state events), and stored runs past the brew are not bothered (skipped, never shown).
import { describe, expect, it } from 'vitest';
import { BREW_STILL_LINE, barrelStateEvents, barrelStepsAside } from './guideBrewWait.ts';
import {
  GUIDE_V2_NEW, canDoNow, currentStep, currentStepAside, guideV2Step, parseGuideV2, replayGuideV2, serializeGuideV2, tickGuideV2, withBarrelSteps,
  type GuideV2State,
} from './guideV2.ts';

const run = (events: string[]): GuideV2State => events.reduce((s, e) => tickGuideV2(s, e).state, GUIDE_V2_NEW);
const brewed = (): GuideV2State => run(['walk', 'view_turned', 'hearth_lit', 'guest_served', 'brew_started']);
/** FH-B: the brew started and the land chapter that fills its wait done (back at the bar). */
const landed = (): GuideV2State => run(['walk', 'view_turned', 'hearth_lit', 'guest_served', 'brew_started', 'land_entered', 'turnip_planted', 'block_punched', 'plant_harvested']);

describe('FIRST HOUR A2 barrel + tap steps', () => {
  it('the lines are short and the steps follow the brew', () => {
    for (const id of ['collect_brew', 'load_tap']) {
      const st = guideV2Step(id);
      expect(st, id).toBeDefined();
      expect(st!.text.split(/\s+/).length).toBeLessThanOrEqual(8);
      expect(st!.gift).toBeNull(); // no new money
    }
    expect(BREW_STILL_LINE.split(/\s+/).length).toBeLessThanOrEqual(8);
    expect(canDoNow(run(['walk', 'view_turned', 'hearth_lit', 'guest_served']), 'collect_brew')).toBe(false);
    expect(canDoNow(brewed(), 'collect_brew')).toBe(true);
    expect(canDoNow(brewed(), 'load_tap')).toBe(false);
    expect(canDoNow(tickGuideV2(brewed(), 'brew_collected').state, 'load_tap')).toBe(true);
    expect(tickGuideV2(tickGuideV2(brewed(), 'brew_collected').state, 'tap_loaded').state.done).toContain('load_tap');
  });

  it('FH-B: while the ale brews the land chapter leads first (the brew wait is filled on the land, never idle)', () => {
    const s = brewed();
    const brewing = [{ readyAt: 1000 }];
    expect(currentStepAside(s, barrelStepsAside(s, brewing, 500))?.id).toBe('land_walk');
    expect(currentStepAside(s, barrelStepsAside(s, brewing, 1000))?.id).toBe('land_walk'); // ready meanwhile: the chapter is finished first
  });

  it('while the ale brews the barrel step steps aside for the cook step; once ready it leads', () => {
    const s = landed();
    const brewing = [{ readyAt: 1000 }];
    expect(barrelStepsAside(s, brewing, 500)).toEqual(['collect_brew']);
    expect(currentStepAside(s, barrelStepsAside(s, brewing, 500))?.id).toBe('cook');
    expect(barrelStepsAside(s, brewing, 1000)).toEqual([]);
    expect(currentStepAside(s, barrelStepsAside(s, brewing, 1000))?.id).toBe('collect_brew');
    expect(barrelStepsAside(s, [], 500)).toEqual([]);
  });

  it('when only the barrel step is left it still leads (never "nothing to do")', () => {
    const s: GuideV2State = { ...brewed(), done: ['walk', 'turn', 'light_hearth', 'pour', 'brew', 'land_walk', 'plant_turnip', 'punch', 'harvest_land', 'cook', 'decorate', 'square'] };
    expect(currentStepAside(s, ['collect_brew'])?.id).toBe('collect_brew');
    expect(currentStepAside(s, [])?.id).toBe(currentStep(s)?.id);
  });

  it('never a dead end: missed moments tick from state', () => {
    const s = brewed();
    expect(barrelStateEvents(s, 1, true)).toEqual([]); // still in the barrel
    expect(barrelStateEvents(s, 0, true)).toEqual(['brew_collected']); // gone from the barrel, mugs in the bag
    expect(barrelStateEvents(s, 0, false)).toEqual(['brew_collected', 'tap_loaded']); // collected and loaded while not listening
    const collected = tickGuideV2(s, 'brew_collected').state;
    expect(barrelStateEvents(collected, 0, true)).toEqual([]);
    expect(barrelStateEvents(collected, 0, false)).toEqual(['tap_loaded']);
    expect(barrelStateEvents(run(['walk', 'view_turned', 'hearth_lit', 'guest_served']), 0, false)).toEqual([]); // before the brew: nothing
    let t = s;
    for (const e of barrelStateEvents(s, 0, false)) t = tickGuideV2(t, e).state;
    expect(t.done).toEqual(expect.arrayContaining(['collect_brew', 'load_tap']));
  });

  it('a stored run past the brew skips the new steps; one before the brew meets them', () => {
    const old = (done: string[]): string => JSON.stringify({ active: true, legacyDone: false, done, skipped: [], bonus: [], turnStep: true });
    const past = parseGuideV2(old(['walk', 'turn', 'pour', 'brew']), null);
    expect(past.skipped).toEqual(expect.arrayContaining(['collect_brew', 'load_tap']));
    expect(past.barrelSteps).toBe(true);
    expect(currentStep(past)?.id).toBe('cook');
    const before = parseGuideV2(old(['walk', 'turn', 'pour']), null);
    expect(before.skipped).toEqual(['light_hearth']); // STORY 23 DEC: past the walk, so no beginning any more
    expect(before.barrelSteps).toBe(true);
    // A marked run keeps its steps over a reload.
    const marked = parseGuideV2(serializeGuideV2(brewed()), null);
    expect(marked.skipped).not.toContain('collect_brew');
    expect(canDoNow(marked, 'collect_brew')).toBe(true);
    // Inactive runs are unchanged; new and replayed runs carry the mark.
    const off: GuideV2State = { active: false, legacyDone: true, done: [], skipped: [], bonus: [] };
    expect(withBarrelSteps(off)).toBe(off);
    expect(GUIDE_V2_NEW.barrelSteps).toBe(true);
    expect(replayGuideV2(past).barrelSteps).toBe(true);
  });
});
