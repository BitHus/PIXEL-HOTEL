import { describe, expect, it } from 'vitest';
import { fmtMs, parseTimings, StepTimings } from './stepTimings3d.ts';

describe('step timings (2.1)', () => {
  it('records the first tick of each step and the first pour, in time order', () => {
    const t = new StepTimings(1000);
    expect(t.diff([], ['walk'], 6000)).toBe(true);
    expect(t.diff(['walk'], ['walk', 'punch'], 66000)).toBe(true);
    expect(t.diff([], ['walk'], 90000)).toBe(false); // already recorded
    expect(t.pourDone(40000)).toBe(true);
    expect(t.pourDone(99000)).toBe(false);
    expect(t.lines()).toEqual(['0:05  walk', '0:39  first pour', '1:05  punch']);
  });
  it('survives a JSON round trip and ignores junk', () => {
    const t = new StepTimings(0);
    t.step('a', 2500);
    expect(parseTimings(JSON.stringify(t.data))).toEqual(t.data);
    expect(parseTimings('nope')).toEqual({ steps: {}, pour: null });
    expect(parseTimings('{"steps":{"x":-1,"y":3},"pour":"z"}')).toEqual({ steps: { y: 3 }, pour: null });
    expect(fmtMs(125000)).toBe('2:05');
  });
});
