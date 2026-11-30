import { describe, expect, it } from 'vitest';
import { GUIDE_V2_FORCED_STEPS, GUIDE_V2_NEXT_MAX, GUIDE_V2_TEXT_MAX_WORDS } from './config.ts';
import { FIRST_TEN_NEW, FIRST_TEN_OFF, firstTenEvent, firstTenSkip } from './firstTen.ts';
import {
  GUIDE_V2_IDS,
  GUIDE_V2_NEW,
  GUIDE_V2_OFF,
  GUIDE_V2_STARTER_SEEDS,
  GUIDE_V2_STEPS,
  bonusGuideV2,
  openBonus,
  starterSeedsFor,
  canDoNow,
  currentStep,
  forcedCurrent,
  guideV2FromOld,
  guideV2Finished,
  guideV2Hint,
  guideV2Percent,
  guideV2Phase,
  hasDoableStep,
  loadGuideV2,
  nextSteps,
  parseGuideV2,
  serializeGuideV2,
  skip,
  skipForced,
  tick,
  tickGuideV2,
  validateGuideV2,
  type GuideV2State,
} from './guideV2.ts';

const ev = (s: GuideV2State, id: string): GuideV2State => tick(s, GUIDE_V2_STEPS.find((x) => x.id === id)!.event);
/** Done in path order (every step's needs come before it). */
const upTo = (n: number): GuideV2State => GUIDE_V2_STEPS.slice(0, n).reduce((s, st) => ev(s, st.id), GUIDE_V2_NEW);

describe('guide v2 data', () => {
  it('is the 26-step path, valid', () => {
    expect(GUIDE_V2_STEPS).toHaveLength(26);
    expect(validateGuideV2(GUIDE_V2_STEPS)).toEqual([]);
  });
  it('forces steps 1 to 4 only, all skippable; text is short; percent rises to 100', () => {
    expect(GUIDE_V2_STEPS.filter((s) => s.force).map((s) => s.id)).toEqual(GUIDE_V2_IDS.slice(0, GUIDE_V2_FORCED_STEPS));
    for (const s of GUIDE_V2_STEPS) expect(s.text.split(/\s+/).length).toBeLessThanOrEqual(GUIDE_V2_TEXT_MAX_WORDS);
    expect(GUIDE_V2_STEPS.at(-1)?.percent).toBe(100);
    expect(GUIDE_V2_STEPS[0]?.percent).toBe(2);
  });
  it('the first 7 steps pay no gift (the traveller and step 8 do) and events are unique per step', () => {
    expect(GUIDE_V2_STEPS.slice(0, 7).every((s) => s.gift === null)).toBe(true);
    expect(new Set(GUIDE_V2_STEPS.map((s) => s.event)).size).toBe(26);
  });
  it('the validator catches broken data', () => {
    const ok = JSON.parse(JSON.stringify(GUIDE_V2_STEPS));
    const bad = (mut: (a: any[]) => void) => {
      const a = JSON.parse(JSON.stringify(ok));
      mut(a);
      return validateGuideV2(a);
    };
    expect(bad((a) => (a[5].text = 'one two three four five six seven eight nine')).length).toBeGreaterThan(0);
    expect(bad((a) => (a[5].force = true)).length).toBeGreaterThan(0);
    expect(bad((a) => (a[0].skippable = false)).length).toBeGreaterThan(0);
    expect(bad((a) => (a[2].id = a[1].id)).length).toBeGreaterThan(0);
    expect(bad((a) => (a[3].percent = 1)).length).toBeGreaterThan(0);
    expect(bad((a) => (a[25].percent = 99)).length).toBeGreaterThan(0);
    expect(bad((a) => (a[6].needs = ['nope'])).length).toBeGreaterThan(0);
    expect(bad((a) => (a[6].needs = ['harvest_clay'])).length).toBeGreaterThan(0);
    expect(bad((a) => (a[6].target = { kind: 'moon' })).length).toBeGreaterThan(0);
    expect(bad((a) => (a[6].target = { kind: 'block' })).length).toBeGreaterThan(0);
    expect(bad((a) => (a[6].gift = 0)).length).toBeGreaterThan(0);
    expect(bad((a) => (a[6].event = '')).length).toBeGreaterThan(0);
    expect(bad((a) => (a[6].hint = '')).length).toBeGreaterThan(0);
    expect(validateGuideV2([])).not.toEqual([]);
    expect(() => loadGuideV2([{ id: 'x' }])).toThrow();
  });
  it('every target kind is used with its field', () => {
    const kinds = new Set(GUIDE_V2_STEPS.map((s) => s.target.kind));
    expect([...kinds].sort()).toEqual(['block', 'building', 'cell', 'hudButton', 'plot']);
  });
});

