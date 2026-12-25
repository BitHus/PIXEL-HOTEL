import { describe, expect, it } from 'vitest';
import { castToward } from './castToward.ts';
import { BUILD_CELL } from './config.ts';
import { SOUTH_BEACH_CAST_PX } from './config/southBeach.ts';
import { WOODS_CAST_REACH_PX } from './config/woods.ts';
import { beachCast, beachWaterAt } from './southBeach.ts';
import { woodsCast, woodsWaterAt } from './woods.ts';

const px = (x: number, y: number): { x: number; y: number } => ({ x: x * BUILD_CELL, y: y * BUILD_CELL });

describe('the bobber lands where you tap', () => {
  const from = { x: 0, y: 0 };
  const near = (p: { x: number; y: number }): string | null => (p.x >= 20 && p.x <= 100 ? 'ok' : null);
  it('on the tap when a bank reaches it, else as far as it goes that way, else nowhere', () => {
    expect(castToward(from, { x: 90, y: 0 }, near)?.at).toEqual({ x: 90, y: 0 });
    const far = castToward(from, { x: 300, y: 300 }, near)!.at;
    expect(far.x).toBeGreaterThan(92);
    expect(far.x).toBeLessThanOrEqual(100);
    expect(far.y).toBeCloseTo(far.x);
    expect(castToward(from, { x: 10, y: 0 }, near)).toBeNull();
  });
  it('the river: on the tapped water', () => {
    const tap = px(11, 31.5);
    const c = castToward(px(11, 39.5), tap, (p) => woodsCast(px(11, 39.5), p, WOODS_CAST_REACH_PX))!;
    expect(c.at).toEqual(tap);
    expect(c.cast.bobber).toEqual(tap);
    expect(woodsWaterAt(c.cast.spot)).toBe(false);
  });
  it('the sea: a tap far out lands at the end of the line, in the water and in reach of the footing', () => {
    const me = px(16.5, 30.5);
    const tap = px(16.5, 41.5);
    if (!beachWaterAt(tap)) throw new Error('the tap must be sea');
    const c = castToward(me, tap, (p) => beachCast(me, p, false))!;
    expect(beachWaterAt(c.at)).toBe(true);
    expect(Math.hypot(c.at.x - c.cast.x, c.at.y - c.cast.y)).toBeLessThanOrEqual(SOUTH_BEACH_CAST_PX);
    expect(c.at.x).toBeCloseTo(tap.x);
    expect(c.at.y).toBeLessThanOrEqual(tap.y);
  });
});
