import { describe, expect, it } from 'vitest';
import { GUIDE_LAND_STEPS, GUIDE_V2_FORCED_STEPS, GUIDE_V2_NEXT_MAX, GUIDE_V2_SEED_STEP, GUIDE_V2_TEXT_MAX_WORDS, GUIDE_V2_VETERAN_LEVEL } from './config.ts';
import { FIRST_TEN_NEW, FIRST_TEN_OFF, firstTenEvent, firstTenSkip } from './firstTen.ts';
import { FROG_BEAT_IDS } from './frogStory.ts';
import {
  guideV2ForPlayer,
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
  currentStepAside,
  forcedCurrent,
  guideV2FromOld,
  guideV2Finished,
  guideV2Hint,
  guideV2Percent,
  guideV2Phase,
  hasDoableStep,
  isShown,
  replayGuideV2,
  loadGuideV2,
  GUIDE_TEACHES,
  guideTaught,
  withLandSteps,
  nextAfterDone,
  nextSteps,
  parseGuideV2,
  serializeGuideV2,
  skip, skipWithRest, pauseGuideV2, resumeGuideV2,
  skipForced,
  skipAll,
  tick,
  tickGuideV2,
  validateGuideV2,
  type GuideV2State,
} from './guideV2.ts';

const ev = (s: GuideV2State, id: string): GuideV2State => tick(s, GUIDE_V2_STEPS.find((x) => x.id === id)!.event);
const SHOWN = GUIDE_V2_STEPS.filter(isShown).map((s) => s.id);
/** Tick the steps in path order, repeated until nothing more ticks (a need may point at a later step). */
const evAll = (ids: string[], from: GuideV2State): GuideV2State => {
  let s = from;
  for (let pass = 0; pass < ids.length; pass++) s = ids.reduce(ev, s);
  return s;
};
/** The first n SHOWN steps done, ticking again until nothing more can (a need may point at a later step, e.g. the realm seed steps wait for the pour). */
const upTo = (n: number): GuideV2State => {
  const ids = SHOWN.slice(0, n);
  let s = GUIDE_V2_NEW;
  for (let pass = 0; pass < ids.length; pass++) s = ids.reduce(ev, s);
  return s;
};
/** The forced phase is over (today only the walk step is shown in it) and the hearth (23 Dec) is done. */
const free = (): GuideV2State => upTo(2);

