import { describe, expect, it } from 'vitest';
import { createTogether, emoteOfGesture, HIGH_FIVE_MS, SELF, TOGETHER_COOLDOWN_MS, togetherEmote, togetherLine, type Meeter } from './together.ts';

// a stands left looking right, b stands right looking left.
const a = (more: Partial<Meeter> = {}): Meeter => ({ id: SELF, name: '', pos: { x: 100, y: 100 }, yaw: Math.PI / 2, gesture: 'wave', walking: false, ...more });
const b = (more: Partial<Meeter> = {}): Meeter => ({ id: 2, name: 'Mira', pos: { x: 140, y: 100 }, yaw: -Math.PI / 2, gesture: 'wave', walking: false, ...more });

describe('emotes together', () => {
  it('same emote, close and face to face', () => {
    expect(togetherEmote(a(), b())).toBe('wave');
    expect(togetherEmote(a({ gesture: 'toast' }), b({ gesture: 'toast' }))).toBe('toast');
    expect(togetherEmote(a(), b({ gesture: 'cheer' }))).toBeNull();
    expect(togetherEmote(a({ gesture: null }), b({ gesture: null }))).toBeNull();
    expect(togetherEmote(a(), b({ walking: true }))).toBeNull();
    expect(togetherEmote(a(), b({ pos: { x: 200, y: 100 } }))).toBeNull();
    expect(togetherEmote(a(), b({ pos: { x: 100, y: 100 } }))).toBeNull();
    expect(togetherEmote(a(), b({ yaw: Math.PI / 2 }))).toBeNull(); // b looks away
    expect(togetherEmote(a({ yaw: 0 }), b())).toBeNull(); // a looks down the screen
    expect(emoteOfGesture('dance3')).toBe('dance3');
    expect(emoteOfGesture('punch')).toBeNull();
    expect(HIGH_FIVE_MS).toBeGreaterThan(0);
  });
  it('fires once while it lasts, and again only after the cooldown', () => {
    const t = createTogether();
    expect(t.step([a(), b()], 0)).toHaveLength(1);
    expect(t.step([a(), b()], TOGETHER_COOLDOWN_MS + 1)).toHaveLength(0); // still the same moment
    expect(t.step([a({ gesture: null }), b()], TOGETHER_COOLDOWN_MS + 2)).toHaveLength(0);
    expect(t.step([a(), b()], TOGETHER_COOLDOWN_MS + 3)).toHaveLength(1);
    expect(t.step([a({ gesture: null }), b()], TOGETHER_COOLDOWN_MS + 4)).toHaveLength(0);
    expect(t.step([a(), b()], TOGETHER_COOLDOWN_MS + 5)).toHaveLength(0); // too soon
  });
  it('names the moment', () => {
    expect(togetherLine('wave', 'Mira')).toBe('High five with Mira!');
    expect(togetherLine('toast', 'Mira')).toBe('Cheers with Mira!');
    expect(togetherLine('bow', 'Mira')).toBe('You and Mira: Bow together!');
  });
});
