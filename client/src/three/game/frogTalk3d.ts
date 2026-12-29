// THE FROG'S TALKS (STORY 23 DEC, vault 'Verhaal met de kikker'): plays one talk of his story, line by line, on the guide card (guideCard3d.ts
// setTalk). Which talk is due: shared/src/frogStory.ts; this file only keeps the clock: a talk starts once its moment has been calm for a
// short while, a line goes on by a tap (Next) or by itself after a generous reading time, so a talk never holds the game. No DOM here.
// ONE VOICE 23 DEC: a guest who orders goes first (29 Dec: at once, also in the middle of a line), and he goes on when nobody waits.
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
  let on: { id: string | null; lines: readonly string[]; i: number; from: number; until: number; anywhere: boolean; hello: boolean } | null = null;
  /** His talk waits for a guest: since when nobody waits any more (null = a guest is still there). */
  let held: { calmFrom: number | null } | null = null;
  let waitFor: string | null = null;
  let waitFrom = 0;
  let clock = 0;

  const line = (): void => {
    if (!on) return;
    const text = on.lines[on.i]!;
    const more = on.i < on.lines.length - 1;
    held = null;
    on.from = clock;
    on.until = clock + readingMs(text) + TALK_SPARE_MS;
    h.show({ who: FROG_NAME, line: text, next: more ? 'Next' : 'Okay', more, only: on.lines.length === 1, onNext: next, onSkip: end });
  };
  const start = (id: string | null, lines: readonly string[], anywhere = false, hello = false): void => {
    on = { id, lines, i: 0, from: 0, until: 0, anywhere, hello };
    waitFor = null;
    line();
  };
  function end(): void {
    if (!on) return;
    const id = on.id;
    on = null;
    held = null;
    h.show(null);
    h.told(id);
  }
  /** What he asks for is done (the hearth burns): he does not go on asking, the next talk may come. */
  function drop(): void {
    if (on?.id) end();
  }
  /** He falls silent for a guest; `said` = the line was read, so the next one follows later. */
  function hush(said: boolean): void {
    if (!on) return;
    // His hello is over once somebody orders: 'This tavern is yours now' makes no sense after the first guest.
    if (on.hello || (said && on.i >= on.lines.length - 1)) return end();
    if (said) on.i++;
    held = { calmFrom: null };
    h.show(null);
  }
  function next(): void {
    if (!on || held) return;
    if (on.i >= on.lines.length - 1) return end();
    on.i++;
    line();
  }

  return {
    /** Each frame: the talk that is due now, whether the moment is calm, whether the player is here to hear it, and a guest: 'waits' for
     *  an order the player can fill, or 'serving' (the player is at it). */
    tick(now: number, due: FrogBeat | null, calm: boolean, here: boolean, guest: 'waits' | 'serving' | null = null): void {
      clock = now;
      if (on) {
        if (!here && !on.anywhere) end();
        else if (held) {
          if (guest || !calm) held.calmFrom = null;
          else if (now - (held.calmFrom ??= now) >= TALK_AFTER_MS) line();
        } else if (guest) hush(now - on.from >= readingMs(on.lines[on.i]!));
        else if (!calm) on.until = Math.max(on.until, now + 1500); // a panel over the card: the line waits
        else if (now >= on.until) next();
        return;
      }
      if (!due || !calm || !here || guest) return void (waitFor = null);
      if (waitFor !== due.id) {
        waitFor = due.id;
        waitFrom = now;
      }
      if (now - waitFrom >= (due.when === 'start' ? TALK_FIRST_MS : TALK_AFTER_MS)) start(due.id, due.lines, false, due.when === 'start');
    },
    drop,
    /** The id of the talk he is in (null = none, or a chat by the hearth). */
    get beat(): string | null {
      return on?.id ?? null;
    },
    /** A tap on the frog by the hearth; `anywhere` = a word on the way (the first line in the water): it does not need the tavern. */
    chat(lines: readonly string[], anywhere = false): void {
      if (!on) start(null, lines, anywhere);
    },
    /** That word is over (the line is in). */
    hushAnywhere(): void {
      if (on?.anywhere) end();
    },
    get talking(): boolean {
      return on !== null && !held;
    },
  };
}
