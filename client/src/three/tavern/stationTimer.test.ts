import { describe, expect, it } from 'vitest';
import { brewMs, cookMs, getFoodType } from '@pixel-hotel/shared';
import { readyBob, readyPopScale, stationFill, stationRing, stationRings } from './stationTimer.ts';

describe('stationFill', () => {
  it('is 0 at the start, 1 at readyAt, linear between', () => {
    expect(stationFill(1000, 1000, 0)).toBe(0);
    expect(stationFill(1000, 1000, 250)).toBeCloseTo(0.25);
    expect(stationFill(1000, 1000, 1000)).toBe(1);
  });
  it('clamps before the start and after the end', () => {
    expect(stationFill(1000, 1000, -500)).toBe(0);
    expect(stationFill(1000, 1000, 99_999)).toBe(1);
  });
  it('a bad length is done after readyAt, else just started', () => {
    expect(stationFill(1000, 0, 500)).toBe(0);
    expect(stationFill(1000, Number.NaN, 500)).toBe(0);
    expect(stationFill(1000, -5, 2000)).toBe(1);
  });
});

describe('stationRing', () => {
  it('idle = no ring', () => expect(stationRing(1, null, 0)).toBeNull());
  it('working while it runs, ready from readyAt on', () => {
    expect(stationRing(4, { readyAt: 100, totalMs: 100 }, 50)).toEqual({ uid: 4, state: 'working', fill: 0.5 });
    expect(stationRing(4, { readyAt: 100, totalMs: 100 }, 100)).toEqual({ uid: 4, state: 'ready', fill: 1 });
  });
});

describe('stationRings', () => {
  it('one ring per brew and stove batch, using their real length', () => {
    const total = brewMs('root_ale');
    const cook = cookMs(getFoodType('roasted_turnip'));
    const rings = stationRings(
      { brews: [{ barrelUid: 7, drink: 'root_ale', readyAt: 10_000 + total }], cooks: [{ stoveUid: 9, food: 'roasted_turnip', qty: 2, readyAt: 10_000 }] },
      10_000 + total / 2,
    );
    expect(rings).toHaveLength(2);
    expect(rings[0]).toMatchObject({ uid: 7, state: 'working' });
    expect(rings[0]!.fill).toBeCloseTo(0.5);
    expect(rings[1]).toEqual({ uid: 9, state: 'ready', fill: 1 });
    expect(cook).toBeGreaterThan(0);
  });
  it('no batches = no rings (idle stations hide)', () => expect(stationRings({ brews: [], cooks: [] }, 0)).toEqual([]));
});

describe('ready motion', () => {
  it('pops once, then rests at 1', () => {
    expect(readyPopScale(0.175, false)).toBeCloseTo(1.25);
    expect(readyPopScale(1, false)).toBe(1);
  });
  it('reduced motion: no pop, no bob', () => {
    expect(readyPopScale(0.175, true)).toBe(1);
    expect(readyBob(1.2, true)).toBe(0);
  });
});
