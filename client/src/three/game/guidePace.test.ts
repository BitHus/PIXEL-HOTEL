import { describe, expect, it } from 'vitest';
import { createGuidePace } from './guidePace.ts';

const looks = (hz: number, each: (frame: number, pace: ReturnType<typeof createGuidePace>) => string = () => 'tavern'): number => {
  const pace = createGuidePace();
  let n = 0;
  for (let f = 0; f < hz * 10; f++) if (pace.due((f * 1000) / hz, each(f, pace))) n++;
  return n / 10;
};

describe('the guide chooses its step a few times a second', () => {
  it('5 to 10 times a second at 60 and at 30 frames a second', () => {
    for (const hz of [30, 60, 120]) {
      expect(looks(hz), String(hz)).toBeGreaterThanOrEqual(5);
      expect(looks(hz), String(hz)).toBeLessThanOrEqual(10);
    }
  });

  it('an input or another place is answered on the very next frame', () => {
    const pace = createGuidePace();
    expect(pace.due(0, 'tavern')).toBe(true);
    expect(pace.due(16, 'tavern')).toBe(false);
    pace.hurry();
    expect(pace.due(32, 'tavern')).toBe(true);
    expect(pace.due(48, 'tavern')).toBe(false);
    expect(pace.due(64, 'land')).toBe(true);
    expect(pace.due(80, 'land')).toBe(false);
  });
});
