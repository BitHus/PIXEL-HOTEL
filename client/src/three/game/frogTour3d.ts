// FRAWG'S TOUR in 3D (owner 2 Jan; rules shared/src/frogTour.ts, words shared/data/guideV2.json `tour`). After the first steps Frawg shows the
// rest: one line at a time on his own card (guideCard3d.ts GuideTalk), with 'Let's go' (takes you there), Skip and Later on every step. A
// press in the world folds the card to its line; a tap on it brings the buttons back. He waits while a panel, a run, a New card or a fish
// has the screen. No rules here: this file tells the rules what happened and draws the answer.
import {
  FROG_NAME, FROG_TOUR_KEY, isBlockId, parseTour, tourAfterGuide, tourCard, tourEvent, tourFresh, tourLater, tourOpen, tourOver, tourResume, tourSkip, tourSkipAll, tourStep,
  type GameAPI, type GainList, type TourPlace, type TourState,
} from '@pixel-hotel/shared';
import type { SaveStorage } from '../../api/saveStorage.ts';
import type { GuideTalk } from './guideCard3d.ts';
import { GUIDE_EVENT, type GuideEventDetail } from './guideEvents3d.ts';

/** Try next's button (tryNext3d.ts). */
export const FROG_TOUR_EVENT = 'frog-tour';
/** A new place has this long to show itself before he talks (ms). */
const ARRIVE_MS = 1200;
/** The dropped block has this long to reach the bag before he lends one (ms). */
const LEND_AFTER_MS = 2500;

export interface FrogTour3dHooks {
  api: Pick<GameAPI, 'grantGuide' | 'getInventory'>;
  ui: HTMLElement;
  store: Pick<SaveStorage, 'get' | 'set'>;
  level(): number;
  /** Where the player stands (null = somewhere the tour does not know). */
  place(): TourPlace | null;
  /** Takes the player there; false = it cannot be done now. */
  go(place: TourPlace): boolean;
  /** Nothing else wants the screen. */
  calm(): boolean;
  /** The first steps are running: they come first. */
  guideOn(): boolean;
  show(t: GuideTalk | null): void;
  /** He says something in between, anywhere. */
  say(lines: readonly string[]): void;
  talking(): boolean;
  gained(g: GainList): void;
  /** The tour is over, or the question at the start was answered with 'Later'. */
  over(): void;
}

