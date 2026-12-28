// GELUID34: Sound fx at 0 silences the effects, never the ambience; Sound off silences both; a busy moment is limited without getting louder.
import { describe, expect, it } from 'vitest';
import { LIMITER, limiterTrim, Sound } from './sound.ts';

function rig(enabled: boolean, volume: number) {
  const made: string[] = [];
  const sound = new Sound(enabled, volume, 0, 0.6);
  const inside = sound as unknown as { ctx: unknown; fxIn: unknown; amb: unknown; master: unknown; tone(out: unknown): void };
  inside.ctx = { state: 'running', currentTime: 0 };
  inside.master = 'master';
  inside.fxIn = 'fx';
  inside.amb = 'amb';
  inside.tone = (out) => void made.push(out as string);
  return { sound, made };
}
const part = [{ t: 'tone', wave: 'sine', f0: 440, f1: 440, s: 0.1, g: 0.05 }] as const;

describe('the two outputs', () => {
  it('Sound fx at 0: no effect, the ambience plays on', () => {
    const { sound, made } = rig(true, 0);
    sound.playParts(part);
    sound.playParts(part, 'amb');
    expect(made).toEqual(['amb']);
    expect(sound.output()?.master).toBe('amb');
  });
  it('Sound off: nothing at all', () => {
    const { sound, made } = rig(false, 1);
    sound.playParts(part);
    sound.playParts(part, 'amb');
    expect(made).toEqual([]);
    expect(sound.output()).toBeNull();
  });
  it('what is already scheduled shuts with its own slider', () => {
    const sound = new Sound(true, 1, 0.4, 0.6);
    const last = { amb: -1, organ: -1 };
    const node = (k: keyof typeof last) => ({ gain: { setTargetAtTime: (v: number) => void (last[k] = v) } });
    const inside = sound as unknown as { ctx: unknown; amb: unknown; organ: unknown };
    inside.ctx = { state: 'running', currentTime: 0 };
    inside.amb = node('amb');
    inside.organ = node('organ');
    sound.setAmbienceVolume(0);
    expect(last.amb).toBe(0);
    expect(last.organ).toBeGreaterThan(0);
    sound.setAmbienceVolume(0.6);
    sound.setAmbienceOn(false);
    expect(last.amb).toBe(0);
    sound.setMusicVolume(0);
    expect(last.organ).toBe(0);
  });
  it('the limiter takes back the make-up gain the node adds', () => {
    const trim = limiterTrim(LIMITER.threshold, LIMITER.ratio);
    expect(trim).toBeLessThan(1);
    expect(20 * Math.log10(trim)).toBeCloseTo(-6.3, 1);
  });
});
