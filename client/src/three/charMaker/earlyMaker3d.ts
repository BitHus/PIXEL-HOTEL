// FIRST LOAD 6 (28 Dec): a new player makes a character while the game's code still comes in. boot3d.ts opens the maker on a device without a
// save; main.ts then takes the other tab over, reads the save as always (openGame3d) and either takes this maker's answer or, when there
// turns out to be a game after all (another tab made one in the meantime), throws it away. The maker itself writes nothing.
import type { NewPlayerChoice } from '@pixel-hotel/shared';
import { titleGone, titleWait } from '../title/titleFlow.ts';

type Maker = (parent: HTMLElement, closed?: AbortSignal) => Promise<NewPlayerChoice>;

/** The maker comes out from under the title; its answer brings the title's picture back until the tavern stands. */
export function showMaker(run: Maker, parent: HTMLElement, closed?: AbortSignal): Promise<NewPlayerChoice> {
  const made = run(parent, closed);
  titleGone();
  void made.then(titleWait);
  return made;
}

let early: { choice: Promise<NewPlayerChoice>; close: AbortController } | null = null;

export function openEarlyMaker(run: Maker, parent: HTMLElement): void {
  const close = new AbortController();
  early = { choice: showMaker(run, parent, close.signal), close };
}

/** The answer of the maker that is open already (once: a refused answer needs a new maker); null = none was opened. */
export function takeEarlyMaker(): Promise<NewPlayerChoice> | null {
  const choice = early?.choice ?? null;
  early = null;
  return choice;
}

/** There is a game on this device after all: a maker nobody asked for goes, its answer with it. */
export function dropEarlyMaker(): void {
  if (!early) return;
  early.close.abort();
  early = null;
  titleWait();
}
