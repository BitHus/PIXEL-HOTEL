// THE FROG'S TALKS (STORY 23 DEC, vault 'Verhaal met de kikker'): plays one talk of his story, line by line, on the guide card (guideCard3d.ts
// setTalk). Which talk is due: shared/src/frogStory.ts; this file only keeps the clock: a talk starts once its moment has been calm for a
// short while, a line goes on by a tap (Next) or by itself after a generous reading time, so a talk never holds the game. No DOM here.
import { FROG_NAME, readingMs, type FrogBeat } from '@pixel-hotel/shared';
import type { GuideTalk } from './guideCard3d.ts';

/** The first words come at once (a new player must not wait), a later talk after the step's cheer has gone. */
export const TALK_FIRST_MS = 350;
export const TALK_AFTER_MS = 2000;
/** A line stays this much longer than its reading time before it goes on by itself. */
export const TALK_SPARE_MS = 3500;

export interface FrogTalkHooks {
  show(t: GuideTalk | null): void;
  /** The talk with this id was told to the end or skipped (null = a chat by the hearth). */
  told(id: string | null): void;
}

export function createFrogTalk(h: FrogTalkHooks) {
  let on: { id: string | null; lines: readonly string[]; i: number; until: number } | null = null;
  let waitFor: string | null = null;
  let waitFrom = 0;
  let clock = 0;

  const line = (): void => {
    if (!on) return;
    const text = on.lines[on.i]!;
    const more = on.i < on.lines.length - 1;
    on.until = clock + readingMs(text) + TALK_SPARE_MS;
    h.show({ who: FROG_NAME, line: text, next: more ? 'Next' : 'Okay', more, onNext: next, onSkip: end });
  };
  const start = (id: string | null, lines: readonly string[]): void => {
    on = { id, lines, i: 0, until: 0 };
    waitFor = null;
    line();
  };
  function end(): void {
    if (!on) return;
    const id = on.id;
    on = null;
    h.show(null);
    h.told(id);
  }
  function next(): void {
    if (!on) return;
    if (on.i >= on.lines.length - 1) return end();
    on.i++;
    line();
  }

  return {
    /** Each frame: the talk that is due now, whether the moment is calm, and whether the player is here to hear it. */
    tick(now: number, due: FrogBeat | null, calm: boolean, here: boolean): void {
      clock = now;
      if (on) {
        if (!here) end();
        else if (!calm) on.until = Math.max(on.until, now + 1500); // a panel over the card: the line waits
        else if (now >= on.until) next();
        return;
      }
      if (!due || !calm || !here) return void (waitFor = null);
      if (waitFor !== due.id) {
        waitFor = due.id;
        waitFrom = now;
      }
      if (now - waitFrom >= (due.when === 'start' ? TALK_FIRST_MS : TALK_AFTER_MS)) start(due.id, due.lines);
    },
    /** A tap on the frog by the hearth. */
    chat(lines: readonly string[]): void {
      if (!on) start(null, lines);
    },
    get talking(): boolean {
      return on !== null;
    },
  };
}
