// The page's LIVELY WORLDS flags: read once, all on without ?life (no location in tests), the LW7 sky flag carried like the rest.
import { afterEach, describe, expect, it } from 'vitest';
import { lifeFlags, setLifeFlagsForTest } from './lifeFlags.ts';

describe('client lifeFlags', () => {
  afterEach(() => setLifeFlagsForTest(null));
  it('defaults to the config values (all on, sky included) and caches the read', () => {
    setLifeFlagsForTest(null);
    const f = lifeFlags();
    expect(f).toEqual({ life: true, finds: true, jobs: true, sound: true, sky: true, folk: false });
    expect(lifeFlags()).toBe(f);
  });
  it('a test override carries the sky flag', () => {
    setLifeFlagsForTest({ life: false, finds: false, jobs: false, sound: false, sky: true, folk: false });
    expect(lifeFlags().sky).toBe(true);
  });
});
