import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchPlaces, PLACE_WAIT_MS, quietMoment } from './lazyCode.ts';

vi.mock('../blocks/faceAtlas.ts', () => ({ loadFaceSheet: () => log.push('faces') }));
const log: string[] = [];
afterEach(() => {
  log.length = 0;
  vi.useRealTimers();
});

describe('the places come in behind the first picture', () => {
  it('waits for a quiet moment before each place, and a failed place does not stop the rest', async () => {
    const quiet = async (): Promise<void> => void log.push('quiet');
    await fetchPlaces(quiet, {
      town: async () => log.push('town'),
      land: async () => {
        log.push('land');
        throw new Error('the line dropped');
      },
      mine: async () => log.push('mine'),
    });
    expect(log).toEqual(['quiet', 'town', 'quiet', 'land', 'quiet', 'mine', 'quiet', 'faces']);
  });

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