describe('guide v2 data', () => {
  it('shows only what the 3D game can do today; the rest keeps its data', () => {
    // GUIDE CUT (8 Dec): 22 shown steps -> 7, the hook only; the rest moved to the New cards of staged discovery (movedTo).
    // owner 13 Dec: no prices step; FIRST HOUR A2: + barrel, + tap; FH-B (15 Dec): the land chapter fills the brew wait (path order = play order)
    expect(SHOWN).toEqual(['walk', 'light_hearth', 'pour', 'brew', 'turn', 'land_walk', 'plant_turnip', 'punch', 'harvest_land', 'collect_brew', 'load_tap', 'decorate', 'cook', 'square']);
    // W8: build_tavern is deleted (the tavern already stands); nothing needs it any more.
    expect(GUIDE_V2_IDS).not.toContain('build_tavern');
    expect(GUIDE_V2_STEPS.some((s) => s.needs.includes('build_tavern') || s.event === 'tavern_built')).toBe(false);
  });
  it('GUIDE CUT: every step that left the guide names the New card that teaches it now, and never ticks', () => {
    const moved = Object.fromEntries(GUIDE_V2_STEPS.filter((s) => s.movedTo !== undefined).map((s) => [s.id, s.movedTo]));
    expect(moved).toEqual({
      pickup_place: 'land', first_seed: 'land', plant_dirt: 'land', stone_seed: 'land', splice_first: 'land',
      fishing: 'lake', spend_gems: 'square', cellar: 'cellar', mine_shaft: 'mine', crypt: 'crypt', quests: 'quests', board: 'commissions', craving: 'cravings',
    });
    for (const id of Object.keys(moved)) expect(isShown(GUIDE_V2_STEPS.find((s) => s.id === id)!)).toBe(false);
    let s = tick(GUIDE_V2_NEW, 'walk');
    for (const e of ['land_entered', 'block_punched', 'seed_gained', 'fish_caught', 'crypt_entered', 'quests_opened', 'drop_picked']) expect(tick(s, e)).toBe(s); // the land chapter waits for the brew
    s = tick(s, 'guest_served');
    expect(s.done).toEqual(['walk', 'pour']);
    expect(tick(s, 'view_turned')).toBe(s); // 27 Dec: turning the view is taught after the first brew
    expect(tick(tick(s, 'brew_started'), 'view_turned').done).toEqual(['walk', 'pour', 'brew', 'turn']);
  });
  it('a bad movedTo is refused', () => {
    const a = JSON.parse(JSON.stringify(GUIDE_V2_STEPS));
    a[1].movedTo = 'moon';
    expect(validateGuideV2(a).some((e) => e.includes('movedTo'))).toBe(true);
  });
  it('a need may point at a later step but never at itself or an unknown id', () => {
    const ok = JSON.parse(JSON.stringify(GUIDE_V2_STEPS));
    expect(validateGuideV2(ok)).toEqual([]);
    ok[1].needs = [ok[1].id];
    expect(validateGuideV2(ok).length).toBeGreaterThan(0);
    ok[1].needs = ['nope'];
    expect(validateGuideV2(ok).length).toBeGreaterThan(0);
  });
  it('is the 35-step data (14 shown: + light_hearth 23 Dec, + turn, - prices, + collect_brew, + load_tap on 13 Dec; + the land chapter with plant_turnip 15 Dec), valid', () => {
    expect(GUIDE_V2_STEPS).toHaveLength(35);
    expect(validateGuideV2(GUIDE_V2_STEPS)).toEqual([]);
  });
  it('W8: forces only the walk (the block steps are a free chapter now), skippable; text is short; percent rises to 100', () => {
    expect(GUIDE_V2_FORCED_STEPS).toBe(1);
    expect(GUIDE_V2_STEPS.filter((s) => s.force).map((s) => s.id)).toEqual(['walk']);
    expect(GUIDE_V2_STEPS.filter((s) => s.force).map((s) => s.id)).toEqual(GUIDE_V2_IDS.slice(0, GUIDE_V2_FORCED_STEPS));
    for (const s of GUIDE_V2_STEPS) expect(s.text.split(/\s+/).length).toBeLessThanOrEqual(GUIDE_V2_TEXT_MAX_WORDS);
    expect(GUIDE_V2_STEPS.at(-1)?.percent).toBe(100);
    expect(GUIDE_V2_STEPS[0]?.percent).toBe(2);
  });
  it('GUIDE CUT: the guide ends on the castle square, after the first guest', () => {
    expect(SHOWN.at(-1)).toBe('square');
    const base = upTo(SHOWN.length - 1);
    expect(guideV2Percent(base)).toBeLessThan(100);
    const end = tick(base, 'square_visited');
    expect(guideV2Percent(end)).toBe(100);
    expect(end.active).toBe(false);
    // standing on the square before the first guest ticks nothing (a new game starts there)
    const w = tick(GUIDE_V2_NEW, 'walk');
    expect(tick(w, 'square_visited')).toBe(w);
  });
  it('27 DEC: the square step points at the front door and says why you go (root ale needs a potato)', () => {
    const sq = GUIDE_V2_STEPS.find((x) => x.id === 'square')!;
    expect(sq.target).toEqual({ kind: 'cell', where: 'front_door' });
    expect(sq.text).toMatch(/glowing ring.*town/);
    expect(sq.hint).toMatch(/front door/);
    expect(sq.hint).toMatch(/Seed Barrow/);
  });
  it('a skipped start still caps at 100 through the cut guide', () => {
    let s = skipForced(GUIDE_V2_NEW);
    s = evAll(SHOWN.filter((id) => !GUIDE_V2_STEPS.find((x) => x.id === id)!.force), s);
    expect(guideV2Percent(s)).toBe(100);
    expect(s.active).toBe(false);
    expect(s.done).toEqual(expect.arrayContaining(['pour', 'square']));
  });
  it('the walk pays no gift (the traveller and the pour do) and events are unique per step', () => {
    expect(GUIDE_V2_STEPS[0]?.gift).toBeNull();
    expect(new Set(GUIDE_V2_STEPS.map((s) => s.event)).size).toBe(35);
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
    expect(bad((a) => (a[a.length - 1].percent = 99)).length).toBeGreaterThan(0);
    expect(bad((a) => (a[6].needs = ['nope'])).length).toBeGreaterThan(0);
    expect(bad((a) => (a[6].target = { kind: 'moon' })).length).toBeGreaterThan(0);
    expect(bad((a) => (a[6].target = { kind: 'block' })).length).toBeGreaterThan(0);
    expect(bad((a) => (a[6].gift = 0)).length).toBeGreaterThan(0);
    expect(bad((a) => (a[6].event = '')).length).toBeGreaterThan(0);
    expect(bad((a) => (a[6].hint = '')).length).toBeGreaterThan(0);
    expect(bad((a) => (a[6].available = 'no')).length).toBeGreaterThan(0);
    expect(validateGuideV2([])).not.toEqual([]);
    expect(() => loadGuideV2([{ id: 'x' }])).toThrow();
  });
  it('every target kind is used with its field', () => {
    const kinds = new Set(GUIDE_V2_STEPS.map((s) => s.target.kind));
    expect([...kinds].sort()).toEqual(['block', 'building', 'cell', 'hudButton', 'plot']);
  });
});

