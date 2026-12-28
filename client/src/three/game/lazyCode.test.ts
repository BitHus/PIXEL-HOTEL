import { afterEach, describe, expect, it, vi } from 'vitest';
import { createNextPlace, PLACE_WAIT_MS, quietMoment } from './lazyCode.ts';

const log: string[] = [];
afterEach(() => {
  log.length = 0;
  vi.useRealTimers();
});

describe('the places come in behind the first picture', () => {
  it('a player who stands still is not kept waiting; one who keeps walking gets it after the longest wait', async () => {
    vi.useFakeTimers();
    let at = 0;
    const start = performance.now();
    const wait = async (calm: () => boolean): Promise<number> => {
      at = -1;
      void quietMoment(calm).then(() => (at = performance.now() - start));
      await vi.advanceTimersByTimeAsync(PLACE_WAIT_MS + 50);
      return at;
    };
    expect(await wait(() => true)).toBeLessThan(50);
    const from = performance.now() - start;
    const walked = (await wait(() => false)) - from;
    expect(walked).toBeGreaterThanOrEqual(PLACE_WAIT_MS);
    expect(walked).toBeLessThan(PLACE_WAIT_MS + 50);
  });
});

describe('only the likely next place comes in ahead', () => {
  const settle = async (): Promise<void> => { for (let i = 0; i < 20; i++) await Promise.resolve(); };
  function world(inTavern = true) {
    const w = { inTavern, nearDoor: false, noLine: false };
    const place = (name: string) => async () => {
      log.push(name);
      if (w.noLine) throw new Error('the line dropped');
      return {} as never;
    };
    const next = createNextPlace(
      { inTavern: () => w.inTavern, nearFrontDoor: () => w.nearDoor, quiet: async () => void log.push('quiet') },
      { town: place('town'), land: place('land') }, () => void log.push('faces'),
    );
    return { w, next };
  }

  it('the land with its block faces from the tavern; the town only after the next way in', async () => {
    const { w, next } = world();
    next.tick(0);
    expect(log).toEqual([]); // nothing before the first picture
    await next.start();
    expect(log).toEqual(['quiet', 'land', 'quiet', 'faces']);
    for (let t = 0; t < 60_000; t += 100) next.tick(t);
    await settle();
    expect(log).toHaveLength(4); // staying in the tavern fetches nothing more
    w.inTavern = false;
    next.tick(60_000);
    w.inTavern = true;
    next.tick(60_100);
    await settle();
    expect(log.slice(4)).toEqual(['quiet', 'town']);
  });

  it('near the front door the town comes at once, and once', async () => {
    const { w, next } = world();
    await next.start();
    log.length = 0;
    w.nearDoor = true;
    for (let t = 0; t < 20_000; t += 16) {
      next.tick(t);
      await Promise.resolve();
    }
    await settle();
    expect(log).toEqual(['town']);
  });

  it('a start on the square fetches nothing until the player comes home', async () => {
    const { w, next } = world(false);
    await next.start();
    expect(log).toEqual(['quiet']);
    w.inTavern = true;
    next.tick(1);
    await settle();
    expect(log).toEqual(['quiet', 'quiet', 'land', 'quiet', 'faces']);
  });

  it('no line: nothing breaks, near the door it is asked again after a while, and coming home asks for the land again', async () => {
    const { w, next } = world();
    w.noLine = true;
    await next.start();
    w.nearDoor = true;
    log.length = 0;
    for (let t = 0; t < 10_001; t += 100) next.tick(t);
    await settle();
    expect(log).toEqual(['town', 'town', 'town']);
    w.nearDoor = w.inTavern = false;
    next.tick(20_000);
    w.noLine = false;
    w.inTavern = true;
    log.length = 0;
    next.tick(20_100);
    await settle();
    expect(log).toEqual(['quiet', 'land', 'quiet', 'faces']);
  });
});
