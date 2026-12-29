import { describe, expect, it } from 'vitest';
import { ACT_GAP_MS, actCue, landing, ORGAN_BAR_MS, ORGAN_BARS, ORGAN_REST_BARS, organBar, organLevel, type ActCue } from './actionCues3d.ts';
import { ambienceScene, cuesFor } from './ambience3d.ts';
import { musicFor3d, roomSound } from './audioMap3d.ts';
import { footstep, placeSurface, STEP_SOUND, type Surface } from './surfaces3d.ts';
import { cueMs } from './voiceLimiter.ts';
import { GAS_TELL_MS } from '../../../../shared/src/config/mine.ts';
import { CARNIVAL_ROOM_ID, SOUTH_BEACH_ROOM_ID } from '@pixel-hotel/shared';

const mid = (): number => 0.5;
const KINDS = Object.keys(ACT_GAP_MS) as ActCue[];

describe('actions with a sound of their own', () => {
  it('every one is soft, short and different', () => {
    for (const k of KINDS) for (const r of [() => 0, mid, () => 0.999]) {
      const parts = actCue(k, r);
      expect(parts.length).toBeGreaterThan(0);
      for (const p of parts) {
        expect(p.g).toBeGreaterThan(0);
        expect(p.g).toBeLessThanOrEqual(0.1);
        if (p.t === 'hiss') expect('delay' in p).toBe(false); // the player ignores a delay on noise: `at`
      }
      expect(cueMs(parts)).toBeLessThan(1600);
    }
    expect(new Set(KINDS.map((k) => JSON.stringify(actCue(k, mid)))).size).toBe(KINDS.length);
  });
  it('a repeat varies in pitch', () => {
    expect(actCue('axe', () => 0)).not.toEqual(actCue('axe', () => 0.9));
  });
  it('food, drink and cleaning vary gently and finish before a repeat', () => {
    for (const kind of ['eat', 'plate', 'bottle', 'wipe'] as const) {
      const parts = actCue(kind, mid);
      expect(parts).not.toEqual(actCue(kind, () => 0));
      expect(cueMs(parts)).toBeLessThan(ACT_GAP_MS[kind]);
      expect(Math.max(...parts.map((p) => p.g))).toBeLessThan(0.06);
    }
  });
  it('wiping has two separate strokes with a quieter return', () => {
    const strokes = actCue('wipe', mid);
    expect(strokes.map((p) => p.t)).toEqual(['hiss', 'hiss']);
    expect(strokes[1]!.at).toBeGreaterThan(strokes[0]!.s);
    expect(strokes[1]!.g).toBeLessThan(strokes[0]!.g);
  });
  it('the gas swells and is over before it bursts', () => {
    const g = actCue('gas', mid).map((p) => p.g);
    expect([...g].sort((a, b) => a - b)).toEqual(g);
    expect(cueMs(actCue('gas', mid))).toBeLessThan(GAS_TELL_MS);
  });
  it('landing is the step of that ground, lower and firmer', () => {
    for (const s of Object.keys(STEP_SOUND) as Surface[]) {
      const step = footstep(s, false, mid)[0]!;
      const down = landing(s, mid)[0]!;
      expect(down.g).toBeGreaterThan(step.g);
      expect(down.t === 'hiss' && step.t === 'hiss' && down.freq < step.freq).toBe(true);
    }
  });
});

describe('places with a sound of their own', () => {
  it('the beach and the carnival are no longer the park and the hotel', () => {
    expect(roomSound({ id: SOUTH_BEACH_ROOM_ID, kind: 'hotel' })).toBe('beach');
    expect(roomSound({ id: CARNIVAL_ROOM_ID, kind: 'hotel' })).toBe('carnival');
    expect(roomSound({ id: 4, kind: 'shop' })).toBe('shop');
    expect(placeSurface('beach')).toBe('sand');
    expect(placeSurface('carnival')).toBe('grass');
    expect(musicFor3d('beach')).toBe('lakeside'); // the music it had
    expect(musicFor3d('carnival')).toBeNull(); // the barrel organ plays
  });
  it('gulls by day on the beach, people only while the carnival is open, water in the crypt, a deeper mine sounds deeper', () => {
    const at = (place: string, more = {}): string[] => cuesFor({ scene: ambienceScene(place), crowd: 0, night: false, ...more });
    expect(at('beach')).toEqual(['gull', 'wind']);
    expect(at('carnival')).not.toContain('chatter');
    expect(at('carnival', { fair: true })).toContain('chatter');
    expect(at('crypt')).toContain('cavedrip');
    expect(at('mine', { depth: 1 })).toContain('woodcreak');
    expect(at('mine', { depth: 9 })).toContain('deep');
    expect(at('mine', { depth: 1 })).not.toContain('deep');
  });
});

describe('the barrel organ', () => {
  it('plays sixteen full bars, rests, and starts again', () => {
    for (let n = 0; n < ORGAN_BARS; n++) {
      const parts = organBar(n);
      expect(parts.length).toBeGreaterThan(5);
      expect(parts.reduce((s, p) => Math.max(s, p.g), 0)).toBeLessThanOrEqual(0.03);
      expect(Math.max(...parts.map((p) => (p.t === 'tone' ? p.delay ?? 0 : 0)))).toBeLessThan(ORGAN_BAR_MS / 1000);
    }
    expect(organBar(ORGAN_BARS)).toEqual([]);
    expect(organBar(ORGAN_BARS + ORGAN_REST_BARS)).toEqual(organBar(0));
  });
  it('is louder near the carousel', () => {
    expect(organLevel(2)).toBe(1);
    expect(organLevel(12)).toBeLessThan(organLevel(6));
    expect(organLevel(60)).toBe(0.3);
  });
});
