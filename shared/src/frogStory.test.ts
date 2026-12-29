import { describe, expect, it } from 'vitest';
import { FROG_BEAT_IDS, FROG_BEATS, FROG_CHAPTERS, FROG_LINE_MAX_WORDS, FROG_MUTTERS, FROG_NAME, FROG_RETELL, FROG_TALK_MAX_LINES, frogBeatDue, frogBeatHere, frogBeatOver, frogChat } from './frogStory.ts';
import { barStartGuide } from './startBar.ts';
import {
  currentStep, GUIDE_V2_IDS, GUIDE_V2_LEGACY_DONE, GUIDE_V2_NEW, guideV2Step, hearthCold, parseGuideV2, replayGuideV2, serializeGuideV2, skipAll, tellFrogBeat, tick, type GuideV2State,
} from './guideV2.ts';

const due = (s: GuideV2State): string | null => frogBeatDue(s.told ?? [], { current: currentStep(s)?.id ?? null, done: s.done, order: GUIDE_V2_IDS })?.id ?? null;
const stored = (o: object): GuideV2State => parseGuideV2(JSON.stringify({ active: true, legacyDone: false, done: [], skipped: [], bonus: [], turnStep: true, barrelSteps: true, landSteps: true, ...o }), null);

describe("the frog's story: data", () => {
  it('introduces Frawg by the name shown on the guide card', () => {
    expect(FROG_NAME).toBe('Frawg');
    expect(FROG_BEATS.find(b => b.when === 'start')?.lines[0]).toContain(`I am ${FROG_NAME}`);
  });
  it('names the next barrel ingredients after collection', () => {
    expect(FROG_BEATS.find(b => b.when === 'now:load_tap')?.lines[0]).toContain('2 turnips and 1 potato');
  });
  it('lines and talks are short, plain and say tavern; every trigger names a real step', () => {
    for (const l of [...FROG_BEATS.flatMap((b) => b.lines), ...FROG_RETELL, ...FROG_MUTTERS]) {
      expect(l.split(/\s+/).length, l).toBeLessThanOrEqual(FROG_LINE_MAX_WORDS);
      expect(l).not.toMatch(/\binn\b|coin/i);
    }
    expect(new Set(FROG_BEAT_IDS).size).toBe(FROG_BEATS.length);
    for (const b of FROG_BEATS) {
      expect(b.lines.length).toBeGreaterThan(0);
      expect(b.lines.length).toBeLessThanOrEqual(FROG_TALK_MAX_LINES);
      if (b.when !== 'start') expect(guideV2Step(b.when.replace(/^(now|done):/, '')), b.when).toBeDefined();
    }
    for (const c of FROG_CHAPTERS) expect(c.beats.at(-1)?.when.replace(/^(now|done):/, '')).toBe(c.lastStep);
  });
  it('by the hearth: the story once, then the mutters in turn', () => {
    expect(frogChat(0)).toBe(FROG_RETELL);
    expect(frogChat(1)).toEqual([FROG_MUTTERS[0]]);
    expect(frogChat(1 + FROG_MUTTERS.length)).toEqual([FROG_MUTTERS[0]]);
  });
});