describe('forced phase', () => {
  it('starts at 0 with only the walk step offered', () => {
    expect(guideV2Percent(GUIDE_V2_NEW)).toBe(0);
    expect(guideV2Phase(GUIDE_V2_NEW)).toBe('forced');
    expect(nextSteps(GUIDE_V2_NEW).map((n) => n.step.id)).toEqual(['walk']);
    expect(currentStep(GUIDE_V2_NEW)?.id).toBe('walk');
  });
  it('an event out of turn waits; walking ends the forced phase, the land chapter never blocks the first pour', () => {
    expect(tick(GUIDE_V2_NEW, 'guest_served')).toBe(GUIDE_V2_NEW);
    const s = tick(GUIDE_V2_NEW, 'walk');
    expect(s.done).toEqual(['walk']);
    expect(forcedCurrent(s)).toBeNull();
    expect(guideV2Phase(s)).toBe('free');
    expect(currentStep(s)?.id).toBe('light_hearth');
    expect(tick(s, 'walk')).toBe(s);
  });
  it('a hidden step never ticks, even when its event arrives; a land step waits for its chapter', () => {
    expect(isShown(GUIDE_V2_STEPS.find((s) => s.id === 'harvest_clay')!)).toBe(false);
    expect(tick(free(), 'clay_harvested')).toEqual(free());
    expect(canDoNow(free(), 'harvest_clay')).toBe(false);
    expect(tick(free(), 'block_punched')).toEqual(free());
    expect(canDoNow(free(), 'punch')).toBe(false);
  });
  it('an event nobody knows changes nothing', () => {
    expect(tickGuideV2(GUIDE_V2_NEW, 'moon_landing')).toEqual({ state: GUIDE_V2_NEW, ticked: [], gems: 0 });
  });
});

describe('skip', () => {
  it('skips the forced step: resolved, it counts in the bar, the next is offered', () => {
    const s = skip(GUIDE_V2_NEW, 'walk');
    expect(s.skipped).toEqual(['walk']);
    expect(guideV2Percent(s)).toBe(guideV2Percent(upTo(1)));
    expect(currentStep(s)?.id).toBe('light_hearth');
  });
  it('2 JAN: every step a player sees can be skipped, and what hangs on a skipped step goes with it', () => {
    expect(GUIDE_V2_STEPS.filter((s) => isShown(s) && !s.skippable)).toEqual([]);
    let s = GUIDE_V2_NEW;
    for (let i = 0; i < GUIDE_V2_STEPS.length && s.active; i++) s = skipWithRest(s, currentStep(s)!.id);
    expect(s.active).toBe(false);
    expect(guideV2Percent(s)).toBe(100);
    const noBrew = skipWithRest(skip(skip(skip(GUIDE_V2_NEW, 'walk'), 'light_hearth'), 'pour'), 'brew');
    expect(noBrew.skipped).toEqual(expect.arrayContaining(['brew', 'collect_brew', 'load_tap']));
    expect(skipWithRest(noBrew, 'brew')).toBe(noBrew);
  });
  it("2 JAN 'Later': off at once, over a reload too, and on again where it stopped", () => {
    const at = upTo(4);
    const off = pauseGuideV2(at);
    expect(off.active).toBe(false);
    expect(parseGuideV2(serializeGuideV2(off), null)).toEqual(off);
    expect(tick(off, 'brew_started')).toBe(off);
    expect(resumeGuideV2(off)).toEqual(at);
    expect(resumeGuideV2(at)).toBe(at);
    expect(pauseGuideV2(off)).toBe(off);
  });
  it('cannot skip a step out of turn, hidden or resolved', () => {
    expect(skip(GUIDE_V2_NEW, 'harvest_clay')).toBe(GUIDE_V2_NEW);
    expect(skip(GUIDE_V2_NEW, 'punch')).toBe(GUIDE_V2_NEW);
    const f = free();
    for (const id of ['punch', 'harvest_clay', 'walk', 'nope']) expect(skip(f, id)).toBe(f);
  });
  it('the long tap skips the shown forced steps only', () => {
    const s = skipForced(GUIDE_V2_NEW);
    expect(s.skipped).toEqual(['walk']);
    expect(guideV2Phase(s)).toBe('free');
    expect(skipForced(s)).toBe(s);
  });
  it('18E-2: the old-hand skip ends the whole guide at once, from the start and mid-run, keeping what was done', () => {
    for (const from of [GUIDE_V2_NEW, free(), upTo(5)]) {
      const s = skipAll(from);
      expect(s.active).toBe(false);
      expect(guideV2Phase(s)).toBe('off');
      expect(guideV2Finished(s)).toBe(true);
      expect(s.done).toEqual(from.done);
      expect(nextSteps(s)).toEqual([]);
      expect(tickGuideV2(s, 'walk').gems).toBe(0);
      // a reload keeps it over
      expect(parseGuideV2(serializeGuideV2(s), null).active).toBe(false);
    }
    expect(skipAll(GUIDE_V2_OFF)).toBe(GUIDE_V2_OFF);
  });
});

