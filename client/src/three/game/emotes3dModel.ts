// EMOTES IN 3D, the pure part (no DOM, no three.js): the wheel layout, which avatar gesture and face an emote plays, the phrase data, the
// bubble time and which guests answer. The rules for the emotes themselves (kinds, durations) are shared/src/emotes.ts.
import { EMOTE_KINDS, EMOTE_LABELS, readingMs, type EmoteKind } from '@pixel-hotel/shared';
import type { Gesture, Mood } from '../people/pose3d.ts';
import PHRASE_DATA from './phrases3d.json';

export interface Phrase {
  id: string;
  text: string;
  gesture: Gesture | null;
}
/** Short original friendly lines (client data, game/phrases3d.json). */
export const PHRASES: readonly Phrase[] = PHRASE_DATA as Phrase[];

/** The emotes the wheel offers: all of them are free (no unlock in the rules). */
export function wheelEmotes(): readonly EmoteKind[] {
  return EMOTE_KINDS;
}

export function emoteLabel(k: EmoteKind): string {
  return EMOTE_LABELS[k];
}

/** What the 3D figure plays for an emote: it has the wave and cheer gestures; the others borrow one and set the face. */
export function emoteLook(k: EmoteKind): { gesture: Gesture | null; mood: Mood } {
  switch (k) {
    case 'wave':
      return { gesture: 'wave', mood: 'happy' };
    case 'cheer':
    case 'dance':
    case 'laugh':
      return { gesture: 'cheer', mood: 'happy' };
    case 'sleep':
      return { gesture: null, mood: 'sleep' };
  }
}

/** `n` points on a ring (offsets from the centre, px), the first at the top, then clockwise. */
export function ringLayout(n: number, radius: number, startDeg = -90): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [];
  for (let i = 0; i < n; i++) {
    const a = ((startDeg + (360 * i) / Math.max(1, n)) * Math.PI) / 180;
    out.push({ x: Math.round(Math.cos(a) * radius), y: Math.round(Math.sin(a) * radius) });
  }
  return out;
}

/** How long a phrase bubble stays (ms): the reading pace of the text. */
export function bubbleMs(text: string): number {
  return readingMs(text);
}

/**
 * How many of the `nearby` guests answer a cheer or a phrase with a small cheer or wave: 1 in a quiet moment (maybe none), up to 3 during
 * a tavern night. `rng` in [0, 1) is passed in. Never more than there are guests.
 */
export function reactors(nearby: number, night: boolean, rng: () => number): number {
  if (nearby <= 0) return 0;
  const want = night ? 1 + Math.floor(rng() * 3) : rng() < 0.6 ? 1 : 0;
  return Math.min(nearby, want);
}
