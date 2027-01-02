import type { NewPlayerChoice } from '@pixel-hotel/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { dropEarlyMaker, openEarlyMaker, takeEarlyMaker } from './earlyMaker3d.ts';

const log: string[] = [];
vi.mock('../title/titleFlow.ts', () => ({ titleGone: () => log.push('title gone'), titleWait: () => log.push('title back') }));
const parent = {} as HTMLElement;
const choice = { name: 'Mo' } as NewPlayerChoice;

/** A maker that only notes when it is closed; `done` = the player taps Open my tavern. */
function maker() {
  let done: (c: NewPlayerChoice) => void = () => {};
  const run = (_parent: HTMLElement, closed?: AbortSignal): Promise<NewPlayerChoice> => {
    log.push('maker');
    closed?.addEventListener('abort', () => log.push('maker closed'));
    return new Promise((ok) => (done = ok));
  };
  return { run, done: () => done(choice) };
}

describe('the maker that opens before the game is in', () => {
  beforeEach(() => {
    dropEarlyMaker();
    log.length = 0;
  });

  it('an answer given before the game asks is kept for it, once', async () => {
    const m = maker();
    openEarlyMaker(m.run, parent);
    m.done();
    await Promise.resolve();
    expect(log).toEqual(['maker', 'title gone', 'title back']);
    expect(await takeEarlyMaker()).toBe(choice);
    expect(takeEarlyMaker()).toBeNull(); // a refused answer gets a new maker
  });

  it('there was a game after all: the maker goes and its answer with it', () => {
    const m = maker();
    openEarlyMaker(m.run, parent);
    dropEarlyMaker();
    expect(log).toEqual(['maker', 'title gone', 'maker closed', 'title back']);
    expect(takeEarlyMaker()).toBeNull();
  });

  it('nothing to drop when no maker was opened, or when the game took it', () => {
    dropEarlyMaker();
    openEarlyMaker(maker().run, parent);
    void takeEarlyMaker();
    dropEarlyMaker();
    expect(log).toEqual(['maker', 'title gone']);
  });
});
