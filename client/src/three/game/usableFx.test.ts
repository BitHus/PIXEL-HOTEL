import { describe, expect, it } from 'vitest';
import { getFurnitureType, isUsable, TUNES, type UseResult } from '@pixel-hotel/shared';
import { CUE_SFX, SFX3D } from '../audio/audioMap3d.ts';
import { DART_BOARD_R, dartSpot, fadeStep, feedbackOf, tuneSeconds, USE_FADE_S } from './usableFx.ts';

const RESULTS: UseResult[] = [
  { kind: 'toggle', on: true, text: '' },
  { kind: 'toggle', on: false, text: '' },
  { kind: 'fire', on: false, text: '' },
  { kind: 'music', tune: 'hearth_waltz', notes: TUNES.hearth_waltz ?? [], text: '' },
  { kind: 'clock', text: '' },
  { kind: 'mirror', text: '' },
  { kind: 'pet', adopted: true, name: 'Pippin', text: '' },
  { kind: 'pet', adopted: false, name: 'Pippin', text: '' },
  { kind: 'darts', score: 50, text: '' },
  { kind: 'darts', score: 3, text: '' },
  { kind: 'dice', dice: [6, 6], text: '' },
];

describe('3D usable pieces feedback', () => {
  it('every use result gets a real sound (or a tune) and an effect', () => {
    for (const r of RESULTS) {
      const f = feedbackOf(r);
      if (f.sfx) expect([...CUE_SFX, ...Object.keys(SFX3D)], r.kind).toContain(f.sfx);
      else expect(['music', 'mirror']).toContain(r.kind);
      expect(f.fx).toBeTruthy();
    }
  });

  it('lamps fade the right way, the mirror opens the Avatar panel, the basket offers Rename', () => {
    expect(feedbackOf(RESULTS[0]!).fx).toBe('lightOn');
    expect(feedbackOf(RESULTS[1]!).fx).toBe('lightOff');
    expect(feedbackOf(RESULTS[2]!).fx).toBe('lightOff');
    expect(feedbackOf({ kind: 'mirror', text: '' }).panel).toBe('avatar');
    expect(feedbackOf(RESULTS[6]!).rename).toBe(true);
    expect(feedbackOf(RESULTS[6]!).sfx).not.toBe(feedbackOf(RESULTS[7]!).sfx);
  });

  it('the usable pieces in the data are the ones the 3D game handles', () => {
    for (const id of ['stone_fireplace', 'glass_lamp', 'lantern_post', 'candle_stand', 'candelabra', 'iron_brazier', 'wall_clock', 'wall_mirror', 'music_box', 'pet_basket', 'dice_cup', 'bard_stool', 'dartboard']) {
      expect(isUsable(getFurnitureType(id)), id).toBe(true);
    }
  });

  it('a fade moves at 1 / USE_FADE_S per second and never overshoots', () => {
    expect(fadeStep(0, 1, USE_FADE_S / 2)).toBeCloseTo(0.5);
    expect(fadeStep(0.9, 1, 1)).toBe(1);
    expect(fadeStep(0.1, 0, 1)).toBe(0);
    expect(fadeStep(0.5, 0.5, 0.1)).toBe(0.5);
    let k = 1;
    for (let i = 0; i < 100; i++) k = fadeStep(k, 0, 0.016);
    expect(k).toBe(0);
  });

  it('tune length is clamped to 1..8 s', () => {
    expect(tuneSeconds([])).toBe(1);
    expect(tuneSeconds([[440, 500], [440, 1500]])).toBe(2);
    expect(tuneSeconds([[440, 20_000]])).toBe(8);
  });

  it('a better dart score lands nearer the middle; a bad one misses the board', () => {
    const r = (s: number): number => Math.hypot(dartSpot(s, 0.3).x, dartSpot(s, 0.3).y);
    expect(r(50)).toBe(0);
    expect(r(40)).toBeLessThan(r(20));
    expect(r(20)).toBeLessThan(r(10));
    expect(r(10)).toBeLessThanOrEqual(DART_BOARD_R);
    expect(r(2)).toBeGreaterThan(DART_BOARD_R);
  });
});