describe('free phase', () => {
  it('offers the first guest first, then the rest in path order, at most GUIDE_V2_NEXT_MAX', () => {
    expect(nextSteps(free()).map((n) => n.step.id)).toEqual(['pour', 'brew', 'decorate']);
    expect(nextSteps(free()).length).toBeLessThanOrEqual(GUIDE_V2_NEXT_MAX);
    expect(hasDoableStep(free())).toBe(true);
  });
  it('a need on a hidden step counts as met; a need on a shown step still waits', () => {
    for (const id of ['pour', 'brew', 'cook', 'decorate']) expect(canDoNow(free(), id), id).toBe(true);
    expect(canDoNow(free(), 'square')).toBe(false);
    expect(canDoNow(ev(free(), 'pour'), 'square')).toBe(true);
  });
  it('steps can be done in any order and the bar only goes up', () => {
    let s = free();
    let last = guideV2Percent(s);
    for (const id of ['decorate', 'cook', 'pour', 'square']) {
      s = ev(s, id);
      expect(s.done).toContain(id);
      expect(guideV2Percent(s)).toBeGreaterThan(last);
      last = guideV2Percent(s);
    }
    expect(last).toBeLessThan(100);
  });
  it('every shown step done = 100, finished, and the guide ends', () => {
    expect(guideV2Percent(upTo(SHOWN.length - 1))).toBeLessThan(100);
    const s = upTo(SHOWN.length);
    expect(guideV2Percent(s)).toBe(100);
    expect(guideV2Finished(s)).toBe(true);
    expect(s.active).toBe(false);
    expect(nextSteps(s)).toEqual([]);
    expect(tick(s, 'walk')).toBe(s);
  });
  it('a skipped start still reaches 100', () => {
    const s = evAll(SHOWN.slice(1), skipForced(GUIDE_V2_NEW));
    expect(guideV2Finished(s)).toBe(true);
    expect(guideV2Percent(s)).toBe(100);
  });
});

describe('stored states of current players', () => {
  const stored = (done: string[], skipped: string[] = [], bonus: string[] = []) => parseGuideV2(JSON.stringify({ active: true, legacyDone: false, done, skipped, bonus }), null);
  it('a player who only walked goes to the first guest (a stored run from before the turn step never sees it)', () => {
    const s = stored(['walk']);
    expect(s.skipped).toEqual(['light_hearth', 'turn']);
    expect(guideV2Phase(s)).toBe('free');
    expect(currentStep(s)?.id).toBe('pour');
  });
  it('a player who skipped the old forced steps and waits at the tavern front gets unstuck', () => {
    const s = stored([], ['walk', 'punch', 'pickup_place', 'first_seed']);
    for (const id of ['pour', 'brew', 'cook']) expect(canDoNow(s, id), id).toBe(true);
    expect(guideV2Percent(s)).toBeGreaterThan(0);
  });
  it('steps resolved long ago still count, and the bar still ends at 100', () => {
    const s = stored(['walk', 'punch', 'pickup_place', 'first_seed', 'plant_dirt']);
    const end = evAll(SHOWN.slice(1), s);
    expect(guideV2Percent(end)).toBe(100);
    expect(end.active).toBe(false);
  });
  it('a stored run with every shown step done ends by itself', () => {
    expect(stored([...SHOWN]).active).toBe(false);
  });
});

describe('gifts', () => {
  it('pays the gift of a ticked step once', () => {
    const r = tickGuideV2(free(), 'guest_served');
    expect(r).toMatchObject({ ticked: ['pour'], gems: 10 });
    expect(tickGuideV2(r.state, 'guest_served').ticked).toEqual([]);
  });
  it('the shown gifts (traveller included) stay at or under the owner total of about 100', () => {
    const total = GUIDE_V2_STEPS.filter(isShown).reduce((n, st) => n + (st.gift ?? 0) + (st.bonus?.gift ?? 0), 0);
    expect(total).toBe(30); // owner 13 Dec: the prices step (5) is gone. GUIDE CUT: the moved steps' gifts (fishing, cellar, mine, crypt) are no longer paid by the guide
  });
  it('a skipped step pays no gift', () => {
    expect(tickGuideV2(skipForced(GUIDE_V2_NEW), 'walk').gems).toBe(0);
  });
  it('a replay never pays the same gift or bonus twice', () => {
    let s = bonusGuideV2(free(), 'traveller_served').state;
    s = ev(s, 'pour');
    let again = ev(replayGuideV2(s), 'walk');
    expect(bonusGuideV2(again, 'traveller_served').gems).toBe(0);
    const paid = tickGuideV2(again, 'guest_served');
    expect(paid).toMatchObject({ ticked: ['pour'], gems: 0 });
    again = paid.state;
    expect(tickGuideV2(again, 'brew_started').gems).toBe(5); // not done before: still pays
    expect(parseGuideV2(serializeGuideV2(replayGuideV2(replayGuideV2(s))), null).paid).toEqual(['walk', 'light_hearth', 'pour']);
  });
});