describe('forced phase (steps 1 to 4)', () => {
  it('starts at 0 with only the first step offered', () => {
    expect(guideV2Percent(GUIDE_V2_NEW)).toBe(0);
    expect(guideV2Phase(GUIDE_V2_NEW)).toBe('forced');
    expect(nextSteps(GUIDE_V2_NEW).map((n) => n.step.id)).toEqual(['walk']);
    expect(currentStep(GUIDE_V2_NEW)?.id).toBe('walk');
  });
  it('a step ticks on its event, one at a time, in order', () => {
    let s = GUIDE_V2_NEW;
    expect(tick(s, 'block_punched')).toBe(s); // out of turn: nothing
    s = tick(s, 'walk');
    expect(s.done).toEqual(['walk']);
    expect(guideV2Percent(s)).toBe(2);
    expect(forcedCurrent(s)?.id).toBe('punch');
    expect(tick(s, 'walk')).toBe(s); // already done
    expect(tick(s, 'seed_gained')).toBe(s); // forced step 4 not yet
    s = tick(tick(tick(s, 'block_punched'), 'block_placed'), 'seed_gained');
    expect(guideV2Phase(s)).toBe('free');
    expect(guideV2Percent(s)).toBe(8);
  });
  it('an event nobody knows changes nothing', () => {
    expect(tickGuideV2(GUIDE_V2_NEW, 'moon_landing')).toEqual({ state: GUIDE_V2_NEW, ticked: [], gems: 0 });
  });
});

describe('skip', () => {
  it('skips one forced step: resolved, it counts in the bar, the next is offered', () => {
    const s = skip(GUIDE_V2_NEW, 'walk');
    expect(s.skipped).toEqual(['walk']);
    expect(guideV2Percent(s)).toBe(2);
    expect(forcedCurrent(s)?.id).toBe('punch');
  });
  it('cannot skip a step out of turn, an unskippable step or a resolved one', () => {
    expect(skip(GUIDE_V2_NEW, 'punch')).toBe(GUIDE_V2_NEW);
    const free = upTo(4);
    expect(skip(free, 'brew')).toBe(free);
    expect(skip(free, 'nope')).toBe(free);
    expect(skip(free, 'walk')).toBe(free);
  });
  it('the long tap skips all of the forced phase and the free phase starts', () => {
    const s = skipForced(GUIDE_V2_NEW);
    expect(s.skipped).toEqual(GUIDE_V2_IDS.slice(0, 4));
    expect(guideV2Phase(s)).toBe('free');
    expect(guideV2Percent(s)).toBe(8);
    expect(canDoNow(s, 'plant_dirt')).toBe(true); // needs resolved steps
    expect(skipForced(s)).toBe(s);
  });
  it('keeps what was ticked when skipping the rest', () => {
    const s = skipForced(tick(GUIDE_V2_NEW, 'walk'));
    expect(s.done).toEqual(['walk']);
    expect(s.skipped).toEqual(['punch', 'pickup_place', 'first_seed']);
    expect(guideV2Percent(s)).toBe(8);
  });
});

