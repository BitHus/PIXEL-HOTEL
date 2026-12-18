import { describe, expect, it } from 'vitest';
import {
  CHIME_INTRO,
  chimeCount,
  chimeNotes,
  chimeTimes,
  curtainStep,
  NIGHT_DIM,
  NIGHT_HOLD_MS,
  NIGHT_IN_MS,
  NIGHT_TOTAL_MS,
  nightLook,
  nightWake,
  POKE_HOLD_S,
  POKE_OPEN_S,
  pokeOpen,
} from './interactiveFx.ts';

describe('D9 poke curve', () => {
  it('opens, holds, closes and ends', () => {
    const hold = POKE_HOLD_S.door;
    expect(pokeOpen('door', 0, hold, false)).toBe(0);
    expect(pokeOpen('door', POKE_OPEN_S / 2, hold, false)).toBeCloseTo(0.5);
    expect(pokeOpen('door', POKE_OPEN_S + hold / 2, hold, false)).toBe(1);
    expect(pokeOpen('door', POKE_OPEN_S + hold + 0.1, hold, false)!).toBeLessThan(1);
    expect(pokeOpen('door', 10, hold, false)).toBeNull();
  });

  it('the mimic snaps shut faster than a door closes', () => {
    const at = (act: 'door' | 'chomp') => POKE_OPEN_S + POKE_HOLD_S[act];
    expect(pokeOpen('chomp', at('chomp') + 0.1, POKE_HOLD_S.chomp, false)).toBeNull();
    expect(pokeOpen('door', at('door') + 0.1, POKE_HOLD_S.door, false)).not.toBeNull();
  });

  it('reduced motion: open at once, gone at the end', () => {
    expect(pokeOpen('lid', 0.01, 1, true)).toBe(1);
    expect(pokeOpen('lid', 5, 1, true)).toBeNull();
  });
});

describe('D9 curtain', () => {
  it('slides toward its target and stops there', () => {
    let k = 0;
    for (let i = 0; i < 100; i++) k = curtainStep(k, 1, 0.016, false);
    expect(k).toBe(1);
    expect(curtainStep(1, 0, 0.1, false)).toBeLessThan(1);
    expect(curtainStep(0.3, 0, 0.1, true)).toBe(0);
  });
});

describe('D9 clock chime', () => {
  it('strikes 1 to 12', () => {
    expect(chimeCount(0)).toBe(12);
    expect(chimeCount(12)).toBe(12);
    expect(chimeCount(13)).toBe(1);
    expect(chimeCount(9)).toBe(9);
    expect(chimeCount(23)).toBe(11);
  });

  it('plays the call then one strike per hour, rings in step', () => {
    expect(chimeNotes(15)).toHaveLength(CHIME_INTRO.length + 3);
    const t = chimeTimes(15);
    expect(t).toHaveLength(3);
    expect(t[0]).toBeCloseTo(1.4);
    expect(t[1]! - t[0]!).toBeCloseTo(0.64);
  });
});

describe('D5 a short night', () => {
  it('dims, holds, lifts warm, then ends', () => {
    expect(nightLook(0, false)!.dim).toBe(0);
    expect(nightLook(NIGHT_IN_MS + 10, false)).toEqual({ dim: NIGHT_DIM, warm: 0 });
    const lift = nightLook(NIGHT_IN_MS + NIGHT_HOLD_MS + 600, false)!;
    expect(lift.dim).toBeLessThan(NIGHT_DIM);
    expect(lift.warm).toBeGreaterThan(0);
    expect(nightLook(NIGHT_TOTAL_MS, false)).toBeNull();
  });

  it('reduced motion: a plain dim, no fades', () => {
    expect(nightLook(10, true)!.dim).toBeCloseTo(NIGHT_DIM * 0.8);
    expect(nightLook(NIGHT_IN_MS + NIGHT_HOLD_MS + 10, true)).toBeNull();
  });

  it('getting up jumps to the wake-up, never back', () => {
    expect(nightWake(100)).toBe(NIGHT_IN_MS + NIGHT_HOLD_MS);
    expect(nightWake(NIGHT_TOTAL_MS - 1)).toBe(NIGHT_TOTAL_MS - 1);
  });
});

describe('MI-9 squish and rattle', () => {
  it('the slime squashes flat, springs back through 1 and ends; reduced motion = nothing', async () => {
    const { squishScale, SQUISH_S } = await import('./interactiveFx.ts');
    expect(squishScale(0, false)!.y).toBeCloseTo(1);
    const low = squishScale(SQUISH_S * 0.15, false)!;
    expect(low.y).toBeLessThan(0.7);
    expect(low.xz).toBeGreaterThan(1.1);
    let over = false;
    for (let t = SQUISH_S * 0.2; t < SQUISH_S; t += 0.01) if (squishScale(t, false)!.y > 1.02) over = true;
    expect(over).toBe(true);
    expect(Math.abs(squishScale(SQUISH_S * 0.99, false)!.y - 1)).toBeLessThan(0.02);
    expect(squishScale(SQUISH_S, false)).toBeNull();
    expect(squishScale(0.1, true)).toBeNull();
  });
  it('Rattles shakes both ways and dies away; reduced motion = nothing', async () => {
    const { rattleAngle, RATTLE_S } = await import('./interactiveFx.ts');
    const a = Array.from({ length: 40 }, (_, i) => rattleAngle((i / 40) * RATTLE_S, false)!);
    expect(Math.max(...a)).toBeGreaterThan(0.1);
    expect(Math.min(...a)).toBeLessThan(-0.1);
    expect(Math.abs(rattleAngle(RATTLE_S * 0.98, false)!)).toBeLessThan(0.02);
    expect(rattleAngle(RATTLE_S, false)).toBeNull();
    expect(rattleAngle(0.2, true)).toBeNull();
  });
});