describe('I2 first 10 minutes: the order after the first guest and the "Next" line', () => {
  it('after the first pour the guide leads through the brew, the land, the tap, the chair, the cooking and the square', () => {
    let s = tick(GUIDE_V2_NEW, 'walk');
    expect(currentStep(s)?.id).toBe('light_hearth'); // STORY 23 DEC
    s = tick(s, 'hearth_lit');
    expect(currentStep(s)?.id).toBe('pour');
    s = tick(s, 'guest_served');
    expect(currentStep(s)?.id).toBe('brew');
    s = tick(s, 'brew_started'); // the brew step ticks when the brew STARTS (8 minutes of waiting are not a step)
    expect(currentStep(s)?.id).toBe('turn'); // 27 DEC: out of the first minute, to where the next thing (the garden door) is in the back wall
    s = tick(s, 'view_turned');
    // FH-B LAND CHAPTER: the brew wait is filled on your land: out the garden door, plant the turnips, punch a block, harvest
    expect(currentStep(s)?.id).toBe('land_walk');
    expect(currentStepAside(s, ['collect_brew'])?.id).toBe('land_walk');
    s = tick(s, 'land_entered');
    expect(currentStep(s)?.id).toBe('plant_turnip');
    s = tick(s, 'turnip_planted');
    expect(currentStep(s)?.id).toBe('punch');
    s = tick(s, 'block_punched');
    expect(currentStep(s)?.id).toBe('harvest_land');
    s = tick(s, 'plant_harvested');
    expect(currentStep(s)?.id).toBe('collect_brew'); // FIRST HOUR A2: back at the bar the barrel step is next ...
    expect(currentStepAside(s, ['collect_brew'])?.id).toBe('decorate'); // ... but while the ale still brews it steps aside for the chair
    s = tick(s, 'brew_collected');
    expect(currentStep(s)?.id).toBe('load_tap');
    s = tick(s, 'tap_loaded');
    expect(currentStep(s)?.id).toBe('decorate'); // 27 DEC: the chair before the cooking, while the turnips grow
    expect(tick(s, 'prices_set')).toBe(s); // owner 13 Dec: no price step
    s = tick(s, 'wall_piece_hung');
    expect(currentStep(s)?.id).toBe('cook');
    s = tick(s, 'dish_stocked');
    expect(currentStep(s)?.id).toBe('square');
  });
  it('nextAfterDone names the next step only when a step was newly done', () => {
    const walked = ['walk', 'hearth_lit'].reduce(tick, GUIDE_V2_NEW);
    expect(nextAfterDone(GUIDE_V2_NEW, tick(GUIDE_V2_NEW, 'walk'))?.id).toBe('light_hearth');
    expect(nextAfterDone(GUIDE_V2_NEW, walked)?.id).toBe('pour');
    expect(nextAfterDone(walked, walked)).toBeNull();
    expect(nextAfterDone(GUIDE_V2_NEW, skipForced(GUIDE_V2_NEW))).toBeNull(); // a skip is not a done step
    const poured = tick(walked, 'guest_served');
    expect(nextAfterDone(walked, poured)?.id).toBe('brew');
    expect(nextAfterDone(walked, { ...poured, active: false })).toBeNull();
  });
  it('every shown step line stays short enough for one toast with its gift', () => {
    for (const st of GUIDE_V2_STEPS.filter(isShown)) expect(`Guide: +10 gems. Next: ${st.text}.`.length, st.id).toBeLessThanOrEqual(80);
  });
});

describe('the thirsty traveller (the first guest)', () => {
  it('sits on the pour step while the plant step is hidden', () => {
    expect(GUIDE_V2_STEPS.find((s) => s.bonus)?.id).toBe('pour');
  });
  it('is not offered in the forced phase, then pays once; the step does not tick by it', () => {
    expect(openBonus(GUIDE_V2_NEW)).toBeNull();
    expect(bonusGuideV2(GUIDE_V2_NEW, 'traveller_served').gems).toBe(0);
    const s = free();
    expect(openBonus(s)?.stepId).toBe('pour');
    const r = bonusGuideV2(s, 'traveller_served');
    expect(r.gems).toBe(10);
    expect(r.ticked).toEqual([]);
    expect(r.state.done).toEqual(s.done);
    expect(openBonus(r.state)).toBeNull();
    expect(bonusGuideV2(r.state, 'traveller_served').gems).toBe(0);
  });
  it('a state that was paid under the old step is not paid again', () => {
    expect(bonusGuideV2({ ...free(), bonus: ['plant_dirt'] }, 'traveller_served').gems).toBe(0);
  });
  it('after the pour step is done the traveller no longer comes', () => {
    expect(bonusGuideV2(ev(free(), 'pour'), 'traveller_served').gems).toBe(0);
  });
  it('a bad bonus is refused by the validator', () => {
    const bad = JSON.parse(JSON.stringify(GUIDE_V2_STEPS));
    bad.find((x: { bonus?: unknown }) => x.bonus).bonus.gift = 0;
    expect(validateGuideV2(bad).length).toBeGreaterThan(0);
  });
});

