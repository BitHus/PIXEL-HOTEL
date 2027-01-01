import { expect, it, vi } from 'vitest';
import { AMBIENCE_BUS_GAIN, Sound } from './sound.ts';

function setup() {
  const sound = new Sound(true, 0, 0.4);
  const gain = { setTargetAtTime: vi.fn() };
  const organ = { gain };
  const tone = vi.fn();
  const fxIn = {};
  Object.assign(sound, { ctx: { state: 'running', currentTime: 0 }, organ, fxIn, tone });
  return { sound, tone, organ, fxIn, level: () => gain.setTargetAtTime.mock.lastCall?.[0] };
}

it('keeps the bard independent of muted effects and game cues independent of muted music', () => {
  const { sound, tone, organ, fxIn } = setup();
  const note = [[440, 100]] as const;
  sound.playTune(note, 'organ');
  sound.playTune(note);
  sound.setMusicVolume(0);
  sound.setVolume(1);
  sound.playTune(note, 'organ');
  sound.playTune(note);
  expect(tone.mock.calls.map(([out]) => out)).toEqual([organ, fxIn]);
});

it('raises the organ at every percent, preserving its default and ceiling even with quieter backing', () => {
  const { sound, level } = setup();
  let previous = -1;
  for (let i = 0; i <= 100; i++) {
    sound.setMusicVolume(i / 100, 0.4);
    expect(level()).toBeGreaterThan(previous);
    if (i === 0) expect(level()).toBe(0);
    if (i === 40) expect(level()).toBeCloseTo(AMBIENCE_BUS_GAIN, 8);
    previous = level();
  }
  expect(previous).toBeCloseTo(1.6 * AMBIENCE_BUS_GAIN, 8);
  sound.setEnabled(false);
  expect(level()).toBe(0);
});