describe('free phase', () => {
  it('flags what can be done now and lists those first', () => {
    const s = upTo(5); // plant_dirt done
    const next = nextSteps(s, 99);
    expect(next[0]).toEqual({ step: GUIDE_V2_STEPS[5], canDoNow: true }); // stone_seed
    expect(next.find((n) => n.step.id === 'splice_first')?.canDoNow).toBe(false); // needs the stone seed
    expect(next.filter((n) => n.canDoNow).length).toBeGreaterThan(0);
    const firstWaiting = next.findIndex((n) => !n.canDoNow);
    expect(next.slice(firstWaiting).every((n) => !n.canDoNow)).toBe(true);
    expect(hasDoableStep(s)).toBe(true);
  });
  it('returns at most GUIDE_V2_NEXT_MAX by default', () => {
    expect(nextSteps(upTo(4)).length).toBeLessThanOrEqual(GUIDE_V2_NEXT_MAX);
  });
  it('steps can be done in any order within their needs', () => {
    let s = upTo(4);
    s = ev(s, 'stone_seed'); // before plant_dirt
    s = ev(s, 'plant_dirt');
    expect(s.done).toContain('stone_seed');
    expect(canDoNow(s, 'splice_first')).toBe(true);
  });
  it('an event for a step whose needs are missing is ignored', () => {
    const s = upTo(4);
    expect(tick(s, 'tavern_built')).toBe(s);
    expect(tick(s, 'brew_collected')).toBe(s);
  });
  it('the tavern steps open after the build; brew and cook wait for the turnip', () => {
    const s = upTo(14); // up to enter_tavern
    expect(s.done.at(-1)).toBe('enter_tavern');
    expect(canDoNow(s, 'prices')).toBe(true);
    expect(canDoNow(s, 'brew')).toBe(true);
    expect(canDoNow(s, 'cook')).toBe(true);
  });
  it('percent is the sum of the done weights and matches the table when done in order', () => {
    expect(guideV2Percent(upTo(8))).toBe(18);
    expect(guideV2Percent(upTo(13))).toBe(40);
    expect(guideV2Percent(upTo(25))).toBe(92);
  });
  it('percent never goes down and has no jump when steps are done out of order', () => {
    let s = upTo(4);
    let last = guideV2Percent(s);
    for (const id of ['stone_seed', 'plant_dirt', 'splice_first', 'harvest_clay', 'fishing']) {
      s = ev(s, id);
      expect(guideV2Percent(s)).toBeGreaterThanOrEqual(last);
      last = guideV2Percent(s);
    }
    expect(last).toBe(8 + 2 + 2 + 3 + 3 + 4); // each step adds the gap to the step before it in the path
  });
  it('all steps done = 100, finished, and the guide ends', () => {
    const s = upTo(26);
    expect(guideV2Percent(s)).toBe(100);
    expect(guideV2Finished(s)).toBe(true);
    expect(s.active).toBe(false);
    expect(nextSteps(s)).toEqual([]);
    expect(tick(s, 'walk')).toBe(s);
  });
  it('a skipped forced step does not block the later steps', () => {
    let s = skipForced(GUIDE_V2_NEW);
    for (const st of GUIDE_V2_STEPS.slice(4)) s = ev(s, st.id);
    expect(guideV2Finished(s)).toBe(true);
    expect(guideV2Percent(s)).toBe(100); // skipped steps count toward the bar
  });
});

describe('gifts', () => {
  it('pays the gift of a ticked step once', () => {
    expect(tickGuideV2(GUIDE_V2_NEW, 'walk')).toMatchObject({ ticked: ['walk'], gems: 0 });
    const withGift = tickGuideV2(upTo(7), 'clay_harvested');
    expect(withGift).toMatchObject({ ticked: ['harvest_clay'], gems: 10 }); // owner: +10 at step 8
    expect(tickGuideV2(withGift.state, 'clay_harvested').ticked).toEqual([]);
  });
  it('the gifts add up to about 100 gems in all, the traveller included', () => {
    const total = GUIDE_V2_STEPS.reduce((n, st) => n + (st.gift ?? 0) + (st.bonus?.gift ?? 0), 0);
    expect(total).toBeGreaterThanOrEqual(95);
    expect(total).toBeLessThanOrEqual(110);
  });
  it('a skipped step pays no gift', () => {
    const s = skipForced(GUIDE_V2_NEW);
    expect(s.skipped).toHaveLength(4);
    expect(tickGuideV2(s, 'walk').gems).toBe(0);
  });
});

describe('the thirsty traveller (an event inside step 5)', () => {
  it('step 5 carries it, it is no step of its own', () => {
    expect(GUIDE_V2_STEPS).toHaveLength(26);
    expect(GUIDE_V2_STEPS[4]?.id).toBe('plant_dirt');
    expect(GUIDE_V2_STEPS[4]?.bonus?.event).toBe('traveller_served');
  });
  it('is not offered in the forced phase, then pays the first gems once; the step does not tick', () => {
    expect(openBonus(GUIDE_V2_NEW)).toBeNull();
    expect(bonusGuideV2(GUIDE_V2_NEW, 'traveller_served').gems).toBe(0);
    const s = upTo(4);
    expect(openBonus(s)?.stepId).toBe('plant_dirt');
    const r = bonusGuideV2(s, 'traveller_served');
    expect(r.gems).toBe(10);
    expect(r.ticked).toEqual([]);
    expect(r.state.done).toEqual(s.done);
    expect(openBonus(r.state)).toBeNull();
    expect(bonusGuideV2(r.state, 'traveller_served').gems).toBe(0);
  });
  it('after the plant step is done the traveller no longer comes', () => {
    expect(bonusGuideV2(upTo(5), 'traveller_served').gems).toBe(0);
  });
  it('a bad bonus is refused by the validator', () => {
    const bad = JSON.parse(JSON.stringify(GUIDE_V2_STEPS));
    bad[4].bonus.gift = 0;
    expect(validateGuideV2(bad).length).toBeGreaterThan(0);
  });
});

