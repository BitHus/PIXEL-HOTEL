import { describe, expect, it } from 'vitest';
import {
  CATCH_LEAP_MS, fightLeapNow, LEAP_GAP_MS, LEAP_GLOW, leapArc, lineHum, lineSag, ROD_MAX, ROD_MIN, rodKick, rodLoad, springStep, thrashSplash, type RodSpring,
} from './fishFeel.ts';

const settle = (target: number, ms = 3000): RodSpring => {
  let s: RodSpring = { x: 0, v: 0 };
  for (let t = 0; t < ms; t += 16) s = springStep(s, target, 16);
  return s;
};

describe('rod spring', () => {
  it('settles on the load without running away', () => {
    const s = settle(0.5);
    expect(s.x).toBeCloseTo(0.5, 2);
    expect(Math.abs(s.v)).toBeLessThan(0.01);
  });
  it('a strike kick whips it back past zero, then it comes back to the load', () => {
    let s: RodSpring = { x: rodLoad('under'), v: rodKick('hooked') };
    let min = s.x;
    for (let t = 0; t < 400; t += 16) {
      s = springStep(s, rodLoad('reel', 0), 16);
      min = Math.min(min, s.x);
    }
    expect(min).toBeLessThan(0.2);
    for (let t = 0; t < 2500; t += 16) s = springStep(s, rodLoad('reel', 0), 16);
    expect(s.x).toBeCloseTo(rodLoad('reel', 0), 2);
  });
  it('stays inside its limits and survives a huge frame', () => {
    let s: RodSpring = { x: 0, v: 500 };
    for (let i = 0; i < 20; i++) s = springStep(s, 10, 5000);
    expect(s.x).toBeLessThanOrEqual(ROD_MAX);
    s = { x: 0, v: -500 };
    for (let i = 0; i < 20; i++) s = springStep(s, -10, 16);
    expect(s.x).toBeGreaterThanOrEqual(ROD_MIN);
  });
});

describe('rod load', () => {
  it('reads the moment: float < nibble < under, and the reel grows with the strain', () => {
    expect(rodLoad('float')).toBeLessThan(rodLoad('nibble'));
    expect(rodLoad('nibble')).toBeLessThan(rodLoad('under'));
    expect(rodLoad('reel', 1)).toBeGreaterThan(rodLoad('reel', 0));
    expect(rodLoad('reel', 0.5, 'dive')).toBeGreaterThan(rodLoad('reel', 0.5, 'swim'));
    expect(rodLoad('reel', 1, 'pull')).toBeLessThanOrEqual(ROD_MAX);
    expect(rodLoad('none')).toBe(0);
  });
  it('the bite pulls down, the strike and the catch whip back', () => {
    expect(rodKick('bite')).toBeGreaterThan(0);
    expect(rodKick('hooked')).toBeLessThan(0);
    expect(rodKick('caught')).toBeLessThan(0);
  });
});

describe('line', () => {
  it('slack while waiting (more on a longer line), taut in the bite, straight at full strain', () => {
    expect(lineSag('float', 4)).toBeGreaterThan(lineSag('float', 1));
    expect(lineSag('under', 4)).toBeLessThan(lineSag('float', 1));
    expect(lineSag('reel', 3, 1)).toBe(0);
    expect(lineSag('reel', 3, 0)).toBeGreaterThan(0);
  });
  it('hums only under high strain, never at its ends', () => {
    for (let t = 0; t < 2; t += 0.013) {
      expect(Math.abs(lineHum(0.2, 0.5, t))).toBe(0);
      expect(lineHum(1, 0, t)).toBeCloseTo(0, 9);
      expect(Math.abs(lineHum(1, 0.5, t))).toBeLessThanOrEqual(0.03);
    }
    expect(Math.max(...Array.from({ length: 50 }, (_, i) => Math.abs(lineHum(1, 0.5, i * 0.011))))).toBeGreaterThan(0.02);
  });
});

describe('leaps', () => {
  it('the arc starts and ends on its points and peaks at the height halfway', () => {
    const a = { x: 0, y: 0, z: 0 };
    const b = { x: 2, y: 1, z: -2 };
    expect(leapArc(0, a, b, 1)).toEqual(a);
    expect(leapArc(1, a, b, 1)).toEqual(b);
    expect(leapArc(0.5, a, b, 1).y).toBeCloseTo(1.5, 9);
  });
  it('a fight leap only on a fresh dash, spaced out, by chance', () => {
    expect(fightLeapNow('swim', 'burst', LEAP_GAP_MS, 0.1)).toBe(true);
    expect(fightLeapNow('burst', 'burst', LEAP_GAP_MS, 0.1)).toBe(false);
    expect(fightLeapNow('swim', 'burst', LEAP_GAP_MS - 1, 0.1)).toBe(false);
    expect(fightLeapNow('swim', 'burst', LEAP_GAP_MS, 0.99)).toBe(false);
    expect(fightLeapNow('swim', 'dive', LEAP_GAP_MS, 0)).toBe(false);
  });
  it('rare things look rare: longer hang time and a stronger glow per rank', () => {
    const ranks = ['common', 'rare', 'ultra_rare', 'legendary'] as const;
    for (let i = 1; i < ranks.length; i++) {
      expect(CATCH_LEAP_MS[ranks[i]!]).toBeGreaterThan(CATCH_LEAP_MS[ranks[i - 1]!]);
      expect(LEAP_GLOW[ranks[i]!]).toBeGreaterThan(LEAP_GLOW[ranks[i - 1]!]);
    }
    expect(LEAP_GLOW.common).toBe(0);
  });
  it('a dive splashes hardest, a calm swim not at all', () => {
    expect(thrashSplash('dive')).toBeGreaterThan(thrashSplash('pull'));
    expect(thrashSplash('pull')).toBeGreaterThan(thrashSplash('burst'));
    expect(thrashSplash('swim')).toBe(0);
  });
});
