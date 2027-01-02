import { describe, expect, it } from 'vitest';
import {
  type DeviceHints,
  bestRound,
  median,
  nextQualityPref,
  parseQualityPref,
  PROBE_DROP_MS,
  PROBE_STEP_MS,
  QUALITY,
  qualityRowLabel,
  REMEMBER_MS,
  rememberedText,
  rememberedTier,
  screenHeld,
  shadowRedrawNow,
  settingsFor,
  startTier,
  tierAfterProbe,
  tierFromHints,
} from './quality3d.ts';

const pc: DeviceHints = { dpr: 1, width: 1280, height: 800, touch: false, memoryGB: 8, cores: 8 };
const s24: DeviceHints = { dpr: 3, width: 360, height: 780, touch: true, memoryGB: 8, cores: 8 };

describe('quality tier from device hints', () => {
  it('a PC is High, a modern phone Medium', () => {
    expect(tierFromHints(pc)).toBe('high');
    expect(tierFromHints({ ...pc, memoryGB: null, cores: null })).toBe('high');
    expect(tierFromHints(s24)).toBe('medium');
    expect(tierFromHints({ ...s24, memoryGB: null, cores: null })).toBe('medium');
  });
  it('a weak phone or machine is Low', () => {
    expect(tierFromHints({ ...s24, memoryGB: 2 })).toBe('low');
    expect(tierFromHints({ ...s24, memoryGB: 3 })).toBe('low');
    expect(tierFromHints({ ...s24, cores: 4 })).toBe('low');
    expect(tierFromHints({ ...s24, cores: 4, memoryGB: null })).toBe('medium');
    expect(tierFromHints({ ...pc, cores: 2 })).toBe('low');
    expect(tierFromHints({ ...pc, memoryGB: 2 })).toBe('low');
  });
  it('a big high-DPR screen on a 4 GB PC is Medium', () => {
    expect(tierFromHints({ ...pc, width: 1920, height: 1080, dpr: 2, memoryGB: 4 })).toBe('medium');
    expect(tierFromHints({ ...pc, width: 1920, height: 1080, dpr: 2, memoryGB: 8 })).toBe('high');
  });
});

describe('startup probe', () => {
  const frames = (ms: number) => [Array.from({ length: 60 }, (_, i) => ms + (i % 3) - 1)];
  it('keeps the tier on a smooth device and never steps up', () => {
    expect(tierAfterProbe('high', bestRound(frames(16)))).toBe('high');
    expect(tierAfterProbe('low', bestRound(frames(5)))).toBe('low');
  });
  it('High goes to Medium when slow; Low only when very slow (a phone held at 30 fps stays Medium)', () => {
    expect(tierAfterProbe('high', bestRound(frames(PROBE_STEP_MS + 5)))).toBe('medium');
    expect(tierAfterProbe('medium', bestRound(frames(PROBE_STEP_MS + 5)))).toBe('medium');
    expect(tierAfterProbe('medium', bestRound(frames(PROBE_DROP_MS + 5)))).toBe('low');
    expect(tierAfterProbe('high', bestRound(frames(PROBE_DROP_MS + 5)))).toBe('low');
  });
  it('one busy stretch or a few spikes are no slow device: the smoothest stretch counts', () => {
    expect(bestRound([...frames(60), ...frames(16), ...frames(50)])).toBe(16);
    expect(bestRound([[16, 16, 300, 16, 300, 16, 16]])).toBe(16);
  });
  it('a battery saver holds every beat of the screen; a slow phone with a free screen has quick ones', () => {
    expect(screenHeld(Array(12).fill(33.3))).toBe(true);
    expect(screenHeld(Array(12).fill(16.7))).toBe(false);
    expect(screenHeld([16.7, 50, 16.7, 33.3, 66, 16.7, 16.7, 33.3, 50, 50, 33.3, 33.3])).toBe(false);
  });
  it('remembers what it found for a week, and measures again after an old or broken value', () => {
    const text = rememberedText('low', 1000);
    expect(rememberedTier(text, 1000 + REMEMBER_MS)).toBe('low');
    expect(rememberedTier(text, 1001 + REMEMBER_MS)).toBeNull();
    expect(rememberedTier(text, 999)).toBeNull();
    for (const bad of [null, '', '{', 'null', '7', '{"tier":"ultra","at":1000}', '{"tier":"low"}']) expect(rememberedTier(bad, 1000), String(bad)).toBeNull();
  });
  it('median', () => {
    expect(median([])).toBe(0);
    expect(median([3, 1, 2])).toBe(2);
  });
});

describe('pref', () => {
  it('parses and cycles Auto -> High -> Medium -> Low', () => {
    expect(parseQualityPref('medium')).toBe('medium');
    expect(parseQualityPref('ultra')).toBeNull();
    expect(parseQualityPref(null)).toBeNull();
    expect(nextQualityPref('auto')).toBe('high');
    expect(nextQualityPref('low')).toBe('auto');
  });
  it('Auto starts High unless this device was measured slow; a fixed pref wins', () => {
    expect(startTier('auto', null)).toBe('high');
    expect(startTier('auto', 'medium')).toBe('medium');
    expect(startTier('low', 'high')).toBe('low');
    expect(startTier('high', 'low')).toBe('high');
  });
  it('row label', () => {
    expect(qualityRowLabel('auto', 'medium')).toBe('Quality: Auto (Medium)');
    expect(qualityRowLabel('high', 'high')).toBe('Quality: High');
  });
  it('shadow redraw: only when dirty, at most every Nth frame', () => {
    expect(shadowRedrawNow(false, 9, 1)).toBe(false);
    expect(shadowRedrawNow(true, 1, 1)).toBe(true);
    expect(shadowRedrawNow(true, 1, 2)).toBe(false);
    expect(shadowRedrawNow(true, 2, 2)).toBe(true);
    expect(shadowRedrawNow(true, 1, 0)).toBe(true);
  });
  it('28 DEC: Auto on a phone is High in all but how often the shadows are drawn; a hand-picked High and a PC stay as they were', () => {
    expect(settingsFor('high', 'auto', true)).toEqual({ ...QUALITY.high, shadowEvery: 2 });
    expect(settingsFor('high', 'high', true)).toBe(QUALITY.high);
    expect(settingsFor('high', 'auto', false)).toBe(QUALITY.high);
    expect(settingsFor('low', 'auto', true)).toBe(QUALITY.low);
  });
  it('High keeps the approved look (pixel ratio 2, 2048 shadow, every light)', () => {
    expect(QUALITY.high).toMatchObject({ maxPixelRatio: 2, shadows: true, shadowMapSize: 2048, lightPool: 0, antialias: true });
    expect(QUALITY.medium.maxPixelRatio).toBe(1.5);
    expect(QUALITY.low.shadows).toBe(false);
  });
});