export function createFrogTour3d(h: FrogTour3dHooks) {
  let s: TourState | null = parseTour(h.store.get(FROG_TOUR_KEY));
  let was: TourPlace | null = null;
  let placeAt = 0;
  let misses = 0;
  let folded = false;
  /** What the card says ('' = draw it again), and whether it is up at all. */
  let shown = '';
  let up = false;
  let words: readonly string[] | null = null;
  let overDue = false;
  let bagWas = false;
  let lending = false;
  let marked: HTMLElement | null = null;

  const set = (next: TourState | null): void => {
    if (next === s) return;
    s = next;
    h.store.set(FROG_TOUR_KEY, JSON.stringify(s));
    shown = ''; // drawn again
  };
  const mark = (el: HTMLElement | null): void => {
    if (el === marked) return;
    marked?.classList.remove('g2-hl');
    el?.classList.add('g2-hl');
    marked = el;
  };
  const hide = (): void => {
    mark(null);
    shown = '';
    if (!up) return;
    up = false;
    h.show(null);
  };
  /** Something happened: steps tick, and he has a word about the one he was showing. */
  const event = (name: string): void => {
    if (!s) return;
    const { state, ticked } = tourEvent(s, name);
    if (ticked.length === 0) return;
    const current = s.on && s.greeted && !h.guideOn() ? tourStep(s, h.level()) : null;
    const mine = ticked.find((t) => t.id === current?.id);
    if (mine?.after) words = [mine.after];
    folded = false;
    set(state);
  };
  window.addEventListener(GUIDE_EVENT, (e) => {
    const { name } = (e as CustomEvent<GuideEventDetail>).detail;
    const at = h.place();
    if (name === 'line_in' && at === 'park') {
      misses++;
      shown = '';
    }
    event(at === 'world' ? `world:${name}` : name);
  });
  // The player goes at it in the world: the buttons are out of the way.
  window.addEventListener('pointerdown', (e) => {
    if (!up || folded || !(e.target instanceof HTMLCanvasElement) || e.target.closest('.g2')) return;
    folded = true;
    shown = '';
  }, true);

  const later = (): void => {
    if (!s) return;
    const first = !s.greeted;
    set(tourLater(s));
    hide();
    if (first) h.over();
  };
  const fold = (): void => {
    folded = !folded;
    shown = '';
  };

  /** No block in the bag when he asks to place one: he lends one, once. */
  const lend = (): void => {
    if (!s || s.gave || lending) return;
    lending = true;
    void h.api.getInventory().then(async (inv) => {
      const has = Object.entries(inv.materials as Record<string, number | undefined>).some(([id, n]) => (n ?? 0) > 0 && isBlockId(id));
      if (!s) return;
      set({ ...s, gave: true }); // before the gift: a reload in between never gives it twice
      const gains = has ? null : await h.api.grantGuide(0, { dirt: 1 });
      if (gains) h.gained(gains);
    }).finally(() => (lending = false));
  };

  function tick(now: number): void {
    const at = h.place();
    if (at !== was) {
      if (was) event(`left:${was}`);
      was = at;
      placeAt = now;
      folded = false;
      misses = 0;
    }
    if (!s) return;
    if (at && now - placeAt >= ARRIVE_MS) event(`at:${at}`);
    const bag = h.ui.classList.contains('inv3d-on');
    if (bag && !bagWas) event('bag_opened');
    bagWas = bag;
    if (h.guideOn() || h.talking() || bag || !h.calm() || now - placeAt < ARRIVE_MS) return hide();
    if (words) {
      hide();
      h.say(words);
      words = null;
      return;
    }
    if (overDue) {
      overDue = false;
      return h.over();
    }
    const card = tourCard(s, h.level(), at, misses);
    if (!card) return hide();
    if (card.kind === 'end') {
      set({ ...s, ended: true, on: !tourOver(s) });
      overDue = true;
      hide();
      return h.say(card.lines);
    }
    const step = card.kind === 'step' ? card.step : null;
    if (step?.id === 'world_place' && !('go' in card && card.go) && now - placeAt > LEND_AFTER_MS) lend();
    mark(step?.id === 'bag' ? h.ui.querySelector<HTMLElement>('.hotbar-bag')
      : step?.id === 'world_place' && at === 'world' ? ([...h.ui.querySelectorAll<HTMLElement>('.hotbar-slot[data-tip-item]')].find((b) => isBlockId(b.dataset.tipItem ?? '') && b.getClientRects().length > 0) ?? h.ui.querySelector<HTMLElement>('.hotbar-bag'))
      : null);
    const key = `${step?.id ?? 'intro'}:${card.line}:${folded}`;
    if (key === shown) return;
    shown = key;
    up = true;
    const go = card.kind === 'intro' || card.go;
    h.show({
      who: FROG_NAME, line: card.line, next: go ? "Let's go" : '', more: true, folded,
      skipLabel: step ? 'Skip' : 'Skip tour',
      onNext: () => {
        if (!s) return;
        if (!step) return set(tourResume(s));
        // A place that is shut (the wild worlds are off): the tour goes on without it.
        if (!h.go(step.place)) set(tourSkip(s, step.id));
        else hide();
      },
      onSkip: () => {
        if (!s) return;
        if (step) return set(tourSkip(s, step.id));
        set(tourSkipAll(s));
        hide();
        h.over();
      },
      onLater: later,
      onTap: fold,
    });
  }

  return {
    tick,
    event,
    /** The first steps are done: he asks if he may show the rest. False = the tour was seen or put aside before. */
    afterGuide(resolved: readonly string[]): boolean {
      if (s) return false;
      set(tourAfterGuide(resolved));
      return true;
    },
    /** The player asks for it: on where it stopped, or the whole tour again. */
    start(): void {
      folded = false;
      set(tourOpen(s) && tourStep(s, h.level()) ? tourResume(s) : { ...tourFresh(), greeted: true });
    },
    /** He can go on with it (a tap on the frog offers that). */
    get waits(): boolean {
      return tourOpen(s) && !s.on && tourStep(s, h.level()) !== null;
    },
    /** His card is up: he sits beside you. */
    get showing(): boolean {
      return up;
    },
    /** The step he asks for right where the player stands (its mark in the world: progress3d.ts). */
    get stepHere(): string | null {
      if (!s || !s.on || h.guideOn()) return null;
      const card = tourCard(s, h.level(), h.place());
      return card?.kind === 'step' && !card.go ? card.step.id : null;
    },
    /** On the way with you: outside he hops along (frogFollow3d.ts). */
    get along(): boolean {
      return s !== null && s.on && s.greeted && !h.guideOn() && tourStep(s, h.level()) !== null;
    },
  };
}
