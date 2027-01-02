import { describe, expect, it } from 'vitest';
import { FROG_TOUR_FISH_TRIES } from './config/guideV2.ts';
import { MINE_UNLOCK_LEVEL } from './config.ts';
import { FROG_LINE_MAX_WORDS } from './frogStory.ts';
import {
  parseTour, TOUR_END, TOUR_INTRO, TOUR_PLACES, TOUR_STEPS, tourAfterGuide, tourCard, tourEvent, tourFresh, tourLater, tourOpen, tourOver, tourResume, tourSkip, tourSkipAll, tourStep, type TourState,
} from './frogTour.ts';
import { guideV2Step } from './guideV2.ts';

const go = (s: TourState): TourState => tourResume(s);

describe("Frawg's tour: data", () => {
  it('offers Later for another fishing attempt and asks only for a mine visit', () => {
    expect(TOUR_STEPS.find(s => s.id === 'fishing')?.help).toContain('Later');
    const mine = TOUR_STEPS.find(s => s.id === 'mine');
    expect(mine?.event).toBe('left:mine');
    expect(mine?.go).toContain('come back out');
  });
  it('lines are short, every place, need and credit is real, and the wild world has its three steps', () => {
    const ids = TOUR_STEPS.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const l of [TOUR_INTRO, ...TOUR_END, ...TOUR_STEPS.flatMap((s) => [s.go, s.line, s.after ?? '', s.help ?? ''])]) {
      expect(l.split(/\s+/).length, l).toBeLessThanOrEqual(FROG_LINE_MAX_WORDS);
      expect(l).not.toMatch(/\binn\b|coin/i);
    }
    TOUR_STEPS.forEach((s, i) => {
      expect(TOUR_PLACES).toContain(s.place);
      expect(s.go !== '' || s.place === 'any', s.id).toBe(true);
      for (const n of s.needs ?? []) expect(ids.indexOf(n), s.id).toBeLessThan(i);
      if (s.credit) expect(guideV2Step(s.credit), s.id).toBeDefined();
    });
    expect(TOUR_STEPS.filter((s) => s.place === 'world').map((s) => s.event)).toEqual(['at:world', 'world:block_punched', 'world:block_placed']);
    expect(TOUR_STEPS.find((s) => s.id === 'mine')?.level).toBe(MINE_UNLOCK_LEVEL);
  });
  it('shows every side of the game', () => {
    expect(new Set(TOUR_STEPS.map((s) => s.place))).toEqual(new Set(TOUR_PLACES));
  });
});

describe("Frawg's tour: in play", () => {
  it('after the first steps it asks first, and leaves out what they taught', () => {
    const s = tourAfterGuide(['pour', 'cook', 'plant_turnip', 'square']);
    expect(tourCard(s, 1, 'square')).toEqual({ kind: 'intro', line: TOUR_INTRO });
    expect(tourStep(go(s), 1)?.id).toBe('bag');
    expect(tourStep(go(tourFresh()), 1)?.id).toBe('bar');
  });
  it('elsewhere it offers the way, on the spot it says what to do; in a run it is quiet', () => {
    const at = (id: string): TourState => ({ ...go(tourFresh()), done: TOUR_STEPS.slice(0, TOUR_STEPS.findIndex((s) => s.id === id)).map((s) => s.id) });
    expect(tourCard(at('fishing'), 1, 'tavern')).toMatchObject({ go: true, line: TOUR_STEPS.find((s) => s.id === 'fishing')!.go });
    expect(tourCard(at('fishing'), 1, 'park')).toMatchObject({ go: false });
    expect(tourCard(at('fishing'), 1, 'park', FROG_TOUR_FISH_TRIES)).toMatchObject({ line: TOUR_STEPS.find((s) => s.id === 'fishing')!.help });
    expect(tourCard(at('crypt'), 1, 'crypt')).toBeNull();
    expect(tourCard(at('bag'), 1, null)).toMatchObject({ go: false });
  });
  it('never stuck: doing or skipping the step on the card always reaches the end, at level 1 and later', () => {
    for (const how of ['do', 'skip'] as const) {
      let s = go(tourFresh());
      for (let i = 0; i <= TOUR_STEPS.length; i++) {
        const st = tourStep(s, 1);
        if (!st) break;
        s = how === 'do' ? tourEvent(s, st.event).state : tourSkip(s, st.id);
      }
      expect(tourCard(s, 1, 'tavern')).toEqual({ kind: 'end', lines: TOUR_END });
      // Only the mine is left: quiet now, back by itself once it opens.
      s = { ...s, ended: true };
      expect(tourCard(s, 1, 'tavern')).toBeNull();
      expect(tourOver(s)).toBe(false);
      expect(tourCard(s, MINE_UNLOCK_LEVEL, 'tavern')).toMatchObject({ go: true, step: { id: 'mine' } });
      s = tourEvent(s, 'left:mine').state;
      expect(tourOver(s)).toBe(true);
      expect(tourCard(s, 9, 'tavern')).toBeNull();
    }
  });
  it('a step counts out of turn and while the tour waits; a wild block only after the wild world', () => {
    const s = tourLater(go(tourFresh()));
    expect(tourEvent(s, 'fish_caught').ticked.map((t) => t.id)).toEqual(['fishing']);
    expect(tourEvent(s, 'world:block_punched').state).toBe(s);
    expect(tourEvent(s, 'nope').state).toBe(s);
  });
  it('skipping the wild world skips its blocks too; skipping twice changes nothing', () => {
    const s = tourSkip(tourFresh(), 'world');
    expect(s.skipped).toEqual(['world', 'world_break', 'world_place']);
    expect(tourSkip(s, 'world')).toBe(s);
  });
  it('Later and back, also over a reload; No thanks ends all of it', () => {
    const s = tourEvent(go(tourFresh()), 'bag_opened').state;
    const off = tourLater(s);
    expect(tourCard(off, 1, 'tavern')).toBeNull();
    expect(tourOpen(off)).toBe(true);
    expect(tourResume(parseTour(JSON.stringify(off))!)).toEqual(s);
    expect(tourOver(tourSkipAll(s))).toBe(true);
    expect(tourCard(tourSkipAll(s), 9, 'tavern')).toBeNull();
  });
  it('an older player has no tour; damaged text and unknown steps do no harm', () => {
    expect(parseTour(null)).toBeNull();
    expect(tourCard(null, 9, 'tavern')).toBeNull();
    expect(parseTour('{')).toBeNull();
    expect(parseTour('null')).toBeNull();
    expect(parseTour('{"on":true,"done":["bag","gone",3]}')).toEqual({ on: true, greeted: false, done: ['bag'], skipped: [] });
  });
});