describe('starter seeds for a skipped start', () => {
  it('skipping the seed step (or all of the forced phase) gives the data seeds once', () => {
    expect(GUIDE_V2_STARTER_SEEDS).toMatchObject({ dirt_seed: expect.any(Number), stone_seed: expect.any(Number) });
    const all = skipForced(GUIDE_V2_NEW);
    expect(starterSeedsFor(GUIDE_V2_NEW, all)).toEqual(GUIDE_V2_STARTER_SEEDS);
    expect(starterSeedsFor(all, all)).toBeNull(); // not twice
    let s = tick(GUIDE_V2_NEW, 'walk');
    s = tick(s, 'block_punched');
    s = tick(s, 'block_placed');
    const next = skip(s, 'first_seed');
    expect(starterSeedsFor(s, next)).toEqual(GUIDE_V2_STARTER_SEEDS);
  });
  it('no seeds when the seed step was done, or the forced phase goes on', () => {
    expect(starterSeedsFor(GUIDE_V2_NEW, skip(GUIDE_V2_NEW, 'walk'))).toBeNull();
    expect(starterSeedsFor(upTo(3), upTo(4))).toBeNull();
    expect(starterSeedsFor(GUIDE_V2_OFF, skipForced(GUIDE_V2_OFF))).toBeNull();
  });
});

describe('hints', () => {
  it('every step has a hint line', () => {
    for (const s of GUIDE_V2_STEPS) expect(guideV2Hint(s.id).length).toBeGreaterThan(0);
    expect(guideV2Hint('nope')).toBe('');
  });
});

describe('old save mapping', () => {
  it('a finished or skipped old tutorial stays done', () => {
    expect(guideV2FromOld(FIRST_TEN_OFF)).toMatchObject({ active: false, legacyDone: true });
    expect(guideV2FromOld(firstTenSkip(FIRST_TEN_NEW))).toMatchObject({ active: false, legacyDone: true });
    const legacy = guideV2FromOld(FIRST_TEN_OFF);
    expect(guideV2Percent(legacy)).toBe(100);
    expect(nextSteps(legacy)).toEqual([]);
    expect(tick(legacy, 'walk')).toBe(legacy);
    expect(hasDoableStep(legacy)).toBe(false);
  });
  it('a running old tutorial or no old state starts the new guide fresh', () => {
    expect(guideV2FromOld(null)).toEqual(GUIDE_V2_NEW);
    expect(guideV2FromOld(firstTenEvent(FIRST_TEN_NEW, 'zoom'))).toEqual(GUIDE_V2_NEW);
  });
  it('the mapped state is a copy, never the shared constant', () => {
    expect(guideV2FromOld(null)).not.toBe(GUIDE_V2_NEW);
    expect(guideV2FromOld(null).done).not.toBe(GUIDE_V2_NEW.done);
  });
});

describe('storage text', () => {
  it('round trips and drops unknown ids', () => {
    const s = skip(tick(GUIDE_V2_NEW, 'walk'), 'punch');
    expect(parseGuideV2(serializeGuideV2(s), null)).toEqual(s);
    const odd = parseGuideV2(JSON.stringify({ active: true, done: ['walk', 'ghost'], skipped: 'x' }), null);
    expect(odd.done).toEqual(['walk']);
    expect(odd.skipped).toEqual([]);
    expect(odd.bonus).toEqual([]);
    const paid = ev(upTo(4), 'plant_dirt');
    const withBonus = bonusGuideV2(upTo(4), 'traveller_served').state;
    expect(parseGuideV2(serializeGuideV2(withBonus), null).bonus).toEqual(['plant_dirt']);
    expect(paid.done).toContain('plant_dirt');
  });
  it('nothing stored or garbage maps from the old state', () => {
    expect(parseGuideV2(null, FIRST_TEN_OFF).legacyDone).toBe(true);
    expect(parseGuideV2(null, null)).toEqual(GUIDE_V2_NEW);
    expect(parseGuideV2('{not json', FIRST_TEN_OFF).legacyDone).toBe(true);
    expect(parseGuideV2('7', null)).toEqual(GUIDE_V2_NEW);
  });
});
