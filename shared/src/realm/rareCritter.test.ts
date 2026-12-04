// WA3 rare critter of the weather: one kind per sky mood, out in a seeded share of the 3 h blocks. Pure.
import { describe, expect, it } from 'vitest';
import { RARE_CRITTER_BLOCK_CHANCE } from '../config/realmLife.ts';
import { RARE_CRITTER_KINDS, rareBlockOpen, rareCritterNow, rareCritterOf } from './rareCritter.ts';

describe('WA3 rare critter of the weather', () => {
  it('one rare per mood: snow fox in snow, glow frog in rain / drizzle / clear night, heron at dawn, hare at golden hour, none by day', () => {
    expect(rareCritterOf({ phase: 'day', weather: 'snow' })).toBe('snow_fox');
    expect(rareCritterOf({ phase: 'night', weather: 'clear' }, 'midwinter')).toBe('snow_fox');
    expect(rareCritterOf({ phase: 'day', weather: 'rain' })).toBe('glow_frog');
    expect(rareCritterOf({ phase: 'dawn', weather: 'drizzle' })).toBe('glow_frog');
    expect(rareCritterOf({ phase: 'night', weather: 'clear' })).toBe('glow_frog');
    expect(rareCritterOf({ phase: 'dawn', weather: 'clear' })).toBe('mist_heron');
    expect(rareCritterOf({ phase: 'golden', weather: 'clear' })).toBe('silver_hare');
    expect(rareCritterOf({ phase: 'day', weather: 'clear' })).toBeNull();
    expect(rareCritterOf({ phase: 'dusk', weather: 'clear' })).toBeNull();
    expect(new Set(RARE_CRITTER_KINDS).size).toBe(4);
  });
  it('out in about RARE_CRITTER_BLOCK_CHANCE of the blocks; the same block = the same answer for every hour in it', () => {
    let open = 0;
    let n = 0;
    for (let day = 20000; day < 20200; day++)
      for (let b = 0; b < 8; b++) {
        const o = rareBlockOpen(42, day, b * 3);
        expect(rareBlockOpen(42, day, b * 3 + 2.9)).toBe(o);
        n++;
        if (o) open++;
      }
    expect(open / n).toBeGreaterThan(RARE_CRITTER_BLOCK_CHANCE - 0.08);
    expect(open / n).toBeLessThan(RARE_CRITTER_BLOCK_CHANCE + 0.08);
  });
  it('rareCritterNow = the sky\'s kind in an open block, else null; never by plain day', () => {
    const sky = { phase: 'golden' as const, weather: 'clear' as const };
    for (let day = 20000; day < 20050; day++) {
      const k = rareCritterNow(7, day, 17, sky);
      expect(k === null || k === 'silver_hare').toBe(true);
      expect(k !== null).toBe(rareBlockOpen(7, day, 17));
      expect(rareCritterNow(7, day, 12, { phase: 'day', weather: 'clear' })).toBeNull();
    }
  });
});