describe('starter seeds for a skipped start', () => {
  it('W8: skipping the walk (the whole forced phase now) never gives seeds; the (hidden) seed step itself cannot be skipped', () => {
    expect(GUIDE_V2_STEPS.find((s) => s.id === GUIDE_V2_SEED_STEP)).toMatchObject({ force: false, skippable: false, event: 'seed_gained' });
    const skippedWalk = skip(GUIDE_V2_NEW, 'walk');
    expect(skippedWalk.skipped).toEqual(['walk']);
    expect(starterSeedsFor(GUIDE_V2_NEW, skippedWalk)).toBeNull();
    // a replay and a second skip: still nothing (no seed faucet)
    expect(starterSeedsFor(replayGuideV2(skippedWalk), skipForced(replayGuideV2(skippedWalk)))).toBeNull();
    // a state stored with the seed step skipped long ago is not paid on a later change
    const old: GuideV2State = { ...GUIDE_V2_NEW, skipped: ['walk', 'punch', 'pickup_place', 'first_seed'] };
    expect(starterSeedsFor(old, tick(old, 'guest_served'))).toBeNull();
  });
  it('nothing is given while the seed step is not skipped', () => {
    expect(GUIDE_V2_STARTER_SEEDS).toMatchObject({ dirt_seed: expect.any(Number), stone_seed: expect.any(Number) });
    expect(starterSeedsFor(GUIDE_V2_NEW, skipForced(GUIDE_V2_NEW))).toBeNull();
    expect(starterSeedsFor(GUIDE_V2_OFF, skipForced(GUIDE_V2_OFF))).toBeNull();
  });
  it('the rule still gives them once a state skips the seed step', () => {
    const after: GuideV2State = { ...GUIDE_V2_NEW, skipped: ['walk', 'punch', 'pickup_place', 'first_seed'] };
    expect(starterSeedsFor(GUIDE_V2_NEW, after)).toEqual(GUIDE_V2_STARTER_SEEDS);
    expect(starterSeedsFor(after, after)).toBeNull();
  });
});

describe('hints', () => {
  it('points to early seating, the starter crop time and the next brew after collection', () => {
    expect(guideV2Hint('brew')).toContain('chair in First buys');
    expect(guideV2Hint('plant_turnip')).toContain('45 seconds');
    expect(guideV2Hint('load_tap')).toContain('2 turnips and 1 potato');
  });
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
    expect(odd.skipped).toEqual(['light_hearth', 'turn']); // a stored run from before the turn step, past the walk: it never sees it
    expect(odd.turnStep).toBe(true);
    // a run before the walk is a new run: it keeps the turn step
    expect(parseGuideV2(JSON.stringify({ active: true, done: [], skipped: [], bonus: [] }), null)).toMatchObject({ skipped: [], turnStep: true });
    expect(odd.bonus).toEqual([]);
    const withBonus = bonusGuideV2(free(), 'traveller_served').state;
    expect(parseGuideV2(serializeGuideV2(withBonus), null).bonus).toEqual(['pour']);
  });
  it('nothing stored or garbage maps from the old state', () => {
    expect(parseGuideV2(null, FIRST_TEN_OFF).legacyDone).toBe(true);
    expect(parseGuideV2(null, null)).toEqual(GUIDE_V2_NEW);
    expect(parseGuideV2('{not json', FIRST_TEN_OFF).legacyDone).toBe(true);
    expect(parseGuideV2('7', null)).toEqual(GUIDE_V2_NEW);
  });
});

describe('RUN 3D-5 #18: a returning player on a device without the guide key', () => {
  it('an untouched guide of a player at the veteran level is done (legacy), never forced from 0%', () => {
    const s = guideV2ForPlayer(GUIDE_V2_NEW, GUIDE_V2_VETERAN_LEVEL);
    expect(s.active).toBe(false);
    expect(s.legacyDone).toBe(true);
    expect(guideV2ForPlayer(GUIDE_V2_NEW, 4).legacyDone).toBe(true);
  });
  it('a new player (level 1) or a guide that moved keeps its state', () => {
    expect(guideV2ForPlayer(GUIDE_V2_NEW, 1)).toBe(GUIDE_V2_NEW);
    const walked = { ...GUIDE_V2_NEW, done: [GUIDE_V2_IDS[0]!] };
    expect(guideV2ForPlayer(walked, 9)).toBe(walked);
    const skipped = { ...GUIDE_V2_NEW, skipped: [GUIDE_V2_IDS[0]!] };
    expect(guideV2ForPlayer(skipped, 9)).toBe(skipped);
    expect(guideV2ForPlayer(GUIDE_V2_OFF, 9)).toBe(GUIDE_V2_OFF);
  });
});