describe("the frog's story: chapter 1 in play", () => {
  it('a new game hears every talk once, in order, and the hearth burns from its step on', () => {
    let s = GUIDE_V2_NEW;
    const heard: string[] = [];
    const listen = (then: string | null = null): void => {
      const id = due(s);
      if (!id) return;
      heard.push(id);
      s = tellFrogBeat(s, id);
      expect(due(s)).toBe(then);
    };
    listen();
    expect(hearthCold(s)).toBe(true);
    for (const e of ['walk', 'hearth_lit', 'guest_served', 'brew_started', 'view_turned']) {
      s = tick(s, e);
      listen();
    }
    expect(hearthCold(s)).toBe(false);
    expect(currentStep(s)?.id).toBe('land_walk');
    expect(parseGuideV2(serializeGuideV2(s), null)).toEqual(s);
    // Chapters 2 to 4: a talk for every step up to the trip to town.
    for (const e of ['land_entered', 'turnip_planted', 'block_punched', 'plant_harvested', 'brew_collected', 'tap_loaded', 'wall_piece_hung', 'dish_stocked']) {
      s = tick(s, e);
      listen(e === 'plant_harvested' ? 'ch3_barrel' : null); // the harvest ends chapter 2, then chapter 3 begins
      listen();
    }
    expect(heard).toEqual(FROG_BEAT_IDS);
    expect(currentStep(s)?.id).toBe('square');
  });
  it('the end of chapter 1 is never passed over by a quick player', () => {
    let s = ['walk', 'hearth_lit', 'guest_served', 'brew_started', 'view_turned'].reduce(tick, GUIDE_V2_NEW);
    s = tellFrogBeat(s, 'ch1_guest');
    expect(due(s)).toBe('ch1_end');
    expect(due(tellFrogBeat(s, 'ch1_end'))).toBe('ch2_gate');
  });
  it('garden talks also come on the land, the others only at home', () => {
    expect(frogBeatHere('ch2_plant', { tavern: false, land: true })).toBe(true);
    expect(frogBeatHere('ch3_cook', { tavern: false, land: true })).toBe(false);
    expect(frogBeatHere('ch3_cook', { tavern: true, land: false })).toBe(true);
    expect(frogBeatHere('ch2_plant', { tavern: false, land: false })).toBe(false);
  });
  it('a guest served before the fire: the hearth talk still leads, then only the newest talk', () => {
    const s = tellFrogBeat(['walk', 'guest_served'].reduce(tick, GUIDE_V2_NEW), 'ch1_hello');
    expect(due(s)).toBe('ch1_ember');
    const lit = tick(tellFrogBeat(s, 'ch1_ember'), 'hearth_lit');
    expect(due(lit)).toBe('ch1_guest');
    expect(due(tellFrogBeat(lit, 'ch1_guest'))).toBeNull();
  });
});

describe("the frog's story: existing players", () => {
  it('a stored run past the walk skips the hearth step, hears nothing and keeps its step and progress', () => {
    const s = stored({ done: ['walk', 'turn', 'pour'], bonus: ['pour'] });
    expect(s.done).toEqual(['walk', 'pour', 'turn']);
    expect(s.skipped).toEqual(['light_hearth']);
    expect(currentStep(s)?.id).toBe('brew');
    expect(hearthCold(s)).toBe(false);
    expect(due(s)).toBeNull();
    expect(due(tick(s, 'brew_started'))).toBeNull();
    expect(parseGuideV2(serializeGuideV2(s), null)).toEqual(s);
  });
  it('a finished guide stays finished, with a burning hearth', () => {
    expect(hearthCold(GUIDE_V2_LEGACY_DONE)).toBe(false);
    const off = stored({ active: false, done: ['walk'] });
    expect(off).toMatchObject({ active: false, skipped: [] });
    expect(hearthCold(off)).toBe(false);
    expect(hearthCold(skipAll(GUIDE_V2_NEW))).toBe(false);
  });
  it('a run before its first walk gets the story; a replay starts it over and pays nothing twice', () => {
    expect(due(stored({}))).toBe('ch1_hello');
    const again = replayGuideV2(tellFrogBeat(tick(GUIDE_V2_NEW, 'walk'), 'ch1_hello'));
    expect(due(again)).toBe('ch1_hello');
    expect(again.paid).toEqual(['walk']);
  });
  it('the bar-start trial begins at the tap with a burning hearth', () => {
    expect(hearthCold(barStartGuide())).toBe(false);
  });
  it('the ember is only asked for while the hearth is cold', () => {
    expect(frogBeatOver('ch1_ember', ['walk'])).toBe(false);
    expect(frogBeatOver('ch1_ember', ['walk', 'light_hearth'])).toBe(true);
    expect(FROG_BEAT_IDS.filter((id) => frogBeatOver(id, GUIDE_V2_IDS))).toEqual(FROG_BEATS.filter((b) => b.when.startsWith('now:')).map((b) => b.id));
  });
  it('unknown talk ids are dropped', () => {
    expect(stored({ story: true, told: ['ch1_hello', 'nope', 3] }).told).toEqual(['ch1_hello']);
    expect(tellFrogBeat(GUIDE_V2_NEW, 'nope')).toBe(GUIDE_V2_NEW);
  });
});
