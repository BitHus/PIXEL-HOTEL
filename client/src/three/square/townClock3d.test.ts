import { describe, expect, it } from 'vitest';
import { createTownClock } from './townClock3d.ts';

describe('D27 the town clock on the square', () => {
  it('strikes once when a local hour begins, never on arrival, nothing after a reset', () => {
    let t = Date.UTC(2026, 11, 15, 17, 59, 58);
    const said: string[] = [];
    const clock = createTownClock({ say: (s) => said.push(s), now: () => t, eastMin: () => 0 });
    expect(clock.update()).toBeNull(); // arrival: no strike
    t += 1000;
    expect(clock.update()).toBeNull();
    t += 1500; // 18:00:00.5
    expect(clock.update()).toBe(18);
    t += 1000;
    expect(clock.update()).toBeNull();
    expect(said).toEqual(['The town clock strikes six.']);
    clock.reset();
    t += 3_600_000; // away over the next hour, back: no strike for it
    expect(clock.update()).toBeNull();
    expect(said).toHaveLength(1);
  });
});