describe('FH-B LAND CHAPTER: the brew wait is filled on your land (W8 chapter back, shorter)', () => {
  const CHAPTER = ['land_walk', 'plant_turnip', 'punch', 'harvest_land'];
  const EVENTS = ['land_entered', 'turnip_planted', 'block_punched', 'plant_harvested'];
  const OLD = ['pickup_place', 'first_seed', 'plant_dirt'];
  const brewing = (): GuideV2State => ['walk', 'hearth_lit', 'guest_served', 'brew_started', 'view_turned'].reduce(tick, GUIDE_V2_NEW);
  it('four shown steps right after the brew (27 Dec: and the turn of the view), in play order, each with its own event; the old seed steps stay hidden', () => {
    expect(GUIDE_LAND_STEPS).toEqual(CHAPTER);
    const at = GUIDE_V2_IDS.indexOf('brew');
    expect(SHOWN.slice(SHOWN.indexOf('turn') + 1, SHOWN.indexOf('turn') + 5)).toEqual(CHAPTER);
    expect(GUIDE_V2_IDS.indexOf('land_walk')).toBe(at + 2);
    expect(CHAPTER.map((id) => GUIDE_V2_STEPS.find((s) => s.id === id)!.event)).toEqual(EVENTS);
    for (const id of CHAPTER) expect(isShown(GUIDE_V2_STEPS.find((s) => s.id === id)!), id).toBe(true);
    for (const id of OLD) expect(isShown(GUIDE_V2_STEPS.find((s) => s.id === id)!), id).toBe(false);
    expect(GUIDE_V2_STEPS.find((s) => s.id === 'land_walk')!.needs).toEqual(['brew']);
    // no land step pays gems (the gift total is OWNER OPEN) ; each can be skipped (owner 2 Jan)
    for (const id of CHAPTER) expect(GUIDE_V2_STEPS.find((s) => s.id === id)).toMatchObject({ gift: null, skippable: true, force: false });
  });
  it('the chapter waits for the brew: before it, its events tick nothing (the first pour is never held hostage)', () => {
    const poured = ['walk', 'view_turned', 'hearth_lit', 'guest_served'].reduce(tick, GUIDE_V2_NEW);
    for (const e of EVENTS) expect(tick(poured, e), e).toBe(poured);
    expect(currentStep(poured)?.id).toBe('brew');
  });
  it('steps can be done in any order inside the chapter (punch before planting), harvest waits for the planting', () => {
    let s = tick(brewing(), 'land_entered');
    expect(canDoNow(s, 'harvest_land')).toBe(false);
    s = tick(s, 'block_punched');
    expect(s.done).toContain('punch');
    expect(currentStep(s)?.id).toBe('plant_turnip');
    expect(tick(s, 'plant_harvested')).toBe(s);
    s = tick(tick(s, 'turnip_planted'), 'plant_harvested');
    expect(s.done).toEqual(expect.arrayContaining(CHAPTER));
  });
  it('the tavern never waits on the land: collect, load, cook and decorate stay doable during the chapter', () => {
    const s = tick(brewing(), 'land_entered');
    for (const id of ['collect_brew', 'cook', 'decorate']) expect(canDoNow(s, id), id).toBe(true);
  });
  it('a stored run from before the chapter that is past the brew skips it (no gift, never sent back out); one before the brew meets it', () => {
    const past = parseGuideV2(JSON.stringify({ active: true, legacyDone: false, done: ['walk', 'turn', 'pour', 'brew'], skipped: [], bonus: [], turnStep: true, barrelSteps: true }), null);
    expect(past.landSteps).toBe(true);
    expect(past.skipped).toEqual(['light_hearth', ...CHAPTER]);
    expect(currentStep(past)?.id).toBe('collect_brew');
    const before = parseGuideV2(JSON.stringify({ active: true, legacyDone: false, done: ['walk', 'turn', 'pour'], skipped: [], bonus: [], turnStep: true, barrelSteps: true }), null);
    expect(before).toMatchObject({ landSteps: true, skipped: ['light_hearth'] });
    expect(currentStep(tick(before, 'brew_started'))?.id).toBe('land_walk');
    // a run that already did a land step long ago keeps it done (only the open ones are skipped)
    const did = withLandSteps({ ...GUIDE_V2_NEW, landSteps: undefined, done: ['walk', 'turn', 'pour', 'brew', 'land_walk'] });
    expect(did.done).toContain('land_walk');
    expect(did.skipped).toEqual(['plant_turnip', 'punch', 'harvest_land']);
    // marked and inactive runs are unchanged
    expect(withLandSteps(GUIDE_V2_NEW)).toBe(GUIDE_V2_NEW);
    expect(withLandSteps(GUIDE_V2_OFF)).toBe(GUIDE_V2_OFF);
    expect(replayGuideV2(past).landSteps).toBe(true);
  });
  it('the guide teaches the land itself: no "Your land" New card while it runs or once land_walk was done (a skip taught nothing)', () => {
    expect(GUIDE_TEACHES).toEqual({ land: 'land_walk' });
    expect(guideTaught(GUIDE_V2_NEW)).toEqual(['land']);
    expect(guideTaught({ ...GUIDE_V2_OFF, done: ['land_walk'] })).toEqual(['land']);
    expect(guideTaught({ ...GUIDE_V2_OFF, skipped: ['land_walk'] })).toEqual([]);
    expect(guideTaught(GUIDE_V2_OFF)).toEqual([]);
    expect(guideTaught({ ...GUIDE_V2_NEW, active: false, legacyDone: true })).toEqual([]);
  });
  it('owner 13 Dec: a save that was ON the prices step moves on to the next one (the stored id is dropped)', () => {
    const s = parseGuideV2(JSON.stringify({ active: true, legacyDone: false, done: ['walk', 'pour', 'brew', 'cook'], skipped: [], bonus: [] }), null);
    expect(currentStep(s)?.id).toBe('decorate');
    const had = parseGuideV2(JSON.stringify({ active: true, legacyDone: false, done: ['walk', 'pour', 'brew', 'cook', 'prices'], skipped: [], bonus: [] }), null);
    expect(had.done).not.toContain('prices');
    expect(currentStep(had)?.id).toBe('decorate');
  });
  it('a player who planted under the old chapter is not stuck: the run goes on with the shown steps', () => {
    const s = parseGuideV2(JSON.stringify({ active: true, legacyDone: false, done: ['walk', 'plant_dirt', 'pour', 'brew', 'cook'], skipped: [], bonus: ['pour'] }), null);
    expect(s.active).toBe(true);
    expect(currentStep(s)?.id).toBe('decorate'); // owner 13 Dec: the prices step is gone
  });
  it('a stored run that had done every step the cut guide still shows ends by itself', () => {
    const s = parseGuideV2(JSON.stringify({ active: true, legacyDone: false, done: ['walk', 'pour', 'brew', 'cook', 'decorate', 'square'], skipped: [], bonus: [] }), null);
    expect(s.active).toBe(false);
  });
});

