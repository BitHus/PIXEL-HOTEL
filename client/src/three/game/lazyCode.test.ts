import { afterEach, describe, expect, it, vi } from 'vitest';
import { createNextPlace, placeCode, PLACE_WAIT_MS, quietMoment } from './lazyCode.ts';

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
      { town: place('town') },
    );
    return { w, next };
  }

  it('staying in the tavern or coming back through it fetches no place', async () => {
    const { w, next } = world();
    next.tick(0);
    expect(log).toEqual([]); // nothing before the first picture
    await next.start();
    expect(log).toEqual(['quiet']);
    for (let t = 0; t < 60_000; t += 100) next.tick(t);
    await settle();
    expect(log).toHaveLength(1); // staying in the tavern fetches nothing more
    w.inTavern = false;
    next.tick(60_000);
    w.inTavern = true;
    next.tick(60_100);
    await settle();
    expect(log).toEqual(['quiet']);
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

  it('a start on the square fetches nothing even on returning home', async () => {
    const { w, next } = world(false);
    await next.start();
    expect(log).toEqual(['quiet']);
    w.inTavern = true;
    next.tick(1);
    await settle();
    expect(log).toEqual(['quiet']);
  });

  it('no line: nothing breaks, near the door it is asked again after a while, and a successful retry sticks', async () => {
    const { w, next } = world();
    w.noLine = true;
    await next.start();
    w.nearDoor = true;
    log.length = 0;
    for (let t = 0; t < 10_001; t += 100) { next.tick(t); await settle(); }
    await settle();
    expect(log).toEqual(['town', 'town', 'town']);
    w.nearDoor = w.inTavern = false;
    next.tick(20_000);
    w.noLine = false;
    w.inTavern = true;
    log.length = 0;
    next.tick(20_100);
    w.nearDoor = true;
    next.tick(20_200);
    await settle();
    next.tick(30_000);
    expect(log).toEqual(['town']);
  });
});

vi.mock('../blocks/faceAtlas.ts', () => ({ loadFaceSheet: () => log.push('faces') }));
vi.mock('../realm/realmPart3d.ts', () => ({ setupRealm3d: () => {} }));

it('starts the block sheet with the land request from the door or map', async () => {
  const land = placeCode.land();
  expect(log).toEqual(['faces']);
  expect((await land).setupRealm3d).toBeDefined();
});
