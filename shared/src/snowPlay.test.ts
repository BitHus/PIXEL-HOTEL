import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import {
  SNOW_BURST,
  SNOW_GAP_MS,
  SNOW_MAX_PX,
  SNOW_MIN_PX,
  SNOW_PILE_FROM_ARRIVAL,
} from './config/snow.ts';
import { BUILD_CELL } from './config.ts';
import { gridSolid, nextSnowmanHat, snowArc, snowArcAt, snowCanThrow, snowCharge, snowFlight, snowmanHat, snowmanHats, snowmanTap, snowPileSpot, snowPlayOn, snowThrown } from './snowPlay.ts';
import { squareArrival, squareGrid, squareScene } from './square.ts';

const at = (iso: string): number => Date.parse(iso);

describe('D20 snow play', () => {
  it('is on while snow lies (Midwinter and January: 15 Dec to 31 Jan, UTC), or when forced', () => {
    expect(snowPlayOn(at('2026-12-15T00:00:00Z'))).toBe(true);
    expect(snowPlayOn(at('2027-01-05T23:00:00Z'))).toBe(true);
    expect(snowPlayOn(at('2026-12-14T23:59:00Z'))).toBe(false);
    expect(snowPlayOn(at('2027-01-06T00:00:00Z'))).toBe(true);
    expect(snowPlayOn(at('2027-01-31T23:59:00Z'))).toBe(true);
    expect(snowPlayOn(at('2027-02-01T00:00:00Z'))).toBe(false);
    expect(snowPlayOn(at('2026-07-01T00:00:00Z'), 'midwinter')).toBe(true);
    expect(snowPlayOn(at('2026-07-01T00:00:00Z'), 'nonsense')).toBe(false);
  });

  it('charges from 0 to 1 and a throw goes from the shortest to the longest distance', () => {
    expect(snowCharge(0)).toBe(0);
    expect(snowCharge(-5)).toBe(0);
    expect(snowCharge(Number.NaN)).toBe(0);
    expect(snowCharge(1e9)).toBe(1);
    const a0 = snowArc({ x: 0, y: 0 }, { x: 1, y: 0 }, 0);
    const a1 = snowArc({ x: 0, y: 0 }, { x: 3, y: 4 }, 1);
    expect(a0.to).toEqual({ x: SNOW_MIN_PX, y: 0 });
    expect(Math.hypot(a1.to.x, a1.to.y)).toBeCloseTo(SNOW_MAX_PX, 6);
    expect(a1.peakPx).toBeGreaterThan(a0.peakPx);
    expect(a1.ms).toBeGreaterThan(a0.ms);
    // No direction: down the screen.
    expect(snowArc({ x: 10, y: 10 }, { x: 0, y: 0 }, 0).to).toEqual({ x: 10, y: 10 + SNOW_MIN_PX });
  });

  it('the arc leaves the hand and lands on the ground; it never dips under the ground (property)', () => {
    fc.assert(
      fc.property(fc.double({ min: 0, max: 1, noNaN: true }), fc.double({ min: -1, max: 1, noNaN: true }), fc.double({ min: -1, max: 1, noNaN: true }), fc.double({ min: 0, max: 1, noNaN: true }), (c, dx, dy, k) => {
        const a = snowArc({ x: 100, y: 100 }, { x: dx, y: dy }, c);
        expect(snowArcAt(a, 1).h).toBeCloseTo(0, 9);
        expect(snowArcAt(a, 0).h).toBeGreaterThan(0);
        expect(snowArcAt(a, k).h).toBeGreaterThanOrEqual(-1e-9);
        const d = Math.hypot(a.to.x - 100, a.to.y - 100);
        expect(d).toBeGreaterThanOrEqual(SNOW_MIN_PX - 1e-6);
        expect(d).toBeLessThanOrEqual(SNOW_MAX_PX + 1e-6);
      }),
    );
  });

  it('a flight splats on a townsperson in the way, stops before a solid spot, else lands', () => {
    const arc = snowArc({ x: 0, y: 0 }, { x: 1, y: 0 }, 1);
    const open = () => false;
    expect(snowFlight(arc, open, []).kind).toBe('ground');
    const hit = snowFlight(arc, open, [{ x: 30, y: 200 }, { x: SNOW_MAX_PX - 10, y: 4 }]);
    expect(hit.kind).toBe('folk');
    if (hit.kind === 'folk') expect(hit.index).toBe(1);
    const wall = snowFlight(arc, (p) => p.x >= 100, []);
    expect(wall.kind).toBe('solid');
    expect(wall.at.x).toBeLessThan(100);
  });

  it('a grid solid test: off the grid and blocked cells are solid', () => {
    const grid = { cols: 2, rows: 1, cell: 32, blocked: [false, true] };
    const solid = gridSolid(grid);
    expect(solid({ x: 5, y: 5 })).toBe(false);
    expect(solid({ x: 40, y: 5 })).toBe(true);
    expect(solid({ x: -1, y: 5 })).toBe(true);
    expect(solid({ x: 5, y: 40 })).toBe(true);
  });

  it('is rate-limited: a gap between throws and at most a burst in the window', () => {
    let times: number[] = [];
    expect(snowCanThrow(times, 0)).toBe(true);
    times = snowThrown(times, 0);
    expect(snowCanThrow(times, SNOW_GAP_MS - 1)).toBe(false);
    let now = 0;
    for (let i = 1; i < SNOW_BURST; i++) {
      now += SNOW_GAP_MS;
      expect(snowCanThrow(times, now)).toBe(true);
      times = snowThrown(times, now);
    }
    expect(snowCanThrow(times, now + SNOW_GAP_MS)).toBe(false);
    expect(snowCanThrow(times, 20_000)).toBe(true);
    expect(snowThrown(times, 40_000)).toEqual([40_000]);
  });

  it('the snowman grows ball, body, head and then stays done', () => {
    expect(snowmanTap(0)).toBe(1);
    expect(snowmanTap(1)).toBe(2);
    expect(snowmanTap(2)).toBe(3);
    expect(snowmanTap(3)).toBe(3);
  });

  it('the snowman hat: the worn hat first, else the first hat owned, never a top', () => {
    expect(snowmanHat(['t_shirt', 'wool_cap'], 'straw_hat')).toBe('straw_hat');
    expect(snowmanHat(['t_shirt', 'wool_cap'], undefined)).toBe('wool_cap');
    expect(snowmanHat(['wool_cap'], 't_shirt')).toBe('wool_cap');
    expect(snowmanHat([], null)).toBeNull();
  });

  it('a finished snowman tries on every hat colour you own in turn, never a top', () => {
    const hats = snowmanHats(['t_shirt', 'wool_cap', 'straw_hat', 'wool_cap']);
    expect(hats).toEqual(['wool_cap', 'straw_hat']);
    expect(nextSnowmanHat(hats, null)).toBe('wool_cap');
    expect(nextSnowmanHat(hats, 'wool_cap')).toBe('straw_hat');
    expect(nextSnowmanHat(hats, 'straw_hat')).toBe('wool_cap');
    expect(snowmanHats(['t_shirt'])).toEqual([]);
    expect(nextSnowmanHat([], null)).toBeNull();
  });

  it('the snow pile finds free cells on the real square near the arrival (pile, snowman, a place to stand)', () => {
    const scene = squareScene();
    const grid = squareGrid(scene);
    const a = squareArrival();
    const near = { x: a.x + SNOW_PILE_FROM_ARRIVAL.dc * BUILD_CELL, y: a.y + SNOW_PILE_FROM_ARRIVAL.dr * BUILD_CELL };
    const s = snowPileSpot(grid, near)!;
    expect(s).not.toBeNull();
    const solid = gridSolid(grid);
    expect(solid(s.pile)).toBe(false);
    expect(solid(s.man)).toBe(false);
    expect(solid(s.stand)).toBe(false);
    expect(Math.hypot(s.pile.x - near.x, s.pile.y - near.y)).toBeLessThanOrEqual(7 * BUILD_CELL * Math.SQRT2);
    // A full grid: no room, no pile.
    expect(snowPileSpot({ cols: 3, rows: 3, cell: 32, blocked: Array(9).fill(true) }, { x: 48, y: 48 })).toBeNull();
  });
});
