import { describe, expect, it } from 'vitest';
import { GUIDE_V2_FORCED_STEPS, GUIDE_V2_NEXT_MAX, GUIDE_V2_TEXT_MAX_WORDS, GUIDE_V2_VETERAN_LEVEL } from './config.ts';
import { FIRST_TEN_NEW, FIRST_TEN_OFF, firstTenEvent, firstTenSkip } from './firstTen.ts';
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
  nextAfterDone,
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
/** The forced phase is over (today only the walk step is shown in it). */
const free = (): GuideV2State => upTo(1);

describe('guide v2 data', () => {
  it('shows only what the 3D game can do today; the rest keeps its data', () => {
    expect(SHOWN).toEqual(['walk', 'plant_dirt', 'stone_seed', 'splice_first', 'pour', 'brew', 'cook', 'prices', 'fishing', 'spend_gems', 'decorate', 'cellar', 'mine_shaft', 'crypt', 'quests', 'board', 'craving']);
    expect(GUIDE_V2_STEPS.find((s) => s.id === 'build_tavern')).toMatchObject({ available: false, event: 'tavern_built' });
  });
  it('the realm seed steps (plant, stone seed, splice) are live and wait for the first pour and the first dish; punch, pickup, first seed stay hidden', () => {
    for (const id of ['plant_dirt', 'stone_seed', 'splice_first']) expect(GUIDE_V2_STEPS.find((s) => s.id === id)?.available).not.toBe(false);
    for (const id of ['plant_dirt', 'stone_seed']) expect(GUIDE_V2_STEPS.find((s) => s.id === id)?.needs).toEqual(expect.arrayContaining(['pour', 'cook']));
    let s = tick(GUIDE_V2_NEW, 'walk');
    expect(tick(s, 'plant_planted')).toBe(s); // not before the pour
    s = tick(s, 'guest_served');
    expect(tick(s, 'plant_planted')).toBe(s); // I2: nor before the first dish (the tavern loop comes first)
    s = tick(s, 'dish_stocked');
    for (const e of ['plant_planted', 'stone_seed_gained', 'splice_done']) s = tick(s, e);
    expect(s.done).toEqual(expect.arrayContaining(['plant_dirt', 'stone_seed', 'splice_first']));
  });
  it('a need may point at a later step but never at itself or an unknown id', () => {
    const ok = JSON.parse(JSON.stringify(GUIDE_V2_STEPS));
    expect(validateGuideV2(ok)).toEqual([]);
    ok[1].needs = [ok[1].id];
    expect(validateGuideV2(ok).length).toBeGreaterThan(0);
    ok[1].needs = ['nope'];
    expect(validateGuideV2(ok).length).toBeGreaterThan(0);
  });
  it('is the 29-step path, valid', () => {
    expect(GUIDE_V2_STEPS).toHaveLength(29);
    expect(validateGuideV2(GUIDE_V2_STEPS)).toEqual([]);
  });
  it('forces steps 1 to 4 only, all skippable; text is short; percent rises to 100', () => {
    expect(GUIDE_V2_STEPS.filter((s) => s.force).map((s) => s.id)).toEqual(GUIDE_V2_IDS.slice(0, GUIDE_V2_FORCED_STEPS));
    for (const s of GUIDE_V2_STEPS) expect(s.text.split(/\s+/).length).toBeLessThanOrEqual(GUIDE_V2_TEXT_MAX_WORDS);
    expect(GUIDE_V2_STEPS.at(-1)?.percent).toBe(100);
    expect(GUIDE_V2_STEPS[0]?.percent).toBe(2);
  });
  it('FA6: the guide ends at the daily loops: quests, board, craving come last, in order', () => {
    const tail = GUIDE_V2_IDS.slice(-4);
    expect(tail).toEqual(['quests', 'board', 'craving', 'land']);
    expect(SHOWN.slice(-3)).toEqual(['quests', 'board', 'craving']);
    const base = upTo(SHOWN.length - 3);
    expect(guideV2Percent(base)).toBeLessThan(100);
    // order: the board waits for quests, the craving for the board (and the price step)
    expect(tick(base, 'board_opened')).toEqual(base);
    expect(tick(base, 'craving_seen')).toEqual(base);
    const q = tick(base, 'quests_opened');
    expect(q.done).toContain('quests');
    expect(tick(q, 'craving_seen')).toEqual(q);
    const b = tick(q, 'board_opened');
    expect(guideV2Percent(b)).toBeLessThan(100);
    const end = tick(b, 'craving_seen');
    expect(guideV2Percent(end)).toBe(100);
    expect(end.active).toBe(false);
  });
  it('FA6: a skipped start and a skipped need still cap at 100 through the new tail', () => {
    let s = skipForced(GUIDE_V2_NEW);
    s = evAll(SHOWN.filter((id) => !GUIDE_V2_STEPS.find((x) => x.id === id)!.force), s);
    expect(guideV2Percent(s)).toBe(100);
    expect(s.active).toBe(false);
    expect(s.done).toEqual(expect.arrayContaining(['quests', 'board', 'craving']));
  });
  it('the first 7 steps pay no gift (the traveller and step 8 do) and events are unique per step', () => {
    expect(GUIDE_V2_STEPS.slice(0, 7).every((s) => s.gift === null)).toBe(true);
    expect(new Set(GUIDE_V2_STEPS.map((s) => s.event)).size).toBe(29);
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
    expect(bad((a) => (a[28].percent = 99)).length).toBeGreaterThan(0);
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
  it('an event out of turn waits; walking ends the forced phase, the hidden block steps never block', () => {
    expect(tick(GUIDE_V2_NEW, 'guest_served')).toBe(GUIDE_V2_NEW);
    const s = tick(GUIDE_V2_NEW, 'walk');
    expect(s.done).toEqual(['walk']);
    expect(forcedCurrent(s)).toBeNull();
    expect(guideV2Phase(s)).toBe('free');
    expect(currentStep(s)?.id).toBe('pour');
    expect(tick(s, 'walk')).toBe(s);
  });
  it('a hidden step never ticks, even when its event arrives', () => {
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
    expect(guideV2Percent(s)).toBe(guideV2Percent(free()));
    expect(currentStep(s)?.id).toBe('pour');
  });
  it('cannot skip a step out of turn, hidden, unskippable or resolved', () => {
    expect(skip(GUIDE_V2_NEW, 'punch')).toBe(GUIDE_V2_NEW);
    const f = free();
    for (const id of ['brew', 'punch', 'walk', 'nope']) expect(skip(f, id)).toBe(f);
  });
  it('the long tap skips the shown forced steps only', () => {
    const s = skipForced(GUIDE_V2_NEW);
    expect(s.skipped).toEqual(['walk']);
    expect(guideV2Phase(s)).toBe('free');
    expect(skipForced(s)).toBe(s);
  });
});

describe('free phase', () => {
  it('offers the first guest first, then the rest in path order, at most GUIDE_V2_NEXT_MAX', () => {
    expect(nextSteps(free()).map((n) => n.step.id)).toEqual(['pour', 'brew', 'cook']);
    expect(nextSteps(free()).length).toBeLessThanOrEqual(GUIDE_V2_NEXT_MAX);
    expect(hasDoableStep(free())).toBe(true);
  });
  it('a need on a hidden step counts as met; a need on a shown step still waits', () => {
    for (const id of ['pour', 'brew', 'cook', 'prices', 'fishing', 'decorate', 'cellar', 'mine_shaft', 'crypt']) expect(canDoNow(free(), id), id).toBe(true);
    expect(canDoNow(free(), 'spend_gems')).toBe(false);
    expect(canDoNow(ev(free(), 'pour'), 'spend_gems')).toBe(true);
  });
  it('steps can be done in any order and the bar only goes up', () => {
    let s = free();
    let last = guideV2Percent(s);
    for (const id of ['crypt', 'fishing', 'cook', 'pour', 'spend_gems']) {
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
  it('a player stuck on the glowing dirt gets unstuck', () => {
    const s = stored(['walk']);
    expect(guideV2Phase(s)).toBe('free');
    expect(currentStep(s)?.id).toBe('pour');
  });
  it('a player who skipped the old forced steps and waits at the tavern front gets unstuck', () => {
    const s = stored([], ['walk', 'punch', 'pickup_place', 'first_seed']);
    for (const id of ['pour', 'brew', 'cook', 'prices']) expect(canDoNow(s, id), id).toBe(true);
    expect(guideV2Percent(s)).toBeGreaterThan(0);
  });
  it('resolved steps that are hidden now still count, and the bar still ends at 100', () => {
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
    expect(total).toBe(60);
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
    expect(parseGuideV2(serializeGuideV2(replayGuideV2(replayGuideV2(s))), null).paid).toEqual(['walk', 'pour']);
  });
});

describe('I2 first 10 minutes: the order after the first guest and the "Next" line', () => {
  it('after the first pour the guide leads through the tavern (brew, then cook) before the land', () => {
    let s = tick(GUIDE_V2_NEW, 'walk');
    expect(currentStep(s)?.id).toBe('pour');
    s = tick(s, 'guest_served');
    expect(currentStep(s)?.id).toBe('brew');
    s = tick(s, 'brew_started'); // the brew step ticks when the brew STARTS (8 minutes of waiting are not a step)
    expect(currentStep(s)?.id).toBe('cook');
    s = tick(s, 'dish_stocked');
    expect(currentStep(s)?.id).toBe('plant_dirt');
  });
  it('nextAfterDone names the next step only when a step was newly done', () => {
    const walked = tick(GUIDE_V2_NEW, 'walk');
    expect(nextAfterDone(GUIDE_V2_NEW, walked)?.id).toBe('pour');
    expect(nextAfterDone(walked, walked)).toBeNull();
    expect(nextAfterDone(GUIDE_V2_NEW, skipForced(GUIDE_V2_NEW))).toBeNull(); // a skip is not a done step
    const poured = tick(walked, 'guest_served');
    expect(nextAfterDone(walked, poured)?.id).toBe('brew');
    expect(nextAfterDone(walked, { ...poured, active: false })).toBeNull();
  });
  it('every shown step line stays short enough for one toast with its gift', () => {
    for (const st of GUIDE_V2_STEPS.filter(isShown)) expect(`Guide: +10 coins. Next: ${st.text}.`.length, st.id).toBeLessThanOrEqual(80);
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
  it('wait with the hidden seed step: nothing is given while it cannot be shown', () => {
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