describe('W8: a stored state with a removed or unknown step id never breaks the load', () => {
  const load = (o: unknown): GuideV2State => parseGuideV2(JSON.stringify(o), null);
  it('build_tavern (deleted) is dropped from done, skipped, bonus and paid; everything else stays', () => {
    const s = load({ active: true, legacyDone: false, done: ['walk', 'build_tavern', 'pour'], skipped: ['build_tavern', 'cook'], bonus: ['build_tavern', 'pour'], paid: ['build_tavern', 'pour'] });
    expect(s).toEqual({ active: true, legacyDone: false, done: ['walk', 'pour'], skipped: ['light_hearth', 'turn', 'cook'], bonus: ['pour'], paid: ['pour'], turnStep: true, barrelSteps: true, landSteps: true, story: true, told: [...FROG_BEAT_IDS] });
    expect(serializeGuideV2(s)).not.toContain('build_tavern');
    // the run goes on: the next step is offered, events tick, the bar is a number
    expect(currentStep(s)?.id).toBe('brew');
    expect(tick(s, 'brew_started').done).toContain('brew');
    expect(guideV2Percent(s)).toBeGreaterThan(0);
    expect(guideV2Percent(s)).toBeLessThan(100);
  });
  it('a state that waited on build_tavern only (old data) is not stuck and not ended', () => {
    const s = load({ active: true, legacyDone: false, done: ['walk'], skipped: ['punch', 'pickup_place', 'first_seed', 'build_tavern'], bonus: [] });
    expect(s.active).toBe(true);
    expect(s.skipped).toEqual(['light_hearth', 'turn', 'punch', 'pickup_place', 'first_seed']);
    expect(currentStep(s)?.id).toBe('pour');
    expect(canDoNow(s, 'pour')).toBe(true);
  });
  it('odd entries (numbers, null, objects, duplicates, wrong shapes) are dropped without a throw', () => {
    const s = load({ active: true, done: ['walk', 7, null, { id: 'pour' }, 'walk', 'ghost', ''], skipped: { 0: 'cook' }, bonus: null, paid: 'pour' });
    expect(s).toEqual({ active: true, legacyDone: false, done: ['walk'], skipped: ['light_hearth', 'turn'], bonus: [], turnStep: true, barrelSteps: true, landSteps: true, story: true, told: [...FROG_BEAT_IDS] });
    expect(() => load([1, 2, 3])).not.toThrow();
    expect(() => load({ active: 'yes', done: [['walk']] })).not.toThrow();
    expect(load({ active: 'yes', done: [['walk']] })).toMatchObject({ active: false, done: [] });
  });
  it('a finished run stays finished and a legacy-done save stays done, whatever ids they name', () => {
    expect(load({ active: false, legacyDone: false, done: ['walk', 'build_tavern'], skipped: [], bonus: [] })).toMatchObject({ active: false, legacyDone: false, done: ['walk'] });
    const legacy = load({ active: false, legacyDone: true, done: ['build_tavern'], skipped: [], bonus: [] });
    expect(legacy).toMatchObject({ active: false, legacyDone: true, done: [] });
    expect(guideV2Percent(legacy)).toBe(100);
  });
  it('every id of the data round trips; only data ids survive', () => {
    const all = load({ active: true, done: [...GUIDE_V2_IDS, 'build_tavern', 'tavern_front'], skipped: [], bonus: [] });
    expect(all.done).toEqual([...GUIDE_V2_IDS]);
  });
});

describe('I2d guide card hold-open', () => {
  it('holds the card open in the free phase until the first pour, never in the forced phase', async () => {
    const g = await import('./guideV2.ts');
    const fresh = g.GUIDE_V2_NEW;
    expect(g.guideV2HoldOpen(fresh)).toBe(g.guideV2Phase(fresh) === 'free');
    const free = g.skipForced(fresh);
    expect(g.guideV2Phase(free)).toBe('free');
    expect(g.guideV2HoldOpen(free)).toBe(true);
    const poured = { ...free, done: [...free.done, 'pour'] };
    expect(g.guideV2HoldOpen(poured)).toBe(false);
  });
});


describe('FH-B 21 Dec: the guide names the money the HUD shows', () => {
  it('no step text or hint says coin(s): the pill and every price word say gems', () => {
    for (const st of GUIDE_V2_STEPS) {
      expect(`${st.text} ${st.hint}`, st.id).not.toMatch(/\bcoins?\b/i);
    }
  });
});
