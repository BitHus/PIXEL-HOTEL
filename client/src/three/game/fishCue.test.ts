import { describe, expect, it } from 'vitest';
import { anglerPose, lineRed, lineTight } from './fishCue.ts';

describe('the line and the angler in the reel', () => {
  it('leans with the box: behind the fish = slack, past it = tight', () => {
    const s = { boxPos: 20, boxVel: 0, boxSize: 26, fishPos: 60, fishVel: 0, tension: 0 };
    expect(lineTight(s)).toBe(0);
    expect(lineTight({ ...s, boxPos: 60 })).toBeCloseTo(0.5);
    expect(lineTight({ ...s, boxPos: 75 })).toBeGreaterThan(0.9);
  });
  it('the line reddens with the tension of the rule only, softly', () => {
    expect(lineRed(0.4)).toBe(0);
    expect(lineRed(0.95)).toBe(1);
    for (let t = 0; t < 1; t += 0.01) expect(lineRed(t + 0.01) - lineRed(t)).toBeLessThan(0.05);
  });
  it('a pose for every phase', () => {
    expect(anglerPose('bite').gesture).toBe('bite');
    expect(anglerPose('bite', true).gesture).toBe('angle');
  });
});
