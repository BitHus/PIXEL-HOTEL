import { describe, expect, it } from 'vitest';
import { BURST_MS, FightMix } from './fightMix.ts';

describe('one blow is laid out in time', () => {
  it('swing now, blow after it, squeak later and quieter, the fall after that', () => {
    const m = new FightMix();
    expect(m.place(1000, 'swing')).toEqual({ delayS: 0, gain: 1 });
    const hit = m.place(1000, 'impact');
    const squeak = m.place(1001, 'impact');
    const fall = m.place(1002, 'fall');
    expect(hit.gain).toBe(1);
    expect(hit.delayS).toBeGreaterThan(0);
    expect(squeak.gain).toBeLessThan(1);
    expect(squeak.delayS).toBeGreaterThan(hit.delayS);
    expect(fall.delayS).toBeGreaterThan(squeak.delayS);
    expect(fall.delayS).toBeLessThan(0.2);
    expect(m.place(1003, 'after').delayS).toBeGreaterThan(fall.delayS);
  });
  it('two sounds of one death (a shattering pot and the kill) do not land together', () => {
    const m = new FightMix();
    m.place(0, 'swing');
    const shatter = m.place(0, 'fall');
    const kill = m.place(0, 'fall');
    expect(kill.delayS).toBeGreaterThan(shatter.delayS);
    expect(kill.gain).toBeLessThan(shatter.gain);
  });
  it('a blow on its own, or a later one, is not held back', () => {
    const m = new FightMix();
    expect(m.place(0, 'impact')).toEqual({ delayS: 0, gain: 1 });
    expect(m.busy(BURST_MS)).toBe(true);
    expect(m.busy(BURST_MS + 1)).toBe(false);
    expect(m.place(500, 'fall')).toEqual({ delayS: 0, gain: 1 });
  });
});
