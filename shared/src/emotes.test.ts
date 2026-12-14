import { describe, expect, it } from 'vitest';
import { EMOTE_MS } from './config.ts';
import { DANCE_IDS, EMOTE_ID_LABELS, EMOTE_IDS, EMOTE_KINDS, danceAfter, emoteAfterState, emoteAt, isEmoteId, startEmote } from './emotes.ts';

describe('emotes', () => {
  it('has the five kinds, each with a duration', () => {
    expect([...EMOTE_KINDS]).toEqual(['wave', 'dance', 'laugh', 'cheer', 'sleep']);
    for (const k of EMOTE_KINDS) expect(EMOTE_MS[k]).toBeGreaterThan(0);
  });
  it('starts with the configured duration and refuses an unknown kind', () => {
    expect(startEmote('wave', 1000)).toEqual({ kind: 'wave', untilMs: 1000 + EMOTE_MS.wave });
    expect(startEmote('fly', 0)).toBeNull();
  });
  it('ends at untilMs', () => {
    const e = startEmote('dance', 0);
    expect(emoteAt(e, EMOTE_MS.dance - 1)).toEqual(e);
    expect(emoteAt(e, EMOTE_MS.dance)).toBeNull();
    expect(emoteAt(null, 5)).toBeNull();
  });
  it('EMOTES 3D: new ids are appended after the five kinds, each with a duration and a label', () => {
    expect(EMOTE_IDS.slice(0, 5)).toEqual([...EMOTE_KINDS]);
    expect(EMOTE_IDS.slice(5)).toEqual(['dance2', 'dance3', 'dance4', 'kiss', 'jump', 'bow', 'toast', 'yawn', 'point', 'floorsit', 'shrug']);
    for (const k of EMOTE_IDS) {
      expect(EMOTE_MS[k]).toBeGreaterThan(0);
      expect(EMOTE_ID_LABELS[k].length).toBeGreaterThan(0);
      expect(isEmoteId(k)).toBe(true);
    }
    expect(isEmoteId('fly')).toBe(false);
  });
  it('the Dance disc cycles the four dances, starting from the last pick', () => {
    expect([...DANCE_IDS]).toEqual(['dance', 'dance2', 'dance3', 'dance4']);
    expect(danceAfter(null, 'dance3')).toBe('dance3');
    expect(danceAfter('laugh', 'dance')).toBe('dance');
    expect(danceAfter('dance', 'dance')).toBe('dance2');
    expect(danceAfter('dance4', 'dance')).toBe('dance');
  });
  it('is cancelled by walking, sitting and lying', () => {
    const e = startEmote('cheer', 0);
    expect(emoteAfterState(e, 'idle')).toEqual(e);
    for (const s of ['walk', 'sit', 'lie'] as const) expect(emoteAfterState(e, s)).toBeNull();
  });
});
