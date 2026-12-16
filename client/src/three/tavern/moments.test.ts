import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { CLOSED_VEIL, JAR_FULL_TIPS, LIGHT_DELAY_S, LIGHT_GAP_S, SNUFF_GAP_S, candleOrder, candlesLit, isTip, jarLevel, veilStep } from './moments.ts';

describe('D26 tavern moments (look only)', () => {
  it('a tip is a perfect-pour / speed tip inside the coins or a gem', () => {
    expect(isTip({ gems: 0 })).toBe(false);
    expect(isTip({ gems: 0, tip: 0 })).toBe(false);
    expect(isTip({ gems: 0, tip: 2 })).toBe(true);
    expect(isTip({ gems: 1 })).toBe(true);
  });

  it('the jar fills a step per tip and stops at full', () => {
    expect(jarLevel(0)).toBe(0);
    expect(jarLevel(-3)).toBe(0);
    expect(jarLevel(1)).toBeCloseTo(1 / JAR_FULL_TIPS);
    expect(jarLevel(JAR_FULL_TIPS)).toBe(1);
    expect(jarLevel(JAR_FULL_TIPS * 5)).toBe(1);
    fc.assert(fc.property(fc.nat(100), (n) => jarLevel(n + 1) >= jarLevel(n)));
  });

  it('opening lights the candles one by one, closing puts them out in reverse; reduced motion = at once', () => {
    expect(candlesLit(5, true, 0, false)).toBe(0);
    expect(candlesLit(5, true, LIGHT_DELAY_S + 0.001, false)).toBe(1);
    expect(candlesLit(5, true, LIGHT_DELAY_S + LIGHT_GAP_S + 0.001, false)).toBe(2);
    expect(candlesLit(5, true, 100, false)).toBe(5);
    expect(candlesLit(5, true, Number.POSITIVE_INFINITY, false)).toBe(5);
    expect(candlesLit(5, false, 0, false)).toBe(4);
    expect(candlesLit(5, false, SNUFF_GAP_S * 5, false)).toBe(0);
    expect(candlesLit(5, false, Number.POSITIVE_INFINITY, false)).toBe(0);
    expect(candlesLit(5, true, 0, true)).toBe(5);
    expect(candlesLit(5, false, 0, true)).toBe(0);
    expect(candlesLit(0, true, 10, false)).toBe(0);
    fc.assert(
      fc.property(fc.nat(30), fc.double({ min: 0, max: 20, noNaN: true }), fc.double({ min: 0, max: 1, noNaN: true }), (n, e, d) => {
        // Opening never takes a candle away as time goes on; closing never lights one.
        expect(candlesLit(n, true, e + d, false)).toBeGreaterThanOrEqual(candlesLit(n, true, e, false));
        expect(candlesLit(n, false, e + d, false)).toBeLessThanOrEqual(candlesLit(n, false, e, false));
      }),
    );
  });

  it('candles light from the bar outward', () => {
    expect(candleOrder([{ x: 10, y: 0 }, { x: 1, y: 0 }, { x: 5, y: 0 }], { x: 0, y: 0 })).toEqual([1, 2, 0]);
    expect(candleOrder([], { x: 0, y: 0 })).toEqual([]);
  });

  it('the veil eases to its goal (closed dim, open clear); reduced motion jumps', () => {
    let v = 0;
    for (let i = 0; i < 200; i++) v = veilStep(v, false, 1 / 60, false);
    expect(v).toBeCloseTo(CLOSED_VEIL);
    expect(veilStep(0, false, 1 / 60, false)).toBeGreaterThan(0);
    expect(veilStep(0, false, 1 / 60, false)).toBeLessThan(CLOSED_VEIL);
    expect(veilStep(CLOSED_VEIL, true, 100, false)).toBe(0);
    expect(veilStep(0, false, 0, true)).toBe(CLOSED_VEIL);
    expect(veilStep(CLOSED_VEIL, true, 0, true)).toBe(0);
  });
});
